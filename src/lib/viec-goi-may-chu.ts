import "server-only";
import { sb } from "@/lib/db";
import { docChamSoc, docTheSapHet } from "@/lib/cham-soc-khach";
import { nhanHang } from "@/lib/cham-soc-hang-doi";
import { NGAY_BAT_DAU_COC } from "@/lib/phieu-coc";
import { trangThaiCoc } from "@/lib/quy-dinh-tinh";
import { quaSlaGio } from "@/lib/sla-gio-mo-cua";
import { docGioMoCua } from "@/lib/sla-gio-mo-cua-may-chu";
import { cocDenHan, conHienSauGoi, GIO_CO_LIEN_HE, sapDongLead, type LanLienHe } from "@/lib/viec-goi";
import { conPhaiGoi } from "@/lib/danh-thuc";

// Đọc dữ liệu màn "Việc gọi hôm nay" (CRM Đợt 1, 1.2 + 1.3). CHỈ ĐỌC lại các nguồn sẵn có; ghi kết quả dùng đúng hành động của từng màn cũ.

/** Một dòng gọi. `kieu` quyết định nút Ghi kết quả: "cs" (sổ gọi chăm sóc, cả thẻ/cọc) hay "lead" (liên hệ lead). */
export type DongGoi = {
  khoa: string; kieu: "cs" | "lead";
  khachId: string | null; ma: string; hoTen: string; sdt: string; chiNhanhId: string | null;
  lyDo: string; moc: string | null; gio: string | null; phu: string | null;
  /** Dòng gọi chăm sóc: (loại gốc, ngày gốc) để ghi vào cham_soc_cuoc_goi. */
  loai?: string; ngayGoc?: string; henNgay?: string | null;
  goiTruoc?: { tt: string | null; luc: string | null; nguoi: string | null; soLan: number } | null;
  /** Dòng lead: id, người phụ trách, người hỗ trợ, quá SLA. */
  lead?: { id: string; ownerId: string | null; hoTroIds: string[]; quaSla: boolean; giaiDoan: string; khachId: string | null };
};

const vnNgay = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);

/** Hàng đợi Chăm sóc (ds_cham_soc), trang đầu của từng hàng; trả cả tổng để báo "xem đủ ở màn Chăm sóc". */
export async function docTabChamSoc(hang: string[], cn: string | null, sauDt: number | undefined): Promise<{ ds: DongGoi[]; tong: number }> {
  const kq = await Promise.all(hang.map((h) => docChamSoc(h, cn, sauDt, 1)));
  const ds = kq.flat().map((r): DongGoi => ({
    khoa: `cs-${r.khach_id}-${r.loai}-${r.ngay_goc}`, kieu: "cs", khachId: r.khach_id, ma: r.ma, hoTen: r.ho_ten, sdt: r.dien_thoai, chiNhanhId: r.chi_nhanh_id,
    lyDo: r.loai === "dinh_ky" && r.moc ? `Định kỳ ${r.moc} tháng` : nhanHang(r.loai), moc: r.ngay_goc, gio: r.gio, phu: r.dich_vu,
    loai: r.loai, ngayGoc: r.ngay_goc, henNgay: r.hen_ngay,
    goiTruoc: r.goi_tt ? { tt: r.goi_tt, luc: r.goi_luc, nguoi: r.goi_nguoi, soLan: r.so_lan_goi } : null,
  }));
  return { ds, tong: kq.reduce((s, x) => s + (x[0]?.tong ?? 0), 0) };
}

/** Lead còn mở ở cột Mới (đủ hết, không cắt), và lead cột khác đã quá SLA (cột Mới tính theo giờ mở cửa). Hai truy vấn riêng để lead cũ ở cột khác không đẩy lead vừa vào ra ngoài. */
export async function docTabLead(cn: string | null, bay: number): Promise<DongGoi[]> {
  const db = sb();
  const [{ data: gd }, gio] = await Promise.all([db.from("lead_giai_doan").select("id, ma, ten, sla_phut"), docGioMoCua()]);
  const cot = new Map((gd ?? []).map((g) => [g.id, g]));
  const idMoi = (gd ?? []).filter((g) => g.ma === "moi").map((g) => g.id), idKhacSla = (gd ?? []).filter((g) => g.ma !== "moi" && g.sla_phut).map((g) => g.id);
  const COT = "id, ma, ho_ten, sdt, chi_nhanh_id, giai_doan_id, owner_id, giai_doan_luc, thoi_diem_phat_sinh, ket_qua, khach_id, ho_tro_ids, dich_vu_quan_tam";
  const lay = (ids: string[], gioiHan: number) => {
    if (!ids.length) return Promise.resolve({ data: [], error: null });
    let q = db.from("v_lead_ds").select(COT).eq("ket_qua", "open").not("trang_thai_phan_bo", "in", "(lead_trung,khong_hop_le)").in("giai_doan_id", ids).order("giai_doan_luc").limit(gioiHan);
    if (cn) q = q.eq("chi_nhanh_id", cn);
    return q;
  };
  const [moi, khac] = await Promise.all([lay(idMoi, 1000), lay(idKhacSla, 1000)]);
  if (moi.error || khac.error) { console.error("[viec-goi lead]", (moi.error ?? khac.error)?.message); throw new Error("Không đọc được danh sách lead, thử lại."); }
  const ra: (DongGoi & { laMoi: boolean; quaSla: boolean; luc: string })[] = [];
  for (const r of [...(moi.data ?? []), ...(khac.data ?? [])]) {
    const g = r.giai_doan_id ? cot.get(r.giai_doan_id) : undefined;
    if (!g || !r.id || !r.giai_doan_luc) continue;
    const laMoi = g.ma === "moi";
    const qua = quaSlaGio(r.giai_doan_luc, g.sla_phut, r.ket_qua ?? "", bay, laMoi ? gio.theoCn(r.chi_nhanh_id) : null);
    if (!laMoi && !qua) continue;
    ra.push({
      khoa: `lead-${r.id}`, kieu: "lead", khachId: r.khach_id, ma: r.ma ?? "", hoTen: r.ho_ten ?? "", sdt: r.sdt ?? "", chiNhanhId: r.chi_nhanh_id,
      lyDo: qua ? `Quá SLA cột ${g.ten}` : `Lead mới (${g.ten})`, moc: r.thoi_diem_phat_sinh, gio: r.thoi_diem_phat_sinh, phu: r.dich_vu_quan_tam,
      lead: { id: r.id, ownerId: r.owner_id, hoTroIds: r.ho_tro_ids ?? [], quaSla: qua, giaiDoan: g.ten, khachId: r.khach_id },
      laMoi, quaSla: qua, luc: r.giai_doan_luc,
    });
  }
  return sapDongLead(ra, 100);
}

/** Lead có nhắc "liên hệ lại" đến hạn (hết hôm nay) và lead còn mở: thêm vào tab Hẹn gọi lại. */
export async function docHenLead(cn: string | null, hom: string): Promise<DongGoi[]> {
  const db = sb();
  const het = new Date(`${hom}T23:59:59+07:00`).toISOString();
  const { data: nh, error } = await db.from("lead_nhac").select("lead_id, noi_dung, nhac_luc").eq("trang_thai", "cho").lte("nhac_luc", het).order("nhac_luc").limit(300);
  if (error) { console.error("[viec-goi hen lead]", error.message); return []; }
  const ids = [...new Set((nh ?? []).map((x) => x.lead_id))];
  if (!ids.length) return [];
  let q = db.from("v_lead_ds").select("id, ma, ho_ten, sdt, chi_nhanh_id, owner_id, ket_qua, khach_id, ho_tro_ids").in("id", ids).eq("ket_qua", "open");
  if (cn) q = q.eq("chi_nhanh_id", cn);
  const { data: ld } = await q;
  const theoId = new Map((ld ?? []).map((l) => [l.id, l]));
  const daCo = new Set<string>();
  const ra: DongGoi[] = [];
  for (const n of nh ?? []) {
    const l = theoId.get(n.lead_id);
    if (!l?.id || daCo.has(l.id)) continue;
    daCo.add(l.id);
    ra.push({
      khoa: `henlead-${l.id}`, kieu: "lead", khachId: l.khach_id, ma: l.ma ?? "", hoTen: l.ho_ten ?? "", sdt: l.sdt ?? "", chiNhanhId: l.chi_nhanh_id,
      lyDo: "Lead hẹn liên hệ lại", moc: vnNgay(n.nhac_luc), gio: n.nhac_luc, phu: n.noi_dung, henNgay: vnNgay(n.nhac_luc),
      lead: { id: l.id, ownerId: l.owner_id, hoTroIds: l.ho_tro_ids ?? [], quaSla: false, giaiDoan: "", khachId: l.khach_id },
    });
  }
  return ra;
}

type GoiMoi = { khach_id: string; ngay_goc: string; trang_thai: string; ngay_goi_lai: string | null; khong_can_goi_lai: boolean; tao_luc: string; nguoi_id: string | null };
/** Dòng gọi mới nhất theo (khách, ngày gốc) của một loại, và số lần gọi. */
async function docGoiMoiNhat(loai: string, khachIds: string[]) {
  const m = new Map<string, { moi: GoiMoi; soLan: number }>();
  if (!khachIds.length) return m;
  const { data } = await sb().from("cham_soc_cuoc_goi").select("khach_id, ngay_goc, trang_thai, ngay_goi_lai, khong_can_goi_lai, tao_luc, nguoi_id").eq("loai", loai).in("khach_id", khachIds).order("tao_luc", { ascending: false }).limit(2000);
  for (const g of (data ?? []) as GoiMoi[]) {
    const k = `${g.khach_id}|${g.ngay_goc}`;
    const x = m.get(k);
    if (x) x.soLan++; else m.set(k, { moi: g, soLan: 1 });
  }
  return m;
}
const tenNguoi = async (ids: (string | null)[]) => {
  const u = [...new Set(ids.filter((x): x is string => !!x))];
  if (!u.length) return new Map<string, string>();
  const { data } = await sb().from("nhan_vien").select("id, ho_ten").in("id", u);
  return new Map((data ?? []).map((n) => [n.id, n.ho_ten]));
};

/** Thẻ sắp hết (ds_the_sap_het, ngưỡng như màn Thẻ sắp hết). Ngày gốc = ngày cấp thẻ; đã gọi thì ẩn theo cùng luật màn Chăm sóc. Không hiện số dư tiền. */
export async function docTabThe(cn: string | null, hom: string): Promise<DongGoi[]> {
  const ds = await docTheSapHet(cn, undefined, undefined, undefined, 300);
  const goi = await docGoiMoiNhat("the_sap_het", [...new Set(ds.map((r) => r.khach_id))]);
  const ten = await tenNguoi([...goi.values()].map((x) => x.moi.nguoi_id));
  return ds.flatMap((r): DongGoi[] => {
    const g = goi.get(`${r.khach_id}|${r.ngay_cap}`);
    if (!conHienSauGoi(g ? { ...g.moi, ngay_goi: vnNgay(g.moi.tao_luc) } : null, hom)) return [];
    const con = r.loai === "lan" ? `còn ${r.so_buoi_con} buổi` : "thẻ tiền";
    return [{
      khoa: `the-${r.the_id}`, kieu: "cs", khachId: r.khach_id, ma: r.ma, hoTen: r.ho_ten, sdt: r.dien_thoai, chiNhanhId: r.chi_nhanh_id,
      lyDo: `Thẻ ${r.ten_goi || r.ma_the} sắp hết`, moc: r.han_dung, gio: null, phu: [con, r.han_dung ? `hạn ${r.han_dung.split("-").reverse().join("/")}` : null, r.ly_do].filter(Boolean).join(" · "),
      loai: "the_sap_het", ngayGoc: r.ngay_cap, goiTruoc: g ? { tt: g.moi.trang_thai, luc: g.moi.tao_luc, nguoi: ten.get(g.moi.nguoi_id ?? "") ?? null, soLan: g.soLan } : null,
    }];
  }).slice(0, 100);
}

/** Phiếu cọc chưa tất toán đã tới mốc nhắc đầu tiên hoặc quá hạn. Ngày gốc = ngày cọc. Không hiện số tiền (tuyến đầu không có quyền tiền). */
export async function docTabCoc(cn: string | null, hom: string, mocNhac: number[], chiTuVanId: string | null): Promise<DongGoi[]> {
  const db = sb();
  let q = db.from("phieu_coc").select("id, khach_id, the_id, ngay_coc, han_tat_toan, bao_luu_den, huy_luc, chi_nhanh_id").is("huy_luc", null).gte("ngay_coc", NGAY_BAT_DAU_COC).order("han_tat_toan").limit(500);
  if (cn) q = q.eq("chi_nhanh_id", cn);
  if (chiTuVanId) q = q.eq("tu_van_id", chiTuVanId);  // như màn Phiếu cọc: ngoài quản lý / Chủ / Kỹ thuật chỉ thấy phiếu mình tư vấn
  const { data, error } = await q;
  if (error) { console.error("[viec-goi coc]", error.message); throw new Error("Không đọc được phiếu cọc, thử lại."); }
  const ds = data ?? [];
  const idsThe = ds.map((x) => x.the_id).filter((x): x is string => !!x), idsK = [...new Set(ds.map((x) => x.khach_id))];
  const [{ data: vt }, { data: kh }, goi] = await Promise.all([
    idsThe.length ? db.from("v_the_khach").select("id, so_du_tien, tinh_trang").in("id", idsThe) : Promise.resolve({ data: [] as { id: string | null; so_du_tien: number | null; tinh_trang: string | null }[] }),
    idsK.length ? db.from("khach_hang").select("id, ma, ho_ten, dien_thoai, an_sh_xoa").in("id", idsK) : Promise.resolve({ data: [] as { id: string; ma: string; ho_ten: string; dien_thoai: string; an_sh_xoa: boolean }[] }),
    docGoiMoiNhat("coc_den_han", idsK),
  ]);
  const the = new Map((vt ?? []).map((x) => [x.id as string, x])), khach = new Map((kh ?? []).map((k) => [k.id, k]));
  const ten = await tenNguoi([...goi.values()].map((x) => x.moi.nguoi_id));
  return ds.flatMap((x): DongGoi[] => {
    const t = x.the_id ? the.get(x.the_id) : undefined, k = khach.get(x.khach_id);
    if (!k || k.an_sh_xoa) return [];
    const daDung = !!t && (Number(t.so_du_tien) <= 0 || !["hoat_dong", "sap_het"].includes(String(t.tinh_trang)));
    const tt = trangThaiCoc({ ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, daDung, baoLuuDen: x.bao_luu_den, huy: !!x.huy_luc });
    if (!cocDenHan({ tt, ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, mocNhac })) return [];
    const g = goi.get(`${x.khach_id}|${x.ngay_coc}`);
    if (!conHienSauGoi(g ? { ...g.moi, ngay_goi: vnNgay(g.moi.tao_luc) } : null, hom)) return [];
    return [{
      khoa: `coc-${x.id}`, kieu: "cs", khachId: x.khach_id, ma: k.ma, hoTen: k.ho_ten, sdt: k.dien_thoai, chiNhanhId: x.chi_nhanh_id,
      lyDo: tt === "cho_xu_ly" ? "Cọc quá hạn tất toán" : "Cọc sắp đến hạn tất toán", moc: x.han_tat_toan, gio: null, phu: `Cọc ngày ${x.ngay_coc.split("-").reverse().join("/")} · hạn ${x.han_tat_toan.split("-").reverse().join("/")}`,
      loai: "coc_den_han", ngayGoc: x.ngay_coc, goiTruoc: g ? { tt: g.moi.trang_thai, luc: g.moi.tao_luc, nguoi: ten.get(g.moi.nguoi_id ?? "") ?? null, soLan: g.soLan } : null,
    }];
  }).slice(0, 100);
}

/** 2.6: khách của các đợt đánh thức còn mở (ds_danh_thuc), giao cho `nguoi` (null = cả đợt, cho quản lý), còn phải gọi. Ngày gốc = ngày bắt đầu đợt. */
export async function docTabDanhThuc(cn: string | null, hom: string, nguoi: string | null): Promise<DongGoi[]> {
  const { data, error } = await sb().rpc("ds_danh_thuc", { p_nguoi: nguoi, p_cn: cn });
  if (error) { console.error("[viec-goi danh thuc]", error.message); throw new Error("Không đọc được danh sách đánh thức, thử lại."); }
  const ds = (data ?? []).filter((x) => conPhaiGoi(x, hom));
  const ten = await tenNguoi(ds.flatMap((x) => [x.goi_nguoi_id, x.nguoi_goi_id]));
  return ds.slice(0, 200).map((x): DongGoi => ({
    khoa: `dt-${x.dot_id}-${x.khach_id}`, kieu: "cs", khachId: x.khach_id, ma: x.ma, hoTen: x.ho_ten, sdt: x.dien_thoai, chiNhanhId: x.chi_nhanh_id,
    lyDo: `Ngủ đông ${x.so_ngay_ngu ?? "?"} ngày`, moc: x.cuoi, gio: null,
    phu: [x.cuoi ? `Lần cuối ${x.cuoi.split("-").reverse().join("/")}` : null, x.nguoi_goi_id ? `Giao: ${ten.get(x.nguoi_goi_id) ?? "?"}` : null].filter(Boolean).join(" · "),
    loai: "danh_thuc", ngayGoc: x.ngay_bat_dau, henNgay: x.goi_tt === "hen_goi_lai" ? x.ngay_goi_lai : null,
    goiTruoc: x.goi_tt ? { tt: x.goi_tt, luc: x.goi_luc, nguoi: ten.get(x.goi_nguoi_id ?? "") ?? null, soLan: x.so_lan_goi } : null,
  }));
}

/** 1.3: mọi lần liên hệ trong 24 giờ với các khách / lead của trang (gọi chăm sóc + liên hệ lead), kèm lead của từng khách và tên người liên hệ. */
export async function docLienHe24h(khachIds: string[], leadIds: string[], bay: number) {
  const db = sb(), tu = new Date(bay - GIO_CO_LIEN_HE * 3600e3).toISOString();
  const kh = [...new Set(khachIds)];
  const [{ data: cs }, { data: leadKh }] = await Promise.all([
    kh.length ? db.from("cham_soc_cuoc_goi").select("khach_id, nguoi_id, tao_luc").in("khach_id", kh).gte("tao_luc", tu).limit(2000) : Promise.resolve({ data: [] as { khach_id: string; nguoi_id: string | null; tao_luc: string }[] }),
    kh.length ? db.from("lead").select("id, khach_id").in("khach_id", kh).limit(2000) : Promise.resolve({ data: [] as { id: string; khach_id: string | null }[] }),
  ]);
  const leadCuaKhach = new Map<string, string[]>();
  for (const l of leadKh ?? []) if (l.khach_id) leadCuaKhach.set(l.khach_id, [...(leadCuaKhach.get(l.khach_id) ?? []), l.id]);
  const tatCaLead = [...new Set([...leadIds, ...(leadKh ?? []).map((l) => l.id)])];
  const { data: ll } = tatCaLead.length ? await db.from("lead_lien_he").select("lead_id, nguoi_id, tao_luc").in("lead_id", tatCaLead).gte("tao_luc", tu).limit(2000) : { data: [] as { lead_id: string; nguoi_id: string; tao_luc: string }[] };
  const ds: LanLienHe[] = [
    ...(cs ?? []).map((x) => ({ khachId: x.khach_id, nguoiId: x.nguoi_id, luc: x.tao_luc })),
    ...(ll ?? []).map((x) => ({ leadId: x.lead_id, nguoiId: x.nguoi_id, luc: x.tao_luc })),
  ];
  return { ds, leadCuaKhach, ten: await tenNguoi(ds.map((x) => x.nguoiId)) };
}

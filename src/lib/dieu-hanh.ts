import { sb } from "@/lib/db";
import { congNgay } from "@/lib/dinh-dang";
import { GIO_DONG_MD, GIO_MO_MD, gioTuChu, mocChoTraLoi, phutTrongGioLam, type TinPage } from "@/lib/dieu-hanh-tinh";

/** Màn Điều hành (Sếp 26/12/2026): số đọc thẳng từ bảng AMIA OS đang có, không thêm bảng, không ghi gì. Thiếu nguồn thì trả null để màn hiện "Chưa có dữ liệu". */

const dauNgay = (d: string) => new Date(`${d}T00:00:00+07:00`).toISOString();

/** % thay đổi so kỳ trước; kỳ trước = 0 thì không tính được (null). */
export const phanTram = (nay: number, truoc: number) => (truoc > 0 ? Math.round(((nay - truoc) / truoc) * 1000) / 10 : null);

/** Đếm lịch hẹn trong một ngày, bỏ lịch huỷ / không đến. */
async function demLich(ngay: string, cn: string | null) {
  let q = sb().from("lich_hen").select("id", { count: "exact", head: true }).gte("bat_dau", dauNgay(ngay)).lt("bat_dau", dauNgay(congNgay(ngay, 1))).not("trang_thai", "in", "(huy,khong_den)");
  if (cn) q = q.eq("chi_nhanh_id", cn);
  return (await q).count ?? 0;
}

/** Đếm buổi điều trị (ca) trong một ngày, bỏ buổi huỷ. */
async function demCa(ngay: string, cn: string | null, ghiTruoc?: string) {
  let q = sb().from("buoi_thuc_hien").select("id", { count: "exact", head: true }).eq("ngay_lam", ngay).neq("trang_thai", "huy");
  if (cn) q = q.eq("chi_nhanh_id", cn);
  if (ghiTruoc) q = q.lt("tao_luc", ghiTruoc);
  return (await q).count ?? 0;
}

export async function soLichVaCa(homNay: string, cn: string | null) {
  const tuanTruoc = congNgay(homNay, -7);
  // Buổi được ghi dần trong ngày, nên so với số buổi tuần trước đã ghi ĐẾN CÙNG GIỜ này (không so cả ngày).
  const cungGio = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const [lich, lichTruoc, ca, caTruoc] = await Promise.all([demLich(homNay, cn), demLich(tuanTruoc, cn), demCa(homNay, cn), demCa(tuanTruoc, cn, cungGio)]);
  return { lich, lichTruoc, ca, caTruoc };
}

/** Số khách KHÁC NHAU đang có thẻ còn hiệu lực (thẻ hoạt động hoặc sắp hết buổi). Đọc theo trang vì quá 1.000 dòng. */
export async function khachDangLieuTrinh(cn: string | null) {
  const ids = new Set<string>();
  for (let tu = 0; tu < 50_000; tu += 1000) {
    let q = sb().from("v_the_khach").select("khach_id").in("tinh_trang", ["hoat_dong", "sap_het"]).order("id").range(tu, tu + 999);
    if (cn) q = q.eq("chi_nhanh_id", cn);
    const { data, error } = await q;
    if (error) return null;
    for (const r of data ?? []) if (r.khach_id) ids.add(r.khach_id);
    if ((data ?? []).length < 1000) break;
  }
  return ids.size;
}

/** Doanh số theo nhóm dịch vụ trong kỳ. Dòng gói/thẻ quy về nhóm của dịch vụ chính trong gói; gói chưa khai dịch vụ thì vào "Chưa gắn nhóm". */
export async function doanhSoTheoNhom(tu: string, den: string, cn: string | null) {
  const db = sb();
  let q = db.from("hoa_don_dong").select("loai, goi_id, dich_vu_id, thanh_tien, hoa_don!inner(trang_thai, ngay_hd, chi_nhanh_id)").eq("hoa_don.trang_thai", "hoan_thanh").gte("hoa_don.ngay_hd", tu).lte("hoa_don.ngay_hd", den).limit(5000);
  if (cn) q = q.eq("hoa_don.chi_nhanh_id", cn);
  const [{ data: dong, error }, { data: gdv }, { data: dv }, { data: nhom }] = await Promise.all([
    q, db.from("goi_the_dich_vu").select("goi_id, dich_vu_id, la_tang"), db.from("dich_vu").select("id, nhom_id"), db.from("dich_vu_nhom").select("id, ten, thu_tu"),
  ]);
  if (error) return null;
  const tenNhom = new Map((nhom ?? []).map((n) => [n.id, n.ten as string]));
  const thuTu = new Map((nhom ?? []).map((n) => [n.id, Number(n.thu_tu ?? 999)]));
  const nhomDv = new Map((dv ?? []).map((d) => [d.id, d.nhom_id as string | null]));
  // Mỗi gói lấy nhóm của dịch vụ không phải quà tặng, nhóm có thứ tự nhỏ nhất.
  const nhomGoi = new Map<string, string>();
  for (const g of [...(gdv ?? [])].sort((a, b) => Number(a.la_tang) - Number(b.la_tang))) {
    const n = nhomDv.get(g.dich_vu_id);
    if (!n) continue;
    const cu = nhomGoi.get(g.goi_id);
    if (!cu || (thuTu.get(n) ?? 999) < (thuTu.get(cu) ?? 999)) nhomGoi.set(g.goi_id, n);
  }
  const tong = new Map<string, number>();
  for (const d of dong ?? []) {
    const n = d.loai === "san_pham" ? "Sản phẩm" : (() => { const id = d.goi_id ? nhomGoi.get(d.goi_id) : d.dich_vu_id ? nhomDv.get(d.dich_vu_id) : null; return id ? tenNhom.get(id) ?? "Chưa gắn nhóm" : "Chưa gắn nhóm"; })();
    tong.set(n, (tong.get(n) ?? 0) + Number(d.thanh_tien ?? 0));
  }
  return [...tong.entries()].map(([ten, tien]) => ({ ten, tien })).filter((x) => x.tien > 0).sort((a, b) => b.tien - a.tien);
}

export type DongLichHn = { id: string; bat_dau: string; trang_thai: string; khach_id: string; nhan_vien_id: string | null; nhan_vien_ten: string | null; dich_vu_ten: string | null };

export async function lichHomNay(homNay: string, cn: string | null) {
  let q = sb().from("lich_hen").select("id, bat_dau, trang_thai, khach_id, nhan_vien_id, nhan_vien_ten, dich_vu_ten").gte("bat_dau", dauNgay(homNay)).lt("bat_dau", dauNgay(congNgay(homNay, 1))).neq("trang_thai", "huy").order("bat_dau").limit(200);
  if (cn) q = q.eq("chi_nhanh_id", cn);
  const ds = ((await q).data ?? []) as DongLichHn[];
  // Lịch đặt trên AMIA OS ghi dịch vụ ở bảng lich_hen_dich_vu (cột dich_vu_ten chỉ có ở lịch nhập từ hệ cũ).
  const thieu = ds.filter((l) => !l.dich_vu_ten).map((l) => l.id);
  if (thieu.length) {
    const { data: ldv } = await sb().from("lich_hen_dich_vu").select("lich_id, dich_vu(ten)").in("lich_id", thieu.slice(0, 200));
    const ten = new Map<string, string[]>();
    for (const r of (ldv ?? []) as unknown as { lich_id: string; dich_vu: { ten: string } | null }[]) if (r.dich_vu?.ten) ten.set(r.lich_id, [...(ten.get(r.lich_id) ?? []), r.dich_vu.ten]);
    for (const l of ds) if (!l.dich_vu_ten && ten.has(l.id)) l.dich_vu_ten = ten.get(l.id)!.join(", ");
  }
  return ds;
}

/** Người làm hôm nay = nhân viên có lịch hẹn hoặc buổi điều trị hôm nay (bảng ca làm / chấm công trên AMIA OS đang trống). */
export async function nguoiLamHomNay(homNay: string, cn: string | null, lich: DongLichHn[]) {
  const db = sb();
  let bq = db.from("buoi_thuc_hien").select("nv_thuc_hien_id, bac_si_id").eq("ngay_lam", homNay).neq("trang_thai", "huy");
  if (cn) bq = bq.eq("chi_nhanh_id", cn);
  const { data: buoi } = await bq;
  const dem = new Map<string, { lich: number; buoi: number; dau: string | null; cuoi: string | null }>();
  const cong = (id: string | null, k: "lich" | "buoi", luc?: string) => {
    if (!id) return;
    const x = dem.get(id) ?? { lich: 0, buoi: 0, dau: null, cuoi: null };
    x[k]++;
    if (luc) { if (!x.dau || luc < x.dau) x.dau = luc; if (!x.cuoi || luc > x.cuoi) x.cuoi = luc; }
    dem.set(id, x);
  };
  for (const l of lich) if (l.trang_thai !== "khong_den") cong(l.nhan_vien_id, "lich", l.bat_dau);
  for (const b of buoi ?? []) { cong(b.nv_thuc_hien_id, "buoi"); if (b.bac_si_id && b.bac_si_id !== b.nv_thuc_hien_id) cong(b.bac_si_id, "buoi"); }
  if (dem.size === 0) return [];
  const { data: nv } = await db.from("nhan_vien").select("id, ho_ten, chuc_danh, vai_tro_chuyen_mon").in("id", [...dem.keys()]);
  return (nv ?? []).map((n) => ({ id: n.id, ten: n.ho_ten as string, chucDanh: (n.chuc_danh ?? n.vai_tro_chuyen_mon ?? "") as string, ...dem.get(n.id)! })).sort((a, b) => (a.dau ?? "~").localeCompare(b.dau ?? "~"));
}

/** Thống kê khách trong tháng: tổng hồ sơ, khách mới, lượt tái khám (khách cũ quay lại), đang liệu trình, thẻ hoàn thành trong tháng. */
export async function thongKeKhach(homNay: string, cn: string | null, dangLieuTrinh: number | null) {
  const db = sb();
  const dauThang = `${homNay.slice(0, 8)}01`;
  let tq = db.from("khach_hang").select("id", { count: "exact", head: true });
  let mq = db.from("khach_hang").select("id", { count: "exact", head: true }).gte("tao_luc", dauNgay(dauThang));
  let lq = db.from("lich_hen").select("khach_id, khach_moi").gte("bat_dau", dauNgay(dauThang)).lt("bat_dau", dauNgay(congNgay(homNay, 1))).in("trang_thai", ["hoan_thanh", "dang_phuc_vu", "cho_phuc_vu"]).limit(5000);
  // Thẻ hoàn thành: không có ngày hoàn thành trên thẻ, nên đếm thẻ đã dùng hết buổi có buổi cuối trong tháng là không làm được rẻ — để "Chưa có dữ liệu theo tháng", chỉ hiện tổng thẻ đã hoàn thành.
  let hq = db.from("v_the_khach").select("id", { count: "exact", head: true }).eq("tinh_trang", "hoan_thanh");
  if (cn) { tq = tq.eq("chi_nhanh_id", cn); mq = mq.eq("chi_nhanh_id", cn); lq = lq.eq("chi_nhanh_id", cn); hq = hq.eq("chi_nhanh_id", cn); }
  const [{ count: tong }, { count: moi }, { data: lich }, { count: hoanThanh }] = await Promise.all([tq, mq, lq, hq]);
  const cu = new Set((lich ?? []).filter((l) => !l.khach_moi).map((l) => l.khach_id));
  return { tong: tong ?? 0, moi: moi ?? 0, taiKham: cu.size, dangLieuTrinh, hoanThanh: hoanThanh ?? 0 };
}

/** Số lịch hẹn mỗi ngày trong tháng (cho lịch tháng nhỏ). */
export async function lichTheoNgayTrongThang(homNay: string, cn: string | null) {
  const dau = `${homNay.slice(0, 8)}01`;
  const d = new Date(`${dau}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1);
  const cuoi = d.toISOString().slice(0, 10);
  const dem = new Map<string, number>();
  for (let tu = 0; tu < 20_000; tu += 1000) {
    let q = sb().from("lich_hen").select("bat_dau").gte("bat_dau", dauNgay(dau)).lt("bat_dau", dauNgay(cuoi)).not("trang_thai", "in", "(huy,khong_den)").order("bat_dau").range(tu, tu + 999);
    if (cn) q = q.eq("chi_nhanh_id", cn);
    const { data } = await q;
    for (const r of data ?? []) { const n = new Date(r.bat_dau).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }); dem.set(n, (dem.get(n) ?? 0) + 1); }
    if ((data ?? []).length < 1000) break;
  }
  return { dau, dem };
}

/** Khách cần gọi tái khám hôm nay: buổi đã làm của dịch vụ có khai "tái khám sau N ngày", đúng N ngày trước hôm nay (lệch ±1 ngày), và khách chưa có lịch hẹn từ hôm nay trở đi. */
export async function canGoiTaiKham(homNay: string, cn: string | null) {
  const db = sb();
  const { data: dv } = await db.from("dich_vu").select("id, tai_kham_sau_ngay").gt("tai_kham_sau_ngay", 0);
  if (!dv?.length) return null;
  const khach = new Set<string>();
  for (const ngays of [...new Set(dv.map((d) => Number(d.tai_kham_sau_ngay)))]) {
    const ids = dv.filter((d) => Number(d.tai_kham_sau_ngay) === ngays).map((d) => d.id);
    let q = db.from("buoi_thuc_hien").select("khach_id").in("dich_vu_id", ids).eq("trang_thai", "da_lam").gte("ngay_lam", congNgay(homNay, -ngays - 1)).lte("ngay_lam", congNgay(homNay, -ngays + 1));
    if (cn) q = q.eq("chi_nhanh_id", cn);
    for (const r of (await q).data ?? []) if (r.khach_id) khach.add(r.khach_id);
  }
  if (khach.size === 0) return 0;
  const { data: daHen } = await db.from("lich_hen").select("khach_id").in("khach_id", [...khach]).gte("bat_dau", dauNgay(homNay)).neq("trang_thai", "huy");
  for (const r of daHen ?? []) khach.delete(r.khach_id);
  return khach.size;
}

/** Các số "cần xử lý" cho 3 khối Sale / MKT / Kho. null = chưa có nguồn. */
export async function canXuLyBoPhan(homNay: string, cn: string | null) {
  const db = sb();
  const bayGio = Date.now();
  const f = <T,>(q: PromiseLike<T>) => q;
  let leadQ = db.from("lead").select("id, thoi_diem_phat_sinh, tao_luc, lien_he_dau_luc, so_lan_lien_he, trang_thai_lien_he, khach_id").is("dong_luc", null).limit(2000);
  if (cn) leadQ = leadQ.eq("chi_nhanh_id", cn);
  let noShowQ = db.from("lich_hen").select("id", { count: "exact", head: true }).eq("trang_thai", "khong_den").gte("bat_dau", dauNgay(congNgay(homNay, -1))).lt("bat_dau", dauNgay(congNgay(homNay, 1)));
  let sapHetQ = db.from("v_the_khach").select("id", { count: "exact", head: true }).eq("tinh_trang", "sap_het");
  let noQ = db.from("hoa_don").select("con_no, ngay_hd").eq("trang_thai", "hoan_thanh").gt("con_no", 0).limit(5000);
  let khoQ = db.from("v_ton_kho").select("san_pham_id", { count: "exact", head: true }).eq("duoi_muc_toi_thieu", true);
  let phieuQ = db.from("phieu_cap").select("id", { count: "exact", head: true }).in("trang_thai", ["cho_cap", "da_cap"]).is("buoi_id", null);
  let kkQ = db.from("phieu_kiem_ke").select("id", { count: "exact", head: true });
  let hanQ = db.from("kho_so_cai").select("id", { count: "exact", head: true }).not("han_dung", "is", null);
  const dxQ = db.from("de_xuat").select("id", { count: "exact", head: true }).in("trang_thai", ["cho_duyet", "dang_duyet"]);
  if (cn) { noShowQ = noShowQ.eq("chi_nhanh_id", cn); sapHetQ = sapHetQ.eq("chi_nhanh_id", cn); noQ = noQ.eq("chi_nhanh_id", cn); khoQ = khoQ.eq("chi_nhanh_id", cn); phieuQ = phieuQ.eq("chi_nhanh_id", cn); kkQ = kkQ.eq("chi_nhanh_id", cn); hanQ = hanQ.eq("chi_nhanh_id", cn); }
  const [{ data: lead }, { count: noShow }, { count: sapHet }, { data: no }, { count: khoThieu }, { count: phieuCho }, { count: soKiemKe }, { count: soCoHan }, { count: dxCho }, { data: nhip }, { data: qcCuoi }] = await Promise.all([
    f(leadQ), f(noShowQ), f(sapHetQ), f(noQ), f(khoQ), f(phieuQ), f(kkQ), f(hanQ), f(dxQ),
    db.from("dong_bo_nhip").select("ten, lan_ok, loi").in("ten", ["meta-ads", "pancake"]),
    db.from("chi_phi_qc_ngay").select("ngay").gt("chi_phi", 0).order("ngay", { ascending: false }).limit(1),
  ]);
  const ls = lead ?? [];
  const leadChuaGoi15 = ls.filter((l) => !l.lien_he_dau_luc && Number(l.so_lan_lien_he ?? 0) === 0 && bayGio - new Date(l.thoi_diem_phat_sinh ?? l.tao_luc).getTime() > 15 * 60_000).length;
  const lead3Lan = ls.filter((l) => Number(l.so_lan_lien_he ?? 0) >= 3 && !l.khach_id).length;
  const noQuaHan30 = (no ?? []).filter((n) => n.ngay_hd && n.ngay_hd < congNgay(homNay, -30));
  const meta = (nhip ?? []).find((n) => n.ten === "meta-ads");
  const metaNgung = !!meta && (!!meta.loi || !meta.lan_ok || bayGio - new Date(meta.lan_ok).getTime() > 36 * 3600_000);
  return {
    sale: { leadChuaGoi15, lead3Lan, noShow: noShow ?? 0, sapHet: sapHet ?? 0, noQuaHan30: noQuaHan30.length, tienNoQuaHan30: noQuaHan30.reduce((s, n) => s + Number(n.con_no), 0), tongNo: (no ?? []).reduce((s, n) => s + Number(n.con_no), 0) },
    mkt: { metaNgung, metaLoi: meta?.loi ?? null, qcNgayCuoi: (qcCuoi ?? [])[0]?.ngay ?? null, leadMo: ls.length },
    kho: { khoThieu: khoThieu ?? 0, phieuCho: phieuCho ?? 0, coKiemKe: (soKiemKe ?? 0) > 0, coHanDung: (soCoHan ?? 0) > 5 },
    chuDuyet: dxCho ?? 0,
  };
}

export type ChoTraLoi = { id: string; ma: string; ten: string | null; phut: number };
export type HoiThoaiNgay = { ngay: string; moi: number; coSdt: number; khachNhan: number };

/** Tin nhắn Fanpage (Pancake → Hộp thư, đồng bộ 15 giây/lượt trên máy chạy nền; web không gọi Pancake).
 *  - Chờ trả lời: tin cuối là của khách, đã chờ quá 10 phút TÍNH TRONG GIỜ LÀM (giờ mở cửa chi nhánh, chưa khai thì 8:00–20:00).
 *  - Theo ngày (14 ngày): hội thoại mới = ngày có tin ĐẦU TIÊN của hội thoại (không dùng inserted_at của Pancake vì Pancake đặt lại khi đăng nhập lại);
 *    có SĐT = hội thoại mới mà khách đã để số; khách nhắn = số hội thoại có tin khách trong ngày.
 *  null = chưa có hội thoại Pancake nào cho chi nhánh này. */
export async function tinNhanPage(homNay: string, cn: string | null) {
  const db = sb();
  const bayGio = Date.now();
  const tu14 = congNgay(homNay, -13);
  let htQ = db.from("hop_thu_hoi_thoai").select("id, ma_ngoai, ten_khach, sdt, tao_luc, tin_cuoi_luc").eq("nguon", "pancake")
    .or(`tao_luc.gte.${dauNgay(tu14)},tin_cuoi_luc.gte.${dauNgay(tu14)}`).limit(3000);
  if (cn) htQ = htQ.eq("chi_nhanh_id", cn);
  const cnQ = cn ? db.from("chi_nhanh").select("gio_lam_viec").eq("id", cn).maybeSingle() : db.from("chi_nhanh").select("gio_lam_viec").eq("ma", "VINH").maybeSingle();
  const [{ data: hts, error }, { data: ch }, { data: nhip }] = await Promise.all([htQ, cnQ, db.from("dong_bo_nhip").select("lan_ok, loi").eq("ten", "pancake-hop-thu").maybeSingle()]);
  if (error || !hts?.length) return null;
  const gl = (ch?.gio_lam_viec ?? {}) as { mo?: string; dong?: string };
  const mo = gioTuChu(gl.mo, GIO_MO_MD), dong = gioTuChu(gl.dong, GIO_DONG_MD);
  // Tin của các hội thoại này (đọc theo trang 1000 dòng).
  const ids = hts.map((h) => h.id);
  const tin: TinPage[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    for (let tr = 0; ; tr++) {
      const { data } = await db.from("hop_thu_tin").select("hoi_thoai_id, huong, tao_luc").in("hoi_thoai_id", ids.slice(i, i + 200)).order("tao_luc").range(tr * 1000, tr * 1000 + 999);
      tin.push(...((data ?? []) as TinPage[]));
      if (!data || data.length < 1000) break;
    }
  }
  const htTheoId = new Map(hts.map((h) => [h.id, h]));
  const cho: ChoTraLoi[] = [];
  for (const [id, moc] of mocChoTraLoi(tin)) {
    if (bayGio - moc > 7 * 86400_000) continue; // khách nhắn quá 7 ngày chưa đáp: coi như hội thoại đã nguội, không báo đỏ
    const phut = phutTrongGioLam(moc, bayGio, mo, dong);
    const h = htTheoId.get(id);
    if (phut > 10 && h) cho.push({ id, ma: h.ma_ngoai, ten: h.ten_khach, phut });
  }
  cho.sort((a, b) => b.phut - a.phut);
  const ngayVN = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(0, 10);
  const dau = new Map<string, number>(), nhanNgay = new Map<string, Set<string>>();
  for (const t of tin) {
    const ms = Date.parse(t.tao_luc);
    if (!dau.has(t.hoi_thoai_id) || ms < dau.get(t.hoi_thoai_id)!) dau.set(t.hoi_thoai_id, ms);
    if (t.huong === "den") { const n = ngayVN(ms); if (!nhanNgay.has(n)) nhanNgay.set(n, new Set()); nhanNgay.get(n)!.add(t.hoi_thoai_id); }
  }
  const ngay: HoiThoaiNgay[] = Array.from({ length: 14 }, (_, i) => ({ ngay: congNgay(tu14, i), moi: 0, coSdt: 0, khachNhan: nhanNgay.get(congNgay(tu14, i))?.size ?? 0 }));
  const theoNgay = new Map(ngay.map((d) => [d.ngay, d]));
  for (const [id, ms] of dau) { const d = theoNgay.get(ngayVN(ms)); if (d) { d.moi++; if (htTheoId.get(id)?.sdt) d.coSdt++; } }
  const dongBoNgung = !nhip?.lan_ok || !!nhip.loi || bayGio - new Date(nhip.lan_ok).getTime() > 30 * 60_000;
  const trongGio = phutTrongGioLam(bayGio - 60_000, bayGio, mo, dong) > 0;
  return { cho, ngay, mo, dong, khaiGio: !!(gl.mo && gl.dong), dongBoNgung, trongGio };
}

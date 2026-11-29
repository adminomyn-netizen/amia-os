import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { congNgay } from "@/lib/dinh-dang";
import { nguoiChot } from "@/lib/cs-hoa-hong";
import { ngayLamViec, tinhNgayQua, tinhTienDo, type TienDo } from "@/lib/kpi-muc-tieu-tinh";
import { tinhChiSoNhanVien, MA_CHI_SO, type BangChiSo, type DongNv } from "@/lib/kpi-nhan-vien-tinh";
import { layGoiKhoang } from "@/lib/goi-data";
import { trungBinhNgay } from "@/lib/jd-checklist-tinh";

export { tinhTienDo, type TienDo };

/**
 * KPI mục tiêu doanh số theo ngày (thay sheet "04. KPI mục tiêu/ngày toàn CN" 2024).
 * Doanh số thực = tiền thu thật theo ngày thu (trừ thẻ tiền), chia cho người chốt theo đúng luật của chính sách hoa hồng (bc_cs_hh_dong + nguoiChot),
 * nên số ở đây trùng số tính hoa hồng. Mục tiêu do Giám đốc chi nhánh lập đầu tháng (bảng muc_tieu_doanh_so). Mọi tháng đều xem được; số ngày làm việc do chị đặt (so_ngay_lam), chưa đặt = số ngày lịch (KHÔNG trừ ngay_le, đó là ngày nghỉ của nhân sự, spa vẫn mở).
 * Phần tính thuần nằm ở kpi-muc-tieu-tinh.ts (có test).
 */

const n = (x: unknown) => Number(x ?? 0) || 0;

export type DongKpi = {
  id: string; ten: string; chucDanh: string; nhom: string | null; pbId: string | null; pb: string;
  mucTieu: number | null; ngay: number[]; tong: number;
  /** Cơ cấu doanh số tháng theo loại dòng hoá đơn: mỹ phẩm (sản phẩm) / dịch vụ / thẻ-gói. */
  my: number; dv: number; the: number;
  /** Hoạt động tháng: lịch hẹn do người đó tạo (trừ huỷ, trừ lịch import SalonHero), số lịch đã hoàn thành, lead được giao, lead thắng. */
  lich: number; den: number; lead: number; chot: number;
};
export type CoCau = { my: number; dv: number; the: number };
export type BangKpi = {
  nam: number; thang: number; cn: { id: string; ten: string };
  ngayThang: string[];      // mọi ngày của tháng, YYYY-MM-DD
  ngayLich: number;         // số ngày lịch của tháng
  ngayLam: number;          // số ngày làm việc cả tháng (so_ngay_lam hoặc số ngày lịch)
  soNgayLamDat: boolean;    // chị đã đặt số ngày làm việc (false = đang dùng ngày lịch)
  ngayQua: number;          // số ngày làm việc đã qua tính cả hôm nay (chia tỉ lệ theo ngày lịch đã qua)
  homNay: string;
  /** Mục tiêu: mucTieuCnRieng = dòng cả chi nhánh (nếu có), soDongMucTieu = số dòng mục tiêu của tháng, choXacNhan = có dòng ghi chú "chờ xác nhận", ghiChu = ghi chú dòng chi nhánh. Chỉ dùng mảng/số/chuỗi thường vì kết quả đi qua unstable_cache (JSON). */
  mucTieuCnRieng: number | null; soDongMucTieu: number; choXacNhan: boolean; ghiChu: string | null;
  toanCn: { mucTieu: number | null; tong: number; ngay: number[]; soDon: number[]; chuaGanNguoi: number; coCau: CoCau };
  phong: { id: string | null; ten: string; mucTieu: number | null; tong: number; ngay: number[]; nguoi: DongKpi[] }[];
  tongMucTieuNguoi: number;
  /** KPI từng nhân viên (mẫu chị Lâm): chỉ số thực đạt của tháng theo id nhân viên, và "Cần đạt" quản lý đã nhập (chỉ số → giá trị; vắng = chưa đặt). Định nghĩa ở kpi-nhan-vien-tinh.ts. */
  chiSoNv: Record<string, BangChiSo>;
  canDatNv: Record<string, Record<string, number>>;
};

type DongRpc = { loai: string; dong_id: string; hoa_don_id: string; khach_id?: string | null; chi_nhanh_id: string; ngay_hd: string; tt: number | string; nguoi: unknown };
type NguoiRpc = { nv: string; vai: string; tl: number | string };

type HoatDong = { lich: number; den: number; lead: number; chot: number };
type HoatDongThang = { theoNguoi: Map<string, HoatDong>; khachDaDen: Map<string, Set<string>> };
/** Đọc hết một truy vấn có thể quá 1.000 dòng. */
export async function docHet<T>(lay: (tu: number, den: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const ra: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await lay(i, i + 999);
    if (error) throw new Error(error.message);
    ra.push(...(data ?? []));
    if (!data || data.length < 1000) return ra;
  }
}
/** Lịch hẹn (theo người tạo) và lead (theo người phụ trách) của cả tháng: mỗi loại một truy vấn, gom theo người. */
async function hoatDongThang(cnId: string, tu: string, cuoi: string): Promise<HoatDongThang> {
  const db = sb();
  const dau = `${tu}T00:00:00+07:00`, het = `${congNgay(cuoi, 1)}T00:00:00+07:00`;
  const [lich, lead] = await Promise.all([
    docHet((a, b) => db.from("lich_hen").select("id, tao_boi, trang_thai, khach_id").eq("chi_nhanh_id", cnId).eq("la_lich_su", false).gte("bat_dau", dau).lt("bat_dau", het).order("id").range(a, b)),
    docHet((a, b) => db.from("lead").select("id, owner_id, ket_qua").or(`chi_nhanh_id.eq.${cnId},chi_nhanh_id.is.null`).not("owner_id", "is", null).gte("thoi_diem_phat_sinh", dau).lt("thoi_diem_phat_sinh", het).order("id").range(a, b)),
  ]);
  const kq = new Map<string, HoatDong>();
  const lay = (id: string) => { let x = kq.get(id); if (!x) { x = { lich: 0, den: 0, lead: 0, chot: 0 }; kq.set(id, x); } return x; };
  const khachDaDen = new Map<string, Set<string>>();
  for (const l of lich) {
    if (!l.tao_boi || l.trang_thai === "huy") continue;
    const x = lay(l.tao_boi); x.lich++;
    if (l.trang_thai === "hoan_thanh") { x.den++; if (l.khach_id) { const k = khachDaDen.get(l.tao_boi) ?? new Set<string>(); k.add(l.khach_id); khachDaDen.set(l.tao_boi, k); } }
  }
  for (const l of lead) { if (!l.owner_id) continue; const x = lay(l.owner_id); x.lead++; if (l.ket_qua === "won") x.chot++; }
  return { theoNguoi: kq, khachDaDen };
}

/** Khách có khoản thu tiền thật trước đầu tháng (khách cũ). Chia lô 500 mã để mỗi lần trả về không chạm trần 1.000 dòng. */
async function khachDaCoThuTruoc(truoc: string, ids: string[]): Promise<Set<string>> {
  const ra = new Set<string>();
  const lo: string[][] = [];
  for (let i = 0; i < ids.length; i += 500) lo.push(ids.slice(i, i + 500));
  for (let i = 0; i < lo.length; i += 4) {
    const kq = await Promise.all(lo.slice(i, i + 4).map((c) => sb().rpc("kpi_khach_da_co_thu", { p_truoc: truoc, p_ids: c })));
    for (const { data, error } of kq) { if (error) throw new Error(error.message); for (const k of (data ?? []) as unknown as string[]) ra.add(k); }
  }
  return ra;
}

export async function dongNgay(ngay: string, cn: string): Promise<DongRpc[]> {
  const { data, error } = await sb().rpc("bc_cs_hh_dong", { p_tu: ngay, p_den: ngay, p_cn: cn });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as DongRpc[];
}
export type { DongRpc };
export const nguoiCua = (r: DongRpc) => nguoiChot(((r.nguoi as NguoiRpc[] | null) ?? []).map((p) => ({ nv: p.nv, vai: p.vai, tl: n(p.tl) })));

async function tinh(nam: number, thang: number, homNay: string, cnId: string): Promise<BangKpi> {
  const db = sb();
  const tu = `${nam}-${String(thang).padStart(2, "0")}-01`;
  const cuoi = congNgay(thang === 12 ? `${nam + 1}-01-01` : `${nam}-${String(thang + 1).padStart(2, "0")}-01`, -1);
  const ngayThang: string[] = [];
  for (let d = tu; d <= cuoi; d = congNgay(d, 1)) ngayThang.push(d);
  const den = homNay < cuoi ? homNay : cuoi;
  const dsNgayTinh = ngayThang.filter((d) => d <= den);

  const [cnKq, mtKq, nvKq, pbKq, hoatDongTh, cdKq, pvKq] = await Promise.all([
    db.from("chi_nhanh").select("id, ten").eq("id", cnId).maybeSingle(),
    db.from("muc_tieu_doanh_so").select("nhan_vien_id, muc_tieu, so_ngay_lam, ghi_chu").eq("chi_nhanh_id", cnId).eq("nam", nam).eq("thang", thang),
    db.from("nhan_vien").select("id, ho_ten, chuc_danh, nhom_hh, phong_ban_id, hoat_dong, chi_nhanh_id").eq("chi_nhanh_id", cnId),
    db.from("phong_ban").select("id, ten, thu_tu").order("thu_tu"),
    hoatDongThang(cnId, tu, cuoi),
    db.from("muc_tieu_chi_so_nv").select("nhan_vien_id, chi_so, gia_tri").eq("chi_nhanh_id", cnId).eq("nam", nam).eq("thang", thang),
    db.rpc("kpi_khach_phuc_vu", { p_tu: tu, p_den: cuoi, p_cn: cnId }),
  ]);
  if (cdKq.error) throw new Error(cdKq.error.message);
  if (pvKq.error) throw new Error(pvKq.error.message);
  const hoatDong = hoatDongTh.theoNguoi;
  const dongMt = mtKq.data ?? [];
  const soNgayLamDat = dongMt.find((x) => !x.nhan_vien_id)?.so_ngay_lam ?? null;
  const ngayLich = ngayThang.length, ngayLam = ngayLamViec(soNgayLamDat, ngayLich);
  const ngayQua = tinhNgayQua(ngayThang.filter((d) => d <= homNay).length, ngayLam, ngayLich);

  // Doanh số theo ngày: mỗi ngày một lần gọi, chạy song song từng đợt 8 ngày.
  const theoNgay = new Map<string, DongRpc[]>();
  for (let i = 0; i < dsNgayTinh.length; i += 8) {
    const dot = dsNgayTinh.slice(i, i + 8);
    const kq = await Promise.all(dot.map((d) => dongNgay(d, cnId)));
    dot.forEach((d, k) => theoNgay.set(d, kq[k]));
  }

  const idx = new Map(ngayThang.map((d, i) => [d, i]));
  const homNv = new Map<string, number[]>();
  const toan = ngayThang.map(() => 0);
  const soDon = ngayThang.map(() => 0);
  const ccNv = new Map<string, CoCau>(), ccToan: CoCau = { my: 0, dv: 0, the: 0 };
  const khoaLoai = (loai: string): keyof CoCau => (loai === "san_pham" ? "my" : loai === "goi_the" ? "the" : "dv");
  let chuaGan = 0;
  const dongNv: DongNv[] = [];
  for (const [d, rows] of theoNgay) {
    const i = idx.get(d)!;
    soDon[i] = new Set(rows.filter((r) => n(r.tt) > 0).map((r) => r.hoa_don_id)).size;
    for (const r of rows) {
      const tt = n(r.tt); toan[i] += tt;
      const kl = khoaLoai(r.loai); ccToan[kl] += tt;
      const ng = nguoiCua(r);
      if (!ng.length) { chuaGan += tt; continue; }
      for (const p of ng) {
        const a = homNv.get(p.nv) ?? ngayThang.map(() => 0);
        a[i] += tt * p.tl / 100; homNv.set(p.nv, a);
        const c = ccNv.get(p.nv) ?? { my: 0, dv: 0, the: 0 }; c[kl] += tt * p.tl / 100; ccNv.set(p.nv, c);
        dongNv.push({ nv: p.nv, khach: r.khach_id ?? null, kl, tien: tt * p.tl / 100 });
      }
    }
  }
  for (const a of homNv.values()) for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i]);

  // KPI từng nhân viên: khách tiếp thêm (phục vụ + lịch đã đến) và khách cũ/mới, rồi gom chỉ số cả chi nhánh một lượt.
  const khachTiepThem = new Map<string, Set<string>>();
  const them = (nv: string, k: string) => { const s2 = khachTiepThem.get(nv) ?? new Set<string>(); s2.add(k); khachTiepThem.set(nv, s2); };
  for (const x of (pvKq.data ?? []) as unknown as { nhan_vien_id: string; khach_ids: string[] | null }[]) for (const k of x.khach_ids ?? []) them(x.nhan_vien_id, k);
  for (const [nv, ks] of hoatDongTh.khachDaDen) for (const k of ks) them(nv, k);
  const moiKhach = new Set<string>(dongNv.flatMap((d) => (d.khach ? [d.khach] : [])));
  for (const ks of khachTiepThem.values()) for (const k of ks) moiKhach.add(k);
  const daCoThuTruoc = await khachDaCoThuTruoc(tu, [...moiKhach]);
  const chiSoNv = tinhChiSoNhanVien({ dong: dongNv, daCoThuTruoc, khachTiepThem, hoatDong: new Map([...hoatDong].map(([id, h]) => [id, { lich: h.lich, lead: h.lead }])) });
  // Chỉ số gọi data (chị Lâm 29/11/2026): Thực đạt = tổng từ đầu tháng đến hôm nay / số ngày làm đã qua (Cần đạt cũng là số MỖI NGÀY). Lỗi đọc số gọi không làm hỏng cả bảng KPI.
  const nhomGoi = new Set(["tu_van", "tri_lieu", "telesale"]);
  const goi = await layGoiKhoang(cnId, (nvKq.data ?? []).filter((x) => x.hoat_dong).map((x) => x.id), tu, den).catch(() => new Map<string, Record<"goi_cuoc" | "goi_lich" | "goi_cskh" | "goi_phut", number>>());
  const trongKhong = (): BangChiSo => Object.fromEntries(MA_CHI_SO.map((m) => [m, null]));
  const gan = (nv: string, t: Record<"goi_cuoc" | "goi_lich" | "goi_cskh" | "goi_phut", number>) => {
    chiSoNv[nv] = { ...(chiSoNv[nv] ?? trongKhong()), goi_cuoc: trungBinhNgay(t.goi_cuoc, ngayQua), goi_lich: trungBinhNgay(t.goi_lich, ngayQua), goi_cskh: trungBinhNgay(t.goi_cskh, ngayQua), goi_phut: trungBinhNgay(t.goi_phut, ngayQua) };
  };
  for (const [nv, t] of goi) gan(nv, t);
  for (const x of nvKq.data ?? []) if (x.hoat_dong && nhomGoi.has(x.nhom_hh ?? "") && !goi.has(x.id)) gan(x.id, { goi_cuoc: 0, goi_lich: 0, goi_cskh: 0, goi_phut: 0 });
  const canDatNv: Record<string, Record<string, number>> = {};
  for (const x of cdKq.data ?? []) if (MA_CHI_SO.includes(x.chi_so)) (canDatNv[x.nhan_vien_id] ??= {})[x.chi_so] = n(x.gia_tri);

  const cc = (id: string): CoCau => { const c = ccNv.get(id); return { my: Math.round(c?.my ?? 0), dv: Math.round(c?.dv ?? 0), the: Math.round(c?.the ?? 0) }; };
  const hd = (id: string): HoatDong => hoatDong.get(id) ?? { lich: 0, den: 0, lead: 0, chot: 0 };

  const mtNv = new Map<string, number>(); let mtCn: number | null = null;
  for (const x of dongMt) { if (x.nhan_vien_id) mtNv.set(x.nhan_vien_id, n(x.muc_tieu)); else mtCn = n(x.muc_tieu); }
  const pb = new Map((pbKq.data ?? []).map((p) => [p.id, p.ten]));
  const thuTuPb = new Map((pbKq.data ?? []).map((p, i) => [p.id, i]));

  const ds: DongKpi[] = [];
  for (const x of nvKq.data ?? []) {
    const ngay = homNv.get(x.id) ?? ngayThang.map(() => 0);
    const tong = ngay.reduce((s, v) => s + v, 0);
    const coMt = mtNv.has(x.id);
    const thuoc = x.hoat_dong && (x.nhom_hh === "tu_van" || x.nhom_hh === "tri_lieu" || x.nhom_hh === "telesale");
    if (!coMt && tong === 0 && !thuoc && !hoatDong.has(x.id) && !chiSoNv[x.id] && !canDatNv[x.id]) continue;
    ds.push({ id: x.id, ten: x.ho_ten.replace(/^MSC[.\-A-Z0-9]*\.\s*/, ""), chucDanh: x.chuc_danh ?? "", nhom: x.nhom_hh, pbId: x.phong_ban_id, pb: x.phong_ban_id ? pb.get(x.phong_ban_id) ?? "Chưa xếp phòng" : "Chưa xếp phòng", mucTieu: coMt ? mtNv.get(x.id)! : null, ngay, tong, ...cc(x.id), ...hd(x.id) });
  }
  // Người có doanh số nhưng không thuộc chi nhánh này (nhân viên chuyển chi nhánh): vẫn hiện để tổng khớp.
  const co = new Set(ds.map((d) => d.id));
  const la = [...new Set([...homNv.keys(), ...hoatDong.keys(), ...Object.keys(chiSoNv), ...Object.keys(canDatNv)])].filter((id) => !co.has(id));
  if (la.length) {
    const { data } = await db.from("nhan_vien").select("id, ho_ten, chuc_danh, nhom_hh, phong_ban_id").in("id", la);
    for (const x of data ?? []) {
      const ngay = homNv.get(x.id) ?? ngayThang.map(() => 0);
      ds.push({ id: x.id, ten: x.ho_ten.replace(/^MSC[.\-A-Z0-9]*\.\s*/, ""), chucDanh: x.chuc_danh ?? "", nhom: x.nhom_hh, pbId: x.phong_ban_id, pb: x.phong_ban_id ? pb.get(x.phong_ban_id) ?? "Chưa xếp phòng" : "Chưa xếp phòng", mucTieu: null, ngay, tong: ngay.reduce((s, v) => s + v, 0), ...cc(x.id), ...hd(x.id) });
    }
  }

  const nhom = new Map<string | null, DongKpi[]>();
  for (const d of ds) nhom.set(d.pbId, [...(nhom.get(d.pbId) ?? []), d]);
  const phong = [...nhom.entries()].map(([id, nguoi]) => {
    nguoi.sort((a, b) => (b.mucTieu ?? 0) - (a.mucTieu ?? 0) || b.tong - a.tong);
    const coMt = nguoi.some((x) => x.mucTieu != null);
    return { id, ten: id ? pb.get(id) ?? "Chưa xếp phòng" : "Chưa xếp phòng", mucTieu: coMt ? nguoi.reduce((s, x) => s + (x.mucTieu ?? 0), 0) : null, tong: nguoi.reduce((s, x) => s + x.tong, 0), ngay: ngayThang.map((_, i) => nguoi.reduce((s, x) => s + x.ngay[i], 0)), nguoi };
  }).sort((a, b) => (id2(a.id, thuTuPb)) - (id2(b.id, thuTuPb)));

  const tongMtNguoi = ds.reduce((s, x) => s + (x.mucTieu ?? 0), 0);
  return {
    nam, thang, cn: { id: cnId, ten: cnKq.data?.ten ?? "" }, ngayThang, ngayLich, ngayLam, soNgayLamDat: soNgayLamDat != null, ngayQua, homNay,
    mucTieuCnRieng: mtCn, soDongMucTieu: dongMt.length, choXacNhan: dongMt.some((x) => /chờ/i.test(x.ghi_chu ?? "")), ghiChu: dongMt.find((x) => !x.nhan_vien_id)?.ghi_chu ?? null,
    toanCn: { mucTieu: mtCn ?? (tongMtNguoi > 0 ? tongMtNguoi : null), tong: Math.round(toan.reduce((s, v) => s + v, 0)), ngay: toan.map(Math.round), soDon, chuaGanNguoi: Math.round(chuaGan), coCau: { my: Math.round(ccToan.my), dv: Math.round(ccToan.dv), the: Math.round(ccToan.the) } },
    phong, tongMucTieuNguoi: tongMtNguoi, chiSoNv, canDatNv,
  };
}
const id2 = (id: string | null, m: Map<string, number>) => (id ? m.get(id) ?? 98 : 99);

/** Giữ 5 phút dùng chung cho mọi người xem. Lưu mục tiêu thì gọi revalidateTag("kpi-muc-tieu"). */
export const layKpiThang = unstable_cache(tinh, ["kpi-muc-tieu-v5"], { revalidate: 300, tags: ["kpi-muc-tieu"] });

export type KhachTrongNgay = { hoaDonId: string; ma: string; khach: string; tien: number; dichVu: string[]; nguoi: string[] };

/** Khách phát sinh doanh thu trong một ngày: gộp theo hoá đơn, kèm dịch vụ và người chốt. */
export async function layKhachTrongNgay(cnId: string, ngay: string): Promise<{ ds: KhachTrongNgay[]; tong: number }> {
  const db = sb();
  const rows = await dongNgay(ngay, cnId);
  if (!rows.length) return { ds: [], tong: 0 };
  const chia = <T,>(a: T[], k = 80) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
  const hdIds = [...new Set(rows.map((r) => r.hoa_don_id))], dongIds = rows.map((r) => r.dong_id);
  const nvIds = [...new Set(rows.flatMap((r) => nguoiCua(r).map((p) => p.nv)))];
  const [hd, dong, nv] = await Promise.all([
    Promise.all(chia(hdIds).map((c) => db.from("hoa_don").select("id, ma, khach_id").in("id", c))),
    Promise.all(chia(dongIds).map((c) => db.from("hoa_don_dong").select("id, ten").in("id", c))),
    nvIds.length ? db.from("nhan_vien").select("id, ho_ten").in("id", nvIds) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
  ]);
  const hdMap = new Map(hd.flatMap((x) => x.data ?? []).map((x) => [x.id, x]));
  const khIds = [...new Set([...hdMap.values()].map((x) => x.khach_id).filter((x): x is string => !!x))];
  const kh = await Promise.all(chia(khIds).map((c) => db.from("khach_hang").select("id, ho_ten").in("id", c)));
  const tenKh = new Map(kh.flatMap((x) => x.data ?? []).map((x) => [x.id, x.ho_ten]));
  const tenDong = new Map(dong.flatMap((x) => x.data ?? []).map((x) => [x.id, x.ten]));
  const tenNv = new Map((nv.data ?? []).map((x) => [x.id, x.ho_ten.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "")]));

  const gom = new Map<string, KhachTrongNgay>();
  for (const r of rows) {
    const h = hdMap.get(r.hoa_don_id);
    const x = gom.get(r.hoa_don_id) ?? { hoaDonId: r.hoa_don_id, ma: h?.ma ?? "", khach: (h?.khach_id && tenKh.get(h.khach_id)) || "Khách lẻ", tien: 0, dichVu: [], nguoi: [] };
    x.tien += n(r.tt);
    const t = tenDong.get(r.dong_id); if (t && !x.dichVu.includes(t)) x.dichVu.push(t);
    for (const p of nguoiCua(r)) { const t2 = tenNv.get(p.nv); if (t2 && !x.nguoi.includes(t2)) x.nguoi.push(t2); }
    gom.set(r.hoa_don_id, x);
  }
  const ds = [...gom.values()].map((x) => ({ ...x, tien: Math.round(x.tien) })).sort((a, b) => b.tien - a.tien);
  return { ds, tong: ds.reduce((s, x) => s + x.tien, 0) };
}

/**
 * KPI từng nhân viên theo mẫu chị Lâm (3 cột: THỰC ĐẠT | % đạt | CẦN ĐẠT, mỗi tháng): phần tính THUẦN, không đụng CSDL, có test.
 *
 * Định nghĩa (ghi cả trên trang):
 *  - Doanh thu: tiền thu thật theo ngày thu, chia cho người chốt đúng luật hoa hồng (bc_cs_hh_dong + nguoiChot). Mỹ phẩm = dòng sản phẩm; Dịch vụ = dòng dịch vụ + thẻ/gói (khớp "Dịch vụ + Thẻ/gói" ở khối cơ cấu).
 *  - Khách MỚI trong tháng = khách chưa có khoản thu tiền thật nào TRƯỚC ngày 1 của tháng (toàn lịch sử, kể cả dữ liệu SalonHero; mọi chi nhánh); CŨ = đã có thu trước đầu tháng. Hoá đơn khách lẻ (không có hồ sơ) chỉ tính vào tổng, không thuộc cũ/mới.
 *  - Lượt tiếp = số KHÁCH khác nhau người đó tiếp trong tháng = khách mua của họ (người chốt) + khách họ phục vụ (người phục vụ trên hoá đơn) + khách lịch hẹn họ tạo đã đến. Luôn ≥ lượt mua.
 *  - Lượt mua MP / DV = số khách khác nhau có doanh thu loại đó (tổng khoản thu > 0). Lượt chuyển đổi (CĐ) = số khách khác nhau có mua bất kỳ loại nào (không cộng đôi khách mua cả hai).
 *  - TLCĐ = lượt CĐ / lượt tiếp (%). GTTB = doanh thu / lượt CĐ.
 *  - Tổng lượt tiếp cận = lead được giao cho người đó, phát sinh trong tháng. Lượt đặt lịch = lịch hẹn người đó tạo trong tháng (trừ huỷ và trừ lịch import SalonHero). TLCĐ 1 = đặt lịch / tiếp cận.
 */

/** "ngay" = số TRUNG BÌNH MỖI NGÀY làm việc (chỉ số gọi data: Cần đạt cũng là số mỗi ngày). */
export type KieuSo = "so" | "tien" | "pct" | "ngay";
export type ChiSo = {
  ma: string; nhan: string; kieu: KieuSo;
  /** Chỉ số suy ra từ chỉ số khác (tỉ lệ, trung bình): khi cộng phòng ban thì tính lại từ tổng, không cộng thẳng. */
  suy?: boolean;
};
export type NhomChiSo = { ma: string; nhan: string; chiSo: ChiSo[] };

const khach = (t: string): ChiSo[] => [
  { ma: `${t}_tiep`, nhan: "Số lượt tiếp", kieu: "so" },
  { ma: `${t}_mua_mp`, nhan: "Số lượt mua mỹ phẩm", kieu: "so" },
  { ma: `${t}_dt_mp`, nhan: "Doanh thu mỹ phẩm", kieu: "tien" },
  { ma: `${t}_mua_dv`, nhan: "Số lượt mua dịch vụ", kieu: "so" },
  { ma: `${t}_dt_dv`, nhan: "Doanh thu dịch vụ", kieu: "tien" },
  { ma: `${t}_dt_tong`, nhan: "Tổng doanh thu", kieu: "tien" },
];

export const NHOM_CHI_SO: NhomChiSo[] = [
  { ma: "lich", nhan: "Chuyển đổi lịch hẹn", chiSo: [
    { ma: "tiep_can", nhan: "Tổng lượt tiếp cận", kieu: "so" }, { ma: "dat_lich", nhan: "Lượt đặt lịch", kieu: "so" }, { ma: "tlcd1", nhan: "TLCĐ 1 (đặt lịch / tiếp cận)", kieu: "pct", suy: true },
  ] },
  /** Chỉ số gọi data (chị Lâm 29/11/2026): Thực đạt = tổng trong tháng / số ngày làm việc đã qua; Cần đạt là số MỖI NGÀY (Tư vấn 50 khách + 7 lịch, Trị liệu 30 + 3 theo checklist 2023; Telesales chưa có số). Nguồn: Chăm sóc khách, Hộp Lead, lịch hẹn + số nhập tay. Xem goi-data.ts. */
  { ma: "goi", nhan: "Gọi data (trung bình mỗi ngày làm việc)", chiSo: [
    { ma: "goi_cuoc", nhan: "Khách liên lạc / ngày", kieu: "ngay" }, { ma: "goi_lich", nhan: "Lịch hẹn mới / ngày", kieu: "ngay" },
    { ma: "goi_cskh", nhan: "Chăm sóc sau dịch vụ / ngày", kieu: "ngay" }, { ma: "goi_phut", nhan: "Phút đàm thoại / ngày (nhập tay)", kieu: "ngay" },
  ] },
  { ma: "cu", nhan: "Khách hàng cũ", chiSo: khach("cu") },
  { ma: "moi", nhan: "Khách hàng mới", chiSo: khach("moi") },
  { ma: "tong", nhan: "Tổng doanh thu", chiSo: [
    { ma: "dt_mp", nhan: "Mỹ phẩm", kieu: "tien" }, { ma: "dt_dv", nhan: "Dịch vụ", kieu: "tien" }, { ma: "dt_tong", nhan: "Tổng cộng", kieu: "tien" },
    { ma: "cd_cu", nhan: "Tổng lượt CĐ khách cũ", kieu: "so" }, { ma: "cd_moi", nhan: "Tổng lượt CĐ khách mới", kieu: "so" },
    { ma: "tlcd_cu", nhan: "TLCĐ khách cũ", kieu: "pct", suy: true }, { ma: "tlcd_moi", nhan: "TLCĐ khách mới", kieu: "pct", suy: true },
    { ma: "gttb_cu", nhan: "GTTB khách cũ", kieu: "tien", suy: true }, { ma: "gttb_moi", nhan: "GTTB khách mới", kieu: "tien", suy: true },
  ] },
];
export const MA_CHI_SO: string[] = NHOM_CHI_SO.flatMap((n) => n.chiSo.map((c) => c.ma));
export const CHI_SO_THEO_MA = new Map(NHOM_CHI_SO.flatMap((n) => n.chiSo.map((c) => [c.ma, c] as const)));

export type BangChiSo = Record<string, number | null>;

const lamTron = (x: number) => Math.round(x);
const tySo = (a: number, b: number, nhan = 1) => (b > 0 ? a / b * nhan : null);

/** Tính lại các chỉ số suy ra (TLCĐ, GTTB) từ chỉ số gốc trong cùng bảng. Mẫu số 0 thì để null (hiện "—"). */
export function suyRaTyLe(b: BangChiSo): BangChiSo {
  const v = (m: string) => b[m] ?? 0;
  const r = { ...b };
  r.tlcd1 = tySo(v("dat_lich"), v("tiep_can"), 100);
  r.tlcd_cu = tySo(v("cd_cu"), v("cu_tiep"), 100);
  r.tlcd_moi = tySo(v("cd_moi"), v("moi_tiep"), 100);
  r.gttb_cu = tySo(v("cu_dt_tong"), v("cd_cu"));
  r.gttb_moi = tySo(v("moi_dt_tong"), v("cd_moi"));
  for (const m of ["tlcd1", "tlcd_cu", "tlcd_moi"]) if (r[m] != null) r[m] = Math.round(r[m]! * 10) / 10;
  for (const m of ["gttb_cu", "gttb_moi"]) if (r[m] != null) r[m] = lamTron(r[m]!);
  return r;
}

/** Một khoản doanh thu đã chia cho người chốt: `tien` = tt × tỉ lệ / 100. kl: my (sản phẩm) / dv (dịch vụ) / the (thẻ-gói). */
export type DongNv = { nv: string; khach: string | null; kl: "my" | "dv" | "the"; tien: number };
export type VaoChiSoNv = {
  dong: DongNv[];
  /** Khách có khoản thu tiền thật TRƯỚC đầu tháng (toàn lịch sử). */
  daCoThuTruoc: ReadonlySet<string>;
  /** Khách người đó tiếp mà không phải khách mua của họ: phục vụ trên hoá đơn + lịch hẹn họ tạo đã đến. */
  khachTiepThem: ReadonlyMap<string, ReadonlySet<string>>;
  /** Lịch hẹn (đã loại huỷ/import) và lead được giao trong tháng, theo người. */
  hoatDong: ReadonlyMap<string, { lich: number; lead: number }>;
};

/** Gom chỉ số của MỌI nhân viên trong một lượt duyệt (không gọi từng người). Kết quả chỉ gồm số/chuỗi thường để đi qua unstable_cache (JSON). */
export function tinhChiSoNhanVien(v: VaoChiSoNv): Record<string, BangChiSo> {
  const tongTheoKhach = new Map<string, { my: number; dv: number }>(); // khoá `${nv}|${khach}`
  const ids = new Set<string>();
  const doanhThu = new Map<string, { my: number; dv: number; cuMy: number; cuDv: number; moiMy: number; moiDv: number }>();
  const lay = (nv: string) => { let x = doanhThu.get(nv); if (!x) { x = { my: 0, dv: 0, cuMy: 0, cuDv: 0, moiMy: 0, moiDv: 0 }; doanhThu.set(nv, x); } return x; };
  for (const d of v.dong) {
    ids.add(d.nv);
    const x = lay(d.nv), la = d.kl === "my" ? "my" : "dv";
    x[la] += d.tien;
    if (d.khach) {
      const cu = v.daCoThuTruoc.has(d.khach);
      x[cu ? (la === "my" ? "cuMy" : "cuDv") : (la === "my" ? "moiMy" : "moiDv")] += d.tien;
      const k = `${d.nv}|${d.khach}`, t = tongTheoKhach.get(k) ?? { my: 0, dv: 0 };
      t[la] += d.tien; tongTheoKhach.set(k, t);
    }
  }
  const nguoiMua = new Map<string, { mp: Set<string>; dv: Set<string>; bat: Set<string> }>();
  for (const [k, t] of tongTheoKhach) {
    const i = k.indexOf("|"), nv = k.slice(0, i), kh = k.slice(i + 1);
    const m = nguoiMua.get(nv) ?? { mp: new Set(), dv: new Set(), bat: new Set() };
    if (t.my > 0) m.mp.add(kh);
    if (t.dv > 0) m.dv.add(kh);
    if (t.my + t.dv > 0) m.bat.add(kh);
    nguoiMua.set(nv, m);
  }
  const moiNguoi = new Set<string>([...ids, ...v.khachTiepThem.keys(), ...v.hoatDong.keys()]);
  const ra: Record<string, BangChiSo> = {};
  for (const nv of moiNguoi) {
    const dt = lay(nv), m = nguoiMua.get(nv) ?? { mp: new Set<string>(), dv: new Set<string>(), bat: new Set<string>() };
    const tiep = new Set<string>([...m.bat, ...(v.khachTiepThem.get(nv) ?? [])]);
    const dem = (s: Iterable<string>, cu: boolean) => { let c = 0; for (const k of s) if (v.daCoThuTruoc.has(k) === cu) c++; return c; };
    const hd = v.hoatDong.get(nv) ?? { lich: 0, lead: 0 };
    const b: BangChiSo = {
      tiep_can: hd.lead, dat_lich: hd.lich,
      cu_tiep: dem(tiep, true), cu_mua_mp: dem(m.mp, true), cu_dt_mp: lamTron(dt.cuMy), cu_mua_dv: dem(m.dv, true), cu_dt_dv: lamTron(dt.cuDv), cu_dt_tong: lamTron(dt.cuMy) + lamTron(dt.cuDv),
      moi_tiep: dem(tiep, false), moi_mua_mp: dem(m.mp, false), moi_dt_mp: lamTron(dt.moiMy), moi_mua_dv: dem(m.dv, false), moi_dt_dv: lamTron(dt.moiDv), moi_dt_tong: lamTron(dt.moiMy) + lamTron(dt.moiDv),
      dt_mp: lamTron(dt.my), dt_dv: lamTron(dt.dv), dt_tong: lamTron(dt.my) + lamTron(dt.dv),
      cd_cu: dem(m.bat, true), cd_moi: dem(m.bat, false),
      goi_cuoc: null, goi_lich: null, goi_cskh: null, goi_phut: null,   // số gọi lấy ở goi-data.ts (cần truy vấn khác), ghép sau ở kpi-muc-tieu.ts
    };
    ra[nv] = suyRaTyLe(b);
  }
  return ra;
}

/** Cộng chỉ số của nhiều người (dòng tổng phòng ban / chi nhánh). Chỉ số gốc cộng thẳng, TLCĐ và GTTB tính lại từ tổng. Một khách do 2 người cùng tiếp được tính cho cả hai (cộng theo người). */
export function gopChiSo(ds: BangChiSo[]): BangChiSo {
  const tong: BangChiSo = {};
  for (const m of MA_CHI_SO) if (!CHI_SO_THEO_MA.get(m)!.suy) tong[m] = ds.reduce((s, b) => s + (b[m] ?? 0), 0);
  return suyRaTyLe(tong);
}

/** % đạt = thực đạt / cần đạt. Chưa đặt Cần đạt (null hoặc ≤ 0) hoặc chưa có số thực thì null (hiện "—"). */
export function phanTramDat(thuc: number | null | undefined, can: number | null | undefined): number | null {
  if (thuc == null || can == null || !(can > 0)) return null;
  return thuc / can;
}

/** Chuỗi hiển thị một chỉ số theo kiểu của nó, số kiểu vi-VN. null = "—". */
export function hienChiSo(c: ChiSo, x: number | null | undefined): string {
  if (x == null) return "—";
  if (c.kieu === "pct") return `${x.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
  if (c.kieu === "ngay") return x.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  return Math.round(x).toLocaleString("vi-VN");
}

/** Đọc ô nhập Cần đạt (vi-VN: 1.000.000 hoặc 12,5): trống = chưa đặt (null); không phải số hoặc âm = lỗi (undefined). */
export function docCanDat(tho: string): number | null | undefined {
  const s = tho.trim().replace(/\s/g, "");
  if (!s) return null;
  const chuan = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
  const x = Number(chuan);
  return Number.isFinite(x) && x >= 0 ? x : undefined;
}

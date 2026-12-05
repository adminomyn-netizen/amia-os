import { congNgay } from "@/lib/dinh-dang";
import { tinhNgayQua, type CanhBao } from "@/lib/kpi-muc-tieu-tinh";

/**
 * Kiểm soát chỉ tiêu doanh số theo NĂM / QUÝ / THÁNG / NGÀY / GIỜ (chị Lâm 29/11/2026): phần tính THUẦN, có test.
 * Báo động chỉ hiện TRONG phần mềm, không gửi Zalo / Lark / SMS / email cho ai.
 *
 * Mức báo động = thực đạt so với TIẾN ĐỘ (lũy kế chỉ tiêu tới thời điểm hiện tại): xanh khi ≥ ngưỡng vàng, vàng khi < ngưỡng vàng, đỏ khi < ngưỡng đỏ.
 * Sửa hằng số bên dưới là đổi được cả hệ thống.
 */
export const NGUONG_BAO_DONG = { vang: 0.9, do: 0.7 } as const;
/** Phần của chỉ tiêu ngày chưa tới mức này (đầu giờ làm việc) thì chưa báo động, tránh đỏ lúc 8h sáng khi chưa ai kịp thu tiền. */
export const NGUONG_BAT_DAU_NGAY = 0.1;
/** Cấp THÁNG: lũy kế tiến độ chưa tới mức này của chỉ tiêu (khoảng 4–5 ngày đầu tháng) thì chưa báo động, vì doanh số thường dồn về sau; không thì ngày mùng 2 cả đội đỏ (chị Lâm 2/12/2026: "nhìn khó nhìn"). */
export const NGUONG_DAU_THANG = 0.15;
/** Công tắc bắt buộc "Đã xem số liệu hôm nay" mỗi ngày (chỉ áp cho người có chỉ tiêu tháng > 0). Đặt false là tắt cả dải lẫn bắt buộc xác nhận. */
export const BAT_XAC_NHAN_NGAY = true;
/** Dưới số hoá đơn này trong 3 tháng gần nhất thì không đủ để chia theo giờ thật: chia đều theo giờ mở cửa. */
export const SO_HD_TOI_THIEU_TRONG_SO = 40;
export const GIO_MO_MAC_DINH = 8, GIO_DONG_MAC_DINH = 20;

export type Muc = "xanh" | "vang" | "do" | "chua";
const THU_TU: Muc[] = ["chua", "xanh", "vang", "do"];
export const NHAN_MUC: Record<Muc, string> = { xanh: "Kịp tiến độ", vang: "Chậm", do: "Báo động đỏ", chua: "Chưa có chỉ tiêu" };

/** Mức báo động của một kỳ: chưa có chỉ tiêu = "chua"; chưa tới tiến độ nào (lũy kế 0) = xanh. */
export function mucBaoDong(thuc: number, luyKe: number, chiTieu: number | null | undefined, nguongBatDau = 0): Muc {
  if (chiTieu == null || !(chiTieu > 0)) return "chua";
  if (!(luyKe > 0)) return "xanh";
  const ty = thuc / luyKe;
  // Đầu kỳ (lũy kế chưa tới ngưỡng bắt đầu): chưa báo ĐỎ, nhưng đang chậm thì vẫn ghi "Chậm", không ghi "Kịp tiến độ" (chị Lâm 5/12/2026: tháng chậm 149 triệu mà vẫn xanh).
  if (luyKe < chiTieu * nguongBatDau) return ty >= NGUONG_BAO_DONG.vang ? "xanh" : "vang";
  return ty >= NGUONG_BAO_DONG.vang ? "xanh" : ty >= NGUONG_BAO_DONG.do ? "vang" : "do";
}
/** Mức xấu nhất trong các mức (đỏ > vàng > xanh > chưa). */
export const mucXauNhat = (...ds: Muc[]): Muc => ds.reduce<Muc>((a, m) => (THU_TU.indexOf(m) > THU_TU.indexOf(a) ? m : a), "chua");

/* ───────── Giờ ───────── */
export type TrongSoGio = { trongSo: number[]; cach: "lich_su" | "deu"; soHd: number };
/**
 * Tỉ trọng doanh thu theo 24 giờ (tổng = 1). `dong` = doanh thu và số hoá đơn theo giờ CHỐT hoá đơn của ~3 tháng gần nhất.
 * Đủ hoá đơn (SO_HD_TOI_THIEU_TRONG_SO) thì chia theo lịch sử; không đủ thì chia đều từ giờ mở đến trước giờ đóng cửa.
 */
export function tinhTrongSoGio(dong: { gio: number; tien: number; so_hd: number }[], gioMo = GIO_MO_MAC_DINH, gioDong = GIO_DONG_MAC_DINH): TrongSoGio {
  const soHd = dong.reduce((s, d) => s + (d.so_hd || 0), 0);
  const tong = dong.reduce((s, d) => s + Math.max(0, d.tien || 0), 0);
  if (soHd >= SO_HD_TOI_THIEU_TRONG_SO && tong > 0) {
    const t = Array.from({ length: 24 }, () => 0);
    for (const d of dong) if (d.gio >= 0 && d.gio < 24) t[d.gio] += Math.max(0, d.tien || 0) / tong;
    return { trongSo: t, cach: "lich_su", soHd };
  }
  const dau = Math.min(23, Math.max(0, gioMo)), cuoi = Math.max(dau + 1, Math.min(24, gioDong));
  const t = Array.from({ length: 24 }, (_, g) => (g >= dau && g < cuoi ? 1 / (cuoi - dau) : 0));
  return { trongSo: t, cach: "deu", soHd };
}
/** Phần của chỉ tiêu ngày đã "đến hạn" tới giờ:phút hiện tại (0..1): các giờ trước + phần giờ đang chạy theo số phút. */
export function luyKeTaiGio(trongSo: number[], gio: number, phut: number): number {
  let s = 0;
  for (let g = 0; g < Math.min(24, Math.max(0, gio)); g++) s += trongSo[g] ?? 0;
  if (gio >= 0 && gio < 24) s += (trongSo[gio] ?? 0) * Math.min(60, Math.max(0, phut)) / 60;
  return Math.min(1, s);
}

export type DongGio = { gio: number; chiTieuGio: number; luyKeChiTieu: number; thucGio: number; luyKeThuc: number; mau: Muc; trangThai: "qua" | "dang" | "chua" };
/** Bảng "hôm nay theo giờ": chỉ tiêu giờ = chỉ tiêu ngày x tỉ trọng giờ; so thực thu lũy kế với lũy kế chỉ tiêu. Chỉ liệt kê giờ có tỉ trọng hoặc có thu. */
export function bangTheoGio(o: { chiTieuNgay: number | null; trongSo: number[]; thucTheoGio: number[]; gioVN: number; phutVN: number }): DongGio[] {
  const ct = o.chiTieuNgay ?? 0;
  const ra: DongGio[] = [];
  let lkCt = 0, lkThuc = 0;
  for (let g = 0; g < 24; g++) {
    const w = o.trongSo[g] ?? 0, thu = o.thucTheoGio[g] ?? 0;
    lkCt += ct * w; lkThuc += thu;
    if (!(w > 0) && !(thu !== 0)) continue;
    const trangThai: DongGio["trangThai"] = g < o.gioVN ? "qua" : g === o.gioVN ? "dang" : "chua";
    let mau: Muc = "chua";
    if (trangThai === "qua") mau = mucBaoDong(lkThuc, lkCt, ct, NGUONG_BAT_DAU_NGAY);
    else if (trangThai === "dang") mau = mucBaoDong(lkThuc, ct * luyKeTaiGio(o.trongSo, o.gioVN, o.phutVN), ct, NGUONG_BAT_DAU_NGAY);
    ra.push({ gio: g, chiTieuGio: ct * w, luyKeChiTieu: lkCt, thucGio: thu, luyKeThuc: lkThuc, mau, trangThai });
  }
  return ra;
}

/* ───────── Kỳ ───────── */
export type Moc = {
  chiTieu: number | null; thuc: number; luyKe: number; pct: number | null; chenh: number;
  /** Số ngày còn lại (không tính hôm nay) để chia "cần mỗi ngày": tháng = ngày làm việc, quý/năm = ngày lịch. */
  conNgay: number; canMoiNgay: number | null; conThieu: number; mau: Muc;
};
export function tinhMoc(o: { chiTieu: number | null; thuc: number; luyKe: number; conNgay: number; nguongBatDau?: number }): Moc {
  const ct = o.chiTieu != null && o.chiTieu > 0 ? o.chiTieu : null;
  const thieu = ct == null ? 0 : Math.max(0, ct - o.thuc);
  return { chiTieu: ct, thuc: o.thuc, luyKe: o.luyKe, pct: ct == null ? null : o.thuc / ct, chenh: o.thuc - o.luyKe, conNgay: o.conNgay,
    canMoiNgay: ct != null && o.conNgay > 0 ? thieu / o.conNgay : null, conThieu: thieu, mau: mucBaoDong(o.thuc, o.luyKe, ct, o.nguongBatDau ?? 0) };
}

export type MucTieuThang = { cn: number | null; nv: Record<string, number> };
export type VaoChiTieu = {
  hom: string; gioVN: number; phutVN: number;
  /** so_ngay_lam của THÁNG HIỆN TẠI (null = đủ ngày lịch). */
  soNgayLam: number | null;
  mtThang: Record<number, MucTieuThang>;
  mtNam: MucTieuThang;
  /** Doanh số từng tháng tới HÔM QUA: [tháng][id nhân viên hoặc "cn" = cả chi nhánh]. */
  dsDenHomQua: Record<number, Record<string, number>>;
  /** Thực thu hôm nay theo giờ và người chốt (nv null = cả chi nhánh). */
  thuHomNay: { gio: number; nv: string | null; tien: number }[];
  trongSo: number[];
  nguoi: { id: string; ten: string; pbId: string | null; pb: string }[];
};
export type KyChiTieu = { ngay: Moc; thang: Moc; quy: Moc; nam: Moc; mau: Muc; thucTheoGio: number[] };
export type KetQuaChiTieu = { cn: KyChiTieu; nguoi: (VaoChiTieu["nguoi"][number] & KyChiTieu)[]; ngayLam: number; ngayQua: number; quy: number; frac: number };

const soNgayThang = (nam: number, thang: number) => new Date(Date.UTC(nam, thang, 0)).getUTCDate();
const soNgayNam = (nam: number) => (nam % 4 === 0 && (nam % 100 !== 0 || nam % 400 === 0) ? 366 : 365);
const tongDs = (v: Record<string, number> | undefined) => Object.values(v ?? {}).reduce((s, x) => s + x, 0);
/** Chỉ tiêu cả chi nhánh của tháng: dòng chi nhánh nếu có, không thì cộng chỉ tiêu từng người (giống bảng KPI tháng). null nếu chưa đặt gì. */
export const mucTieuCnThang = (m: MucTieuThang | undefined): number | null => (m?.cn != null ? m.cn : m && tongDs(m.nv) > 0 ? tongDs(m.nv) : null);

/** Ghép chỉ tiêu 4 kỳ + bảng giờ cho cả chi nhánh và từng người (một lượt, không gọi lại CSDL). */
export function tinhChiTieu(v: VaoChiTieu): KetQuaChiTieu {
  const nam = Number(v.hom.slice(0, 4)), thang = Number(v.hom.slice(5, 7)), ngay = Number(v.hom.slice(8, 10));
  const ngayLich = soNgayThang(nam, thang), ngayLam = Math.min(Math.max(1, Math.round(v.soNgayLam ?? 0) || ngayLich), ngayLich);
  const qua = tinhNgayQua(ngay, ngayLam, ngayLich);   // ngày làm việc đã qua, tính cả hôm nay
  const frac = luyKeTaiGio(v.trongSo, v.gioVN, v.phutVN);
  const quy = Math.ceil(thang / 3), thangQuy = [quy * 3 - 2, quy * 3 - 1, quy * 3];
  const homQuaNamDau = Math.round((Date.UTC(nam, thang - 1, ngay) - Date.UTC(nam, 0, 1)) / 86_400_000);   // số ngày đã qua trong năm, chưa tính hôm nay
  const conQuy = Math.round((Date.UTC(nam, quy * 3, 0) - Date.UTC(nam, thang - 1, ngay)) / 86_400_000);
  const conNam = soNgayNam(nam) - homQuaNamDau - 1;

  const thuGio = new Map<string, number[]>();
  for (const x of v.thuHomNay) {
    const k = x.nv ?? "cn", a = thuGio.get(k) ?? Array.from({ length: 24 }, () => 0);
    if (x.gio >= 0 && x.gio < 24) a[x.gio] += x.tien;
    thuGio.set(k, a);
  }
  const ky = (id: string | null): KyChiTieu => {
    const k = id ?? "cn";
    const mt = (m: number) => (id == null ? mucTieuCnThang(v.mtThang[m]) : v.mtThang[m]?.nv[id] ?? null);
    const thucGio = thuGio.get(k) ?? Array.from({ length: 24 }, () => 0);
    const thucHom = thucGio.reduce((s, x) => s + x, 0);
    const ds = (m: number) => v.dsDenHomQua[m]?.[k] ?? 0;
    // Ngày
    const mtT = mt(thang), ctNgay = mtT != null ? mtT / ngayLam : null;
    const mNgay = tinhMoc({ chiTieu: ctNgay, thuc: thucHom, luyKe: (ctNgay ?? 0) * frac, conNgay: 0, nguongBatDau: NGUONG_BAT_DAU_NGAY });
    // Tháng: tiến độ tính cả hôm nay theo phần ngày đã qua giờ
    const thucThang = ds(thang) + thucHom;
    const luyKeThang = mtT != null ? mtT * Math.min(ngayLam, Math.max(0, qua - 1 + frac)) / ngayLam : 0;
    const mThang = tinhMoc({ chiTieu: mtT, thuc: thucThang, luyKe: luyKeThang, conNgay: Math.max(0, ngayLam - qua), nguongBatDau: NGUONG_DAU_THANG });
    // Quý: tổng 3 tháng
    const mts = thangQuy.map((m) => mt(m));
    const ctQuy = mts.some((x) => x != null) ? mts.reduce<number>((s, x) => s + (x ?? 0), 0) : null;
    const thucQuy = thangQuy.reduce((s, m) => s + ds(m), 0) + thucHom;
    const luyKeQuy = thangQuy.reduce((s, m, i) => s + (m < thang ? mts[i] ?? 0 : m === thang ? luyKeThang : 0), 0);
    const mQuy = tinhMoc({ chiTieu: ctQuy, thuc: thucQuy, luyKe: luyKeQuy, conNgay: conQuy });
    // Năm: chỉ tiêu năm riêng; tiến độ tuyến tính theo ngày lịch
    const ctNam = id == null ? v.mtNam.cn : v.mtNam.nv[id] ?? null;
    const thucNam = Array.from({ length: 12 }, (_, i) => ds(i + 1)).reduce((s, x) => s + x, 0) + thucHom;
    const luyKeNam = ctNam != null ? ctNam * (homQuaNamDau + frac) / soNgayNam(nam) : 0;
    const mNam = tinhMoc({ chiTieu: ctNam, thuc: thucNam, luyKe: luyKeNam, conNgay: conNam });
    return { ngay: mNgay, thang: mThang, quy: mQuy, nam: mNam, mau: mucXauNhat(mNgay.mau, mThang.mau), thucTheoGio: thucGio };
  };
  return { cn: ky(null), nguoi: v.nguoi.map((x) => ({ ...x, ...ky(x.id) })), ngayLam, ngayQua: qua, quy, frac };
}

/* ───────── Cảnh báo cấp năm ───────── */
const tr = (x: number) => `${Math.round(x).toLocaleString("vi-VN")}đ`;
/** Cảnh báo cho khối "Cần kiểm soát" ở màn Năm/Quý: tháng chưa đặt chỉ tiêu, tổng 12 tháng lệch chỉ tiêu năm, tổng người lệch chi nhánh. Chỉ xét các tháng đã/đang diễn ra cho "chưa đặt". */
export function canhBaoNam(o: { hom: string; mtThang: Record<number, MucTieuThang>; mtNam: MucTieuThang; tenNguoi: Record<string, string> }): CanhBao[] {
  const ra: CanhBao[] = [];
  const nam = Number(o.hom.slice(0, 4)), thangNay = Number(o.hom.slice(5, 7));
  const chuaDat = Array.from({ length: thangNay }, (_, i) => i + 1).filter((m) => mucTieuCnThang(o.mtThang[m]) == null);
  if (chuaDat.length) ra.push({ ma: "thang-chua-dat", muc: "loi", chu: `Tháng ${chuaDat.join(", ")}/${nam} chưa đặt chỉ tiêu chi nhánh.`, href: `/bao-cao/kpi?thang=${nam}-${String(chuaDat[chuaDat.length - 1]).padStart(2, "0")}` });
  const cnNam = o.mtNam.cn;
  if (cnNam == null) ra.push({ ma: "nam-chua-dat", muc: "cho", chu: `Chưa đặt chỉ tiêu NĂM ${nam} cho cả chi nhánh.` });
  const thangDaDat = Object.keys(o.mtThang).map(Number).filter((m) => mucTieuCnThang(o.mtThang[m]) != null);
  const tong12 = thangDaDat.reduce((s, m) => s + (mucTieuCnThang(o.mtThang[m]) ?? 0), 0);
  if (cnNam != null && thangDaDat.length > 0 && tong12 !== cnNam) {
    const c = cnNam - tong12;
    ra.push({ ma: "nam-lech-12-thang", muc: "cho", chu: `Tổng chỉ tiêu ${thangDaDat.length} tháng đã đặt (${tr(tong12)}) ${c > 0 ? "thấp" : "cao"} hơn chỉ tiêu năm của chi nhánh (${tr(cnNam)}) đúng ${tr(Math.abs(c))}${thangDaDat.length < 12 ? `; còn ${12 - thangDaDat.length} tháng chưa đặt` : ""}.` });
  }
  const tongNguoiNam = tongDs(o.mtNam.nv);
  if (cnNam != null && tongNguoiNam > 0 && tongNguoiNam !== cnNam) {
    const c = cnNam - tongNguoiNam;
    ra.push({ ma: "nam-lech-nguoi", muc: "cho", chu: `Tổng chỉ tiêu năm từng người (${tr(tongNguoiNam)}) ${c > 0 ? "thấp" : "cao"} hơn chỉ tiêu năm chi nhánh (${tr(cnNam)}) đúng ${tr(Math.abs(c))}.` });
  }
  const lech = Object.keys(o.mtNam.nv).filter((id) => {
    const t = Array.from({ length: 12 }, (_, i) => o.mtThang[i + 1]?.nv[id] ?? 0).reduce((s, x) => s + x, 0);
    return t > 0 && t !== o.mtNam.nv[id];
  }).map((id) => o.tenNguoi[id] ?? "?");
  if (lech.length) ra.push({ ma: "nam-lech-nguoi-12-thang", muc: "cho", chu: `${lech.length} người có chỉ tiêu năm khác tổng chỉ tiêu các tháng đã đặt: ${lech.join(", ")}.` });
  return ra;
}

/* ───────── Xác nhận hằng ngày ───────── */
/** Chuỗi ngày liên tiếp đã bấm "Đã xem", tính ngược từ hôm nay (hôm nay chưa bấm thì tính từ hôm qua, chuỗi chưa bị đứt). */
export function chuoiXacNhan(ngays: Iterable<string>, hom: string): number {
  const co = new Set(ngays);
  let d = co.has(hom) ? hom : congNgay(hom, -1), n = 0;
  while (co.has(d)) { n++; d = congNgay(d, -1); }
  return n;
}

/* ───────── Hiển thị ───────── */
/** Tiền gọn cho dải thông báo: 1,23 tỷ / 12,3 triệu / 450.000đ. */
export function gonTien(x: number): string {
  const a = Math.abs(x), dau = x < 0 ? "-" : "";
  if (a >= 1e9) return `${dau}${(a / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ`;
  if (a >= 1e6) return `${dau}${(a / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu`;
  return `${dau}${Math.round(a).toLocaleString("vi-VN")}đ`;
}
/** Câu cho dải đầu trang: "Hôm nay bạn đạt X/Y, còn cần Z". Chưa có chỉ tiêu ngày thì chỉ nêu số đã đạt. */
export function cauHomNay(ngay: { chiTieu: number | null; thuc: number; conThieu: number }): string {
  if (ngay.chiTieu == null) return `Hôm nay bạn đạt ${gonTien(ngay.thuc)}.`;
  return ngay.conThieu > 0 ? `Hôm nay bạn đạt ${gonTien(ngay.thuc)}/${gonTien(ngay.chiTieu)}, còn cần ${gonTien(ngay.conThieu)}.` : `Hôm nay bạn đạt ${gonTien(ngay.thuc)}/${gonTien(ngay.chiTieu)}, đã đủ chỉ tiêu ngày.`;
}

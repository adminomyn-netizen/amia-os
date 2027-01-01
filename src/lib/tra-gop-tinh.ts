/**
 * Trả góp theo kỳ (0481). Phần THUẦN (không đụng CSDL): chia kỳ khi lập lịch, gom tiến độ từng kỳ thành một dòng mỗi lịch.
 * Không lãi, không phạt (phương án an toàn, chờ Kế toán chốt). Đã trả từng kỳ do hàm tra_gop_tinh tính từ công nợ thật, ở đây chỉ gom lại.
 */
import { congNgay } from "@/lib/dinh-dang";

export const SO_KY_TOI_DA = 36;
/** Kỳ đến hạn trong bao nhiêu ngày tới thì "sắp đến hạn" (trùng p_truoc của tao_nhac_tra_gop và mốc 3 ngày trong tra_gop_tinh). */
export const NHAC_TRUOC_NGAY = 3;

export const KHOANG_CACH: Record<string, string> = { thang: "Hằng tháng", "2tuan": "2 tuần một kỳ", tuan: "Hằng tuần" };

export type TrangThaiKy = "da_tra" | "qua_han" | "den_han" | "sap_den" | "chua_den";
export const TEN_TT_KY: Record<TrangThaiKy, string> = { da_tra: "Đã trả đủ", qua_han: "Quá hạn", den_han: "Đến hạn hôm nay", sap_den: "Sắp đến hạn", chua_den: "Chưa đến hạn" };
export const KIEU_TT_KY: Record<TrangThaiKy, "tot" | "cho" | "loi" | "tram"> = { da_tra: "tot", qua_han: "loi", den_han: "cho", sap_den: "cho", chua_den: "tram" };

/** Cộng n tháng theo lịch; ngày 29–31 mà tháng đích ngắn hơn thì lấy ngày cuối tháng (31/01 + 1 tháng = 28/02 hoặc 29/02). */
export function congThang(d: string, n: number): string {
  const [y, m, ng] = d.split("-").map(Number);
  const t = y * 12 + (m - 1) + n, yy = Math.floor(t / 12), mm = (t % 12) + 1;
  const cuoi = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  return `${yy}-${String(mm).padStart(2, "0")}-${String(Math.min(ng, cuoi)).padStart(2, "0")}`;
}

/** Ngày đến hạn từng kỳ, kỳ 1 = ngayDau. */
export function ngayCacKy(ngayDau: string, soKy: number, cach: string): string[] {
  return Array.from({ length: soKy }, (_, i) => (cach === "tuan" ? congNgay(ngayDau, 7 * i) : cach === "2tuan" ? congNgay(ngayDau, 14 * i) : congThang(ngayDau, i)));
}

/**
 * Chia số nợ thành các kỳ. kyDau > 0 = số tiền kỳ 1 cố định (vd khách trả nhiều hơn kỳ đầu), phần còn lại chia đều các kỳ sau.
 * Chia đều làm tròn xuống bội `tron` (mặc định 1.000 đ), kỳ cuối nhận phần dư nên tổng luôn đúng bằng `tong`. Trả lỗi nếu không chia được.
 */
export function chiaKy(tong: number, soKy: number, kyDau = 0, tron = 1000): { tien: number[] } | { loi: string } {
  if (!Number.isInteger(tong) || tong <= 0) return { loi: "Hoá đơn không còn nợ." };
  if (!Number.isInteger(soKy) || soKy < 1 || soKy > SO_KY_TOI_DA) return { loi: `Số kỳ từ 1 đến ${SO_KY_TOI_DA}.` };
  if (kyDau < 0 || !Number.isInteger(kyDau)) return { loi: "Số tiền kỳ đầu không hợp lệ." };
  if (soKy === 1) return kyDau && kyDau !== tong ? { loi: "Một kỳ thì số tiền kỳ đầu phải bằng đúng số còn nợ." } : { tien: [tong] };
  if (kyDau >= tong) return { loi: "Số tiền kỳ đầu phải nhỏ hơn số còn nợ (còn các kỳ sau)." };
  const dau = kyDau > 0 ? [kyDau] : [];
  const conLai = tong - kyDau, soChia = soKy - dau.length;
  const deu = Math.floor(conLai / soChia / tron) * tron;
  const tien = [...dau, ...Array.from({ length: soChia }, () => deu)];
  tien[tien.length - 1] = tong - tien.slice(0, -1).reduce((s, x) => s + x, 0);
  if (tien.some((x) => x <= 0)) return { loi: "Số nợ quá nhỏ để chia ngần ấy kỳ. Giảm số kỳ." };
  return { tien };
}

/** Một dòng của hàm tra_gop_tinh (một kỳ của một lịch đang hiệu lực). */
export type DongKy = {
  lich_id: string; hoa_don_id: string; ma: string; khach_id: string; chi_nhanh_id: string; ngay_hd: string; so_ky: number; tao_luc: string;
  no_lap: number; thu_them: number; xoa_them: number; no_nay: number; lech: boolean;
  ky: number; den_han: string; so_tien: number; da_tra: number; con_lai: number; trang_thai: TrangThaiKy;
};

/** Một lịch (một hoá đơn) đã gom: kỳ tới phải trả, quá hạn, tổng đã trả / còn lại. */
export type TomTatLich = {
  lich_id: string; hoa_don_id: string; ma: string; khach_id: string; chi_nhanh_id: string; ngay_hd: string; tao_luc: string;
  so_ky: number; ky_xong: number; no_lap: number; da_tra: number; con_lai: number; no_nay: number; thu_them: number; xoa_them: number; lech: boolean;
  ky_toi: DongKy | null; so_ky_qua_han: number; tien_qua_han: number; ky: DongKy[];
};

const so = (x: unknown) => Number(x ?? 0);

export function chuanDongKy(r: Record<string, unknown>): DongKy {
  return { ...(r as unknown as DongKy), so_ky: so(r.so_ky), no_lap: so(r.no_lap), thu_them: so(r.thu_them), xoa_them: so(r.xoa_them), no_nay: so(r.no_nay), ky: so(r.ky), so_tien: so(r.so_tien), da_tra: so(r.da_tra), con_lai: so(r.con_lai) };
}

/** Gom các kỳ thành một dòng mỗi lịch. Xếp: quá hạn trước (nhiều tiền trước), rồi kỳ tới gần nhất. */
export function gomLich(ds: DongKy[]): TomTatLich[] {
  const theo = new Map<string, DongKy[]>();
  for (const d of ds) theo.set(d.lich_id, [...(theo.get(d.lich_id) ?? []), d]);
  const ra: TomTatLich[] = [];
  for (const ky of theo.values()) {
    ky.sort((a, b) => a.ky - b.ky);
    const f = ky[0], mo = ky.filter((k) => k.con_lai > 0), qua = mo.filter((k) => k.trang_thai === "qua_han");
    ra.push({
      lich_id: f.lich_id, hoa_don_id: f.hoa_don_id, ma: f.ma, khach_id: f.khach_id, chi_nhanh_id: f.chi_nhanh_id, ngay_hd: f.ngay_hd, tao_luc: f.tao_luc,
      so_ky: f.so_ky, ky_xong: ky.length - mo.length, no_lap: f.no_lap, da_tra: ky.reduce((s, k) => s + k.da_tra, 0), con_lai: mo.reduce((s, k) => s + k.con_lai, 0),
      no_nay: f.no_nay, thu_them: f.thu_them, xoa_them: f.xoa_them, lech: f.lech,
      ky_toi: mo[0] ?? null, so_ky_qua_han: qua.length, tien_qua_han: qua.reduce((s, k) => s + k.con_lai, 0), ky,
    });
  }
  return ra.sort((a, b) => b.tien_qua_han - a.tien_qua_han || (a.ky_toi?.den_han ?? "9999").localeCompare(b.ky_toi?.den_han ?? "9999"));
}

/** Tiền còn phải trả tới hết ngày `den` (kỳ đến hạn ≤ den, còn lại > 0). */
export const tienDenHan = (l: TomTatLich, den: string) => l.ky.filter((k) => k.con_lai > 0 && k.den_han <= den).reduce((s, k) => s + k.con_lai, 0);

/** Nhãn chuông nhắc trả góp (đọc bảng nhac_tra_gop_ngay). */
export const loiNhacTraGop = (soKy: number, soQuaHan: number, tong: string, caNhanh: boolean) =>
  `${soKy} kỳ trả góp ${caNhanh ? "của chi nhánh" : "khách bạn phụ trách"} đến hạn trong ${NHAC_TRUOC_NGAY} ngày tới${soQuaHan ? ` (${soQuaHan} kỳ đã quá hạn)` : ""}, còn ${tong} cần thu`;

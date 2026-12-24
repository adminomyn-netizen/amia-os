// Dải đỏ "buổi đang làm quá giờ chưa bấm Đã làm xong" cho quản lý chi nhánh + thu ngân (so sánh Seoul Spa 24/12/2026, mục 1).
// Hàm thuần (không gọi DB) để kiểm thử; phần đọc DB ở lib/buoi-qua-gio.ts. Chuông "buoidl" 2 giờ của chính chuyên viên (lib/canh-bao.ts) GIỮ NGUYÊN.
import type { VaiTro } from "@/lib/quyen";

/** Khoá cau_hinh lưu ngưỡng (số giờ). Chưa có dòng thì dùng mặc định; dòng được tạo khi Chủ / Kỹ thuật bấm Lưu ở Cài đặt › Các thiết lập khác. */
export const KHOA_NGUONG_QUA_GIO = "cho_lam.qua_gio_canh_bao";
export const NGUONG_QUA_GIO_MAC_DINH = 3;
export const NGUONG_QUA_GIO_TOI_DA = 24;
/** Lượt chuyển trước mốc này đã trừ buổi trên SalonHero (cùng mốc chuông buoidl): không nhắc bấm xong, tránh trừ đôi. */
export const MOC_BUOI_SALONHERO = "2026-11-16T17:00:00Z";

/** Đọc ngưỡng từ chuỗi cau_hinh: số nguyên 1..24 giờ, sai / trống thì 3 giờ. */
export function docNguongQuaGio(v: string | null | undefined): number {
  const s = (v ?? "").trim();
  if (!/^\d+$/.test(s)) return NGUONG_QUA_GIO_MAC_DINH;
  const n = Number(s);
  return n >= 1 && n <= NGUONG_QUA_GIO_TOI_DA ? n : NGUONG_QUA_GIO_MAC_DINH;
}

/** Lỗi tiếng Việt khi lưu ngưỡng, hoặc chuỗi rỗng. */
export function loiNguongQuaGio(n: number): string {
  return Number.isInteger(n) && n >= 1 && n <= NGUONG_QUA_GIO_TOI_DA ? "" : `Ngưỡng là số giờ nguyên từ 1 đến ${NGUONG_QUA_GIO_TOI_DA}.`;
}

/** Ai thấy dải đỏ cả chi nhánh: Quản lý / Leader, Thu ngân, Lễ tân (kiêm thu ngân), Chủ, Kỹ thuật.
 *  Chuyên viên trị liệu / bác sĩ đã có chuông buoidl riêng; tư vấn, kế toán, marketing… không cần. */
export const VAI_XEM_QUA_GIO: readonly VaiTro[] = ["chu", "ky_thuat", "quan_ly", "thu_ngan", "le_tan"];
export const xemDaiQuaGio = (nd: { vaiTro: VaiTro } | null | undefined) => !!nd && VAI_XEM_QUA_GIO.includes(nd.vaiTro);

/** Mốc thời gian: buổi bắt đầu TRƯỚC mốc này là quá ngưỡng. */
export const mocQuaGio = (nguongGio: number, bayGio: Date = new Date()) => new Date(bayGio.getTime() - nguongGio * 3_600_000).toISOString();

export type DongQuaGio = { id: string; batDauLuc: string; phutQua: number };
/** Lọc lượt "dang_lam" đã bắt đầu quá ngưỡng, kèm số phút đã làm (tính từ lúc bắt đầu); lâu nhất lên đầu. Bỏ lượt chuyển trước mốc SalonHero. */
export function locBuoiQuaGio<T extends { id: string; trang_thai: string; bat_dau_luc: string | null; chuyen_luc: string }>(rows: readonly T[], nguongGio: number, bayGio: Date = new Date()): (T & DongQuaGio)[] {
  const now = bayGio.getTime(), moc = Date.parse(MOC_BUOI_SALONHERO);
  return rows
    .filter((r) => r.trang_thai === "dang_lam" && r.bat_dau_luc && Date.parse(r.chuyen_luc) >= moc)
    .map((r) => ({ ...r, batDauLuc: r.bat_dau_luc!, phutQua: Math.floor((now - Date.parse(r.bat_dau_luc!)) / 60_000) }))
    .filter((r) => Number.isFinite(r.phutQua) && r.phutQua >= nguongGio * 60)
    .sort((a, b) => b.phutQua - a.phutQua);
}

/** "3 giờ 05 phút", "1 ngày 2 giờ". */
export function nhanThoiLuong(phut: number): string {
  const p = Math.max(0, Math.floor(phut));
  const ngay = Math.floor(p / 1440), gio = Math.floor((p % 1440) / 60), le = p % 60;
  if (ngay > 0) return `${ngay} ngày${gio ? ` ${gio} giờ` : ""}`;
  if (gio > 0) return `${gio} giờ${le ? ` ${String(le).padStart(2, "0")} phút` : ""}`;
  return `${le} phút`;
}

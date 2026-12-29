// Phần tính thuần (không gọi DB) của màn "Cần xuất hoá đơn": nhận diện TCB/VCB theo danh mục tài khoản, trạng thái phiếu, lọc, chuông.
// Dùng được cả ở máy chủ lẫn trong kiểm thử.

/** Tên ngân hàng ĐÚNG như danh mục tài khoản quỹ (tai_khoan_ngan_hang.ngan_hang) → nhãn ngắn. Chỉ hai ngân hàng này cần xuất hoá đơn (Kế toán 29/12/2026); OCB, tiền mặt, thẻ tiền không lấy. */
export const NGAN_HANG_XUAT_HD: Record<string, "TCB" | "VCB"> = { "Ngân hàng Techcombank": "TCB", "Ngân hàng Vietcombank": "VCB" };
export const TEN_NGAN_HANG_XUAT_HD = Object.keys(NGAN_HANG_XUAT_HD);

/** Ngày bắt đầu nhắc trên chuông (ngày màn này lên web): phiếu cũ hơn không nhắc, vẫn xem được trên màn. */
export const NGAY_BAT_DAU_NHAC = "2026-12-29";
/** Sau giờ này (giờ Việt Nam) chuông nhắc cả phiếu của hôm nay; trước giờ này chỉ nhắc phiếu các ngày trước. */
export const GIO_NHAC_CUOI_NGAY = 17;

export type TrangThaiXuat = "chua" | "da" | "huy";
export const LOC_TRANG_THAI = [
  { ma: "tat_ca", nhan: "Tất cả" }, { ma: "chua", nhan: "Chưa xuất" }, { ma: "da", nhan: "Đã xuất" }, { ma: "huy", nhan: "Đã đảo / huỷ" },
] as const;
export type LocTrangThai = (typeof LOC_TRANG_THAI)[number]["ma"];
export const docLocTrangThai = (s: string | undefined): LocTrangThai => (LOC_TRANG_THAI.some((x) => x.ma === s) ? (s as LocTrangThai) : "tat_ca");

/** Trạng thái một phiếu: bị đảo hoặc hoá đơn đã huỷ → "huy" (không tính tổng); có bản ghi đã xuất → "da"; còn lại "chua". */
export function trangThaiPhieu(p: { biDao: boolean; hoaDonHuy: boolean; daXuat: boolean }): TrangThaiXuat {
  if (p.biDao || p.hoaDonHuy) return "huy";
  return p.daXuat ? "da" : "chua";
}

export const khopLoc = (tt: TrangThaiXuat, loc: LocTrangThai) => loc === "tat_ca" || tt === loc;

/** Khoảng ngày chuông cần đếm: từ ngày bắt đầu nhắc đến hôm qua, hoặc đến hôm nay nếu đã qua giờ nhắc cuối ngày. Trả null nếu chưa có ngày nào cần nhắc. */
export function khoangNhac(homNay: string, gio: number, homQua: string): { tu: string; den: string } | null {
  const den = gio >= GIO_NHAC_CUOI_NGAY ? homNay : homQua;
  return den < NGAY_BAT_DAU_NHAC ? null : { tu: NGAY_BAT_DAU_NHAC, den };
}

/** Ngày hợp lệ YYYY-MM-DD, không thì dùng mặc định. */
export const docNgay = (s: string | undefined, macDinh: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : macDinh);

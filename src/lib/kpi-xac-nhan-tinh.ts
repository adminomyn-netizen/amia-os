/**
 * Xác nhận chỉ tiêu tháng (mục III email "Mục tiêu và phân bổ chỉ tiêu 11/2026" của P. HCNS, chị Lâm 29/11/2026): mỗi người có chỉ tiêu tháng bấm "Xác nhận đã nhận & cam kết tiến độ".
 * Phần THUẦN, có test. Dấu xác nhận lưu kèm số chỉ tiêu lúc xác nhận: chỉ tiêu bị sửa sau đó (số khác) thì dấu mất hiệu lực, cần xác nhận lại.
 */
/** Hạn xác nhận mặc định hiển thị: ngày 2 hằng tháng (chỉ để nhắc trong phần mềm, không chặn ai). */
export const HAN_XAC_NHAN_NGAY = 2;

export type TrangThaiXn = "da" | "chua" | "can_lai";
export type DaLuuXn = { mucTieu: number; luc: string } | null;

/** Chưa có dấu = "chua"; có dấu mà chỉ tiêu hiện tại khác số lúc xác nhận = "can_lai" (đã sửa sau khi xác nhận); còn lại "da". */
export function trangThaiXacNhan(mucTieuHienTai: number, daLuu: DaLuuXn): TrangThaiXn {
  if (!daLuu) return "chua";
  return Math.round(daLuu.mucTieu) === Math.round(mucTieuHienTai) ? "da" : "can_lai";
}
/** Ngày hạn của tháng, dạng YYYY-MM-DD (ngày HAN_XAC_NHAN_NGAY của chính tháng đó). */
export const hanXacNhan = (nam: number, thang: number) => `${nam}-${String(thang).padStart(2, "0")}-${String(HAN_XAC_NHAN_NGAY).padStart(2, "0")}`;
/** Quá hạn khi hôm nay đã qua ngày hạn của tháng (tháng tương lai chưa tới hạn). */
export const quaHanXacNhan = (nam: number, thang: number, hom: string, tt: TrangThaiXn) => tt !== "da" && hom > hanXacNhan(nam, thang);

export const NHAN_XAC_NHAN: Record<TrangThaiXn, string> = { da: "Đã xác nhận", chua: "Chưa xác nhận", can_lai: "Chỉ tiêu đã đổi, cần xác nhận lại" };

export type DongXn = { nvId: string; mucTieu: number; trangThai: TrangThaiXn };
export function demXacNhan(ds: readonly Pick<DongXn, "trangThai">[]): { tong: number; da: number; chua: number; canLai: number } {
  const da = ds.filter((x) => x.trangThai === "da").length, canLai = ds.filter((x) => x.trangThai === "can_lai").length;
  return { tong: ds.length, da, chua: ds.length - da - canLai, canLai };
}

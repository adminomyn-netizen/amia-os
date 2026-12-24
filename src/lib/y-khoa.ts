import { boDau } from "@/lib/dinh-dang";

/** Cảnh báo y khoa của khách (rà soát 24/12/2026, việc 5): đọc từ hồ sơ sức khoẻ khach_suc_khoe (0368) và cờ dich_vu.chong_chi_dinh_thai (0369).
 *  Thuần (không gọi DB) để dùng chung ở Thu ngân, màn Chờ làm và máy chủ. KHÔNG tự đoán dịch vụ nào chống chỉ định: chỉ theo cờ trên danh mục dịch vụ. */
export type SucKhoeKhach = { thai_ky: string | null; di_ung: string | null } | null | undefined;
export type ThaiKy = "mang_thai" | "cho_con_bu";
export const NHAN_THAI: Record<ThaiKy, string> = { mang_thai: "mang thai", cho_con_bu: "cho con bú" };

export const thaiKyCua = (sk: SucKhoeKhach): ThaiKy | null => (sk?.thai_ky === "mang_thai" || sk?.thai_ky === "cho_con_bu" ? sk.thai_ky : null);

/** Ô dị ứng có ghi thật (không tính trống, "Không", "Không có", "Chưa", "-"). */
export function coDiUng(sk: SucKhoeKhach): boolean {
  const v = boDau(String(sk?.di_ung ?? "")).toLowerCase().replace(/[.\s]+/g, " ").trim();
  return !!v && !["khong", "khong co", "chua", "chua co", "khong di ung", "-", "k", "ko"].includes(v);
}

export type CanhBaoYKhoa = { /** Các dòng cảnh báo hiển thị (đỏ). */ dong: string[]; /** Có cảnh báo nào không. */ co: boolean };
/** Dòng cảnh báo cho một khách. `xemChiTiet` = người xem có "hoso.xem": thấy nguyên văn dị ứng; người khác chỉ thấy "có ghi chú dị ứng" (dữ liệu nhạy cảm, 0368).
 *  `dvChongChiDinh` = tên các dịch vụ của lượt / đơn có cờ chống chỉ định thai kỳ. */
export function canhBaoYKhoa(sk: SucKhoeKhach, o: { xemChiTiet: boolean; dvChongChiDinh?: string[] }): CanhBaoYKhoa {
  const dong: string[] = [];
  const thai = thaiKyCua(sk);
  if (thai) {
    const cc = [...new Set(o.dvChongChiDinh ?? [])];
    dong.push(cc.length ? `Khách đang ${NHAN_THAI[thai].toUpperCase()}: dịch vụ chống chỉ định ${cc.join(", ")}. Hỏi bác sĩ / quản lý trước khi làm.` : `Khách đang ${NHAN_THAI[thai].toUpperCase()}. Kiểm tra chống chỉ định trước khi làm.`);
  }
  if (coDiUng(sk)) dong.push(o.xemChiTiet ? `Dị ứng: ${String(sk!.di_ung).trim()}` : "Khách có ghi chú dị ứng: xem hồ sơ sức khoẻ trước khi làm.");
  return { dong, co: dong.length > 0 };
}

/** Quyết định chống chỉ định thai kỳ lúc chốt đơn / Bắt đầu làm.
 *  - Không thai kỳ hoặc không có dịch vụ có cờ: cho qua.
 *  - Công tắc suc_khoe.chan_thai_ky tắt (`chan` = false, mặc định theo đặc tả CRM 02/12/2026): chỉ cảnh báo, cho qua.
 *  - Công tắc bật: người thường bị chặn; Quản lý / Chủ (duocBoQuaChan) qua được khi ghi lý do (≥ 5 ký tự), máy chủ ghi nhật ký. */
export function quyetThaiKy(p: { sk: SucKhoeKhach; dvChongChiDinh: string[]; chan: boolean; boQua: boolean; lyDo?: string | null }):
  { ok: true; ghiNhatKy: boolean } | { ok: false; loi: string; canLyDo: boolean } {
  const thai = thaiKyCua(p.sk);
  const cc = [...new Set(p.dvChongChiDinh)];
  if (!thai || !cc.length || !p.chan) return { ok: true, ghiNhatKy: false };
  const goc = `Khách đang ${NHAN_THAI[thai]}, dịch vụ chống chỉ định: ${cc.join(", ")}.`;
  if (!p.boQua) return { ok: false, loi: `${goc} Hỏi bác sĩ / quản lý.`, canLyDo: false };
  if ((p.lyDo ?? "").trim().length < 5) return { ok: false, loi: `${goc} Quản lý / Chủ muốn vẫn làm thì ghi lý do bỏ qua (ít nhất 5 ký tự).`, canLyDo: true };
  return { ok: true, ghiNhatKy: true };
}

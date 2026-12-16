import "server-only";
import { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { docQuyDinh } from "@/lib/quy-dinh";
import { canhBaoThuThemNhieu, type CanhBaoThuThem } from "@/lib/cong-no-canh-bao";

/** Quyền thấy cảnh báo (có số tiền nợ): phía thu ngân / tiền (no.thu). Kỹ thuật viên, tư vấn không có quyền này nên không thấy. */
export const thayCanhBaoThuNgan = (nd: CoQuyen | null | undefined) => coQuyen(nd, "no.thu");

/** Công tắc cong_no.canh_bao_thu_ngan (mặc định 0 = tắt). Màn hình đọc để quyết định có truyền hàm cảnh báo xuống hay không. */
export async function canhBaoThuNganDangBat(nd: CoQuyen | null | undefined): Promise<boolean> {
  return thayCanhBaoThuNgan(nd) && (await docQuyDinh()).canhBaoThuNgan;
}

/** Cảnh báo thu ngân cho người đang đăng nhập. Công tắc tắt hoặc không có quyền: trả rỗng, KHÔNG gọi RPC. Lỗi (vd. chưa chạy 0400) chỉ ghi log, không làm hỏng màn hình. */
export async function canhBaoChoNguoiDung(nd: CoQuyen | null | undefined, khachIds: string[]): Promise<Map<string, CanhBaoThuThem>> {
  if (!khachIds.length || !(await canhBaoThuNganDangBat(nd))) return new Map();
  try { return await canhBaoThuThemNhieu(sb(), khachIds); }
  catch (e) { console.error("canh bao thu ngan:", e instanceof Error ? e.message : e); return new Map(); }
}

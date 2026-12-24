// Chặn xem / sửa CHÉO CHI NHÁNH (luật 29/10/2026: người gắn chi nhánh chỉ làm với khách, hoá đơn, khiếu nại của chi nhánh mình).
// Rà soát 24/12/2026 (việc 9): nhiều Server Action ở khach-hang, hoa-don, khieu-nai chỉ kiểm quyền, không kiểm chi nhánh → gọi thẳng bằng id là đụng được chi nhánh khác.
// Phần thuần (không import CSDL) để test được; hàm đọc nhận `db` truyền vào.

/** Người không gắn chi nhánh (chiNhanhId rỗng) = làm mọi chi nhánh. Người gắn chi nhánh chỉ khớp bản ghi CÙNG chi nhánh (bản ghi không có chi nhánh cũng không khớp). */
export const cungChiNhanh = (cnNguoi: string | null | undefined, cnBanGhi: string | null | undefined) => !cnNguoi || cnNguoi === cnBanGhi;

/** Như cungChiNhanh nhưng bản ghi CHƯA gắn chi nhánh thì ai cũng xem được (khiếu nại / ca biến chứng của khách chưa có chi nhánh — giống màn /khieu-nai/[id]). */
export const cungChiNhanhHoacChung = (cnNguoi: string | null | undefined, cnBanGhi: string | null | undefined) => !cnBanGhi || cungChiNhanh(cnNguoi, cnBanGhi);

export const KHONG_THAY_KHACH = "Không tìm thấy khách.";

import type { sb } from "@/lib/db";
type Db = ReturnType<typeof sb>;

/** Khách này thuộc chi nhánh người dùng không. Không gắn chi nhánh thì luôn đúng (không đọc CSDL). Khách không có → sai. */
export async function khachCuaChiNhanh(db: Db, nd: { chiNhanhId?: string | null }, khachId: string | null | undefined): Promise<boolean> {
  if (!nd.chiNhanhId) return true;
  if (!khachId) return false;
  const { data } = await db.from("khach_hang").select("chi_nhanh_id").eq("id", khachId).maybeSingle();
  return !!data && cungChiNhanh(nd.chiNhanhId, data.chi_nhanh_id);
}

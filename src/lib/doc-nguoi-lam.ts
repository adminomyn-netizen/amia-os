import { sb } from "@/lib/db";
import type { DongNguoiLam } from "@/lib/nguoi-lam";

/** Đọc người làm của nhiều buổi, chia lô để địa chỉ truy vấn không quá dài (hồ sơ khách có thể tới 1000 buổi).
 *  Lỗi đọc thì ghi log và trả phần đọc được: nơi gọi vẫn hiện người chính. */
export async function docNguoiLam(idBuoi: string[]): Promise<DongNguoiLam[]> {
  const lo: string[][] = [];
  for (let i = 0; i < idBuoi.length; i += 100) lo.push(idBuoi.slice(i, i + 100));
  const kq = await Promise.all(lo.map((ids) => sb().from("buoi_nhan_vien").select("buoi_id, nhan_vien_id, thu_tu").eq("vai", "thuc_hien").in("buoi_id", ids)));
  return kq.flatMap((r) => { if (r.error) console.error("[nguoi-lam]", r.error.code, r.error.message); return r.data ?? []; });
}

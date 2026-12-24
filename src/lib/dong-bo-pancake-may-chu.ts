import "server-only";
import { sb } from "@/lib/db";
import type { NhipDongBo } from "@/lib/dong-bo-pancake";

/** Mốc đồng bộ Pancake (dong_bo_nhip) + tin Messenger mới nhất đã về (chỉ để tham khảo khi chưa có mốc). Lỗi đọc → rỗng, không chặn trang. */
export async function docNhipDongBo(): Promise<{ ds: NhipDongBo[]; tinCuoi: string | null }> {
  const db = sb();
  const [{ data: ds }, { data: tin }] = await Promise.all([
    db.from("dong_bo_nhip").select("ten, lan_chay, lan_ok, loi").like("ten", "pancake-%"),
    db.from("hop_thu_hoi_thoai").select("tin_cuoi_luc").eq("nguon", "pancake").not("tin_cuoi_luc", "is", null).order("tin_cuoi_luc", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return { ds: (ds ?? []) as NhipDongBo[], tinCuoi: tin?.tin_cuoi_luc ?? null };
}

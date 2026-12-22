"use server";

import { revalidatePath } from "next/cache";
import { kiemNoiBo, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";

/** Một người chúc mừng một thành tích (bấm lại không ghi đôi). */
export async function chucMung(thanhTichId: string): Promise<{ ok?: true; loi?: string }> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const { error } = await sb().from("chuc_mung").upsert({ thanh_tich_id: thanhTichId, nhan_vien_id: nd.nhanVienId }, { onConflict: "thanh_tich_id,nhan_vien_id", ignoreDuplicates: true });
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath("/vinh-danh");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { layNguoiDungHienTai } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";

/** Bấm "Đã xem" số liệu hôm nay: mỗi người một dòng mỗi ngày (giờ Việt Nam). Bấm lại không đổi gì. Không chặn thao tác nào khác. */
export async function xacNhanDaXem(): Promise<{ ok?: true; loi?: string }> {
  const nd = await layNguoiDungHienTai();
  if (!nd) return { loi: "Chưa đăng nhập." };
  const { error } = await sb().from("kpi_xac_nhan_ngay").upsert({ nhan_vien_id: nd.nhanVienId, ngay: homNayHCM() }, { onConflict: "nhan_vien_id,ngay", ignoreDuplicates: true });
  if (error) return { loi: "Chưa lưu được, thử lại sau." };
  revalidatePath("/so-lieu-cua-toi");
  return { ok: true };
}

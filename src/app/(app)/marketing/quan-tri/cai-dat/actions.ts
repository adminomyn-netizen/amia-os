"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { ngayGioVN } from "@/lib/dinh-dang";
import { KHOA_NGUONG_CHU_DUYET, laQuanTriPhong } from "@/lib/mkt-quan-tri";
import { nguoiThaoTac } from "@/lib/mkt-quan-tri-db";

// Cài đặt Quản trị Marketing (dùng bảng cau_hinh có sẵn). Chỉ Chủ / quản trị phòng chỉnh.
export async function luuNguongChuDuyet(fd: FormData): Promise<{ ok?: true; loi?: string }> {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!laQuanTriPhong(await nguoiThaoTac(nd))) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing chỉnh cài đặt này." };
  const raw = chuoi(fd, "nguong").replace(/[.\s,đ]/g, "");
  if (!/^\d{1,12}$/.test(raw) || Number(raw) > 100_000_000_000) return { loi: "Nhập số tiền (đ) từ 0 trở lên." };
  const { error } = await sb().from("cau_hinh").upsert({
    khoa: KHOA_NGUONG_CHU_DUYET, gia_tri: String(Number(raw)),
    ghi_chu: `Quản trị Marketing: ngân sách / đề xuất có số tiền LỚN HƠN ngưỡng này (đ) thì chỉ Sếp duyệt. Mặc định 0. Chỉnh lần cuối ${ngayGioVN(new Date().toISOString())} bởi ${nd.hoTen}.`,
  }, { onConflict: "khoa" });
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath("/marketing", "layout");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { layNguoiDungHienTai } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chuoi } from "@/lib/form";

/** Bấm "Đã xem" số liệu hôm nay: mỗi người một dòng mỗi ngày (giờ Việt Nam). Bấm lại không đổi gì. Không chặn thao tác nào khác. */
export async function xacNhanDaXem(): Promise<{ ok?: true; loi?: string }> {
  const nd = await layNguoiDungHienTai();
  if (!nd) return { loi: "Chưa đăng nhập." };
  const { error } = await sb().from("kpi_xac_nhan_ngay").upsert({ nhan_vien_id: nd.nhanVienId, ngay: homNayHCM() }, { onConflict: "nhan_vien_id,ngay", ignoreDuplicates: true });
  if (error) return { loi: "Chưa lưu được, thử lại sau." };
  revalidatePath("/so-lieu-cua-toi");
  return { ok: true };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Nhân viên xác nhận ĐÃ NHẬN chỉ tiêu doanh số tháng và cam kết tiến độ (mục III email chỉ tiêu 11/2026). Chỉ cho CHÍNH MÌNH (người xác nhận luôn là người đang đăng nhập), chỉ khi tháng đó đang có chỉ tiêu cá nhân > 0; lưu kèm số chỉ tiêu lúc xác nhận, chỉ tiêu đổi sau đó thì phải xác nhận lại. Chỉ ghi trong phần mềm, không gửi tin ra ngoài. */
export async function xacNhanChiTieu(fd: FormData): Promise<{ ok?: true; loi?: string }> {
  const nd = await layNguoiDungHienTai();
  if (!nd) return { loi: "Chưa đăng nhập." };
  const cn = chuoi(fd, "chi_nhanh_id"), nam = Math.round(Number(chuoi(fd, "nam"))), thang = Math.round(Number(chuoi(fd, "thang"))), ghiChu = chuoi(fd, "ghi_chu").slice(0, 300);
  if (!UUID.test(cn) || !(nam >= 2024 && nam <= 2100) || !(thang >= 1 && thang <= 12)) return { loi: "Thiếu chi nhánh hoặc tháng." };
  const db = sb();
  const { data: mt } = await db.from("muc_tieu_doanh_so").select("muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang).eq("nhan_vien_id", nd.nhanVienId).maybeSingle();
  if (!mt || !(Number(mt.muc_tieu) > 0)) return { loi: "Tháng này bạn chưa có chỉ tiêu cá nhân để xác nhận." };
  const { error } = await db.from("kpi_xac_nhan_chi_tieu").upsert({ nhan_vien_id: nd.nhanVienId, chi_nhanh_id: cn, nam, thang, muc_tieu: Number(mt.muc_tieu), luc_xac_nhan: new Date().toISOString(), ghi_chu: ghiChu || null }, { onConflict: "nhan_vien_id,chi_nhanh_id,nam,thang" });
  if (error) return { loi: "Chưa lưu được, thử lại sau." };
  revalidatePath("/so-lieu-cua-toi"); revalidatePath("/bao-cao/kpi/giao-chi-tieu"); revalidatePath("/bao-cao/kpi/theo-doi");
  return { ok: true };
}

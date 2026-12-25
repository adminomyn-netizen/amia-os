"use server";

import { revalidatePath } from "next/cache";
import { layNguoiDungHienTai, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { coQuyen, xemGiaVon } from "@/lib/quyen";
import { laySoCanhBao } from "@/lib/canh-bao-kho";
import { duocXemNhatKy } from "@/lib/nhat-ky-sua";
import { duocBoQua, LOAI_CAN_GIA_VON, LY_DO_TOI_THIEU, QUYEN_XU_LY } from "@/lib/canh-bao-kho-tinh";

type KQ = { ok?: true; loi?: string };

/** Đóng 1 cảnh báo: "Đã xử lý" (người kho / kế toán) hoặc "Bỏ qua" (Chủ / Kế toán trưởng), bắt lý do. */
export async function dongCanhBao(fd: FormData): Promise<KQ> {
  const nd = await layNguoiDungHienTai();
  if (!nd || !coQuyen(nd, "kho.xem")) return { loi: KHONG_DU_QUYEN };
  const id = Number(chuoi(fd, "id")), boQua = chuoi(fd, "trang_thai") === "bo_qua", lyDo = chuoi(fd, "ly_do").trim();
  if (!Number.isInteger(id) || id <= 0) return { loi: "Không tìm thấy cảnh báo." };
  if (boQua ? !duocBoQua(nd.vaiTro, nd.nhanVienId, (await laySoCanhBao()).keToanTruong) : !QUYEN_XU_LY.some((q) => coQuyen(nd, q))) return { loi: KHONG_DU_QUYEN };
  if (lyDo.length < LY_DO_TOI_THIEU) return { loi: `Ghi lý do ít nhất ${LY_DO_TOI_THIEU} ký tự.` };
  const db = sb();
  const { data: cb } = await db.from("canh_bao").select("chi_nhanh_id, loai, mang").eq("id", id).maybeSingle();
  if (!cb || (nd.chiNhanhId && cb.chi_nhanh_id && cb.chi_nhanh_id !== nd.chiNhanhId) || (cb.loai === LOAI_CAN_GIA_VON && !xemGiaVon(nd))) return { loi: "Không tìm thấy cảnh báo." };
  if (cb.mang === "noi_bo" && !duocXemNhatKy(nd.vaiTro, nd.nhanVienId, (await laySoCanhBao()).keToanTruong)) return { loi: "Không tìm thấy cảnh báo." };
  const { error } = await db.rpc("dong_canh_bao", { p_id: id, p_nguoi: nd.nhanVienId, p_trang_thai: boQua ? "bo_qua" : "da_xu_ly", p_ly_do: lyDo });
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath("/canh-bao");
  return { ok: true };
}

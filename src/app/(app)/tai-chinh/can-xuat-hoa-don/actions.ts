"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { kiemGhiHddt } from "@/lib/hoa-don-dien-tu";
import { kiemPhieuXuatDuoc } from "@/lib/phieu-thu-xuat-hd";

type KQ = { ok?: true; loi?: string };
const DUONG_DAN = "/tai-chinh/can-xuat-hoa-don";

/** Đánh dấu phiếu thu TCB/VCB "Đã xuất" hoá đơn VAT: lưu ở bảng riêng phieu_thu_xuat_hoa_don (không sửa thanh_toan). Chỉ Kế toán / Quản lý (hd.ke_toan). */
export async function danhDauDaXuat(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("hd.ke_toan");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "thanh_toan_id");
  const kt = kiemGhiHddt({ so: chuoi(fd, "so_hoa_don"), ngay: chuoi(fd, "ngay_xuat"), kyHieu: chuoi(fd, "ky_hieu"), mauSo: "", traCuu: "" });
  if ("loi" in kt) return { loi: kt.loi };
  const ghiChu = chuoi(fd, "ghi_chu");
  if (ghiChu.length > 300) return { loi: "Ghi chú tối đa 300 ký tự." };
  const p = await kiemPhieuXuatDuoc(nd, id);
  if ("loi" in p) return p;
  const { error } = await sb().from("phieu_thu_xuat_hoa_don").insert({ thanh_toan_id: id, so_hoa_don: kt.ok.so, ky_hieu: kt.ok.kyHieu, ngay_xuat: kt.ok.ngay, ghi_chu: ghiChu || null, nguoi_id: nd.nhanVienId });
  if (error) return { loi: error.code === "23505" ? "Phiếu này vừa được người khác đánh dấu, tải lại trang để xem." : thongBaoLoi(error) };
  await sb().from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "danh_dau_xuat_hd", doi_tuong: "thanh_toan", doi_tuong_id: id, chi_tiet: { so_hoa_don: kt.ok.so, ky_hieu: kt.ok.kyHieu, ngay_xuat: kt.ok.ngay } });
  revalidatePath(DUONG_DAN);
  return { ok: true };
}

/** Gỡ đánh dấu ghi nhầm: phiếu quay lại "Chưa xuất". Số cũ giữ trong nhật ký truy cập. */
export async function goDanhDauXuat(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("hd.ke_toan");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "thanh_toan_id");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { loi: "Phiếu không hợp lệ." };
  const db = sb();
  const { data: cu } = await db.from("phieu_thu_xuat_hoa_don").select("so_hoa_don, ky_hieu, ngay_xuat, nguoi_id, luc").eq("thanh_toan_id", id).maybeSingle();
  if (!cu) return { loi: "Phiếu này chưa được đánh dấu." };
  if (nd.chiNhanhId) {
    const { data: t } = await db.from("thanh_toan").select("hoa_don_id").eq("id", id).maybeSingle();
    const { data: h } = t ? await db.from("hoa_don").select("chi_nhanh_id").eq("id", t.hoa_don_id).maybeSingle() : { data: null };
    if (!h || h.chi_nhanh_id !== nd.chiNhanhId) return { loi: "Phiếu ngoài phạm vi chi nhánh của bạn." };
  }
  const { error } = await db.from("phieu_thu_xuat_hoa_don").delete().eq("thanh_toan_id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "go_danh_dau_xuat_hd", doi_tuong: "thanh_toan", doi_tuong_id: id, chi_tiet: { truoc: cu } });
  revalidatePath(DUONG_DAN);
  return { ok: true };
}

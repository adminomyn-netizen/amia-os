"use server";

import { revalidatePath, updateTag } from "next/cache";
import { KHONG_DU_QUYEN, kiemNoiBo } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { chuoi } from "@/lib/form";
import { layNguoiCl } from "@/lib/checklist";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { MA_GOI, duocNhapGoiHo, laMaGoi } from "@/lib/jd-checklist-tinh";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Nhân viên tick / bỏ tick MỘT mục checklist của CHÍNH MÌNH hôm nay. Người tick luôn là người đang đăng nhập (không nhận nhan_vien_id từ máy khách), ngày luôn là hôm nay theo giờ Việt Nam,
 * mục phải thuộc checklist của đúng vai + chi nhánh của người đó và phải là mục tick tay (mục tự đo tính từ phần mềm, không tick được). Không có chế tài phạt tiền; chỉ ghi nhận.
 */
export async function tickMuc(mucId: string, xong: boolean): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!UUID.test(mucId)) return { loi: "Mục không hợp lệ." };
  const db = sb();
  const [nguoi, { data: muc }] = await Promise.all([layNguoiCl(nd.nhanVienId), db.from("checklist_mau").select("id, chi_nhanh_id, vai, do_bang, hoat_dong").eq("id", mucId).maybeSingle()]);
  if (!nguoi) return { loi: "Vai của bạn chưa có checklist công việc." };
  if (!muc || !muc.hoat_dong || muc.vai !== nguoi.vaiCl) return { loi: "Mục này không thuộc checklist của bạn." };
  if (muc.chi_nhanh_id !== (nd.chiNhanhId ?? nguoi.cnId)) return { loi: "Mục này thuộc chi nhánh khác." };
  if (muc.do_bang) return { loi: "Mục này tự tính từ phần mềm, không tick tay được." };
  const ngay = homNayHCM();
  const { error } = xong
    ? await db.from("checklist_tick").upsert({ nhan_vien_id: nd.nhanVienId, ngay, muc_id: mucId }, { onConflict: "nhan_vien_id,ngay,muc_id", ignoreDuplicates: true })
    : await db.from("checklist_tick").delete().eq("nhan_vien_id", nd.nhanVienId).eq("ngay", ngay).eq("muc_id", mucId);
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath("/noi-lam-viec/checklist");
  return { ok: true };
}

/**
 * Nhập TAY số gọi / liên lạc ngoài phần mềm cho một ngày (cộng thêm vào số phần mềm đã ghi). Chính mình, hoặc người có quyền giao chỉ tiêu cho người đó (Chủ/Kỹ thuật, Giám đốc chi nhánh, trưởng phòng của người đó).
 * Ngày phải ≤ hôm nay (giờ Việt Nam) và trong 31 ngày gần nhất. Số trống hoặc 0 = xoá dòng nhập tay của ngày đó.
 */
export async function luuNhapTayGoi(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const hom = homNayHCM();
  const ngay = chuoi(fd, "ngay") || hom, ma = chuoi(fd, "chi_so"), nv = chuoi(fd, "nhan_vien_id") || nd.nhanVienId;
  if (!NGAY.test(ngay) || ngay > hom || ngay < congNgay(hom, -31)) return { loi: "Ngày phải từ hôm nay trở về trước, trong 31 ngày gần nhất." };
  if (!laMaGoi(ma)) return { loi: `Chỉ số phải là một trong: ${MA_GOI.join(", ")}.` };
  if (!UUID.test(nv)) return { loi: "Người không hợp lệ." };
  const tho = chuoi(fd, "so_luong").replace(/\./g, "").replace(",", ".");
  const so = tho === "" ? 0 : Number(tho);
  if (!Number.isFinite(so) || so < 0 || so > 100000) return { loi: "Số phải là số không âm." };
  const nguoi = await layNguoiCl(nv);
  if (!nguoi) return { loi: "Người này không thuộc vai có checklist công việc." };
  if (nv !== nd.nhanVienId) {
    const v = await nguoiGiaoMoi(nd);
    if (!duocNhapGoiHo(v, { nvId: nv, pbId: nguoi.pbId, cnId: nguoi.cnId })) return { loi: "Bạn chỉ nhập hộ được cho người thuộc phạm vi mình quản lý." };
  }
  const db = sb();
  const ghiChu = chuoi(fd, "ghi_chu").slice(0, 300) || null;
  const { error } = so > 0
    ? await db.from("goi_nhap_tay").upsert({ nhan_vien_id: nv, ngay, chi_so: ma, so_luong: Math.round(so * 10) / 10, ghi_chu: ghiChu, nhap_boi: nd.nhanVienId, nhap_luc: new Date().toISOString() }, { onConflict: "nhan_vien_id,ngay,chi_so" })
    : await db.from("goi_nhap_tay").delete().eq("nhan_vien_id", nv).eq("ngay", ngay).eq("chi_so", ma);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "nhap_tay_goi", doi_tuong: "goi_nhap_tay", chi_tiet: { nhan_vien_id: nv, ngay, chi_so: ma, so_luong: so } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/noi-lam-viec/checklist"); revalidatePath("/bao-cao/kpi");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { kiemNoiBo, kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull } from "@/lib/form";
import { homNayHCM } from "@/lib/dinh-dang";
import { coQuyen } from "@/lib/quyen";
import { KET_QUA_GOI, MOC_DEN_HAN_NGAY } from "@/lib/khach-no-den-han-tinh";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Khoản nợ của một hoá đơn theo đúng hàm no_den_han (người phụ trách hiện tại), hoặc null nếu hoá đơn không còn nợ. */
async function docKhoan(hoaDonId: string) {
  const db = sb();
  const { data: hd } = await db.from("hoa_don").select("id, chi_nhanh_id").eq("id", hoaDonId).maybeSingle();
  if (!hd) return null;
  const { data } = await db.rpc("no_den_han", { p_cn: hd.chi_nhanh_id ?? undefined, p_moc: MOC_DEN_HAN_NGAY });
  const d = (data ?? []).find((r) => r.hoa_don_id === hd.id);
  return d ? { ...d, chi_nhanh_id: hd.chi_nhanh_id } : null;
}

/**
 * Tư vấn ghi kết quả một lần gọi khách nợ: thêm một dòng lịch sử (cong_no_goi_nhac, chỉ thêm), và nếu khách hẹn ngày trả mới thì ghi vào cong_no_khach_xu_ly.
 * Chỉ người đang phụ trách khoản nợ, hoặc người có quyền Thu nợ cùng chi nhánh. Không đổi số nợ, không xoá ghi chú / người phụ trách đã có.
 */
export async function ghiKetQuaGoi(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const hoaDonId = chuoi(fd, "hoa_don_id"), kq = chuoi(fd, "ket_qua"), hen = chuoiHoacNull(fd, "hen_tra_moi"), ghiChu = chuoiHoacNull(fd, "ghi_chu");
  if (!UUID.test(hoaDonId)) return { loi: "Thiếu hoá đơn." };
  if (!(kq in KET_QUA_GOI)) return { loi: "Chọn kết quả gọi." };
  if (hen && (!/^\d{4}-\d{2}-\d{2}$/.test(hen) || hen < homNayHCM())) return { loi: "Ngày hẹn trả không được ở quá khứ." };
  if (kq === "hen_tra" && !hen) return { loi: "Khách hẹn trả thì ghi ngày hẹn trả mới." };
  if ((kq === "khac" || kq === "tu_choi") && !ghiChu) return { loi: "Ghi rõ khách nói gì." };
  if ((ghiChu?.length ?? 0) > 1000) return { loi: "Ghi chú tối đa 1000 chữ." };
  const k = await docKhoan(hoaDonId);
  if (!k) return { loi: "Hoá đơn này không còn nợ." };
  const laNguoiPhuTrach = k.phu_trach_id === nd.nhanVienId;
  const thuNo = coQuyen(nd, "no.thu") && (!nd.chiNhanhId || k.chi_nhanh_id === nd.chiNhanhId);
  if (!laNguoiPhuTrach && !thuNo) return { loi: "Khoản nợ này không do bạn phụ trách." };

  const db = sb();
  const { error } = await db.from("cong_no_goi_nhac").insert({ hoa_don_id: hoaDonId, nhan_vien_id: nd.nhanVienId, ket_qua: kq, hen_tra_moi: hen, ghi_chu: ghiChu });
  if (error) return { loi: thongBaoLoi(error) };
  if (hen) {
    const { data: cu } = await db.from("cong_no_khach_xu_ly").select("hoa_don_id, trang_thai").eq("hoa_don_id", hoaDonId).maybeSingle();
    const luc = new Date().toISOString();
    const { error: e2 } = cu
      ? await db.from("cong_no_khach_xu_ly").update({ hen_tra: hen, trang_thai: cu.trang_thai === "tranh_chap" ? "tranh_chap" : "da_cam_ket", nguoi_id: nd.nhanVienId, cap_nhat_luc: luc }).eq("hoa_don_id", hoaDonId)
      : await db.from("cong_no_khach_xu_ly").insert({ hoa_don_id: hoaDonId, trang_thai: "da_cam_ket", hen_tra: hen, nguoi_id: nd.nhanVienId, cap_nhat_luc: luc });
    if (e2) return { loi: `Đã ghi lần gọi nhưng chưa lưu được ngày hẹn: ${thongBaoLoi(e2)}` };
  }
  revalidatePath("/khach-no-cua-toi");
  revalidatePath("/tai-chinh/khach-no-den-han");
  return { ok: true };
}

/** Kế toán giao / đổi người phụ trách một khoản nợ (cong_no_khach_xu_ly.nguoi_phu_trach_id). Để trống = trả về người theo hoá đơn / khách. */
export async function giaoNguoiPhuTrachNo(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("no.thu");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const hoaDonId = chuoi(fd, "hoa_don_id"), nguoi = chuoiHoacNull(fd, "nguoi_phu_trach_id");
  if (!UUID.test(hoaDonId) || (nguoi && !UUID.test(nguoi))) return { loi: "Dữ liệu không hợp lệ." };
  const db = sb();
  const { data: hd } = await db.from("hoa_don").select("id, chi_nhanh_id, trang_thai").eq("id", hoaDonId).maybeSingle();
  if (!hd || hd.trang_thai !== "hoan_thanh" || (nd.chiNhanhId && hd.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Hoá đơn không thuộc chi nhánh của bạn." };
  if (!(await docKhoan(hoaDonId))) return { loi: "Hoá đơn này không còn nợ." };
  if (nguoi) {
    const { data: nv } = await db.from("nhan_vien").select("id, hoat_dong").eq("id", nguoi).maybeSingle();
    if (!nv?.hoat_dong) return { loi: "Người được giao không còn làm việc." };
  }
  const luc = new Date().toISOString();
  const { data: cu } = await db.from("cong_no_khach_xu_ly").select("hoa_don_id").eq("hoa_don_id", hoaDonId).maybeSingle();
  const { error } = cu
    ? await db.from("cong_no_khach_xu_ly").update({ nguoi_phu_trach_id: nguoi, nguoi_id: nd.nhanVienId, cap_nhat_luc: luc }).eq("hoa_don_id", hoaDonId)
    : await db.from("cong_no_khach_xu_ly").insert({ hoa_don_id: hoaDonId, trang_thai: "dang_nhac", nguoi_phu_trach_id: nguoi, nguoi_id: nd.nhanVienId, cap_nhat_luc: luc });
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath("/khach-no-cua-toi");
  revalidatePath("/tai-chinh/khach-no-den-han");
  return { ok: true };
}

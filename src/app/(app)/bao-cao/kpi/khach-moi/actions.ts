"use server";

import { revalidatePath } from "next/cache";
import { kiemNoiBo, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { quyenKhachMoi } from "@/lib/kpi-khach-moi-tinh";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SO_NGUYEN = /^\d{1,6}$/;

/**
 * Sửa MỘT dòng mục tiêu khách hàng mới. `chi_tieu` (số khách chỉ tiêu): chỉ người có quyền giao (cấp trên giao: Chủ/Kỹ thuật, Giám đốc chi nhánh của chi nhánh đó, trưởng phòng của người đó; dòng chung của kênh chỉ Chủ/Kỹ thuật và Giám đốc).
 * `thuc_dat` (số khách mới đã có, nhập tay vì dữ liệu nguồn khách chưa tách theo kênh): người có quyền giao hoặc CHÍNH người của dòng; để trống = chưa nhập. Quyền kiểm ở ĐÂY (máy chủ, đọc tươi). Không gửi tin ra ngoài.
 */
export async function capNhatKhachMoi(fd: FormData): Promise<{ ok?: true; loi?: string }> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Thiếu mã dòng." };
  const db = sb();
  const { data: r } = await db.from("muc_tieu_khach_moi").select("id, chi_nhanh_id, nhan_vien_id, chi_tieu, thuc_dat, nam, thang").eq("id", id).maybeSingle();
  if (!r) return { loi: "Không thấy dòng này." };
  let pbId: string | null = null;
  if (r.nhan_vien_id) pbId = (await db.from("nhan_vien").select("phong_ban_id").eq("id", r.nhan_vien_id).maybeSingle()).data?.phong_ban_id ?? null;
  const q = quyenKhachMoi(await nguoiGiaoMoi(nd), { cnId: r.chi_nhanh_id, nvId: r.nhan_vien_id, pbId });
  const capNhat: { chi_tieu?: number; thuc_dat?: number | null; sua_boi: string; sua_luc: string } = { sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() };
  if (fd.has("chi_tieu")) {
    if (!q.giao) return { loi: "Chỉ tiêu khách mới do cấp trên giao; bạn không có quyền sửa dòng này." };
    const t = chuoi(fd, "chi_tieu").replace(/\./g, "");
    if (!SO_NGUYEN.test(t)) return { loi: "Chỉ tiêu phải là số khách nguyên, từ 0 trở lên." };
    capNhat.chi_tieu = Number(t);
  }
  if (fd.has("thuc_dat")) {
    if (!q.thuc) return { loi: "Bạn không có quyền nhập số khách mới đã có cho dòng này." };
    const t = chuoi(fd, "thuc_dat").replace(/\./g, "");
    if (t !== "" && !SO_NGUYEN.test(t)) return { loi: "Số khách mới đã có phải là số nguyên, từ 0 trở lên (để trống = chưa nhập)." };
    capNhat.thuc_dat = t === "" ? null : Number(t);
  }
  if (capNhat.chi_tieu === undefined && capNhat.thuc_dat === undefined) return { loi: "Không có gì để lưu." };
  const { error } = await db.from("muc_tieu_khach_moi").update(capNhat).eq("id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_muc_tieu_khach_moi", doi_tuong: "muc_tieu_khach_moi", doi_tuong_id: id, chi_tiet: { chi_nhanh_id: r.chi_nhanh_id, nam: r.nam, thang: r.thang, nhan_vien_id: r.nhan_vien_id, chi_tieu: [r.chi_tieu, capNhat.chi_tieu ?? null], thuc_dat: [r.thuc_dat, capNhat.thuc_dat ?? null] } as never });
  revalidatePath("/bao-cao/kpi"); revalidatePath("/so-lieu-cua-toi");
  return { ok: true };
}

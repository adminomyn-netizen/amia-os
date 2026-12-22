"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { duocSuaNut } from "@/lib/kpi-giao-tinh";
import { docSoTienNhap } from "@/lib/kpi-dai-tinh";

/** Sửa tay mục tiêu từng ngày của một người: ô `n_YYYY-MM-DD` để trống = chia tự động, 0 = nghỉ. Quyền như lập mục tiêu tháng (Giám đốc chi nhánh, Chủ, Kỹ thuật). */
export async function luuMucTieuNgay(fd: FormData): Promise<{ ok?: true; loi?: string }> {
  const nd = await kiemQuyen("baocao.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const cn = chuoi(fd, "chi_nhanh_id"), nv = chuoi(fd, "nhan_vien_id"), thang = chuoi(fd, "khoa");
  if (!cn || !nv || !/^\d{4}-(0[1-9]|1[0-2])$/.test(thang)) return { loi: "Thiếu chi nhánh, nhân viên hoặc tháng." };
  const v = await nguoiGiaoMoi(nd);
  if (!(v.nhomHh === "gd_chi_nhanh" || duocSuaNut(v, "chi_nhanh", { cnId: cn }))) return { loi: "Chỉ Giám đốc chi nhánh hoặc Chủ / Kỹ thuật sửa mục tiêu." };
  if ((nd.chiNhanhId && nd.chiNhanhId !== cn) || !duocSuaNut(v, "nhan_vien", { cnId: cn })) return { loi: "Bạn không có quyền giao chỉ tiêu ở chi nhánh này." };

  const ghi: { chi_nhanh_id: string; nhan_vien_id: string; ngay: string; muc_tieu: number; sua_boi: string; sua_luc: string }[] = [];
  const xoa: string[] = [];
  for (const [k, gt] of fd.entries()) {
    const ngay = k.slice(2);
    if (!k.startsWith("n_") || !ngay.startsWith(`${thang}-`)) continue;
    const tho = String(gt).trim();
    if (tho === "") { xoa.push(ngay); continue; }
    const so = /^0+$/.test(tho) ? 0 : docSoTienNhap(tho);
    if (so == null) return { loi: `Số ở ngày ${ngay.slice(8)} chưa đúng.` };
    ghi.push({ chi_nhanh_id: cn, nhan_vien_id: nv, ngay, muc_tieu: Math.round(so), sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() });
  }
  if (ghi.length) {
    const { error } = await db.from("muc_tieu_ngay").upsert(ghi, { onConflict: "chi_nhanh_id,nhan_vien_id,ngay" });
    if (error) return { loi: thongBaoLoi(error) };
  }
  if (xoa.length) {
    const { error } = await db.from("muc_tieu_ngay").delete().eq("chi_nhanh_id", cn).eq("nhan_vien_id", nv).in("ngay", xoa);
    if (error) return { loi: thongBaoLoi(error) };
  }
  revalidatePath("/bao-cao/kpi/muc-tieu-ngay");
  return { ok: true };
}

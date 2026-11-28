"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, soHoacNull } from "@/lib/form";

type KQ = { ok?: true; loi?: string };

/** Giám đốc chi nhánh (hoặc người có quyền sửa lương) lập mục tiêu doanh số tháng: mỗi người một ô `mt_<id nhân viên>` và ô `chung` cho cả chi nhánh. Ô trống = xoá mục tiêu. */
export async function luuMucTieuThang(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("baocao.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const cn = chuoi(fd, "chi_nhanh_id"), nam = Math.round(Number(chuoi(fd, "nam"))), thang = Math.round(Number(chuoi(fd, "thang")));
  if (!cn || !(nam >= 2024) || !(thang >= 1 && thang <= 12)) return { loi: "Thiếu chi nhánh hoặc tháng." };
  const { data: me } = await db.from("nhan_vien").select("nhom_hh").eq("id", nd.nhanVienId).maybeSingle();
  if (!(me?.nhom_hh === "gd_chi_nhanh" || coQuyen(nd, "luong.sua"))) return { loi: "Chỉ Giám đốc chi nhánh (hoặc người có quyền sửa lương) lập mục tiêu." };
  if (nd.chiNhanhId && nd.chiNhanhId !== cn) return { loi: "Bạn không thuộc chi nhánh này." };

  const ghi: { chi_nhanh_id: string; nam: number; thang: number; nhan_vien_id: string | null; muc_tieu: number; sua_boi: string; sua_luc: string }[] = [];
  const xoa: (string | null)[] = [];
  const them = (nv: string | null, v: number | null) => { if (v == null) xoa.push(nv); else ghi.push({ chi_nhanh_id: cn, nam, thang, nhan_vien_id: nv, muc_tieu: Math.max(0, Math.round(v)), sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() }); };
  for (const k of fd.keys()) if (k.startsWith("mt_")) them(k.slice(3), soHoacNull(fd, k));
  if (fd.has("chung")) them(null, soHoacNull(fd, "chung"));

  for (const g of ghi) {
    const q = db.from("muc_tieu_doanh_so").select("id").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
    const { data: cu } = await (g.nhan_vien_id ? q.eq("nhan_vien_id", g.nhan_vien_id) : q.is("nhan_vien_id", null)).maybeSingle();
    const { error } = cu ? await db.from("muc_tieu_doanh_so").update({ muc_tieu: g.muc_tieu, sua_boi: g.sua_boi, sua_luc: g.sua_luc }).eq("id", cu.id) : await db.from("muc_tieu_doanh_so").insert(g);
    if (error) return { loi: thongBaoLoi(error) };
  }
  for (const nv of xoa) {
    const q = db.from("muc_tieu_doanh_so").delete().eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
    const { error } = await (nv ? q.eq("nhan_vien_id", nv) : q.is("nhan_vien_id", null));
    if (error) return { loi: thongBaoLoi(error) };
  }
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "lap_muc_tieu_doanh_so", doi_tuong: "muc_tieu_doanh_so", chi_tiet: { chi_nhanh_id: cn, nam, thang, so_dong: ghi.length, xoa: xoa.length } as never });
  revalidateTag("kpi-muc-tieu", "max"); revalidatePath("/bao-cao/kpi");
  return { ok: true };
}

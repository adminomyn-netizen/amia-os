"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { kiemNoiBo, KHONG_DU_QUYEN } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb, thongBaoLoi } from "@/lib/db";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { duocXoaKhachMucTieu } from "@/lib/kpi-giao-tinh";
import { boDau, chuanSdt, coSdtHopLe, congNgay, homNayHCM } from "@/lib/dinh-dang";
import { chuoi, soHoacNull } from "@/lib/form";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const lamMoi = () => { revalidateTag("kpi-muc-tieu", "max"); revalidatePath("/bao-cao/kpi"); revalidatePath("/bao-cao/kpi/khach-muc-tieu"); };

/** Ô tìm khách để gắn vào khách mục tiêu: cùng luật với Thu ngân (người gắn chi nhánh chỉ thấy khách chi nhánh mình; không có quyền xem SĐT thì ẩn số). */
export async function timKhachMucTieu(q: string) {
  const nd = await kiemNoiBo();
  if (!nd) return [];
  const an = q.trim().replace(/[%,()]/g, " ");
  if (an.length < 2) return [];
  const so = chuanSdt(an);
  let q2 = sb().from("khach_hang").select("id, ma, ho_ten, dien_thoai, nguoi_phu_trach_id, ngay_sinh, doi_tac_id")
    .or([`ho_ten_khong_dau.ilike.%${boDau(an)}%`, `ma.ilike.%${an}%`, so.length >= 3 ? `dien_thoai.like.%${so}%` : ""].filter(Boolean).join(",")).eq("an_sh_xoa", false).order("ho_ten").limit(8);
  if (nd.chiNhanhId) q2 = q2.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data } = await q2;
  return (data ?? []).map((k) => (coQuyen(nd, "khach.sdt") ? k : { ...k, dien_thoai: "" }));
}

/** Nhân viên ghi một khách mục tiêu cho CHÍNH MÌNH trong ngày (người ghi luôn là người đang đăng nhập, không lấy từ biểu mẫu). Chọn khách có sẵn (khach_id) hoặc gõ tay; gõ tay mà số điện thoại khớp đúng một khách của chi nhánh thì tự gắn. */
export async function luuKhachMucTieu(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const ngay = chuoi(fd, "ngay");
  if (!NGAY.test(ngay) || Number.isNaN(Date.parse(`${ngay}T00:00:00Z`))) return { loi: "Ngày không hợp lệ." };
  const hom = homNayHCM();
  if (ngay < congNgay(hom, -31) || ngay > congNgay(hom, 7)) return { loi: "Chỉ ghi khách mục tiêu cho ngày trong khoảng 31 ngày trước đến 7 ngày sau hôm nay." };

  let cn = nd.chiNhanhId ?? chuoi(fd, "chi_nhanh_id");
  if (!cn || !UUID.test(cn)) return { loi: "Thiếu chi nhánh." };
  if (nd.chiNhanhId && chuoi(fd, "chi_nhanh_id") && chuoi(fd, "chi_nhanh_id") !== nd.chiNhanhId) return { loi: "Bạn không thuộc chi nhánh này." };
  if (!nd.chiNhanhId) { const { data: c } = await db.from("chi_nhanh").select("id").eq("id", cn).maybeSingle(); if (!c) return { loi: "Chi nhánh không tồn tại." }; cn = c.id; }

  let khachId: string | null = chuoi(fd, "khach_id") || null;
  let ten = chuoi(fd, "ten_khach"), sdt = chuanSdt(chuoi(fd, "sdt"));
  if (khachId) {
    if (!UUID.test(khachId)) return { loi: "Khách chọn không hợp lệ." };
    const { data: k } = await db.from("khach_hang").select("id, ho_ten, dien_thoai, chi_nhanh_id").eq("id", khachId).maybeSingle();
    if (!k || (k.chi_nhanh_id && k.chi_nhanh_id !== cn)) return { loi: "Không thấy khách này trong chi nhánh." };
    ten = k.ho_ten;
    sdt = coQuyen(nd, "khach.sdt") ? chuanSdt(k.dien_thoai ?? "") : sdt;
  } else if (sdt && coSdtHopLe(sdt)) {
    const { data: ds } = await db.from("khach_hang").select("id, ho_ten").eq("chi_nhanh_id", cn).eq("dien_thoai", sdt).eq("an_sh_xoa", false).limit(2);
    if (ds?.length === 1) { khachId = ds[0].id; ten = ten || ds[0].ho_ten; }
  }
  if (!ten) return { loi: "Cần tên khách (chọn khách có sẵn hoặc gõ tên)." };
  if (ten.length > 120) return { loi: "Tên khách quá dài." };
  if (sdt && !coSdtHopLe(sdt)) return { loi: "Số điện thoại chưa đúng (bắt đầu bằng 0, 10 đến 11 số)." };
  const goiBan = chuoi(fd, "goi_ban"), ghiChu = chuoi(fd, "ghi_chu");
  if (goiBan.length > 200 || ghiChu.length > 500) return { loi: "Gói bán hoặc ghi chú quá dài." };
  const dt = soHoacNull(fd, "doanh_thu_muc_tieu") ?? 0;
  if (!(dt >= 0 && dt <= 10_000_000_000)) return { loi: "Doanh thu mục tiêu phải từ 0 đến 10 tỷ." };

  const { data: da } = await db.from("khach_muc_tieu_ngay").select("id, khach_id, sdt").eq("chi_nhanh_id", cn).eq("ngay", ngay).eq("nhan_vien_id", nd.nhanVienId);
  if ((da?.length ?? 0) >= 200) return { loi: "Một ngày tối đa 200 khách mục tiêu." };
  if (da?.some((x) => (khachId && x.khach_id === khachId) || (sdt && x.sdt === sdt))) return { loi: "Bạn đã ghi khách này trong ngày rồi." };

  const { data: moi, error } = await db.from("khach_muc_tieu_ngay").insert({ chi_nhanh_id: cn, ngay, nhan_vien_id: nd.nhanVienId, khach_id: khachId, ten_khach: ten, sdt: sdt || null, goi_ban: goiBan || null, doanh_thu_muc_tieu: Math.round(dt), ghi_chu: ghiChu || null, tao_boi: nd.nhanVienId }).select("id").single();
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "them_khach_muc_tieu", doi_tuong: "khach_muc_tieu_ngay", doi_tuong_id: moi.id, chi_tiet: { chi_nhanh_id: cn, ngay, khach_id: khachId } as never });
  lamMoi();
  return { ok: true };
}

/** Xoá một khách mục tiêu: người ghi tự xoá của mình; Chủ / Kỹ thuật, Giám đốc chi nhánh và Quản lý của chi nhánh đó, trưởng phòng của người ghi (kiểm ở máy chủ, đọc quyền tươi). */
export async function xoaKhachMucTieu(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Thiếu mã dòng." };
  const db = sb();
  const { data: r } = await db.from("khach_muc_tieu_ngay").select("id, chi_nhanh_id, nhan_vien_id, ngay").eq("id", id).maybeSingle();
  if (!r) return { ok: true };
  if (nd.chiNhanhId && nd.chiNhanhId !== r.chi_nhanh_id) return { loi: KHONG_DU_QUYEN };
  if (r.nhan_vien_id !== nd.nhanVienId) {
    const [v, { data: nguoiGhi }] = await Promise.all([nguoiGiaoMoi(nd), db.from("nhan_vien").select("phong_ban_id").eq("id", r.nhan_vien_id).maybeSingle()]);
    if (!duocXoaKhachMucTieu(v, { nvId: r.nhan_vien_id, pbId: nguoiGhi?.phong_ban_id ?? null, cnId: r.chi_nhanh_id })) return { loi: "Chỉ người ghi, Giám đốc chi nhánh, Quản lý, trưởng phòng của người ghi hoặc Chủ / Kỹ thuật được xoá." };
  }
  const { error } = await db.from("khach_muc_tieu_ngay").delete().eq("id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "xoa_khach_muc_tieu", doi_tuong: "khach_muc_tieu_ngay", doi_tuong_id: id, chi_tiet: { chi_nhanh_id: r.chi_nhanh_id, ngay: r.ngay, nguoi_ghi: r.nhan_vien_id } as never });
  lamMoi();
  return { ok: true };
}

"use server";

import { revalidatePath, updateTag } from "next/cache";
import { KHONG_DU_QUYEN, kiemNoiBo } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { TAN_SUAT, duocSuaJd, laGioHopLe, laVaiJd, vaiChecklistCua } from "@/lib/jd-checklist-tinh";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TRANG_THAI_JD = ["du_thao_2027", "dang_ap_dung", "chi_doi_chieu"];
const dong = (s: string, toiDa = 40): string[] | null => {
  const ra = s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  return ra.length > toiDa || ra.some((x) => x.length > 1000) ? null : ra;
};
const lam = () => { updateTag("checklist-mau"); revalidatePath("/noi-lam-viec/mo-ta-cong-viec"); revalidatePath("/noi-lam-viec/mo-ta-cong-viec/quan-ly"); revalidatePath("/noi-lam-viec/checklist"); revalidatePath("/noi-lam-viec/checklist/mau"); };

/** Sửa MỘT JD. Quyền đọc tươi từ CSDL: Chủ/Kỹ thuật, hoặc Giám đốc chi nhánh trong chi nhánh của JD (duocSuaJd). Mỗi dòng của ô nhiều dòng là một ý. */
export async function luuJd(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "JD không hợp lệ." };
  const db = sb();
  const { data: cu } = await db.from("mo_ta_cong_viec").select("id, chi_nhanh_id, ma").eq("id", id).maybeSingle();
  if (!cu) return { loi: "Không thấy JD này." };
  if (!duocSuaJd(await nguoiGiaoMoi(nd), cu.chi_nhanh_id)) return { loi: "Chỉ Chủ, Kỹ thuật hoặc Giám đốc chi nhánh (trong chi nhánh mình) sửa được mô tả công việc." };
  const chucDanh = chuoi(fd, "chuc_danh"), trangThai = chuoi(fd, "trang_thai");
  if (chucDanh.length < 2 || chucDanh.length > 200) return { loi: "Chức danh dài từ 2 đến 200 ký tự." };
  if (!TRANG_THAI_JD.includes(trangThai)) return { loi: "Trạng thái không hợp lệ." };
  const nhiemVu = dong(chuoi(fd, "nhiem_vu")), quyenHan = dong(chuoi(fd, "quyen_han")), kpi = dong(chuoi(fd, "kpi"));
  if (!nhiemVu || !quyenHan || !kpi) return { loi: "Mỗi ô tối đa 40 dòng, mỗi dòng tối đa 1.000 ký tự." };
  const mucDich = chuoi(fd, "muc_dich"), baoCao = chuoi(fd, "bao_cao_cho");
  if (mucDich.length > 2000 || baoCao.length > 500) return { loi: "Mục đích tối đa 2.000 ký tự, nơi báo cáo tối đa 500." };
  const { error } = await db.from("mo_ta_cong_viec").update({
    chuc_danh: chucDanh, muc_dich: mucDich || null, nhiem_vu: nhiemVu, quyen_han: quyenHan, kpi, bao_cao_cho: baoCao || null, trang_thai: trangThai,
    hoat_dong: fd.get("hoat_dong") !== "0", sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString(),
  }).eq("id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_mo_ta_cong_viec", doi_tuong: "mo_ta_cong_viec", chi_tiet: { id, ma: cu.ma, chi_nhanh_id: cu.chi_nhanh_id } as never });
  lam();
  return { ok: true };
}

function docMuc(fd: FormData): { gio: string; hanGio: string | null; noiDung: string; batBuoc: boolean; tanSuat: string; hoatDong: boolean } | { loi: string } {
  const noiDung = chuoi(fd, "noi_dung"), gio = chuoi(fd, "gio"), han = chuoi(fd, "han_gio"), tan = chuoi(fd, "tan_suat");
  if (noiDung.length < 2 || noiDung.length > 1000) return { loi: "Nội dung dài từ 2 đến 1.000 ký tự." };
  if (gio.length > 200) return { loi: "Cột giờ tối đa 200 ký tự." };
  if (han && !laGioHopLe(han)) return { loi: "Hạn giờ dạng HH:MM, ví dụ 17:30 (để trống = không cảnh báo quá giờ)." };
  if (!(TAN_SUAT as readonly string[]).includes(tan)) return { loi: "Tần suất không hợp lệ." };
  return { gio, hanGio: han || null, noiDung, batBuoc: fd.get("bat_buoc") === "1", tanSuat: tan, hoatDong: fd.get("hoat_dong") !== "0" };
}

/** Sửa MỘT mục checklist mẫu (nội dung, giờ, hạn giờ cảnh báo, bắt buộc, tần suất, bật/tắt). Nguồn đo tự động do hệ thống đặt, không sửa ở đây. Quyền như luuJd. */
export async function luuMucChecklist(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Mục không hợp lệ." };
  const db = sb();
  const { data: cu } = await db.from("checklist_mau").select("id, chi_nhanh_id, vai").eq("id", id).maybeSingle();
  if (!cu) return { loi: "Không thấy mục này." };
  if (!duocSuaJd(await nguoiGiaoMoi(nd), cu.chi_nhanh_id)) return { loi: "Chỉ Chủ, Kỹ thuật hoặc Giám đốc chi nhánh (trong chi nhánh mình) sửa được checklist mẫu." };
  const m = docMuc(fd);
  if ("loi" in m) return m;
  const { error } = await db.from("checklist_mau").update({ gio: m.gio, han_gio: m.hanGio, noi_dung: m.noiDung, bat_buoc: m.batBuoc, tan_suat: m.tanSuat, hoat_dong: m.hoatDong, sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() }).eq("id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_checklist_mau", doi_tuong: "checklist_mau", chi_tiet: { id, vai: cu.vai, chi_nhanh_id: cu.chi_nhanh_id } as never });
  lam();
  return { ok: true };
}

/** Thêm một mục checklist mẫu cho một vai của một chi nhánh (xếp cuối). Mục thêm tay luôn là mục tick tay. Quyền như luuJd. */
export async function themMucChecklist(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const cn = chuoi(fd, "chi_nhanh_id"), vai = chuoi(fd, "vai");
  if (!UUID.test(cn)) return { loi: "Thiếu chi nhánh." };
  if (!laVaiJd(vai) || vaiChecklistCua(vai) !== vai) return { loi: "Vai không có checklist riêng (Trưởng bộ phận Trị liệu dùng chung checklist Trị liệu)." };
  if (!duocSuaJd(await nguoiGiaoMoi(nd), cn)) return { loi: "Chỉ Chủ, Kỹ thuật hoặc Giám đốc chi nhánh (trong chi nhánh mình) thêm được mục checklist." };
  const m = docMuc(fd);
  if ("loi" in m) return m;
  const db = sb();
  const { data: cuoi } = await db.from("checklist_mau").select("thu_tu").eq("chi_nhanh_id", cn).eq("vai", vai).order("thu_tu", { ascending: false }).limit(1).maybeSingle();
  const { error } = await db.from("checklist_mau").insert({ chi_nhanh_id: cn, vai, thu_tu: (cuoi?.thu_tu ?? -1) + 1, gio: m.gio, han_gio: m.hanGio, noi_dung: m.noiDung, bat_buoc: m.batBuoc, tan_suat: m.tanSuat, tu_do_so_lieu: false, do_bang: null, nguon: "Thêm tay trên phần mềm", hoat_dong: m.hoatDong, sua_boi: nd.nhanVienId });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "them_checklist_mau", doi_tuong: "checklist_mau", chi_tiet: { vai, chi_nhanh_id: cn } as never });
  lam();
  return { ok: true };
}

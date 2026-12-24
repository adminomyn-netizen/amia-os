"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, layNguoiDungHienTai, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, so } from "@/lib/form";
import { tienVN } from "@/lib/dinh-dang";
import { duocXemMoiCa, loiChotCa, tienMatLyThuyet } from "@/lib/ca-thu-ngan";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f-]{36}$/i;

/** Mở ca (rà soát 10.2): thu ngân nhập tiền mặt đầu két. Giờ mở do máy chủ ghi; mỗi người một ca đang mở / chi nhánh (DB chặn). */
export async function moCa(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const cn = nd.chiNhanhId ?? chuoi(fd, "chi_nhanh_id");
  if (!UUID.test(cn) || (!nd.chiNhanhId && !(await db.from("chi_nhanh").select("id").eq("id", cn).eq("hoat_dong", true).maybeSingle()).data)) return { loi: "Chọn chi nhánh mở ca." };
  const raw = chuoi(fd, "tien_dau_ca");
  const tien = so(fd, "tien_dau_ca");
  if (raw === "" || tien < 0) return { loi: "Nhập tiền mặt đầu ca (không có thì ghi 0)." };
  const { data, error } = await db.rpc("mo_ca_thu_ngan", { p_cn: cn, p_nv: nd.nhanVienId, p_tien_dau_ca: Math.round(tien), p_ghi_chu: chuoi(fd, "ghi_chu") || undefined });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "mo_ca_thu_ngan", doi_tuong: "ca_thu_ngan", doi_tuong_id: data, chi_tiet: { chi_nhanh_id: cn, tien_dau_ca: Math.round(tien) } });
  revalidatePath("/ban-hang/chot-ca");
  return { ok: true };
}

/** Xem trước khi chốt: số hệ thống tính tới lúc này + chênh lệch với số đang nhập. Số chốt thật vẫn do DB tính lại lúc bấm Chốt. */
export async function xemTruocChotCa(fd: FormData): Promise<{ dong?: { chu: string; kieu?: "tot" | "cho" | "loi" }[] }> {
  const nd = await kiemQuyen("ban.tao");
  const id = chuoi(fd, "ca_id");
  if (!nd || !UUID.test(id)) return {};
  const db = sb();
  const { data: ca } = await db.from("ca_thu_ngan").select("chi_nhanh_id, thu_ngan_id, mo_luc, tien_dau_ca, trang_thai").eq("id", id).maybeSingle();
  if (!ca || ca.thu_ngan_id !== nd.nhanVienId || ca.trang_thai !== "mo") return {};
  const { data } = await db.rpc("so_he_thong_ca", { p_cn: ca.chi_nhanh_id, p_nv: ca.thu_ngan_id, p_tu: ca.mo_luc, p_den: new Date().toISOString() });
  const s = data?.[0];
  if (!s) return {};
  const lt = tienMatLyThuyet(Number(ca.tien_dau_ca), s);
  const dong: { chu: string; kieu?: "tot" | "cho" | "loi" }[] = [{ chu: `Tiền mặt theo hệ thống: ${tienVN(lt)} (đầu ca ${tienVN(ca.tien_dau_ca)} + thu ${tienVN(s.tien_mat)} − hoàn ${tienVN(s.hoan_tien_mat)})` }];
  if (chuoi(fd, "tien_mat_dem") !== "") {
    const lech = Math.round(so(fd, "tien_mat_dem")) - lt;
    dong.push(lech === 0 ? { chu: "Khớp, không lệch.", kieu: "tot" } : { chu: `${lech > 0 ? "Thừa" : "Thiếu"} ${tienVN(Math.abs(lech))} — phải ghi chú lý do.`, kieu: "loi" });
  }
  return { dong };
}

/** Chốt ca: nhập tiền mặt đếm thực; DB tính số hệ thống theo từng hình thức trong khung giờ ca, chênh lệch, khoá ca (không sửa được nữa). */
export async function chotCa(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "ca_id");
  if (!UUID.test(id)) return { loi: "Không tìm thấy ca." };
  if (chuoi(fd, "tien_mat_dem") === "" || so(fd, "tien_mat_dem") < 0) return { loi: "Nhập số tiền mặt đếm được trong két." };
  const dem = Math.round(so(fd, "tien_mat_dem")), ghiChu = chuoi(fd, "ghi_chu");
  const nhan = chuoi(fd, "nguoi_nhan_ca_id");
  const db = sb();
  const { data: ca } = await db.from("ca_thu_ngan").select("chi_nhanh_id, thu_ngan_id, mo_luc, tien_dau_ca, trang_thai").eq("id", id).maybeSingle();
  if (!ca || ca.thu_ngan_id !== nd.nhanVienId) return { loi: "Chỉ thu ngân của ca mới chốt được ca." };
  if (ca.trang_thai !== "mo") return { loi: "Ca đã chốt rồi." };
  // Báo sớm cho dễ hiểu; DB vẫn kiểm lại bằng số tính lúc chốt.
  const { data: s } = await db.rpc("so_he_thong_ca", { p_cn: ca.chi_nhanh_id, p_nv: ca.thu_ngan_id, p_tu: ca.mo_luc, p_den: new Date().toISOString() });
  if (s?.[0]) { const l = loiChotCa(dem - tienMatLyThuyet(Number(ca.tien_dau_ca), s[0]), ghiChu); if (l) return { loi: l }; }
  const { data: r, error } = await db.rpc("chot_ca_thu_ngan", { p_ca: id, p_nv: nd.nhanVienId, p_tien_dem: dem, p_ghi_chu: ghiChu || undefined, p_nguoi_nhan: UUID.test(nhan) ? nhan : undefined });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "chot_ca_thu_ngan", doi_tuong: "ca_thu_ngan", doi_tuong_id: id, chi_tiet: { tien_mat_dem: dem, chenh_lech: r?.chenh_lech ?? null } });
  revalidatePath("/ban-hang/chot-ca");
  return { ok: true };
}

/** Chốt hộ ca bị quên: Chủ / người có "kho.duyet". Bắt buộc ghi chú; DB ghi người chốt hộ, số hệ thống vẫn tính theo thu ngân của ca. */
export async function chotHoCa(fd: FormData): Promise<KQ> {
  const nd = await layNguoiDungHienTai();
  if (!nd || nd.vaiTro === "chi_xem" || !duocXemMoiCa(nd)) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "ca_id"), ghiChu = chuoi(fd, "ghi_chu");
  if (!UUID.test(id)) return { loi: "Không tìm thấy ca." };
  if (chuoi(fd, "tien_mat_dem") === "" || so(fd, "tien_mat_dem") < 0) return { loi: "Nhập số tiền mặt đếm được trong két." };
  if (!ghiChu) return { loi: "Chốt hộ ca phải ghi chú lý do." };
  const db = sb();
  const { data: ca } = await db.from("ca_thu_ngan").select("chi_nhanh_id, thu_ngan_id, trang_thai").eq("id", id).maybeSingle();
  if (!ca || (nd.chiNhanhId && ca.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy ca." };
  if (ca.trang_thai !== "mo") return { loi: "Ca đã chốt rồi." };
  const dem = Math.round(so(fd, "tien_mat_dem"));
  const { data: r, error } = await db.rpc("chot_ho_ca_thu_ngan", { p_ca: id, p_nguoi: nd.nhanVienId, p_tien_dem: dem, p_ghi_chu: ghiChu });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "chot_ho_ca_thu_ngan", doi_tuong: "ca_thu_ngan", doi_tuong_id: id, chi_tiet: { thu_ngan_id: ca.thu_ngan_id, tien_mat_dem: dem, chenh_lech: r?.chenh_lech ?? null } });
  revalidatePath("/ban-hang/chot-ca");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, mang, soHoacNull } from "@/lib/form";
import { KHOANG_NGU_DONG } from "@/lib/danh-thuc";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const lamMoi = () => { revalidatePath("/khach-hang/ngu-dong"); revalidatePath("/khach-hang/viec-goi"); };

/** 2.6: tạo đợt đánh thức — chọn khoảng ngủ đông + nhóm khách (tuỳ chọn), số khách tối đa, người gọi (chia đều xoay vòng). Hàm DB danh_thuc_tao_dot lo chọn khách. */
export async function taoDotDanhThuc(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("khach.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ten = chuoi(fd, "ten").slice(0, 120);
  const kh = KHOANG_NGU_DONG.find((k) => k.ma === chuoi(fd, "khoang"));
  const nhom = chuoi(fd, "nhom_id"), cnGui = chuoi(fd, "chi_nhanh_id");
  const so = soHoacNull(fd, "so_khach") ?? 50;
  const nguoi = mang(fd, "nguoi_goi").filter((x) => UUID.test(x));
  if (ten.length < 2) return { loi: "Đặt tên đợt (ví dụ: Đánh thức khách trị nám tháng 12)." };
  if (!kh) return { loi: "Chọn khoảng ngủ đông." };
  if (!Number.isInteger(so) || so < 1 || so > 500) return { loi: "Số khách mỗi đợt từ 1 đến 500." };
  if (!nguoi.length) return { loi: "Chọn ít nhất một người gọi." };
  if (nhom && !UUID.test(nhom)) return { loi: "Nhóm khách không hợp lệ." };
  const cn = nd.chiNhanhId ?? (UUID.test(cnGui) ? cnGui : null);
  const { data, error } = await sb().rpc("danh_thuc_tao_dot", { p_ten: ten, p_cn: cn, p_tu: kh.tu, p_den: kh.den, p_nhom: nhom || null, p_so: so, p_nguoi: nguoi, p_tao_boi: nd.nhanVienId });
  if (error || !data) return { loi: thongBaoLoi(error) || "Chưa tạo được đợt." };
  await sb().from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "tao_dot_danh_thuc", doi_tuong: "danh_thuc_dot", doi_tuong_id: data, chi_tiet: { khoang: kh.ma, so, nguoi: nguoi.length } });
  lamMoi();
  return { ok: true };
}

/** Đóng đợt: khách của đợt rời màn Việc gọi hôm nay; số đếm quay lại vẫn xem được. Người gắn chi nhánh chỉ đóng đợt của chi nhánh mình. */
export async function dongDotDanhThuc(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("khach.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Đợt không hợp lệ." };
  let q = sb().from("danh_thuc_dot").update({ dong_luc: new Date().toISOString(), dong_boi: nd.nhanVienId }).eq("id", id).is("dong_luc", null);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data, error } = await q.select("id");
  if (error) return { loi: thongBaoLoi(error) };
  if (!data?.length) return { loi: "Đợt đã đóng hoặc không thuộc chi nhánh của bạn." };
  lamMoi();
  return { ok: true };
}

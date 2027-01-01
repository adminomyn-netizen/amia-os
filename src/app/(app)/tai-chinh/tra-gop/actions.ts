"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { chiaKy, KHOANG_CACH, ngayCacKy, SO_KY_TOI_DA } from "@/lib/tra-gop-tinh";
import type { ThongTinDong } from "@/components/ui/BieuMau";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Hoá đơn + nợ hiện tại (đúng cong_no_dong). Tài khoản gắn chi nhánh chỉ với hoá đơn chi nhánh mình. */
async function docHoaDon(hoaDonId: string, chiNhanhId: string | null) {
  if (!UUID.test(hoaDonId)) return null;
  const db = sb();
  const { data: h } = await db.from("hoa_don").select("id, ma, chi_nhanh_id, khach_id, trang_thai, huy_luc").eq("id", hoaDonId).maybeSingle();
  if (!h || (chiNhanhId && h.chi_nhanh_id !== chiNhanhId)) return null;
  const { data: n } = await db.rpc("tra_gop_no_hd", { p_hoa_don: h.id });
  return { ...h, conNo: Math.round(Number(n?.[0]?.con_no ?? 0)) };
}

/** Đọc các ô của hộp lập lịch, chia kỳ. Dùng chung cho xem trước và lưu. */
function tinhKy(fd: FormData, conNo: number): { ky: { den_han: string; so_tien: number }[] } | { loi: string } {
  const soKy = Math.trunc(so(fd, "so_ky")), ngayDau = chuoi(fd, "ngay_dau"), cach = chuoi(fd, "cach") || "thang", kyDau = Math.trunc(so(fd, "ky_dau"));
  if (!soKy) return { loi: `Nhập số kỳ (1–${SO_KY_TOI_DA}).` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayDau)) return { loi: "Chọn ngày đến hạn kỳ 1." };
  if (ngayDau < homNayHCM()) return { loi: "Ngày đến hạn kỳ 1 không được ở quá khứ." };
  if (!(cach in KHOANG_CACH)) return { loi: "Chọn khoảng cách giữa các kỳ." };
  const c = chiaKy(conNo, soKy, kyDau);
  if ("loi" in c) return c;
  const ngay = ngayCacKy(ngayDau, soKy, cach);
  return { ky: c.tien.map((t, i) => ({ den_han: ngay[i], so_tien: t })) };
}

/** Xem trước trong hộp lập lịch: từng kỳ ngày nào, bao nhiêu tiền (chưa ghi gì). */
export async function xemTruocTraGop(fd: FormData): Promise<{ dong: ThongTinDong[] }> {
  const nd = await kiemQuyen("tragop.lap");
  if (!nd) return { dong: [] };
  const h = await docHoaDon(chuoi(fd, "hoa_don_id"), nd.chiNhanhId);
  if (!h) return { dong: [] };
  const r = tinhKy(fd, h.conNo);
  if ("loi" in r) return { dong: [{ chu: r.loi, kieu: "cho" }] };
  return { dong: [{ chu: `Còn nợ ${tienVN(h.conNo)} chia ${r.ky.length} kỳ:` }, ...r.ky.map((k, i) => ({ chu: `Kỳ ${i + 1}: ${ngayVN(k.den_han)} · ${tienVN(k.so_tien)}` }))] };
}

/**
 * Lập lịch trả góp cho một hoá đơn còn nợ (Thu ngân / Kế toán / Chủ). Tổng các kỳ = đúng số còn nợ hiện tại; đã có lịch thì lịch cũ tự huỷ.
 * KHÔNG tạo dòng thanh toán nào: khách trả thì thu nợ như thường ở hoá đơn, lịch tự cập nhật đã trả / còn lại.
 */
export async function lapTraGop(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("tragop.lap");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const h = await docHoaDon(chuoi(fd, "hoa_don_id"), nd.chiNhanhId);
  if (!h) return { loi: "Không tìm thấy hoá đơn." };
  if (h.trang_thai !== "hoan_thanh" || h.huy_luc) return { loi: `Hoá đơn ${h.ma} chưa chốt hoặc đã huỷ.` };
  if (!h.khach_id) return { loi: "Hoá đơn khách lẻ không lập trả góp được." };
  const r = tinhKy(fd, h.conNo);
  if ("loi" in r) return r;
  const ghiChu = chuoiHoacNull(fd, "ghi_chu");
  if ((ghiChu?.length ?? 0) > 1000) return { loi: "Ghi chú tối đa 1000 chữ." };
  const db = sb();
  const { data: id, error } = await db.rpc("lap_tra_gop", { p_hoa_don: h.id, p_ky: r.ky, p_nguoi: nd.nhanVienId, p_ghi_chu: ghiChu });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "lap_tra_gop", doi_tuong: "hoa_don", doi_tuong_id: h.id, chi_tiet: { lich_id: id, so_ky: r.ky.length, ma: h.ma } });
  revalidatePath("/tai-chinh/tra-gop");
  return { ok: true };
}

/** Huỷ lịch đang hiệu lực (ghi lý do). Không đụng nợ / thanh toán. */
export async function huyTraGop(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("tragop.lap");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const lichId = chuoi(fd, "lich_id"), lyDo = chuoi(fd, "ly_do");
  if (!UUID.test(lichId)) return { loi: "Thiếu lịch." };
  if (!lyDo) return { loi: "Ghi lý do huỷ lịch." };
  if (lyDo.length > 500) return { loi: "Lý do tối đa 500 chữ." };
  const db = sb();
  const { data: l } = await db.from("tra_gop_lich").select("id, hoa_don_id, chi_nhanh_id").eq("id", lichId).maybeSingle();
  if (!l || (nd.chiNhanhId && l.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy lịch." };
  const { error } = await db.rpc("huy_tra_gop", { p_lich: l.id, p_nguoi: nd.nhanVienId, p_ly_do: lyDo });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "huy_tra_gop", doi_tuong: "hoa_don", doi_tuong_id: l.hoa_don_id, chi_tiet: { lich_id: l.id, ly_do: lyDo } });
  revalidatePath("/tai-chinh/tra-gop");
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { duocXemPhieuCoc } from "@/lib/phieu-coc-bm08";

type KQ = { ok?: true; loi?: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** BM08: ghi gói dự kiến + giá gói của một phiếu cọc (để in % cọc). Chỉ thêm dòng; ghi lại = dòng mới thay dòng cũ khi in. Không đụng tiền / thẻ. */
export async function ghiGoiBm08(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("khach.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "phieu_coc_id"), ten = chuoi(fd, "ten_goi"), gia = Math.round(so(fd, "gia_goi")), ghiChu = chuoiHoacNull(fd, "ghi_chu");
  if (!UUID.test(id)) return { loi: "Thiếu phiếu cọc." };
  if (!ten || ten.length > 300) return { loi: "Ghi tên gói / dịch vụ khách chốt (tối đa 300 chữ)." };
  if (!(gia > 0)) return { loi: "Nhập giá gói." };
  if ((ghiChu?.length ?? 0) > 1000) return { loi: "Ghi chú tối đa 1000 chữ." };
  const db = sb();
  const { data: p } = await db.from("phieu_coc").select("id, chi_nhanh_id, tu_van_id").eq("id", id).maybeSingle();
  if (!p || !duocXemPhieuCoc(nd, p)) return { loi: "Không tìm thấy phiếu cọc." };
  const { error } = await db.from("phieu_coc_bm08").insert({ phieu_coc_id: p.id, ten_goi: ten, gia_goi: gia, ghi_chu: ghiChu, nguoi_id: nd.nhanVienId });
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath(`/in/phieu-coc/${p.id}`);
  return { ok: true };
}

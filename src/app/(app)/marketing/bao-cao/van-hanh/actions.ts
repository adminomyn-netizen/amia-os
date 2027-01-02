"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull } from "@/lib/form";
import { laQuanTriPhong } from "@/lib/mkt-quan-tri";
import { laTabBc } from "@/lib/mkt-bao-cao";
import { LOI_CHUA_BAT, nguoiThaoTac, thieuBang } from "@/lib/mkt-quan-tri-db";

const NGAY = /^\d{4}-\d{2}-\d{2}$/;
/** Nhận xét quản lý + khó khăn trên báo cáo (chỉ thêm dòng). Chỉ Sếp hoặc quản trị phòng Marketing. Số liệu báo cáo tự tổng hợp, không nhập ở đây. */
export async function ghiNhanXet(fd: FormData): Promise<{ ok?: true; loi?: string }> {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!laQuanTriPhong(await nguoiThaoTac(nd))) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing ghi nhận xét báo cáo." };
  const loai = chuoi(fd, "loai"), tu = chuoi(fd, "tu"), den = chuoi(fd, "den"), nx = chuoiHoacNull(fd, "nhan_xet"), kk = chuoiHoacNull(fd, "kho_khan");
  if (!laTabBc(loai) || !NGAY.test(tu) || !NGAY.test(den) || den < tu) return { loi: "Kỳ báo cáo không hợp lệ." };
  if (!nx && !kk) return { loi: "Nhập nhận xét hoặc khó khăn." };
  if ((nx?.length ?? 0) > 3000 || (kk?.length ?? 0) > 3000) return { loi: "Tối đa 3000 ký tự mỗi ô." };
  const { error } = await sb().from("mkt_bc_nhan_xet").insert({ loai, tu, den, chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"), nhan_xet: nx, kho_khan: kk, nguoi_id: nd.nhanVienId });
  if (error) return { loi: thieuBang(error) ? LOI_CHUA_BAT : thongBaoLoi(error) };
  revalidatePath("/marketing/bao-cao/van-hanh");
  return { ok: true };
}

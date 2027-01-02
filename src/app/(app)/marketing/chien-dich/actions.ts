"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { docSoTrong, laLoaiHangMuc } from "@/lib/mkt-quan-tri";
import { LOI_CHUA_BAT, thieuBang } from "@/lib/mkt-quan-tri-db";

// Hạng mục chiến dịch (0486, đặc tả 6): owner, hạn, trọng số, chỉ tiêu, chi phí, rủi ro. Cần quyền "mkt.sua".
type KQ = { ok?: true; loi?: string };
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;

export async function luuHangMuc(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const cd = chuoi(fd, "chien_dich_id"), loai = chuoi(fd, "loai"), ten = chuoi(fd, "ten"), bd = chuoiHoacNull(fd, "bat_dau"), han = chuoiHoacNull(fd, "han");
  if (!cd || !ten) return { loi: "Nhập tên hạng mục." };
  if (!laLoaiHangMuc(loai)) return { loi: "Chọn loại hạng mục." };
  if ((bd && !NGAY.test(bd)) || (han && !NGAY.test(han)) || (bd && han && han < bd)) return { loi: "Ngày không hợp lệ (hạn sau ngày bắt đầu)." };
  const ts = docSoTrong(chuoi(fd, "trong_so"), 100);
  if (ts === undefined || ts === 0) return { loi: "Trọng số lớn hơn 0 (tối đa 100), hoặc để trống (= 1)." };
  const row = { loai, ten, owner_id: chuoiHoacNull(fd, "owner_id"), bat_dau: bd, han, trong_so: ts, chi_tieu: chuoiHoacNull(fd, "chi_tieu"), chi_phi: chuoi(fd, "chi_phi") === "" ? null : Math.max(0, Math.round(so(fd, "chi_phi"))), rui_ro: chuoiHoacNull(fd, "rui_ro") };
  const id = chuoi(fd, "id");
  const { error } = id ? await sb().from("mkt_cd_hang_muc").update(row).eq("id", id).eq("chien_dich_id", cd) : await sb().from("mkt_cd_hang_muc").insert({ ...row, chien_dich_id: cd, tao_boi: nd.nhanVienId });
  if (error) return loi(error);
  revalidatePath(`/marketing/chien-dich/${cd}`);
  return { ok: true };
}
export async function xoaHangMuc(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id"), cd = chuoi(fd, "chien_dich_id"), db = sb();
  const { count } = await db.from("mkt_viec").select("id", { count: "exact", head: true }).eq("hang_muc_id", id);
  if (count) return { loi: "Hạng mục đã có việc, không xoá được." };
  const { error } = await db.from("mkt_cd_hang_muc").delete().eq("id", id).eq("chien_dich_id", cd);
  if (error) return loi(error);
  revalidatePath(`/marketing/chien-dich/${cd}`);
  return { ok: true };
}

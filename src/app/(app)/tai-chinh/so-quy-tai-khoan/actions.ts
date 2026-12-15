"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, so } from "@/lib/form";
import { homNayHCM } from "@/lib/dinh-dang";

type KQ = { ok?: true; loi?: string };

/** Đặt số dư đầu kỳ của MỘT tài khoản ngân hàng tại một ngày bắt đầu (tiền có trong tài khoản đầu ngày đó, theo sao kê). Như số dư đầu của quỹ:
 *  đổi số hoặc ngày là đổi số dư mọi ngày sau nên bắt buộc lý do và có nhật ký. Người có quyền Khoá kỳ. */
export async function datSoDuTaiKhoan(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("ky.khoa");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (nd.chiNhanhId) return { loi: "Số dư tài khoản dùng chung nhiều chi nhánh, chỉ người xem toàn công ty đặt được." };
  const soDu = Math.round(so(fd, "so_du"));
  const lyDo = chuoi(fd, "ly_do");
  if (!Number.isInteger(soDu) || Math.abs(soDu) > 100_000_000_000) return { loi: "Số dư là số đồng, không quá 100 tỷ." };
  if (!lyDo) return { loi: "Nhập lý do (ghi vào nhật ký)." };
  const ngay = chuoi(fd, "ngay_bat_dau");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || ngay > homNayHCM()) return { loi: "Chọn ngày bắt đầu (không ở tương lai)." };
  const db = sb();
  const { data: t } = await db.from("tai_khoan_ngan_hang").select("id, so_du_dau, ngay_bat_dau").eq("id", chuoi(fd, "id")).maybeSingle();
  if (!t) return { loi: "Không tìm thấy tài khoản." };
  const { error } = await db.from("tai_khoan_ngan_hang").update({ so_du_dau: soDu, ngay_bat_dau: ngay, da_nhap_so_du: true }).eq("id", t.id);
  if (error) return { loi: thongBaoLoi(error) };
  const { error: loiNk } = await db.from("tai_khoan_so_du_nhat_ky").insert({ tai_khoan_id: t.id, nguoi_id: nd.nhanVienId, truoc: Number(t.so_du_dau), sau: soDu, ngay_truoc: t.ngay_bat_dau, ngay_sau: ngay, ly_do: lyDo });
  if (loiNk) console.error("[so-quy-tai-khoan] nhật ký:", loiNk.message);
  revalidatePath("/tai-chinh", "layout");
  return { ok: true };
}

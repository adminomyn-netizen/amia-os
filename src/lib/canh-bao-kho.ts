import "server-only";
import { sb } from "@/lib/db";
import { docSoCanhBao, KHOA_SO, type SoCanhBao } from "@/lib/canh-bao-kho-tinh";

/** Các số tạm và Kế toán trưởng đang đặt (cau_hinh). Thiếu dòng thì về mặc định. */
export async function laySoCanhBao(): Promise<SoCanhBao> {
  const { data } = await sb().from("cau_hinh").select("khoa, gia_tri").in("khoa", Object.values(KHOA_SO));
  return docSoCanhBao(data ?? []);
}

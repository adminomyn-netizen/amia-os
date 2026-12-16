import type { sb } from "@/lib/db";
import { tienVN } from "@/lib/dinh-dang";
import { chuCanhBao, type TheCongNo } from "@/lib/cong-no-the";

/** Cảnh báo thu ngân theo khách (mục 1.4 plan công nợ, migration 0400): thẻ đang làm quá tiền đã trả. Chỉ CẢNH BÁO, không chặn.
 *  Hàm này không kiểm công tắc / quyền: nơi gọi phải qua canhBaoChoNguoiDung (cong-no-canh-bao-nd.ts) để công tắc tắt thì không gọi RPC. */
export type CanhBaoThuThem = {
  khachId: string;
  /** Mỗi thẻ cần thu thêm: mã thẻ, tên gói, câu cảnh báo (chuCanhBao). */
  dong: { ma: string; ten: string; chu: string }[];
  /** Có thẻ không tách được theo hoá đơn mà khách còn nợ: "Khách còn nợ X, không tách được theo thẻ". Rỗng = không có. */
  khongTach: string;
};
export type KetQuaCanhBaoKhach = { khach_id: string; the: TheCongNo[]; khong_tach: number; no_khac: number };

/** Tối đa khách mỗi lượt gọi (khớp 0400). */
export const TOI_DA_KHACH_CANH_BAO = 60;

/** Dòng "nợ không tách được theo thẻ": TẠM TẮT (16/12) vì nhóm nợ này (gồm cả mỹ phẩm, dịch vụ lẻ) chưa được Kế toán soát; chỉ nhắc thẻ trong danh sách 0391 đã soát. */
export const HIEN_NO_KHONG_TACH = false;

/** Một khách từ kết quả RPC → khung cảnh báo; null khi không có gì để nhắc. */
export function dungCanhBao(r: KetQuaCanhBaoKhach, hienKhongTach = HIEN_NO_KHONG_TACH): CanhBaoThuThem | null {
  const dong = (r.the ?? []).filter((t) => t.canh).map((t) => ({ ma: t.ma ?? "", ten: t.ten ?? "", chu: chuCanhBao(t) }));
  const noKhac = Math.round(Number(r.no_khac) || 0);
  const khongTach = hienKhongTach && Number(r.khong_tach) > 0 && noKhac > 0 ? `Khách còn nợ ${tienVN(noKhac)}, không tách được theo thẻ` : "";
  return dong.length || khongTach ? { khachId: r.khach_id, dong, khongTach } : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cảnh báo cho nhiều khách một lượt (khách không có gì để nhắc thì không có trong kết quả). */
export async function canhBaoThuThemNhieu(db: ReturnType<typeof sb>, khachIds: string[]): Promise<Map<string, CanhBaoThuThem>> {
  const ids = [...new Set(khachIds)].filter((x) => UUID.test(x)).slice(0, TOI_DA_KHACH_CANH_BAO);
  const kq = new Map<string, CanhBaoThuThem>();
  if (!ids.length) return kq;
  const { data, error } = await db.rpc("cong_no_canh_bao_khach", { p_khach: ids });
  if (error) throw new Error(`Không đọc được cảnh báo công nợ của khách: ${error.message}`);
  for (const r of (data ?? []) as unknown as KetQuaCanhBaoKhach[]) {
    const cb = dungCanhBao(r);
    if (cb) kq.set(r.khach_id, cb);
  }
  return kq;
}

/** Cảnh báo của MỘT khách: danh sách thẻ cần thu thêm + câu cảnh báo; null khi không có. */
export async function canhBaoThuThem(db: ReturnType<typeof sb>, khachId: string): Promise<CanhBaoThuThem | null> {
  return (await canhBaoThuThemNhieu(db, [khachId])).get(khachId) ?? null;
}

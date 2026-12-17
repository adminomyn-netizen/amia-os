import type { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayVN } from "@/lib/dinh-dang";

/**
 * Đánh giá từng hoá đơn còn nợ: dịch vụ khách đã dùng so với tiền đã trả (cách Kế toán rà 16/12/2026, chị Dung).
 * - Dòng gói có thẻ: đã dùng = thành tiền × buổi đã làm / tổng buổi. Dòng khác (hoặc gói chưa thấy thẻ): tính là đã dùng hết.
 * - Nhân tỉ lệ tổng phải thu / tổng các dòng (giảm giá cả hoá đơn).
 * Chỉ để Kế toán xem và quyết; không tự xoá hay giảm nợ.
 */
export type KieuDanhGia = "co_the_clear" | "dang_toi" | "no_that";
export type DanhGiaNo = { kieu: KieuDanhGia; nhan: string; chiTiet: string; dung: number; lanCuoi: string | null };

export const NHAN_DANH_GIA: Record<KieuDanhGia, { ten: string; kieu: "tot" | "cho" | "loi" }> = {
  co_the_clear: { ten: "Có thể clear (Kế toán duyệt)", kieu: "tot" },
  dang_toi: { ten: "Khách còn đang tới", kieu: "cho" },
  no_that: { ten: "Nợ thật: dùng quá tiền trả", kieu: "loi" },
};

/** Khách không quay lại quá số ngày này thì coi là "lâu không quay lại". */
const NGAY_LAU = 183;
const tien = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;

export async function docDanhGiaNo(db: ReturnType<typeof sb>, hd: { id: string; tong_phai_thu: number | string; da_thu: number | string }[]) {
  const kq = new Map<string, DanhGiaNo>();
  const moc = congNgay(homNayHCM(), -NGAY_LAU);
  for (let i = 0; i < hd.length; i += 2000) {
    const phan = hd.slice(i, i + 2000);
    const { data } = await db.rpc("cong_no_danh_gia", { p_ids: phan.map((h) => h.id) });
    const theo = new Map((data ?? []).map((d) => [d.hoa_don_id, d]));
    for (const h of phan) {
      const d = theo.get(h.id);
      if (!d) continue;
      const phai = Number(h.tong_phai_thu), thu = Number(h.da_thu), tongDong = Number(d.tong_dong);
      const dung = Math.round(Number(d.dung_goc) * (tongDong > 0 ? phai / tongDong : 1));
      const lanCuoi = [d.hd_cuoi, d.buoi_cuoi].filter(Boolean).sort().pop() ?? null;
      const so = `Trả ${tien(thu)}, dùng ${tien(dung)}`;
      let kieu: KieuDanhGia, nhan: string;
      if (dung > thu + 1000) { kieu = "no_that"; nhan = `${so}, vượt ${tien(dung - thu)}.`; }
      else if (d.co_the && d.the_thu_hoi_het) { kieu = "co_the_clear"; nhan = `${so}. Thẻ đã thu hồi.`; }
      else if (!lanCuoi || lanCuoi < moc) { kieu = "co_the_clear"; nhan = `${so}. Lần cuối ${lanCuoi ? ngayVN(lanCuoi) : "không rõ"}.`; }
      else { kieu = "dang_toi"; nhan = `${so}. Lần cuối ${ngayVN(lanCuoi)}.`; }
      const chiTiet = d.chua_thay_the ? "Có gói chưa thấy thẻ, tạm tính đã dùng." : ""; // chị Dung 17/12: tóm tắt, không kê từng thẻ
      kq.set(h.id, { kieu, nhan, chiTiet, dung, lanCuoi });
    }
  }
  return kq;
}

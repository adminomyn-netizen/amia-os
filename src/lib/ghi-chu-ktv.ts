// Báo cáo ghi chú KTV (so sánh Seoul Spa 24/12/2026, mục 1): buổi Đã làm xong kèm ghi chú, ngày + nội dung lần tới; soát buổi thiếu ghi chú theo chuyên viên.
// Hàm thuần để kiểm thử; trang ở /the/cho-lam?tab=ghi_chu (tab của màn Khách chờ làm, không thêm menu).
import { congNgay } from "@/lib/dinh-dang";
import { coQuyen, type CoQuyen } from "@/lib/quyen";

/** Ai xem báo cáo: người sửa được hồ sơ điều trị ("hoso.sua": Chủ, Kỹ thuật, Quản lý, Bác sĩ) và vai Chỉ xem (giám sát).
 *  Chuyên viên trị liệu không xem ghi chú của mọi người ở đây (xem khách của mình ở tab "Của tôi" / hồ sơ khách). */
export const xemBaoCaoGhiChu = (nd: CoQuyen | null | undefined) => coQuyen(nd, "hoso.sua") || nd?.vaiTro === "chi_xem";

export const TOI_DA_NGAY_GHI_CHU = 31;
const DAT = /^\d{4}-\d{2}-\d{2}$/;
/** Khoảng ngày hợp lệ: mặc định 7 ngày tới hôm nay; đến không quá hôm nay, không trước từ, tối đa 31 ngày. */
export function chuanKhoangGhiChu(tu: string | undefined, den: string | undefined, homNay: string): { tu: string; den: string } {
  let d = DAT.test(den ?? "") ? den! : homNay;
  if (d > homNay) d = homNay;
  let t = DAT.test(tu ?? "") ? tu! : congNgay(d, -6);
  if (t > d) t = d;
  if (t < congNgay(d, -(TOI_DA_NGAY_GHI_CHU - 1))) t = congNgay(d, -(TOI_DA_NGAY_GHI_CHU - 1));
  return { tu: t, den: d };
}

export const thieuGhiChu = (r: { ghi_chu: string | null }) => !(r.ghi_chu ?? "").trim();

export type DemKtv = { nvId: string; tong: number; thieu: number };
/** Đếm buổi / buổi thiếu ghi chú theo chuyên viên. Buổi nhiều người làm thì tính cho MỖI người trong nv_ids (ai cũng có thể bấm Kết thúc và ghi).
 *  Sắp xếp: nhiều buổi thiếu trước, rồi nhiều buổi. */
export function demThieuTheoKtv(rows: readonly { nv_ids: readonly string[]; ghi_chu: string | null }[]): DemKtv[] {
  const m = new Map<string, DemKtv>();
  for (const r of rows) {
    const thieu = thieuGhiChu(r);
    for (const id of new Set(r.nv_ids)) {
      const d = m.get(id) ?? { nvId: id, tong: 0, thieu: 0 };
      d.tong++;
      if (thieu) d.thieu++;
      m.set(id, d);
    }
  }
  return [...m.values()].sort((a, b) => b.thieu - a.thieu || b.tong - a.tong || a.nvId.localeCompare(b.nvId));
}

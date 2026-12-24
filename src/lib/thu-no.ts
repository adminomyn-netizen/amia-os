/** Thu nợ nhiều hoá đơn một lúc (nút "Trả nợ" của báo cáo Khách hàng nợ, như SalonHero): mỗi hoá đơn được chọn thu NỐT toàn bộ số còn nợ. */
export const TOI_DA_DON_THU_NO = 50;

export type HoaDonNo = { id: string; ma: string; trang_thai: string; con_no: number | string; chi_nhanh_id: string };
export type DongThuNo = { hoa_don_id: string; ma: string; so_tien: number };
export type PhieuThuNo = { loi: string } | { loi?: undefined; dong: DongThuNo[]; tong: number };

/** Người thu chỉ thu nợ hoá đơn của chi nhánh mình (rà soát T01, 24/12/2026): cùng một luật cho thu nợ đơn lẻ và nhiều đơn.
 *  `chiNhanhNguoiThu` null = người không gắn chi nhánh (Chủ, Kỹ thuật, người xem mọi chi nhánh) thì không chặn, như trước.
 *  Không miễn theo "ban.toan_co_so": quyền đó là xem MỌI hoá đơn TRONG cơ sở (thay vì chỉ đơn mình lập), không phải thu hộ cơ sở khác. */
export function loiCoSoThuNo(chiNhanhNguoiThu: string | null | undefined, h: Pick<HoaDonNo, "ma" | "chi_nhanh_id">): string | null {
  return chiNhanhNguoiThu && h.chi_nhanh_id !== chiNhanhNguoiThu ? `Hoá đơn ${h.ma} không thuộc chi nhánh của bạn.` : null;
}

/** Kiểm các hoá đơn được chọn rồi lập các dòng thu. Một hoá đơn sai thì cả phiếu bị từ chối (không thu dở dang). */
export function lapPhieuThuNo(ids: string[], hds: HoaDonNo[], chiNhanhId: string | null): PhieuThuNo {
  const duy = [...new Set(ids.filter(Boolean))];
  if (duy.length === 0) return { loi: "Chọn ít nhất một hoá đơn còn nợ." };
  if (duy.length > TOI_DA_DON_THU_NO) return { loi: `Mỗi lần chỉ thu nợ tối đa ${TOI_DA_DON_THU_NO} hoá đơn.` };
  const theoId = new Map(hds.map((h) => [h.id, h]));
  const dong: DongThuNo[] = [];
  for (const id of duy) {
    const h = theoId.get(id);
    if (!h) return { loi: "Có hoá đơn không tồn tại, tải lại trang rồi chọn lại." };
    if (h.trang_thai !== "hoan_thanh") return { loi: `Hoá đơn ${h.ma} chưa hoàn thành hoặc đã huỷ, không thu nợ được.` };
    const loiCs = loiCoSoThuNo(chiNhanhId, h);
    if (loiCs) return { loi: loiCs };
    const no = Number(h.con_no);
    if (!(no > 0)) return { loi: `Hoá đơn ${h.ma} không còn nợ, tải lại trang rồi chọn lại.` };
    dong.push({ hoa_don_id: h.id, ma: h.ma, so_tien: no });
  }
  return { dong, tong: dong.reduce((s, d) => s + d.so_tien, 0) };
}

/** Ship COD chưa về quỹ (rà soát 10.3, 24/12/2026): tiền COD còn ở bên giao hàng (quyCuaPhuongThuc("ship_cod") = null, v_so_quy không ghi),
 *  nên báo cáo Doanh thu không tính vào Thực thu mà hiện riêng cột "COD chờ về". Trừ cả phần đơn mới / nợ cũ để Thu đơn mới + Thu nợ cũ vẫn = Thực thu.
 *  Số COD lấy từ bc_cod_ngay (0423). bc_doanh_thu_ngay giữ nguyên (trang chủ, tổng quan dùng chung). */
export type CodNgay = { cod_moi: number | string | null; cod_no_cu: number | string | null };

export function tachCodThucThu<T extends { thuc_thu: number; thu_don_moi: number; thu_no_cu: number }>(r: T, cod: CodNgay | null | undefined): T & { cod_cho_ve: number } {
  const moi = Number(cod?.cod_moi ?? 0) || 0, cu = Number(cod?.cod_no_cu ?? 0) || 0;
  return { ...r, thu_don_moi: r.thu_don_moi - moi, thu_no_cu: r.thu_no_cu - cu, thuc_thu: r.thuc_thu - moi - cu, cod_cho_ve: moi + cu };
}

/** Bảng tra COD theo ngày (khoá "yyyy-mm-dd"). */
export const codTheoNgay = (ds: ({ ngay: string } & CodNgay)[] | null | undefined) => new Map((ds ?? []).map((r) => [r.ngay, r]));

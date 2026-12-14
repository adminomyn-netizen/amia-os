// Số dư chạy của sổ quỹ — cùng quy tắc với hàm so_quy_tong (0387), để Tồn đầu kỳ + từng dòng = Tồn cuối kỳ = Tồn hiện tại:
//  - phiếu đã đảo và dòng đảo không tính (cặp gốc + đảo cộng lại bằng 0, kể cả khi hai dòng nằm ở hai kỳ khác nhau);
//  - dòng trước ngày bắt đầu của quỹ (quy.ngay_bat_dau) không tính.
export type DongSoQuy = { ngay: string | null; quy_id: string | null; bien_dong: number | string | null; da_dao: boolean | null; nguon: string | null };

export const laDongDao = (r: Pick<DongSoQuy, "da_dao" | "nguon">) => !!r.da_dao || r.nguon === "dao_phieu";
export const truocBatDau = (r: Pick<DongSoQuy, "ngay" | "quy_id">, batDau: ReadonlyMap<string, string | null | undefined>) => {
  const bd = batDau.get(r.quy_id ?? "");
  return !!bd && (r.ngay ?? "") < bd;
};

/** Gắn số dư chạy cho các dòng (đã xếp theo thời gian). Dòng không tính (`tinh = false`) giữ nguyên số dư dòng trước. */
export function soDuChay<T extends DongSoQuy>(dong: T[], dau: number, batDau: ReadonlyMap<string, string | null | undefined>): (T & { du: number; tinh: boolean; truocDauKy: boolean })[] {
  let du = dau;
  return dong.map((r) => {
    const truocDauKy = truocBatDau(r, batDau);
    const tinh = !laDongDao(r) && !truocDauKy;
    if (tinh) du += Number(r.bien_dong ?? 0);
    return { ...r, du, tinh, truocDauKy };
  });
}

/** Gợi ý đặt hàng (thiết kế mục 1.6), phần thuần. Chỉ gợi ý, không tạo đơn. */
export type DongTon = { san_pham_id: string; ton: number; toiThieu: number; toiDa: number | null; xuatBq: number; ngayGiao: number };
export type GoiY = DongTon & { lyDo: "sap_het" | "duoi_muc"; soLuong: number };

/** Cần đặt khi tồn dưới mức tối thiểu, hoặc đang xuất đều mà còn đủ dùng ≤ (ngày giao + 2).
 *  Đặt tới mức tối đa; chưa đặt mức tối đa thì bù tới mức lớn hơn giữa tối thiểu và lượng dùng (ngày giao + 14 ngày). Làm tròn lên. */
export function goiYDatHang(ds: DongTon[]): GoiY[] {
  return ds.flatMap((d) => {
    const sapHet = d.xuatBq > 0 && Math.max(0, d.ton) / d.xuatBq <= d.ngayGiao + 2;
    if (!sapHet && !(d.toiThieu > 0 && d.ton < d.toiThieu)) return [];
    const dich = d.toiDa != null && d.toiDa > 0 ? d.toiDa : Math.max(d.toiThieu, d.xuatBq * (d.ngayGiao + 14));
    // Tồn âm là sổ sai: không cộng phần âm vào số đặt.
    const soLuong = Math.ceil(Math.round((dich - Math.max(0, d.ton)) * 1000) / 1000);
    return soLuong > 0 ? [{ ...d, lyDo: sapHet ? "sap_het" as const : "duoi_muc" as const, soLuong }] : [];
  });
}

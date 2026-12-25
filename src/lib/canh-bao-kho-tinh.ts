/** Phần thuần của màn Cảnh báo (bảng canh_bao, 0431) và khối số tạm ở Cài đặt. Không đọc dữ liệu. */

export const NHAN_LOAI: Record<string, string> = {
  ton_am: "Tồn âm", het_hang: "Hết hàng", sap_het: "Sắp hết", ton_thap: "Tồn thấp", vuot_toi_da: "Vượt tối đa",
  can_han: "Cận hạn", do_han: "Sát hạn", qua_han: "Quá hạn", chenh_kiem_ke: "Chênh kiểm kê", chuyen_kho_treo: "Chuyển kho treo",
  hang_dung: "Hàng đứng", nhap_gia_lech: "Giá nhập lệch",
  lech_thu_hoa_don: "Lệch tiền thu hoá đơn", lech_so_quy: "Lệch Sổ quỹ",
};
export const NHAN_MANG: Record<string, string> = { kho: "Kho", cong_no_thu: "Công nợ phải thu", cong_no_tra: "Công nợ phải trả", quy: "Quỹ", doi_chieu: "Đối chiếu", thue: "Thuế", noi_bo: "Nội bộ" };
export const NHAN_MUC: Record<string, string> = { do: "Đỏ", vang: "Vàng", xanh: "Xanh" };
/** Loại chỉ người có "gia_von.xem" được thấy (lộ biến động giá nhập). */
export const LOAI_CAN_GIA_VON = "nhap_gia_lech";
export const LY_DO_TOI_THIEU = 10;

/** Đóng cảnh báo (mục 0.1 xu_ly_canh_bao_kho): người nhập kho hoặc duyệt kho (thủ kho, quản lý, kế toán, Chủ). */
export const QUYEN_XU_LY = ["kho.nhap", "kho.duyet"] as const;
/** "Bỏ qua": chỉ Chủ hoặc người được đặt làm Kế toán trưởng. */
export const duocBoQua = (vaiTro: string, nhanVienId: string, keToanTruong: string | null | undefined) => vaiTro === "chu" || (!!keToanTruong && keToanTruong === nhanVienId);

export type SoCanhBao = { hanMucChi: number; kiemKePct: number; kiemKeTien: number; tranTienMat: number; keToanTruong: string; chanLoQuaHan: boolean };
export const KHOA_SO = {
  hanMucChi: "canh_bao.chi_han_muc_ktt", kiemKePct: "canh_bao.kiem_ke_pct", kiemKeTien: "canh_bao.kiem_ke_tien",
  tranTienMat: "canh_bao.tran_tien_mat", keToanTruong: "ke_toan.ke_toan_truong", chanLoQuaHan: "kho.chan_xuat_lo_qua_han",
} as const;
const MAC_DINH: SoCanhBao = { hanMucChi: 5_000_000, kiemKePct: 2, kiemKeTien: 500_000, tranTienMat: 10_000_000, keToanTruong: "", chanLoQuaHan: false };

export function docSoCanhBao(dong: { khoa: string; gia_tri: string }[]): SoCanhBao {
  const m = new Map(dong.map((d) => [d.khoa, d.gia_tri]));
  const n = (khoa: string, md: number) => { const x = m.get(khoa); return x == null || x === "" || !Number.isFinite(Number(x)) ? md : Number(x); };
  return {
    hanMucChi: n(KHOA_SO.hanMucChi, MAC_DINH.hanMucChi), kiemKePct: n(KHOA_SO.kiemKePct, MAC_DINH.kiemKePct), kiemKeTien: n(KHOA_SO.kiemKeTien, MAC_DINH.kiemKeTien),
    tranTienMat: n(KHOA_SO.tranTienMat, MAC_DINH.tranTienMat), keToanTruong: m.get(KHOA_SO.keToanTruong) ?? "", chanLoQuaHan: m.get(KHOA_SO.chanLoQuaHan) === "1",
  };
}

export function loiSoCanhBao(s: SoCanhBao): string | null {
  const tien = (x: number) => Number.isInteger(x) && x >= 0 && x <= 100_000_000_000;
  if (!tien(s.hanMucChi)) return "Hạn mức chi chưa đúng.";
  if (!Number.isFinite(s.kiemKePct) || s.kiemKePct <= 0 || s.kiemKePct > 100) return "Tỉ lệ chênh kiểm kê phải trong khoảng 0 đến 100%.";
  if (!tien(s.kiemKeTien)) return "Ngưỡng tiền chênh kiểm kê chưa đúng.";
  if (!tien(s.tranTienMat)) return "Trần tiền mặt chưa đúng.";
  if (s.keToanTruong && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s.keToanTruong)) return "Chọn lại Kế toán trưởng.";
  return null;
}

export function dongSoCanhBao(s: SoCanhBao) {
  return [
    { khoa: KHOA_SO.hanMucChi, gia_tri: String(s.hanMucChi) }, { khoa: KHOA_SO.kiemKePct, gia_tri: String(s.kiemKePct) },
    { khoa: KHOA_SO.kiemKeTien, gia_tri: String(s.kiemKeTien) }, { khoa: KHOA_SO.tranTienMat, gia_tri: String(s.tranTienMat) },
    { khoa: KHOA_SO.keToanTruong, gia_tri: s.keToanTruong }, { khoa: KHOA_SO.chanLoQuaHan, gia_tri: s.chanLoQuaHan ? "1" : "0" },
  ];
}

import { gioVN } from "@/lib/dinh-dang";
import type { TrangThaiXuat } from "@/lib/phieu-thu-xuat-hd-tinh";

/**
 * Phần tính thuần (có test, không đụng CSDL) của cổng CHỈ ĐỌC /api/msc/can-xuat-hoa-don cho MSC OS (bot noibo nhắc Kế toán 16h, 17h; 29/12/2026).
 * Dữ liệu lấy ĐÚNG hàm của màn Tài chính › Cần xuất hoá đơn (layPhieuXuatHd, phiếu thu TCB/VCB, trạng thái từ phieu_thu_xuat_hoa_don).
 * Trả mã + tên khách, MST, dịch vụ; KHÔNG SĐT, email, địa chỉ, ghi chú.
 */
export const PHAM_VI_CAN_XUAT_HD = "msc.can_xuat_hd";
export const LINK_MAN_CAN_XUAT_HD = "https://lammec.mscvn.com/tai-chinh/can-xuat-hoa-don";

export type PhieuVao = {
  taoLuc: string; maPhieu: string; maHoaDon: string; khachMa: string; khachTen: string; mst: string; dichVu: string[];
  nganHang: "TCB" | "VCB"; soTien: number; trangThai: TrangThaiXuat; xuat: { soHoaDon: string } | null;
};
export type TrangThaiRa = "chua_xuat" | "da_xuat" | "dao_huy";
const TT: Record<TrangThaiXuat, TrangThaiRa> = { chua: "chua_xuat", da: "da_xuat", huy: "dao_huy" };

export const DINH_NGHIA_CAN_XUAT_HD = {
  dong: "Mỗi phiếu thu (tiền vào) tài khoản Techcombank / Vietcombank có ngày thu = ngay, cùng danh sách màn AMIA › Tài chính › Cần xuất hoá đơn (toàn bộ chi nhánh). OCB, tiền mặt, thẻ tiền không lấy. Xếp theo giờ tạo phiếu.",
  trang_thai: "chua_xuat = chưa đánh dấu xuất; da_xuat = Kế toán đã đánh dấu kèm số hoá đơn (so_hd); dao_huy = phiếu đã bị đảo hoặc hoá đơn bán đã huỷ (nếu so_hd có giá trị: đã xuất rồi mới đảo/huỷ, cần điều chỉnh trên meInvoice).",
  tong: "so_phieu / so_tien = phiếu còn hiệu lực (chua_xuat + da_xuat), giống ô \"Tổng phiếu thu TCB/VCB\" trên màn; dao_huy tính riêng, không cộng vào tổng.",
  don_vi: "Tiền: đồng (VND). Giờ: giờ Việt Nam (HH:mm).",
} as const;

export function ghepCanXuatHd(ngay: string, taoLuc: string, ds: PhieuVao[]) {
  const dong = ds.map((p) => ({
    gio: gioVN(p.taoLuc), ma_phieu: p.maPhieu, ma_hd: p.maHoaDon, ma_kh: p.khachMa || null, ten_kh: p.khachTen, mst: p.mst || null,
    dich_vu: p.dichVu.join(", "), tai_khoan: p.nganHang, so_tien: Math.round(p.soTien), trang_thai: TT[p.trangThai], so_hd: p.xuat?.soHoaDon ?? null,
  }));
  const nhom = (tt: TrangThaiRa) => { const l = dong.filter((r) => r.trang_thai === tt); return { so_phieu: l.length, so_tien: l.reduce((s, r) => s + r.so_tien, 0) }; };
  const chua_xuat = nhom("chua_xuat"), da_xuat = nhom("da_xuat"), dao_huy = nhom("dao_huy");
  return {
    ngay, tao_luc: taoLuc,
    tong: { so_phieu: chua_xuat.so_phieu + da_xuat.so_phieu, so_tien: chua_xuat.so_tien + da_xuat.so_tien, chua_xuat, da_xuat, dao_huy },
    dong,
    link_man: `${LINK_MAN_CAN_XUAT_HD}?ngay=${ngay}`,
    dinh_nghia: { ...DINH_NGHIA_CAN_XUAT_HD },
  };
}

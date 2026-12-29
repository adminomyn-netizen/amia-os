// Dòng Excel nhập khẩu hoá đơn MISA meInvoice (mẫu "Hóa đơn GTGT — một thuế suất", sheet "Hóa đơn GTGT"), từ phiếu thu TCB/VCB.
// Mỗi phiếu thu = một hoá đơn (một "Số thứ tự hóa đơn") một dòng hàng. Số tiền phiếu là tiền khách đã trả (đã gồm VAT nếu hoá đơn có VAT):
// có thuế suất thì tách tiền trước thuế + tiền thuế; chưa có thuế suất thì để trống để Kế toán điền.
import { ngayVN } from "@/lib/dinh-dang";

export const COT_MEINVOICE = [
  "Số thứ tự hóa đơn (*)", "Mã đơn vị lập hóa đơn (*)", "Ngày hóa đơn", "Tên khách hàng", "Địa chỉ", "Mã số thuế", "Người mua hàng", "Email", "Hình thức thanh toán",
  "Tên hàng hóa/dịch vụ", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền", "Thuế suất GTGT (%)", "Tiền thuế GTGT",
] as const;

export type NguonDongMeinvoice = {
  ngay: string; khachTen: string; nguoiMua: string; mst: string; diaChi: string; email: string; phuongThuc: string;
  dichVu: string[]; maHoaDon: string; soTien: number; vatPct: number;
};

/** Tên dòng hàng: các dịch vụ/sản phẩm trên hoá đơn bán (tên xuất nếu Kế toán đã sửa), tối đa 3 tên rồi "…". */
export function tenDongHang(dichVu: string[], maHoaDon: string) {
  const ten = [...new Set(dichVu.map((x) => x.trim()).filter(Boolean))];
  if (!ten.length) return `Thanh toán hoá đơn ${maHoaDon}`;
  return ten.length > 3 ? `${ten.slice(0, 3).join(", ")}, …` : ten.join(", ");
}

/** Tách tiền đã gồm VAT thành trước thuế + thuế (làm tròn đồng, tổng luôn bằng số tiền phiếu). */
export function tachVat(soTien: number, vatPct: number) {
  if (!(vatPct > 0)) return { truocThue: soTien, thue: null as number | null };
  const truocThue = Math.round(soTien / (1 + vatPct / 100));
  return { truocThue, thue: soTien - truocThue };
}

export function dongMeinvoice(p: NguonDongMeinvoice, stt: number) {
  const { truocThue, thue } = tachVat(p.soTien, p.vatPct);
  return [
    stt, "", ngayVN(p.ngay), p.nguoiMua, p.diaChi, p.mst, p.khachTen === "Khách lẻ" ? "" : p.khachTen, p.email, p.phuongThuc === "tien_mat" ? "Tiền mặt" : "Chuyển khoản",
    tenDongHang(p.dichVu, p.maHoaDon), "Lần", 1, truocThue, truocThue, p.vatPct > 0 ? p.vatPct : "", thue ?? "",
  ];
}

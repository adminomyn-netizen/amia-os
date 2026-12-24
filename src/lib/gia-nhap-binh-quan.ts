// Giá nhập (giá vốn / 1 đơn vị DÙNG) theo BÌNH QUÂN GIA QUYỀN khi nhập kho (rà soát 24/12/2026, hạng 4):
// trước đây mỗi lần nhập ghi đè san_pham.gia_nhap_don_vi bằng đơn giá lần cuối → một lần nhập hàng tặng 0đ hoặc gõ giá hộp thay giá ống
// làm sai cả Giá trị tồn kho lẫn Giá vốn định mức. Công thức này phải khớp với bản SQL trong 0427 (nhan_hang_don_mua).

/** Ngưỡng cảnh báo đơn giá lần này lệch so với giá vốn hiện tại (không chặn, chỉ báo). */
export const NGUONG_LECH_GIA = 0.3;

const lam4 = (x: number) => Math.round(x * 10000) / 10000;

export type DauVaoNhap = {
  /** Số người nhập gõ vào ô Số lượng. */
  soLuong: number;
  /** "dung" = số theo đơn vị dùng (mặc định); "mua" = số theo đơn vị mua, nhân hệ số quy đổi ra đơn vị dùng. */
  nhapTheo: "dung" | "mua";
  /** san_pham.he_so_quy_doi: 1 đơn vị mua = ? đơn vị dùng. */
  heSo: number | null;
  /** Tổng tiền trên chứng từ; null = không nhập (không đổi giá vốn). */
  tongTien: number | null;
  /** Đánh dấu hàng tặng / khuyến mãi: không kéo giá bình quân. */
  hangTang: boolean;
};

/** tongKhong: tổng tiền 0đ mà KHÔNG đánh dấu hàng tặng → coi như chưa có giá (giữ giá vốn, như trước) và báo người nhập.
 *  (Ô tiền gửi "0" khi gõ rồi xoá, nên 0đ không đánh dấu dễ là nhập sót, không cho kéo giá bình quân.) */
export type KetQuaQuyDoi = { ok: { slDung: number; donGiaDung: number | null; tongKhong: boolean } } | { loi: string };

/** Quy số lượng + đơn giá về đơn vị DÙNG. */
export function quyVeDonViDung(v: DauVaoNhap): KetQuaQuyDoi {
  if (!(v.soLuong > 0)) return { loi: "Số lượng nhập phải lớn hơn 0." };
  if (v.tongTien != null && !(v.tongTien >= 0)) return { loi: "Tổng tiền nhập không được âm." };
  let slDung = v.soLuong;
  if (v.nhapTheo === "mua") {
    if (!(v.heSo != null && v.heSo > 0)) return { loi: "Vật tư này chưa khai hệ số quy đổi đơn vị mua → đơn vị dùng (Chuẩn hoá vật tư). Nhập theo đơn vị dùng." };
    slDung = v.soLuong * v.heSo;
  }
  slDung = Math.round(slDung * 1000) / 1000; // kho_so_cai.so_luong numeric(14,3)
  if (v.hangTang) return { ok: { slDung, donGiaDung: 0, tongKhong: false } };
  if (v.tongTien === 0) return { ok: { slDung, donGiaDung: null, tongKhong: true } };
  return { ok: { slDung, donGiaDung: v.tongTien == null ? null : lam4(v.tongTien / slDung), tongKhong: false } };
}

export type KetQuaBinhQuan = {
  /** Giá mới ghi vào san_pham.gia_nhap_don_vi; null = giữ nguyên giá cũ. */
  giaMoi: number | null;
  /** Đơn giá lần này lệch > 30% so với giá cũ (chỉ xét khi giá cũ > 0, không xét hàng tặng). */
  lechPct: number | null;
  /** Dòng giá 0 không đánh dấu hàng tặng: vẫn tính vào bình quân nhưng phải báo. */
  giaKhongKhongDanhDau: boolean;
};

/**
 * Bình quân gia quyền: (tồn × giá cũ + số nhập × đơn giá) / (tồn + số nhập).
 * Tồn ≤ 0 hoặc giá cũ chưa có → lấy đơn giá lần này. Không có đơn giá (không nhập tổng tiền) hoặc hàng tặng → giữ giá cũ.
 */
export function tinhGiaBinhQuan(p: { tonHienCo: number; giaCu: number | null; slNhap: number; donGia: number | null; hangTang: boolean }): KetQuaBinhQuan {
  const ko = { giaMoi: null, lechPct: null, giaKhongKhongDanhDau: false };
  if (p.hangTang || p.donGia == null || !(p.slNhap > 0)) return ko;
  const giaCu = p.giaCu == null ? null : Number(p.giaCu);
  const ton = Number(p.tonHienCo) || 0;
  const lech = giaCu != null && giaCu > 0 ? Math.abs(p.donGia - giaCu) / giaCu : null;
  const lechPct = lech != null && lech > NGUONG_LECH_GIA ? Math.round(lech * 1000) / 10 : null;
  const giaMoi = ton <= 0 || giaCu == null ? p.donGia : (ton * giaCu + p.slNhap * p.donGia) / (ton + p.slNhap);
  return { giaMoi: lam4(giaMoi), lechPct, giaKhongKhongDanhDau: p.donGia === 0 };
}

/** Câu cảnh báo sau khi nhập (không chặn). Người không xem được giá vốn chỉ nhận câu chung, không có số để suy ngược giá vốn. */
export function cauCanhBaoNhap(kq: KetQuaBinhQuan, p: { xemGia: boolean; giaCu: number | null; donGia: number | null; tongKhong?: boolean }): string | undefined {
  const cau: string[] = [];
  if (kq.lechPct != null) {
    cau.push(p.xemGia && p.giaCu != null && p.donGia != null
      ? `Đơn giá lần này ${p.donGia.toLocaleString("vi-VN")}đ/đv dùng lệch ${kq.lechPct.toLocaleString("vi-VN")}% so với giá vốn hiện tại ${Number(p.giaCu).toLocaleString("vi-VN")}đ.`
      : "Đơn giá lần này lệch hơn 30% so với giá vốn hiện tại.");
    cau.push("Kiểm lại đơn vị (hộp hay ống/ml), số lượng và tổng tiền; nhập sai thì lập phiếu điều chỉnh.");
  }
  if (p.tongKhong) cau.push("Tổng tiền 0đ mà không đánh dấu hàng tặng: chưa cập nhật giá vốn. Nếu là hàng tặng/khuyến mãi thì lần sau bật “Hàng tặng”; nếu có tiền thì báo người có quyền sửa giá vốn.");
  if (kq.giaKhongKhongDanhDau) cau.push("Tổng tiền 0đ mà không đánh dấu hàng tặng: giá vốn bình quân đã bị kéo xuống. Nếu là hàng tặng/khuyến mãi, lần sau bật “Hàng tặng”.");
  return cau.length ? `Đã nhập kho. Lưu ý: ${cau.join(" ")}` : undefined;
}

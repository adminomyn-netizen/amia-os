/** Tên gọn một tài khoản ngân hàng để chọn / hiện: ngân hàng · …4 số cuối · chủ tài khoản (không in cả số tài khoản). */
export const nhanTaiKhoan = (t: { ngan_hang: string; so_tai_khoan: string; chu_tai_khoan: string }) =>
  `${t.ngan_hang.replace(/^Ng[âa]n h[àa]ng\s+/i, "")} · …${t.so_tai_khoan.replace(/\s+/g, "").slice(-4)} · ${t.chu_tai_khoan}`;

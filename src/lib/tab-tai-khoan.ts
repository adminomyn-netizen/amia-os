/** Hai màn tài khoản gộp một lối trên menu (25/12): menu chỉ còn "Tài khoản & phân quyền", màn danh sách đăng nhập mở bằng tab.
 *  Cả hai trang đều đòi "hethong.phanquyen" nên tab không cần ẩn hiện riêng. */
export const TAB_TAI_KHOAN = [
  { ten: "Tài khoản & phân quyền", duongDan: "/nhan-vien" },
  { ten: "Tài khoản đăng nhập", duongDan: "/cai-dat/tai-khoan-dang-nhap" },
] as const;
export type DuongDanTaiKhoan = (typeof TAB_TAI_KHOAN)[number]["duongDan"];

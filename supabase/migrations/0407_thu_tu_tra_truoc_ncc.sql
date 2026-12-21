-- 21/12/2026 chị Dung: "Trả trước NCC" đứng liền sau 4 khoản Thanh toán mua hàng (thu_tu 140-143), không tách nhóm riêng ở cuối danh sách.
update public.loai_thu_chi set thu_tu = 144 where ma = 'tra_truoc_ncc';

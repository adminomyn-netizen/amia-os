-- 0473 — Đảo cặp thu/hoàn của hoá đơn HD000248 (đã huỷ 28/12/2026). Chạy SAU 0472.
-- Khoản thu 2.000.000 CK ngày 25/12 (bd62cbec…) là ghi trùng (tiền khách đã ghi đủ ở hoá đơn khác); khi huỷ đơn, huy_hoa_don cũ sinh dòng hoàn
-- 2.000.000 ngày 28/12 (c1ad1ee9…) → hiện thành phiếu chi sai. Kế toán trưởng duyệt 28/12: đảo CẢ HAI dòng, không xoá.
-- Thứ tự: đảo dòng hoàn trước (thêm thu ngày 28/12) rồi đảo dòng thu (thêm hoàn ngày 25/12) để không vướng kiểm "hoàn vượt số đã thu".
-- Người ghi = người đã huỷ hoá đơn (nguoi_id của dòng hoàn c1ad1ee9…). Tệp không mở giao dịch riêng.

select public.dao_dong_thanh_toan_hd_huy('c1ad1ee9-d998-489f-be3e-ad3c595b961a',
  'Thu ghi trùng, kế toán trưởng duyệt 28/12',
  (select nguoi_id from public.thanh_toan where id = 'c1ad1ee9-d998-489f-be3e-ad3c595b961a'));

select public.dao_dong_thanh_toan_hd_huy('bd62cbec-c7f6-4495-bda5-8ccd61138d43',
  'Thu ghi trùng, kế toán trưởng duyệt 28/12',
  (select nguoi_id from public.thanh_toan where id = 'c1ad1ee9-d998-489f-be3e-ad3c595b961a'));

-- Kiểm sau khi chạy (mong đợi: 4 dòng; mỗi ngày 25/12 và 28/12 có 1 thu + 1 hoàn 2.000.000, ròng 0; hoa_don.da_thu = 0):
-- select id, loai, so_tien, ngay, dao_cua_id, so_phieu, ghi_chu from public.thanh_toan
--  where hoa_don_id = '70779917-78ab-4f24-a80f-3ef39b0b2de9' order by tao_luc;
-- select ngay, sum(case loai when 'thu' then so_tien else -so_tien end) as rong from public.thanh_toan
--  where hoa_don_id = '70779917-78ab-4f24-a80f-3ef39b0b2de9' group by ngay order by ngay;
-- select ma, trang_thai, da_thu from public.hoa_don where id = '70779917-78ab-4f24-a80f-3ef39b0b2de9';

-- Đảo ngược (chỉ khi cần trả về như trước 0473): đảo 2 dòng mới, dòng hoàn mới trước rồi dòng thu mới.
-- select public.dao_dong_thanh_toan_hd_huy((select id from public.thanh_toan where dao_cua_id = 'bd62cbec-c7f6-4495-bda5-8ccd61138d43'),
--   'Trả lại 0473', (select nguoi_id from public.thanh_toan where id = 'c1ad1ee9-d998-489f-be3e-ad3c595b961a'));
-- select public.dao_dong_thanh_toan_hd_huy((select id from public.thanh_toan where dao_cua_id = 'c1ad1ee9-d998-489f-be3e-ad3c595b961a'),
--   'Trả lại 0473', (select nguoi_id from public.thanh_toan where id = 'c1ad1ee9-d998-489f-be3e-ad3c595b961a'));

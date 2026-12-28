-- 0469: chuông cập nhật TỨC THỜI khi có yêu cầu điều chỉnh thẻ mới / được duyệt / bị từ chối / bị huỷ (kế toán 28/12/2026:
-- người duyệt phải thấy thông báo ngay). Chỉ THÊM một trigger gọi hàm sẵn có bao_canh_bao_doi (0021): phát tín hiệu rỗng trên kênh
-- 'canh-bao' để máy đang mở hỏi lại /api/canh-bao. Không đổi bảng, không đổi dữ liệu. Chưa chạy thì chuông vẫn hiện (tự hỏi lại 5 phút/lần,
-- khi mở chuông, khi quay lại tab) + thông báo đẩy vẫn gửi ngay.
drop trigger if exists bao_yeu_cau_the_doi on public.the_yeu_cau_dieu_chinh;
create trigger bao_yeu_cau_the_doi after insert or update on public.the_yeu_cau_dieu_chinh for each statement execute function public.bao_canh_bao_doi();

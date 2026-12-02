-- 0369: công tắc + ngưỡng cho các quy định trong "AMIA OS CRM – Đặc tả chi tiết" (BẢN CHỐT 02/12/2026, chị Lâm).
-- Mọi công tắc CHẶN mặc định 0 = chỉ cảnh báo (chuông + báo cáo), chưa chặn ai. Chị bật 1 từng cái khi muốn chặn thật.
-- Ngưỡng (ngày, %) nằm ở đây để sửa không cần đổi mã. Thêm cột dịch vụ "chống chỉ định khi mang thai".
insert into public.cau_hinh (khoa, gia_tri, ghi_chu) values
  -- Nhóm nợ 1–4 (mục H): nhóm 1 còn trong hạn; nhóm 2 quá hạn từ N ngày; nhóm 3 từ N ngày; nhóm 4 từ N ngày. Không tính phạt, không cộng lãi.
  ('no.nhom2_tu_ngay', '1',  'Nhóm nợ 2: quá hạn từ bao nhiêu ngày (mặc định 1 đến 7).'),
  ('no.nhom3_tu_ngay', '8',  'Nhóm nợ 3: quá hạn từ bao nhiêu ngày (mặc định 8 đến 14).'),
  ('no.nhom4_tu_ngay', '15', 'Nhóm nợ 4: quá hạn từ bao nhiêu ngày (mặc định trên 14) → chờ xử lý theo hợp đồng công nợ.'),
  ('no.khoa_dat_lich_nhom3', '0', 'Bật (1): khách nợ nhóm 3 trở lên không đặt được lịch mới, trừ quản lý/Chủ. Tắt (0): chỉ hiện cảnh báo đỏ trên hồ sơ khách.'),
  -- Công nợ (PL11): trả trước tối thiểu 30% giá trị đơn; khách mua lần đầu nợ tối đa 50%.
  ('no.tra_truoc_toi_thieu_pct', '30', 'Đơn có nợ phải thu trước tối thiểu bao nhiêu % tổng phải thu.'),
  ('no.no_toi_da_khach_dau_pct', '50', 'Khách mua lần đầu: nợ tối đa bao nhiêu % tổng phải thu.'),
  ('no.chan_chot_thieu_tra_truoc', '0', 'Bật (1): chặn chốt đơn nợ khi trả trước chưa đủ mức trên (quản lý/Chủ vẫn chốt được). Tắt (0): chỉ cảnh báo trên chuông.'),
  -- Bảng giá (mục C): không bán dưới giá tối thiểu; muốn bán dưới thì xin giá ngoại lệ.
  ('ban.chan_duoi_gia_toi_thieu', '0', 'Bật (1): chặn chốt đơn có dòng bán dưới "giá tối thiểu" của dịch vụ/gói (quản lý/Chủ vẫn chốt được). Tắt (0): chỉ cảnh báo. Dịch vụ/gói để trống giá tối thiểu thì không kiểm.'),
  -- Sức khoẻ (bước 3 và 4).
  ('suc_khoe.chan_chot_don_thieu', '0', 'Bật (1): chặn chốt đơn dịch vụ/gói cho khách CHƯA khai hồ sơ sức khoẻ (dị ứng, thuốc, thai kỳ, từng điều trị). Tắt (0): chỉ cảnh báo.'),
  ('suc_khoe.chan_thai_ky', '0', 'Bật (1): khách đang mang thai/cho con bú không đặt lịch / chốt đơn dịch vụ đã gắn "chống chỉ định khi mang thai". Tắt (0): chỉ cảnh báo.'),
  -- Check-out buổi trị liệu (bước 7): ảnh + lịch buổi kế.
  ('buoi.chan_ket_thuc_thieu_anh_lich', '0', 'Bật (1): chuyên viên không bấm Kết thúc nếu khách chưa có ảnh trong ngày hoặc chưa có lịch hẹn kế tiếp (trừ khi ghi lý do). Tắt (0): chỉ cảnh báo.'),
  -- Cọc (PL11): tối thiểu 30%, chỉ nhận khi có lịch cụ thể, tất toán trong 14 ngày, nhắc ngày 7/12/14, bảo lưu cọc 30 ngày.
  ('coc.toi_thieu_pct', '30', 'Cọc tối thiểu bao nhiêu % giá trị dịch vụ / gói.'),
  ('coc.tat_toan_ngay', '14', 'Tất toán phần còn lại tối đa bao nhiêu ngày kể từ ngày đặt cọc. Qua hạn: phiếu cọc chuyển "chờ xử lý" và báo trưởng phòng.'),
  ('coc.nhac_ngay', '7,12,14', 'Nhắc tư vấn viên ở các ngày thứ mấy kể từ ngày cọc (cách nhau dấu phẩy).'),
  ('coc.bao_luu_ngay', '30', 'Bảo lưu tiền cọc tối đa bao nhiêu ngày (khác bảo lưu liệu trình 90 ngày).'),
  ('coc.chan_khi_khong_lich', '0', 'Bật (1): không bán thẻ/phiếu cọc khi khách chưa có lịch hẹn sắp tới. Tắt (0): vẫn bán nhưng phiếu cọc báo "chưa có lịch" cho tư vấn viên.'),
  -- Bảo lưu liệu trình, ngủ đông, giữ lịch.
  ('the.bao_luu_ngay', '90', 'Bảo lưu liệu trình tối đa bao nhiêu ngày.'),
  ('the.bao_luu_nhac_ngay', '14,7', 'Nhắc tư vấn viên gọi trước ngày hết hạn bảo lưu bao nhiêu ngày (cách nhau dấu phẩy).'),
  ('khach.ngu_dong_ngay', '90', 'Ngủ đông: bấy nhiêu ngày không có lịch hẹn và không phát sinh đơn (khách có thẻ liệu trình thì tính từ buổi cuối). Khác mốc 180 ngày "mất khách" ở báo cáo KPI.'),
  ('lich.giu_lich_phut', '15', 'Khách đến muộn quá bấy nhiêu phút thì lịch hiện cảnh báo "có thể nhả lịch". Không tự huỷ lịch.'),
  -- Xuất dữ liệu / sửa danh mục (mục I).
  ('xuat.chi_quan_tri', '0', 'Bật (1): chỉ Chủ/Kỹ thuật, giám đốc chi nhánh (quản lý) và kế toán trưởng xuất được danh sách khách có số điện thoại. Tắt (0): như hiện tại. Mọi lần xuất đều ghi nhật ký.')
on conflict (khoa) do nothing;

alter table public.dich_vu add column if not exists chong_chi_dinh_thai boolean not null default false;
comment on column public.dich_vu.chong_chi_dinh_thai is 'Dịch vụ chống chỉ định khi khách mang thai / cho con bú (đặc tả CRM 02/12/2026). Chỉ chặn khi cau_hinh suc_khoe.chan_thai_ky = 1; còn không thì cảnh báo.';

-- 0483 — Hoa hồng theo buổi cho bác sĩ / trị liệu viên = "phí trị liệu" đã có (0309, 0352, 0366). Mở rộng bảng đơn giá sẵn có, KHÔNG làm hệ thứ hai.
-- Chỉ THÊM cột. Các dòng PL01 / PL02 đang dùng giữ nguyên (kieu = 'tien', don_gia như cũ), không điền số nào mới.
--   kieu             'tien' = số tiền cố định mỗi đơn vị (như cũ) | 'phan_tram' = % giá trị ca (buổi thẻ: giá trị buổi ghi lúc trừ buổi; dòng hoá đơn: thành tiền dòng).
--   ti_le            % khi kieu = 'phan_tram'. Để trống = CHƯA CÀI: ca không tính tiền, màn hiện "Chưa cài đơn giá".
--   nhom_dich_vu_ids ghép theo nhóm dịch vụ (dich_vu.nhom_id). Dịch vụ / tên dòng ghép trực tiếp được ưu tiên hơn nhóm.
--   don_gia          bỏ NOT NULL để dòng mới thêm trên màn Cài đặt để trống = chưa cài (0 vẫn là "không tính" như trước). Dòng cũ đều đã có số.
alter table public.phi_tl_don_gia
  add column kieu text not null default 'tien' check (kieu in ('tien', 'phan_tram')),
  add column ti_le numeric check (ti_le is null or (ti_le >= 0 and ti_le <= 100)),
  add column nhom_dich_vu_ids uuid[] not null default '{}',
  add column tao_boi uuid references public.nhan_vien(id),
  add column tao_luc timestamptz;
alter table public.phi_tl_don_gia alter column don_gia drop not null;

comment on column public.phi_tl_don_gia.kieu is 'tien = số tiền cố định mỗi đơn vị; phan_tram = % giá trị ca';
comment on column public.phi_tl_don_gia.ti_le is '% khi kieu = phan_tram; null = chưa cài';
comment on column public.phi_tl_don_gia.nhom_dich_vu_ids is 'Ghép theo nhóm dịch vụ (dich_vu.nhom_id); ưu tiên thấp hơn dich_vu_ids / ten_ghep';

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

-- 0378 — Mức hoa hồng của gói xét theo GIÁ CẢ GÓI và SỐ BUỔI cả gói; tỉ lệ vẫn tính trên tiền thu trong kỳ
-- (kế toán trưởng đề nghị, chị Lâm chốt 03/12/2026). Khi gói có phần đã trả ở hoá đơn khác (trả trước, chuyển đổi gói),
-- hoá đơn chỉ ghi phần còn lại nên phần mềm không tự biết: Kế toán nhập ở đây, từng dòng hoá đơn.
-- Chỉ dùng để XÉT MỨC. Doanh số, thực thu không đổi. Dòng không nhập thì xét theo tiền trên hoá đơn như cũ.
create table public.cs_hh_gia_goi (
  dong_id uuid primary key references public.hoa_don_dong(id) on delete cascade,
  gia_ca_goi numeric not null check (gia_ca_goi > 0),
  so_buoi numeric check (so_buoi > 0),   -- trống với thẻ tiền / thẻ không giới hạn buổi
  ghi_chu text,
  nguoi_id uuid references public.nhan_vien(id),
  sua_luc timestamptz not null default now()
);

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

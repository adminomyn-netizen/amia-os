-- 0371: PHIẾU CỌC (đặc tả CRM 02/12/2026, PL11): cọc tối thiểu 30%, chỉ nhận khi khách có lịch cụ thể, tất toán trong 14 ngày (nhắc ngày 7/12/14),
-- qua hạn → "chờ xử lý" + báo trưởng phòng; bảo lưu cọc tối đa 30 ngày. Tiền cọc vẫn nằm ở THẺ TIỀN như cũ (trừ vào đơn qua thanh toán "thẻ tiền");
-- phiếu này chỉ là lớp THEO DÕI hạn + lịch + người phụ trách. CHỈ áp cho cọc bán SAU 02/12/2026 (không dồn cọc cũ vào "chờ xử lý").
alter table public.goi_the add column if not exists la_coc boolean not null default false;
comment on column public.goi_the.la_coc is 'Gói thẻ tiền loại ĐẶT CỌC: bán ra thì tự sinh phiếu cọc theo dõi hạn tất toán (migration 0371).';
update public.goi_the set la_coc = true where loai = 'tien' and (ten ilike 'tiền đặt cọc' or ten ilike 'thẻ tiền cọc');

create table if not exists public.phieu_coc (
  id uuid primary key default gen_random_uuid(),
  khach_id uuid not null references public.khach_hang(id) on delete cascade,
  chi_nhanh_id uuid not null references public.chi_nhanh(id),
  the_id uuid references public.the_khach(id) on delete set null,
  hoa_don_id uuid references public.hoa_don(id) on delete set null,
  lich_hen_id uuid references public.lich_hen(id) on delete set null,
  tu_van_id uuid references public.nhan_vien(id),
  so_tien numeric not null check (so_tien > 0),
  ngay_coc date not null,
  han_tat_toan date not null,
  bao_luu_den date,
  huy_luc timestamptz,
  ly_do_huy text,
  ghi_chu text,
  tao_luc timestamptz not null default now(),
  tao_boi uuid references public.nhan_vien(id),
  unique (the_id)
);
create index if not exists phieu_coc_khach on public.phieu_coc (khach_id);
create index if not exists phieu_coc_han on public.phieu_coc (han_tat_toan) where huy_luc is null;
alter table public.phieu_coc enable row level security;
comment on table public.phieu_coc is 'Theo dõi cọc: lịch hẹn, hạn tất toán 14 ngày, bảo lưu 30 ngày. Trạng thái (đang giữ / đã tất toán / chờ xử lý / bảo lưu / hết hiệu lực) tính lúc đọc từ số dư thẻ tiền.';

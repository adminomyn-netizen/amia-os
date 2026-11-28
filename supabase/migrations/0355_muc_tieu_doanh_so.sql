-- 0355 — Mục tiêu doanh số tháng theo người / toàn chi nhánh (thay sheet "04. KPI mục tiêu/ngày toàn CN" 2024).
-- Giám đốc chi nhánh lập đầu tháng. Doanh số thực lấy tự động từ hoá đơn theo đúng luật chia của chính sách hoa hồng (bc_cs_hh_dong).
create table public.muc_tieu_doanh_so (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nam int not null check (nam between 2024 and 2100),
  thang int not null check (thang between 1 and 12),
  nhan_vien_id uuid references public.nhan_vien (id) on delete cascade,   -- null = mục tiêu chung của cả chi nhánh
  muc_tieu numeric(15, 0) not null check (muc_tieu >= 0),
  ghi_chu text,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now()
);
create unique index muc_tieu_ds_nv_uq on public.muc_tieu_doanh_so (chi_nhanh_id, nam, thang, nhan_vien_id) where nhan_vien_id is not null;
create unique index muc_tieu_ds_cn_uq on public.muc_tieu_doanh_so (chi_nhanh_id, nam, thang) where nhan_vien_id is null;
comment on table public.muc_tieu_doanh_so is 'Mục tiêu doanh số tháng. Ngày làm việc = mọi ngày trong tháng trừ ngày lễ (bảng ngay_le); mục tiêu ngày = mục tiêu tháng / số ngày đó.';
select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

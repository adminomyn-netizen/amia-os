-- 0361 — Theo email "Mục tiêu và phân bổ chỉ tiêu 11/2026" của P. HCNS (chị Lâm 29/11/2026).
--  1. kpi_xac_nhan_chi_tieu: mỗi nhân viên có chỉ tiêu tháng bấm "Xác nhận đã nhận & cam kết tiến độ" (mục III email). Lưu kèm số chỉ tiêu LÚC xác nhận:
--     chỉ tiêu bị sửa sau đó (khác số đã lưu) thì dấu xác nhận mất hiệu lực, cần xác nhận lại (so sánh ở ứng dụng, không cần trigger).
--  2. muc_tieu_khach_moi: chỉ tiêu KHÁCH HÀNG MỚI theo kênh và người (mục I email). Dữ liệu nguồn khách chưa tách theo kênh nên thực đạt do người phụ trách nhập tay (thuc_dat null = chưa nhập).
create table public.kpi_xac_nhan_chi_tieu (
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nam int not null check (nam between 2024 and 2100),
  thang int not null check (thang between 1 and 12),
  muc_tieu numeric(16, 0) not null check (muc_tieu >= 0),
  luc_xac_nhan timestamptz not null default now(),
  ghi_chu text,
  primary key (nhan_vien_id, chi_nhanh_id, nam, thang)
);
comment on table public.kpi_xac_nhan_chi_tieu is 'Nhân viên xác nhận đã nhận chỉ tiêu doanh số tháng và cam kết tiến độ; muc_tieu = số chỉ tiêu lúc xác nhận (khác số hiện tại = phải xác nhận lại).';
create table public.muc_tieu_khach_moi (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nam int not null check (nam between 2024 and 2100),
  thang int not null check (thang between 1 and 12),
  kenh text not null,
  nhan_vien_id uuid references public.nhan_vien (id) on delete cascade,   -- null = chỉ tiêu chung của kênh/nhóm
  chi_tieu int not null check (chi_tieu >= 0),
  thuc_dat int check (thuc_dat is null or thuc_dat >= 0),
  ghi_chu text,
  sua_boi uuid references public.nhan_vien (id) on delete set null,
  sua_luc timestamptz not null default now()
);
create unique index muc_tieu_khach_moi_nv_uq on public.muc_tieu_khach_moi (chi_nhanh_id, nam, thang, kenh, nhan_vien_id) where nhan_vien_id is not null;
create unique index muc_tieu_khach_moi_chung_uq on public.muc_tieu_khach_moi (chi_nhanh_id, nam, thang, kenh) where nhan_vien_id is null;
comment on table public.muc_tieu_khach_moi is 'Chỉ tiêu khách hàng MỚI theo tháng, kênh và người (mục I email chỉ tiêu 11/2026). thuc_dat nhập tay.';
select public.khoa_tat_ca_bang();

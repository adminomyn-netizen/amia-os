-- 0360 — Giao chỉ tiêu từ trên xuống: Công ty → Chi nhánh → Phòng ban → Nhân viên (chị Lâm 29/11/2026).
--  Cấp chi nhánh và nhân viên đã có (muc_tieu_doanh_so: nhan_vien_id null = chi nhánh). Thêm cấp Công ty, cấp Phòng ban (chi nhánh x phòng x tháng) và lịch sử đổi chỉ tiêu (ai, lúc nào, cũ → mới).
--  Trưởng phòng đã có sẵn ở phong_ban.truong_phong_id (đặt ở Nhân sự > Danh mục phòng ban); KHÔNG tự gán ai.
create table public.muc_tieu_cong_ty (
  id uuid primary key default gen_random_uuid(),
  nam int not null check (nam between 2024 and 2100),
  thang int not null check (thang between 1 and 12),
  muc_tieu numeric(16, 0) not null check (muc_tieu >= 0),
  ghi_chu text,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  unique (nam, thang)
);
comment on table public.muc_tieu_cong_ty is 'Chỉ tiêu doanh số TOÀN CÔNG TY theo tháng (cấp trên cùng của cây giao chỉ tiêu).';
create table public.muc_tieu_phong (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  phong_ban_id uuid not null references public.phong_ban (id) on delete cascade,
  nam int not null check (nam between 2024 and 2100),
  thang int not null check (thang between 1 and 12),
  muc_tieu numeric(16, 0) not null check (muc_tieu >= 0),
  ghi_chu text,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  unique (chi_nhanh_id, phong_ban_id, nam, thang)
);
comment on table public.muc_tieu_phong is 'Chỉ tiêu doanh số PHÒNG BAN theo chi nhánh và tháng (giữa chi nhánh và nhân viên).';
create table public.muc_tieu_lich_su (
  id uuid primary key default gen_random_uuid(),
  luc timestamptz not null default now(),
  nguoi_id uuid references public.nhan_vien (id) on delete set null,
  cap text not null check (cap in ('cong_ty', 'chi_nhanh', 'phong', 'nhan_vien')),
  chi_nhanh_id uuid references public.chi_nhanh (id) on delete set null,
  phong_ban_id uuid references public.phong_ban (id) on delete set null,
  nhan_vien_id uuid references public.nhan_vien (id) on delete set null,
  nam int not null,
  thang int not null,
  cu numeric(16, 0),
  moi numeric(16, 0),
  ghi_chu text
);
create index muc_tieu_lich_su_thang_idx on public.muc_tieu_lich_su (nam, thang, luc desc);
comment on table public.muc_tieu_lich_su is 'Lịch sử đổi chỉ tiêu mọi cấp: ai, lúc nào, cũ → mới (null = chưa có / xoá).';
select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

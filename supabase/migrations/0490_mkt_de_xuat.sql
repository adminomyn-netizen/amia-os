-- 0490 — Quản trị Marketing P1: Đề xuất & phê duyệt (đặc tả AMIA_Marketing_SRS mục 11, 12).
-- Đề xuất: loại (chi phí / booking / thay đổi kế hoạch / khác), nội dung, chi phí, lý do, người gửi, cấp duyệt, chứng từ, quyết định.
-- Người duyệt theo luật quyền 0486: cấp 'quan_ly' = Sếp hoặc quản trị phòng (trưởng phòng Tiếp thị / cờ mkt.quan_tri); cấp 'chu' = chỉ Sếp.
--   Chi phí trên ngưỡng cau_hinh 'mkt.nguong_chu_duyet' (0487, mặc định 0 đ) ⇒ cấp 'chu'. KHÔNG tự duyệt, TRỪ Chủ duyệt đề xuất cấp Sếp của chính mình: cờ tu_duyet + lịch sử ghi "tự duyệt".
-- Sau duyệt chỉ GẮN với khoản ngân sách (mkt_ns_khoan, 0487) hoặc việc (mkt_viec) có sẵn: không tạo phiếu chi, không đổi số ngân sách, không ghi sổ quỹ / kế toán.
-- Không đụng bảng cũ nào. Tệp KHÔNG có begin/commit riêng. Chưa chạy lên DB thật (chạy sau 0487).
-- ĐẢO (theo thứ tự):
--   drop table if exists public.mkt_de_xuat_lich_su, public.mkt_de_xuat;
set local lock_timeout = '4s';

create table if not exists public.mkt_de_xuat (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  loai text not null check (loai in ('chi_phi', 'booking', 'thay_doi_ke_hoach', 'khac')),
  tieu_de text not null check (char_length(btrim(tieu_de)) between 1 and 200),
  noi_dung text check (noi_dung is null or char_length(noi_dung) <= 5000),
  chi_phi bigint check (chi_phi is null or (chi_phi >= 0 and chi_phi <= 100000000000)),
  ly_do text check (ly_do is null or char_length(ly_do) <= 2000),
  chung_tu text check (chung_tu is null or char_length(chung_tu) <= 500),
  cap_duyet text not null default 'quan_ly' check (cap_duyet in ('quan_ly', 'chu')),
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'da_gui', 'can_bo_sung', 'da_duyet', 'tu_choi', 'huy')),
  quyet_dinh text check (quyet_dinh is null or char_length(quyet_dinh) <= 2000),
  chien_dich_id uuid references public.chien_dich (id),
  ke_hoach_id uuid references public.mkt_ke_hoach (id),
  ns_khoan_id uuid references public.mkt_ns_khoan (id),           -- gắn sau duyệt
  viec_id uuid references public.mkt_viec (id),                   -- gắn sau duyệt
  nguoi_gui_id uuid not null references public.nhan_vien (id),
  gui_luc timestamptz,
  duyet_boi uuid references public.nhan_vien (id),
  duyet_luc timestamptz,
  tu_duyet boolean not null default false,
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  check (duyet_boi is null or duyet_boi <> nguoi_gui_id or (tu_duyet and cap_duyet = 'chu')),
  check ((ns_khoan_id is null and viec_id is null) or trang_thai = 'da_duyet')
);
create index if not exists mkt_de_xuat_tt_idx on public.mkt_de_xuat (trang_thai, tao_luc);
create index if not exists mkt_de_xuat_gui_idx on public.mkt_de_xuat (nguoi_gui_id);

-- Lịch sử: mỗi lần gửi / duyệt / từ chối / yêu cầu bổ sung / gắn liên kết một dòng. Chỉ thêm dòng.
create table if not exists public.mkt_de_xuat_lich_su (
  id bigint generated always as identity primary key,
  de_xuat_id uuid not null references public.mkt_de_xuat (id) on delete restrict,
  tu_trang_thai text,
  den_trang_thai text,
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 2000),
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index if not exists mkt_de_xuat_lich_su_idx on public.mkt_de_xuat_lich_su (de_xuat_id, luc);
drop trigger if exists mkt_de_xuat_lich_su_chi_them on public.mkt_de_xuat_lich_su;
create trigger mkt_de_xuat_lich_su_chi_them before update or delete on public.mkt_de_xuat_lich_su for each row execute function public.chi_them_dong();

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

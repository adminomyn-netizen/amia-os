-- 0488 — Quản trị Marketing P1: Kho tài nguyên (đặc tả AMIA_Marketing_SRS mục 11).
-- Tài nguyên = link (Drive, Canva...) hoặc tệp ở kho riêng tư 'mkt-tai-nguyen' (cùng cách lưu tệp với 'lead-tep': tải bằng link ký, mở bằng link ký 60 giây).
-- Kho chỉ nhận ảnh + PDF tối đa 10 MB (video / file nguồn nặng để dạng link) — giữ dung lượng Supabase hiện có, không nâng gói.
-- Phiên bản: bản mới là dòng mới cùng `goc_id` (bản đầu: goc_id = null, nhóm = coalesce(goc_id, id)); bản cũ giữ nguyên, tệp đã gắn không đổi.
-- Tư liệu khách hàng (tu_lieu_khach) BẮT BUỘC quyền 'quan_tri': chỉ trưởng marketing (trưởng phòng Tiếp thị / cờ mkt.quan_tri) + Chủ xem / tải; người đưa lên cũng không giữ quyền.
-- Tải lên: cờ quyền riêng mkt.tai_tai_nguyen (màn Phân quyền), Chủ / quản trị phòng luôn được — kiểm ở máy chủ.
-- Không đụng bảng cũ nào. Tệp KHÔNG có begin/commit riêng. Chưa chạy lên DB thật.
-- ĐẢO (theo thứ tự):
--   drop table if exists public.mkt_tai_nguyen_tai, public.mkt_tai_nguyen;
--   (kho tệp 'mkt-tai-nguyen': xoá ở Supabase Storage nếu chắc chắn không còn tệp cần giữ)
set local lock_timeout = '4s';

create table if not exists public.mkt_tai_nguyen (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  goc_id uuid references public.mkt_tai_nguyen (id) on delete restrict,
  phien_ban int not null default 1 check (phien_ban between 1 and 1000),
  ten text not null check (char_length(btrim(ten)) between 1 and 200),
  loai text not null check (loai in ('anh', 'video', 'thiet_ke', 'guideline', 'mau', 'tai_lieu', 'khac')),
  the text[] not null default '{}' check (cardinality(the) <= 20),
  dich_vu text check (dich_vu is null or char_length(dich_vu) <= 200),
  chien_dich_id uuid references public.chien_dich (id),
  link text check (link is null or char_length(link) <= 500),
  duong_dan text check (duong_dan is null or char_length(duong_dan) <= 300),
  ten_tep text check (ten_tep is null or char_length(ten_tep) <= 200),
  mime text check (mime is null or char_length(mime) <= 100),
  kich_thuoc bigint check (kich_thuoc is null or (kich_thuoc > 0 and kich_thuoc <= 10485760)),
  chu_so_huu_id uuid references public.nhan_vien (id),
  quyen text not null default 'phong' check (quyen in ('phong', 'quan_tri', 'rieng')),
  tu_lieu_khach boolean not null default false,
  han_quyen_su_dung date,
  trang_thai text not null default 'dang_dung' check (trang_thai in ('dang_dung', 'luu_tru')),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  check (not tu_lieu_khach or quyen = 'quan_tri'),
  check (goc_id is null or goc_id <> id),
  check ((goc_id is null) = (phien_ban = 1))
);
create unique index if not exists mkt_tai_nguyen_phien_ban_mot on public.mkt_tai_nguyen ((coalesce(goc_id, id)), phien_ban);
create unique index if not exists mkt_tai_nguyen_duong_dan_mot on public.mkt_tai_nguyen (duong_dan) where duong_dan is not null;
create index if not exists mkt_tai_nguyen_cd_idx on public.mkt_tai_nguyen (chien_dich_id);
create index if not exists mkt_tai_nguyen_tt_idx on public.mkt_tai_nguyen (trang_thai, loai);

-- Nhật ký tải tệp (ai tải, lúc nào): chỉ thêm dòng.
create table if not exists public.mkt_tai_nguyen_tai (
  id bigint generated always as identity primary key,
  tai_nguyen_id uuid not null references public.mkt_tai_nguyen (id) on delete restrict,
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index if not exists mkt_tai_nguyen_tai_idx on public.mkt_tai_nguyen_tai (tai_nguyen_id, luc);
drop trigger if exists mkt_tai_nguyen_tai_chi_them on public.mkt_tai_nguyen_tai;
create trigger mkt_tai_nguyen_tai_chi_them before update or delete on public.mkt_tai_nguyen_tai for each row execute function public.chi_them_dong();

-- Kho tệp riêng tư (như 'lead-tep'). Đã có thì để nguyên (không ghi đè cấu hình).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') and exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('mkt-tai-nguyen', 'mkt-tai-nguyen', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])
    on conflict (id) do nothing;
  end if;
end $$;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

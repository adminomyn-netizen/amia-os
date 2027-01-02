-- 0486 — Quản trị Marketing (đặc tả AMIA_Marketing_SRS mục 3–8, 10, 12–13; chuyển từ bản noibo đợt 2, đổi cho hợp AMIA OS).
-- AMIA chưa có bảng việc MKT nên tạo mới `mkt_viec` (không dùng chung `cong_viec` — bảng việc chung của cả phòng khám).
-- Quyết định giữ từ bản noibo (trưởng phòng MKT chốt 29/12/2026):
--   1) DUYỆT ≠ NGHIỆM THU. Duyệt = bản bàn giao đạt để qua bước sau (trạng thái 'da_duyet'). Nghiệm thu = thành phẩm cuối đúng brief ('hoan_thanh').
--      Sổ KPI CHỈ ghi khi nghiệm thu: mỗi lần đúng MỘT dòng 'ghi'; mở lại ghi MỘT dòng 'dao' (không xoá, không sửa).
--   2) KPI tháng do quản lý giao; chỉ tiêu chưa giao để TRỐNG (null), không có giá trị mặc định. Tháng đã khoá sổ thì chặn ở DB.
--   3) Outsource: chưa cấp tài khoản đối tác; nhân sự nội bộ nhập hộ (cột `nguon`).
--   4) "Bị chặn" là cờ riêng (bảng sự kiện), không đổi trạng thái gốc.
-- Bảng CŨ duy nhất bị đụng: public.chien_dich — CHỈ `add column if not exists` (không đổi / xoá cột cũ, không UPDATE dữ liệu).
-- Tệp KHÔNG có begin/commit riêng. Chưa chạy lên DB thật: chờ Sếp gật, sao lưu chien_dich trước.
-- ĐẢO (theo thứ tự):
--   drop table if exists public.mkt_bc_nhan_xet, public.mkt_os_thanh_toan, public.mkt_os_ban_giao, public.mkt_os_hang_muc, public.mkt_os_hop_dong,
--     public.mkt_kpi_thang, public.mkt_kpi_khoa_thang, public.mkt_kpi_so, public.mkt_ban_giao_gop_y, public.mkt_ban_giao, public.mkt_viec_chan,
--     public.mkt_viec_phu_thuoc, public.mkt_viec_lich_su, public.mkt_viec, public.mkt_cd_hang_muc, public.mkt_ke_hoach_phien_ban, public.mkt_ke_hoach_dong,
--     public.mkt_ke_hoach, public.mkt_os_doi_tac;
--   drop function if exists public.mkt_nghiem_thu(uuid, jsonb, uuid), public.mkt_mo_lai_nghiem_thu(uuid, jsonb, uuid, text), public.mkt_viec_ghi_lich_su(),
--     public.mkt_kpi_thang_kiem_khoa(), public.mkt_kpi_so_kiem_khoa(), public.mkt_kpi_khoa_khoa_giao_dich(), public.mkt_kpi_thang_dang_khoa(date);
--   alter table public.chien_dich drop column if exists insight, drop column if exists doi_tuong, drop column if exists thong_diep,
--     drop column if exists key_visual, drop column if exists kpi_mo_ta, drop column if exists kpi_muc_tieu, drop column if exists kpi_don_vi;
set local lock_timeout = '4s';

-- ---------- Chiến dịch có sẵn: thêm trường đặc tả mục 6 (nullable, không mặc định) ----------
alter table public.chien_dich
  add column if not exists insight text check (insight is null or char_length(insight) <= 2000),
  add column if not exists doi_tuong text check (doi_tuong is null or char_length(doi_tuong) <= 1000),
  add column if not exists thong_diep text check (thong_diep is null or char_length(thong_diep) <= 1000),
  add column if not exists key_visual text check (key_visual is null or char_length(key_visual) <= 500),
  add column if not exists kpi_mo_ta text check (kpi_mo_ta is null or char_length(kpi_mo_ta) <= 500),
  add column if not exists kpi_muc_tieu numeric(14, 2) check (kpi_muc_tieu is null or kpi_muc_tieu >= 0),
  add column if not exists kpi_don_vi text check (kpi_don_vi is null or char_length(kpi_don_vi) <= 30);

-- ---------- Đối tác outsource MKT (khác doi_tac_gt = nguồn giới thiệu / CTV có hoa hồng) ----------
create table if not exists public.mkt_os_doi_tac (
  id uuid primary key default gen_random_uuid(),
  ten text not null check (char_length(btrim(ten)) between 1 and 200),
  lien_he text check (lien_he is null or char_length(lien_he) <= 300),
  loai_dich_vu text check (loai_dich_vu is null or char_length(loai_dich_vu) <= 200),
  quan_ly_id uuid references public.nhan_vien (id),                -- nhân sự nội bộ phụ trách
  trang_thai text not null default 'hoat_dong' check (trang_thai in ('hoat_dong', 'tam_dung', 'ngung')),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now()
);

-- ---------- Kế hoạch (mục 5) ----------
create table if not exists public.mkt_ke_hoach (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  ten text not null check (char_length(btrim(ten)) between 1 and 200),
  ky_loai text not null check (ky_loai in ('tuan', 'thang', 'quy', 'nam')),
  tu date not null,
  den date not null,
  muc_tieu text check (muc_tieu is null or char_length(muc_tieu) <= 2000),
  owner_id uuid references public.nhan_vien (id),
  kenh text check (kenh is null or char_length(kenh) <= 200),
  dich_vu text check (dich_vu is null or char_length(dich_vu) <= 200),
  chi_nhanh_id uuid references public.chi_nhanh (id),
  san_luong_muc_tieu numeric(10, 2) check (san_luong_muc_tieu is null or san_luong_muc_tieu >= 0),
  ngan_sach_du_kien bigint check (ngan_sach_du_kien is null or ngan_sach_du_kien >= 0),
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'da_gui', 'da_duyet', 'dang_chay', 'da_dong')),
  phien_ban int not null default 1 check (phien_ban between 1 and 1000),
  sao_tu_id uuid references public.mkt_ke_hoach (id),
  gui_boi uuid references public.nhan_vien (id), gui_luc timestamptz,
  duyet_boi uuid references public.nhan_vien (id), duyet_luc timestamptz,
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  check (den >= tu)
);
create index if not exists mkt_ke_hoach_ky_idx on public.mkt_ke_hoach (tu, den);

-- Dòng kế hoạch: `ma` riêng trong kế hoạch; việc tạo từ dòng gắn ke_hoach_dong_id (unique ở mkt_viec) nên bấm lại không tạo trùng.
create table if not exists public.mkt_ke_hoach_dong (
  id uuid primary key default gen_random_uuid(),
  ke_hoach_id uuid not null references public.mkt_ke_hoach (id) on delete cascade,
  ma text not null check (char_length(ma) between 1 and 40),
  tieu_de text not null check (char_length(btrim(tieu_de)) between 1 and 300),
  loai text not null check (loai in ('content', 'design', 'video', 'posm', 'ads', 'koc', 'event', 'khac')),
  kenh text check (kenh is null or char_length(kenh) <= 100),
  dich_vu text check (dich_vu is null or char_length(dich_vu) <= 200),
  nguoi_lam_id uuid references public.nhan_vien (id),
  chien_dich_id uuid references public.chien_dich (id),
  ngay date,                                                          -- ngày dự kiến (hạn) trên lịch
  so_luong numeric(10, 2) check (so_luong is null or (so_luong > 0 and so_luong <= 100000)),
  don_vi text check (don_vi is null or char_length(don_vi) <= 30),
  ngan_sach bigint check (ngan_sach is null or ngan_sach >= 0),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  tao_luc timestamptz not null default now(),
  unique (ke_hoach_id, ma)
);
create index if not exists mkt_ke_hoach_dong_ngay_idx on public.mkt_ke_hoach_dong (ngay);

-- Điều chỉnh kế hoạch ĐÃ DUYỆT: chụp bản trước khi sửa + lý do. Chỉ thêm dòng.
create table if not exists public.mkt_ke_hoach_phien_ban (
  id bigint generated always as identity primary key,
  ke_hoach_id uuid not null references public.mkt_ke_hoach (id) on delete cascade,
  phien_ban int not null,
  ban_chup jsonb not null,
  ly_do text not null check (char_length(btrim(ly_do)) between 1 and 1000),
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now(),
  unique (ke_hoach_id, phien_ban)
);
drop trigger if exists mkt_ke_hoach_phien_ban_chi_them on public.mkt_ke_hoach_phien_ban;
create trigger mkt_ke_hoach_phien_ban_chi_them before update or delete on public.mkt_ke_hoach_phien_ban for each row execute function public.chi_them_dong();

-- ---------- Hạng mục chiến dịch (mục 6) ----------
create table if not exists public.mkt_cd_hang_muc (
  id uuid primary key default gen_random_uuid(),
  chien_dich_id uuid not null references public.chien_dich (id) on delete restrict,
  loai text not null check (loai in ('branding', 'content', 'ads', 'design_posm', 'video', 'koc_kol', 'bao_chi', 'hoi_nhom', 'event_livestream')),
  ten text not null check (char_length(btrim(ten)) between 1 and 200),
  owner_id uuid references public.nhan_vien (id),
  bat_dau date,
  han date,
  trong_so numeric(6, 2) check (trong_so is null or (trong_so > 0 and trong_so <= 100)),   -- null = 1
  chi_tieu text check (chi_tieu is null or char_length(chi_tieu) <= 300),
  chi_phi bigint check (chi_phi is null or chi_phi >= 0),
  rui_ro text check (rui_ro is null or char_length(rui_ro) <= 1000),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  check (han is null or bat_dau is null or han >= bat_dau)
);
create index if not exists mkt_cd_hang_muc_cd_idx on public.mkt_cd_hang_muc (chien_dich_id);

-- ---------- Việc MKT (mục 4) ----------
create table if not exists public.mkt_viec (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  tieu_de text not null check (char_length(btrim(tieu_de)) between 1 and 300),
  brief text check (brief is null or char_length(brief) <= 5000),
  loai text not null default 'content' check (loai in ('content', 'design', 'video', 'posm', 'ads', 'koc', 'event', 'khac')),
  kenh text check (kenh is null or char_length(kenh) <= 100),
  dich_vu text check (dich_vu is null or char_length(dich_vu) <= 200),
  chi_nhanh_id uuid references public.chi_nhanh (id),
  chien_dich_id uuid references public.chien_dich (id),
  hang_muc_id uuid references public.mkt_cd_hang_muc (id),
  ke_hoach_dong_id uuid unique references public.mkt_ke_hoach_dong (id),   -- một dòng kế hoạch chỉ sinh một việc
  viec_cha_id uuid references public.mkt_viec (id),
  noi_dung_id uuid references public.noi_dung_mkt (id),                    -- liên kết module Nội dung có sẵn
  doi_tac_id uuid references public.mkt_os_doi_tac (id),                   -- thuê ngoài
  nguoi_tao_id uuid references public.nhan_vien (id),
  nguoi_lam_id uuid references public.nhan_vien (id),                      -- một người chịu trách nhiệm chính
  nguoi_duyet_id uuid references public.nhan_vien (id),
  uu_tien text not null default 'thuong' check (uu_tien in ('gap', 'cao', 'thuong', 'thap')),
  bat_dau date,
  han date,
  han_goc date,                                                            -- hạn lúc giao lần đầu (kiểm toán)
  gio_du_kien numeric(6, 2) check (gio_du_kien is null or (gio_du_kien >= 0 and gio_du_kien <= 1000)),
  do_phuc_tap text check (do_phuc_tap is null or do_phuc_tap in ('S', 'M', 'L', 'XL')),
  so_luong numeric(10, 2) check (so_luong is null or (so_luong > 0 and so_luong <= 10000)),   -- null = 1 sản phẩm
  don_vi text check (don_vi is null or char_length(don_vi) <= 30),
  bat_buoc boolean not null default true,                                  -- tính vào tiến độ hạng mục
  cap_nghiem_thu text not null default 'quan_ly' check (cap_nghiem_thu in ('quan_ly', 'chu')),   -- 'chu' = cấp cuối, chỉ Sếp
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'da_giao', 'dang_lam', 'cho_duyet', 'can_sua', 'da_duyet', 'hoan_thanh', 'huy')),
  nop_luc timestamptz, duyet_luc timestamptz, hoan_thanh_luc timestamptz,
  ly_do_cuoi text check (ly_do_cuoi is null or char_length(ly_do_cuoi) <= 500),   -- lý do của lần đổi gần nhất (ghi vào lịch sử)
  luu_tru boolean not null default false,
  sua_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  check (viec_cha_id is null or viec_cha_id <> id),
  check (han is null or bat_dau is null or han >= bat_dau)
);
create index if not exists mkt_viec_nguoi_tt_idx on public.mkt_viec (nguoi_lam_id, trang_thai);
create index if not exists mkt_viec_han_idx on public.mkt_viec (han) where trang_thai not in ('hoan_thanh', 'huy');
create index if not exists mkt_viec_cd_idx on public.mkt_viec (chien_dich_id);
create index if not exists mkt_viec_hm_idx on public.mkt_viec (hang_muc_id);
create index if not exists mkt_viec_cha_idx on public.mkt_viec (viec_cha_id);

-- Lịch sử đổi trạng thái / hạn / người làm: trigger tự ghi, chỉ thêm dòng.
create table if not exists public.mkt_viec_lich_su (
  id bigint generated always as identity primary key,
  viec_id uuid not null references public.mkt_viec (id) on delete restrict,
  tu_trang_thai text, den_trang_thai text,
  han_cu date, han_moi date,
  nguoi_lam_cu uuid, nguoi_lam_moi uuid,
  ly_do text,
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index if not exists mkt_viec_lich_su_idx on public.mkt_viec_lich_su (viec_id, luc);
drop trigger if exists mkt_viec_lich_su_chi_them on public.mkt_viec_lich_su;
create trigger mkt_viec_lich_su_chi_them before update or delete on public.mkt_viec_lich_su for each row execute function public.chi_them_dong();

create or replace function public.mkt_viec_ghi_lich_su() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    if old.trang_thai = 'hoan_thanh' or exists (select 1 from public.mkt_viec_lich_su l where l.viec_id = old.id) then
      raise exception 'Việc đã có lịch sử / đã nghiệm thu: không xoá hẳn, chọn Huỷ hoặc Lưu trữ.' using errcode = 'P0001';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    insert into public.mkt_viec_lich_su (viec_id, den_trang_thai, han_moi, nguoi_lam_moi, nguoi_id) values (new.id, new.trang_thai, new.han, new.nguoi_lam_id, coalesce(new.sua_boi, new.nguoi_tao_id));
    return new;
  end if;
  if new.trang_thai is distinct from old.trang_thai or new.han is distinct from old.han or new.nguoi_lam_id is distinct from old.nguoi_lam_id then
    insert into public.mkt_viec_lich_su (viec_id, tu_trang_thai, den_trang_thai, han_cu, han_moi, nguoi_lam_cu, nguoi_lam_moi, ly_do, nguoi_id)
    values (new.id, old.trang_thai, new.trang_thai, old.han, new.han, old.nguoi_lam_id, new.nguoi_lam_id, new.ly_do_cuoi, new.sua_boi);
  end if;
  new.sua_luc := now();
  return new;
end $$;
drop trigger if exists mkt_viec_ghi_lich_su_tg on public.mkt_viec;
create trigger mkt_viec_ghi_lich_su_tg before update or delete on public.mkt_viec for each row execute function public.mkt_viec_ghi_lich_su();
drop trigger if exists mkt_viec_ghi_lich_su_tao_tg on public.mkt_viec;
create trigger mkt_viec_ghi_lich_su_tao_tg after insert on public.mkt_viec for each row execute function public.mkt_viec_ghi_lich_su();

-- Phụ thuộc: việc `viec_id` chỉ bắt đầu khi `can_truoc_id` đã Duyệt / nghiệm thu.
create table if not exists public.mkt_viec_phu_thuoc (
  viec_id uuid not null references public.mkt_viec (id) on delete cascade,
  can_truoc_id uuid not null references public.mkt_viec (id) on delete cascade,
  tao_luc timestamptz not null default now(),
  primary key (viec_id, can_truoc_id),
  check (viec_id <> can_truoc_id)
);

-- Bị chặn: cờ riêng; trạng thái hiện tại = dòng mới nhất. Chỉ thêm dòng.
create table if not exists public.mkt_viec_chan (
  id bigint generated always as identity primary key,
  viec_id uuid not null references public.mkt_viec (id) on delete cascade,
  bat boolean not null,
  ly_do text check (ly_do is null or char_length(ly_do) <= 500),
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now(),
  check (not bat or char_length(btrim(coalesce(ly_do, ''))) > 0)
);
create index if not exists mkt_viec_chan_idx on public.mkt_viec_chan (viec_id, luc desc);

-- ---------- Phiên bản bàn giao (V1, V2...) + góp ý từng phiên bản ----------
create table if not exists public.mkt_ban_giao (
  id uuid primary key default gen_random_uuid(),
  viec_id uuid not null references public.mkt_viec (id) on delete cascade,
  phien_ban int not null check (phien_ban between 1 and 1000),
  link text check (link is null or char_length(link) <= 500),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  nguoi_nop_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now(),
  unique (viec_id, phien_ban),
  check (link is not null or ghi_chu is not null)
);
create table if not exists public.mkt_ban_giao_gop_y (
  id bigint generated always as identity primary key,
  ban_giao_id uuid not null references public.mkt_ban_giao (id) on delete cascade,
  nguoi_id uuid references public.nhan_vien (id),
  noi_dung text not null check (char_length(noi_dung) between 1 and 1000),
  yeu_cau_sua boolean not null default false,                              -- góp ý chính thức kèm "yêu cầu sửa" (đếm vòng sửa)
  luc timestamptz not null default now()
);
create index if not exists mkt_ban_giao_gop_y_idx on public.mkt_ban_giao_gop_y (ban_giao_id, luc);

-- ---------- Sổ KPI (chỉ thêm dòng). 'ghi' khi nghiệm thu, 'dao' khi mở lại nghiệm thu ----------
create table if not exists public.mkt_kpi_so (
  id bigint generated always as identity primary key,
  viec_id uuid not null references public.mkt_viec (id) on delete restrict,
  viec_goc_id uuid not null,                                  -- việc cha hoặc chính nó: KPI tổng phòng đếm việc gốc một lần
  nguoi_id uuid not null references public.nhan_vien (id) on delete restrict,
  thang date not null check (extract(day from thang) = 1),
  lan int not null check (lan between 1 and 1000),
  loai text not null check (loai in ('ghi', 'dao')),
  dao_cua_id bigint unique references public.mkt_kpi_so (id) on delete restrict,
  so_luong numeric(10, 2) not null check (so_luong > 0 and so_luong <= 10000),
  do_phuc_tap text check (do_phuc_tap is null or do_phuc_tap in ('S', 'M', 'L', 'XL')),
  dung_han boolean,
  chat_luong numeric(4, 1) check (chat_luong is null or (chat_luong >= 0 and chat_luong <= 10)),
  ly_do text check (ly_do is null or char_length(ly_do) <= 500),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  check ((loai = 'dao') = (dao_cua_id is not null)),
  check (loai <> 'dao' or char_length(btrim(coalesce(ly_do, ''))) > 0)
);
create unique index if not exists mkt_kpi_so_ghi_mot_lan on public.mkt_kpi_so (viec_id, lan) where loai = 'ghi';
create index if not exists mkt_kpi_so_nguoi_thang_idx on public.mkt_kpi_so (nguoi_id, thang);
create index if not exists mkt_kpi_so_thang_idx on public.mkt_kpi_so (thang);
drop trigger if exists mkt_kpi_so_chi_them_tg on public.mkt_kpi_so;
create trigger mkt_kpi_so_chi_them_tg before update or delete on public.mkt_kpi_so for each row execute function public.chi_them_dong();

-- Khoá sổ KPI theo tháng: mỗi lần khoá/mở một dòng; trạng thái = dòng mới nhất. Tháng đã khoá: DB không nhận dòng sổ KPI / chỉ tiêu của tháng đó.
create table if not exists public.mkt_kpi_khoa_thang (
  id bigint generated always as identity primary key,
  thang date not null check (extract(day from thang) = 1),
  khoa boolean not null,
  nguoi_id uuid references public.nhan_vien (id),
  ly_do text check (ly_do is null or char_length(ly_do) <= 500),
  luc timestamptz not null default now()
);
create index if not exists mkt_kpi_khoa_thang_idx on public.mkt_kpi_khoa_thang (thang, luc desc, id desc);
drop trigger if exists mkt_kpi_khoa_thang_chi_them_tg on public.mkt_kpi_khoa_thang;
create trigger mkt_kpi_khoa_thang_chi_them_tg before update or delete on public.mkt_kpi_khoa_thang for each row execute function public.chi_them_dong();

create or replace function public.mkt_kpi_thang_dang_khoa(p_thang date) returns boolean language sql stable set search_path = public, pg_temp as $$
  select coalesce((select k.khoa from public.mkt_kpi_khoa_thang k where k.thang = p_thang order by k.luc desc, k.id desc limit 1), false)
$$;
create or replace function public.mkt_kpi_khoa_khoa_giao_dich() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('mkt_kpi_thang_' || new.thang::text));
  return new;
end $$;
drop trigger if exists mkt_kpi_khoa_thang_khoa_tg on public.mkt_kpi_khoa_thang;
create trigger mkt_kpi_khoa_thang_khoa_tg before insert on public.mkt_kpi_khoa_thang for each row execute function public.mkt_kpi_khoa_khoa_giao_dich();

create or replace function public.mkt_kpi_so_kiem_khoa() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('mkt_kpi_thang_' || new.thang::text));
  if public.mkt_kpi_thang_dang_khoa(new.thang) then
    raise exception 'Sổ KPI tháng %/% đã khoá. Trưởng phòng hoặc Sếp mở khoá tháng đó trước.', to_char(new.thang, 'MM'), to_char(new.thang, 'YYYY') using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists mkt_kpi_so_kiem_khoa_tg on public.mkt_kpi_so;
create trigger mkt_kpi_so_kiem_khoa_tg before insert on public.mkt_kpi_so for each row execute function public.mkt_kpi_so_kiem_khoa();

-- KPI tháng từng người. MỌI cột chỉ tiêu: nullable, KHÔNG default.
create table if not exists public.mkt_kpi_thang (
  id uuid primary key default gen_random_uuid(),
  nguoi_id uuid not null references public.nhan_vien (id) on delete cascade,
  thang date not null check (extract(day from thang) = 1),
  san_luong numeric(10, 2) check (san_luong is null or (san_luong >= 0 and san_luong <= 100000)),
  trong_so_s numeric(6, 2) check (trong_so_s is null or (trong_so_s >= 0 and trong_so_s <= 100)),
  trong_so_m numeric(6, 2) check (trong_so_m is null or (trong_so_m >= 0 and trong_so_m <= 100)),
  trong_so_l numeric(6, 2) check (trong_so_l is null or (trong_so_l >= 0 and trong_so_l <= 100)),
  trong_so_xl numeric(6, 2) check (trong_so_xl is null or (trong_so_xl >= 0 and trong_so_xl <= 100)),
  ty_le_dung_han numeric(5, 2) check (ty_le_dung_han is null or (ty_le_dung_han >= 0 and ty_le_dung_han <= 100)),
  chat_luong numeric(4, 1) check (chat_luong is null or (chat_luong >= 0 and chat_luong <= 10)),
  gio_kha_dung numeric(7, 2) check (gio_kha_dung is null or (gio_kha_dung >= 0 and gio_kha_dung <= 1000)),   -- để tính tải công việc
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  giao_boi uuid references public.nhan_vien (id),
  giao_luc timestamptz not null default now(),
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  unique (nguoi_id, thang)
);
create or replace function public.mkt_kpi_thang_kiem_khoa() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform pg_advisory_xact_lock(hashtext('mkt_kpi_thang_' || old.thang::text));
    if public.mkt_kpi_thang_dang_khoa(old.thang) then
      raise exception 'Sổ KPI tháng %/% đã khoá: không sửa/xoá chỉ tiêu.', to_char(old.thang, 'MM'), to_char(old.thang, 'YYYY') using errcode = 'P0001';
    end if;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform pg_advisory_xact_lock(hashtext('mkt_kpi_thang_' || new.thang::text));
    if public.mkt_kpi_thang_dang_khoa(new.thang) then
      raise exception 'Sổ KPI tháng %/% đã khoá: không thêm/sửa chỉ tiêu.', to_char(new.thang, 'MM'), to_char(new.thang, 'YYYY') using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists mkt_kpi_thang_kiem_khoa_tg on public.mkt_kpi_thang;
create trigger mkt_kpi_thang_kiem_khoa_tg before insert or update or delete on public.mkt_kpi_thang for each row execute function public.mkt_kpi_thang_kiem_khoa();

-- Nghiệm thu / mở lại: đổi trạng thái việc + ghi sổ KPI trong CÙNG một giao dịch. Máy chủ web kiểm quyền và dựng dòng sổ (luật thuần) trước khi gọi.
create or replace function public.mkt_nghiem_thu(p_viec uuid, p_dong jsonb, p_nguoi uuid) returns bigint
language plpgsql set search_path = public, pg_temp as $$
declare v record; v_id bigint;
begin
  select * into v from public.mkt_viec where id = p_viec for update;
  if not found then raise exception 'Việc không tồn tại.' using errcode = 'P0001'; end if;
  if v.trang_thai <> 'da_duyet' then raise exception 'Việc chưa ở trạng thái Đã duyệt nên chưa nghiệm thu được.' using errcode = 'P0001'; end if;
  insert into public.mkt_kpi_so (viec_id, viec_goc_id, nguoi_id, thang, lan, loai, so_luong, do_phuc_tap, dung_han, chat_luong, tao_boi)
  values (p_viec, (p_dong ->> 'viec_goc_id')::uuid, (p_dong ->> 'nguoi_id')::uuid, (p_dong ->> 'thang')::date, (p_dong ->> 'lan')::int, 'ghi',
          (p_dong ->> 'so_luong')::numeric, nullif(p_dong ->> 'do_phuc_tap', ''), (p_dong ->> 'dung_han')::boolean, (p_dong ->> 'chat_luong')::numeric, p_nguoi)
  returning id into v_id;
  update public.mkt_viec set trang_thai = 'hoan_thanh', hoan_thanh_luc = now(), sua_boi = p_nguoi, ly_do_cuoi = null where id = p_viec;
  return v_id;
end $$;
create or replace function public.mkt_mo_lai_nghiem_thu(p_viec uuid, p_dong jsonb, p_nguoi uuid, p_ly_do text) returns bigint
language plpgsql set search_path = public, pg_temp as $$
declare v record; v_id bigint;
begin
  if char_length(btrim(coalesce(p_ly_do, ''))) = 0 then raise exception 'Mở lại nghiệm thu phải ghi lý do.' using errcode = 'P0001'; end if;
  select * into v from public.mkt_viec where id = p_viec for update;
  if not found then raise exception 'Việc không tồn tại.' using errcode = 'P0001'; end if;
  if v.trang_thai <> 'hoan_thanh' then raise exception 'Việc chưa được nghiệm thu nên không có gì để mở lại.' using errcode = 'P0001'; end if;
  insert into public.mkt_kpi_so (viec_id, viec_goc_id, nguoi_id, thang, lan, loai, dao_cua_id, so_luong, do_phuc_tap, dung_han, chat_luong, ly_do, tao_boi)
  values (p_viec, (p_dong ->> 'viec_goc_id')::uuid, (p_dong ->> 'nguoi_id')::uuid, (p_dong ->> 'thang')::date, (p_dong ->> 'lan')::int, 'dao', (p_dong ->> 'dao_cua_id')::bigint,
          (p_dong ->> 'so_luong')::numeric, nullif(p_dong ->> 'do_phuc_tap', ''), (p_dong ->> 'dung_han')::boolean, (p_dong ->> 'chat_luong')::numeric, p_ly_do, p_nguoi)
  returning id into v_id;
  update public.mkt_viec set trang_thai = 'dang_lam', hoan_thanh_luc = null, sua_boi = p_nguoi, ly_do_cuoi = left(p_ly_do, 500) where id = p_viec;
  return v_id;
end $$;

-- ---------- Outsource: hợp đồng → hạng mục (cam kết) → bàn giao / nghiệm thu từng phần; thanh toán riêng ----------
create table if not exists public.mkt_os_hop_dong (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  doi_tac_id uuid not null references public.mkt_os_doi_tac (id) on delete restrict,
  ten text not null check (char_length(ten) between 1 and 200),
  bat_dau date,
  ket_thuc date,
  gia_tri bigint check (gia_tri is null or (gia_tri >= 0 and gia_tri <= 100000000000)),
  dieu_khoan text check (dieu_khoan is null or char_length(dieu_khoan) <= 2000),
  link_file text check (link_file is null or char_length(link_file) <= 500),
  phu_trach_id uuid references public.nhan_vien (id),
  chien_dich_id uuid references public.chien_dich (id),
  trang_thai text not null default 'hieu_luc' check (trang_thai in ('hieu_luc', 'tam_dung', 'ket_thuc', 'huy')),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  check (ket_thuc is null or bat_dau is null or ket_thuc >= bat_dau)
);
create index if not exists mkt_os_hop_dong_dt_idx on public.mkt_os_hop_dong (doi_tac_id);

create table if not exists public.mkt_os_hang_muc (
  id uuid primary key default gen_random_uuid(),
  hop_dong_id uuid not null references public.mkt_os_hop_dong (id) on delete restrict,
  loai text not null check (char_length(loai) between 1 and 80),
  don_vi text not null check (char_length(don_vi) between 1 and 30),
  so_luong_cam_ket numeric(10, 2) not null check (so_luong_cam_ket > 0 and so_luong_cam_ket <= 100000),
  don_gia bigint check (don_gia is null or (don_gia >= 0 and don_gia <= 100000000000)),
  han date,
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 500),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now()
);
create index if not exists mkt_os_hang_muc_hd_idx on public.mkt_os_hang_muc (hop_dong_id);

create table if not exists public.mkt_os_ban_giao (
  id uuid primary key default gen_random_uuid(),
  hang_muc_id uuid not null references public.mkt_os_hang_muc (id) on delete restrict,
  viec_id uuid references public.mkt_viec (id) on delete set null,
  phien_ban int not null check (phien_ban between 1 and 1000),
  so_luong numeric(10, 2) not null check (so_luong > 0 and so_luong <= 100000),
  link text check (link is null or char_length(link) <= 500),
  ngay_giao date not null,
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  nguon text not null default 'noi_bo_nhap_ho' check (nguon in ('noi_bo_nhap_ho', 'doi_tac')),
  nhap_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  ket_qua text not null default 'cho' check (ket_qua in ('cho', 'dat', 'dat_mot_phan', 'sua', 'tu_choi')),
  so_luong_nghiem_thu numeric(10, 2) check (so_luong_nghiem_thu is null or so_luong_nghiem_thu >= 0),
  gop_y text check (gop_y is null or char_length(gop_y) <= 1000),
  nghiem_thu_boi uuid references public.nhan_vien (id),
  nghiem_thu_luc timestamptz,
  unique (hang_muc_id, phien_ban),
  check (so_luong_nghiem_thu is null or so_luong_nghiem_thu <= so_luong)
);
create index if not exists mkt_os_ban_giao_hm_idx on public.mkt_os_ban_giao (hang_muc_id, phien_ban);

-- Thanh toán outsource: KHÔNG tự coi nghiệm thu là đã trả; KHÔNG ghi sang sổ quỹ / kế toán. `ma` chống bấm trùng.
create table if not exists public.mkt_os_thanh_toan (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 8 and 60),
  hop_dong_id uuid not null references public.mkt_os_hop_dong (id) on delete restrict,
  so_tien bigint not null check (so_tien > 0 and so_tien <= 100000000000),
  ngay date not null,
  chung_tu text check (chung_tu is null or char_length(chung_tu) <= 500),
  trang_thai text not null default 'de_nghi' check (trang_thai in ('de_nghi', 'da_duyet', 'da_tra', 'huy')),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 500),
  de_nghi_boi uuid references public.nhan_vien (id),
  duyet_boi uuid references public.nhan_vien (id),
  duyet_luc timestamptz,
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now()
);
create index if not exists mkt_os_thanh_toan_hd_idx on public.mkt_os_thanh_toan (hop_dong_id);

-- ---------- Nhận xét quản lý trên báo cáo (mục 10). Chỉ thêm dòng; số liệu báo cáo tự tổng hợp, không lưu ở đây ----------
create table if not exists public.mkt_bc_nhan_xet (
  id bigint generated always as identity primary key,
  loai text not null check (loai in ('ngay', 'tuan', 'thang', 'chien_dich', 'outsource')),
  tu date not null,
  den date not null,
  chien_dich_id uuid references public.chien_dich (id),
  nhan_xet text check (nhan_xet is null or char_length(nhan_xet) <= 3000),
  kho_khan text check (kho_khan is null or char_length(kho_khan) <= 3000),
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now(),
  check (den >= tu),
  check (nhan_xet is not null or kho_khan is not null)
);
create index if not exists mkt_bc_nhan_xet_idx on public.mkt_bc_nhan_xet (loai, tu, den);
drop trigger if exists mkt_bc_nhan_xet_chi_them on public.mkt_bc_nhan_xet;
create trigger mkt_bc_nhan_xet_chi_them before update or delete on public.mkt_bc_nhan_xet for each row execute function public.chi_them_dong();

-- ---------- Quyền: chỉ máy chủ (service_role) gọi hàm; RLS bật + chặn anon/authenticated cho mọi bảng mới ----------
revoke all on function public.mkt_kpi_thang_dang_khoa(date) from public, anon, authenticated;
grant execute on function public.mkt_kpi_thang_dang_khoa(date) to service_role;
revoke all on function public.mkt_kpi_khoa_khoa_giao_dich() from public, anon, authenticated;
grant execute on function public.mkt_kpi_khoa_khoa_giao_dich() to service_role;
revoke all on function public.mkt_kpi_so_kiem_khoa() from public, anon, authenticated;
grant execute on function public.mkt_kpi_so_kiem_khoa() to service_role;
revoke all on function public.mkt_kpi_thang_kiem_khoa() from public, anon, authenticated;
grant execute on function public.mkt_kpi_thang_kiem_khoa() to service_role;
revoke all on function public.mkt_viec_ghi_lich_su() from public, anon, authenticated;
grant execute on function public.mkt_viec_ghi_lich_su() to service_role;
revoke all on function public.mkt_nghiem_thu(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.mkt_nghiem_thu(uuid, jsonb, uuid) to service_role;
revoke all on function public.mkt_mo_lai_nghiem_thu(uuid, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.mkt_mo_lai_nghiem_thu(uuid, jsonb, uuid, text) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

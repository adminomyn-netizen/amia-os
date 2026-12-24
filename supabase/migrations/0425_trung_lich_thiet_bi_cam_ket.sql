-- 0425 — CHẶN TRÙNG LỊCH (bác sĩ / chuyên viên / chỗ / máy) + PHIẾU CAM KẾT THỦ THUẬT KÝ ĐIỆN TỬ (rà soát 24/12/2026, việc 10).
-- CHỈ THÊM: không sửa dữ liệu cũ, không đổi hàm cũ, không bật cờ xâm lấn cho dịch vụ nào (mặc định tắt, người quản lý tự bật từng dịch vụ).
--
-- 1) thiet_bi: máy công nghệ cao của từng chi nhánh (Pico, HIFU…), so_luong = số máy cùng loại (mặc định 1).
--    dich_vu_thiet_bi: dịch vụ nào cần máy nào. Lịch có dịch vụ dùng máy X → máy X bận suốt giờ lịch đó.
-- 2) kiem_trung_lich(chi nhánh, các mục đặt, lịch bỏ qua): trả các chỗ trùng giờ của lịch đang đặt / đổi với lịch đã có (và giữa các khách trong chính lịch đó).
--    Lịch huỷ / khách không đến không tính. Chỗ (phòng/giường) là CHỮ lich_hen.phong = cho_lam.ten (0075), so với sức chứa.
--    chan = true: bác sĩ (nhan_vien.vai_tro = 'bac_si') và máy (hết số máy) → chặn cứng, chỉ quản lý / Chủ bỏ qua có lý do (ghi nhật ký ở máy chủ).
--    chan = false: chuyên viên khác và chỗ vượt sức chứa → cảnh báo, người đặt bấm "Vẫn đặt trùng".
-- 3) dich_vu.xam_lan + mẫu nội dung cam kết theo dịch vụ (cam_ket_noi_dung, cam_ket_phien_ban tự tăng khi đổi nội dung).
--    phieu_cam_ket: khách ký trên màn hình cho TỪNG LƯỢT làm (buoi_cho_lam). Lúc "Bắt đầu làm" chưa có buoi_thuc_hien (buổi chỉ sinh khi Kết thúc),
--    nên phiếu gắn lượt; buổi tra qua buoi_cho_lam.buoi_id / buoi_ids. Lưu bản chụp nội dung + phiên bản, giờ ký, người làm chứng, ảnh chữ ký (kho ảnh khách).
--    Ký rồi không sửa, không xoá (chỉ thêm phiếu mới).
-- 4) buoi_cho_lam: lượt dịch vụ xâm lấn chưa có phiếu cam kết (đúng dịch vụ của lượt) thì không chuyển sang Đang làm / Xong,
--    trừ khi có lý do bỏ qua (bo_qua_cam_ket_ly_do — máy chủ chỉ cho quản lý / Chủ ghi).
set lock_timeout = '4s';

-- 1) Máy / thiết bị -------------------------------------------------------------------------------------------
create table public.thiet_bi (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id),
  ten text not null check (char_length(btrim(ten)) between 1 and 60),
  so_luong int not null default 1 check (so_luong between 1 and 20),
  hoat_dong boolean not null default true,
  thu_tu int not null default 100,
  tao_luc timestamptz not null default now(),
  unique (chi_nhanh_id, ten)
);
create table public.dich_vu_thiet_bi (
  dich_vu_id uuid not null references public.dich_vu (id) on delete cascade,
  thiet_bi_id uuid not null references public.thiet_bi (id) on delete cascade,
  primary key (dich_vu_id, thiet_bi_id)
);
create index dich_vu_thiet_bi_tb_idx on public.dich_vu_thiet_bi (thiet_bi_id);

-- 2) Kiểm trùng lịch ------------------------------------------------------------------------------------------
-- p_muc: mảng [{i, bd, kt, nv, phong, dv: [uuid]}] — mỗi khách của mỗi buổi (lịch lặp) là một mục.
-- Trả mỗi (mục, người / chỗ / máy) bị trùng một dòng, kèm lịch giữ giờ sớm nhất.
create or replace function public.kiem_trung_lich(p_cn uuid, p_muc jsonb, p_bo_qua uuid[] default '{}')
returns table (muc int, loai text, ten text, chan boolean, khach text, bat_dau timestamptz, ket_thuc timestamptz)
language sql stable set search_path = public as $$
  with m as (
    select (e->>'i')::int i, (e->>'bd')::timestamptz bd, (e->>'kt')::timestamptz kt,
           nullif(e->>'nv', '')::uuid nv, nullif(btrim(coalesce(e->>'phong', '')), '') phong,
           coalesce(array(select x::uuid from jsonb_array_elements_text(coalesce(e->'dv', '[]'::jsonb)) x), '{}'::uuid[]) dv
      from jsonb_array_elements(coalesce(p_muc, '[]'::jsonb)) e
  ),
  pv as (select min(bd) tu, max(kt) den from m),
  lh as (
    select l.*, kh.ho_ten khach_ten from public.lich_hen l join public.khach_hang kh on kh.id = l.khach_id, pv
     where l.chi_nhanh_id = p_cn and l.trang_thai not in ('huy', 'khong_den') and l.huy_luc is null
       and not (l.id = any(coalesce(p_bo_qua, '{}'::uuid[])))
       and l.bat_dau < pv.den and l.ket_thuc > pv.tu - interval '1 day'
  ),
  -- Mọi thứ đang chiếm giờ: lịch chính, khách đi cùng, và các mục của chính lịch đang đặt.
  co as (
    select 'L' || l.id::text k, l.bat_dau bd, l.ket_thuc kt, l.nhan_vien_id nv, nullif(btrim(coalesce(l.phong, '')), '') phong,
           coalesce(array(select d.dich_vu_id from public.lich_hen_dich_vu d where d.lich_id = l.id), '{}'::uuid[]) dv, l.khach_ten khach
      from lh l
    union all
    select 'K' || g.id::text, l.bat_dau, case when g.thoi_luong_phut is null then l.ket_thuc else l.bat_dau + make_interval(mins => g.thoi_luong_phut) end,
           g.nhan_vien_id, nullif(btrim(coalesce(g.phong, '')), ''), g.dich_vu_ids, g.ten || ' (đi cùng ' || l.khach_ten || ')'
      from public.lich_hen_khach g join lh l on l.id = g.lich_id
    union all
    select 'M' || m.i::text, m.bd, m.kt, m.nv, m.phong, m.dv, 'khách khác trong lịch đang đặt' from m
  ),
  -- (a) Người thực hiện: bác sĩ chặn, chuyên viên khác cảnh báo.
  nguoi as (
    select distinct on (m.i, m.nv) m.i, case when n.vai_tro = 'bac_si' then 'bac_si' else 'nhan_vien' end loai, n.ho_ten ten,
           n.vai_tro = 'bac_si' chan, o.khach, o.bd, o.kt
      from m join public.nhan_vien n on n.id = m.nv
      join co o on o.k <> 'M' || m.i::text and o.nv = m.nv and o.bd < m.kt and o.kt > m.bd
     order by m.i, m.nv, o.bd
  ),
  -- (b) Chỗ (phòng / giường): số khách cùng lúc (tính cả mục này) vượt sức chứa → cảnh báo.
  cho_o as (
    select m.i, c.id cid, c.ten, c.suc_chua, m.bd mbd, o.khach, o.bd, o.kt
      from m join public.cho_lam c on c.chi_nhanh_id = p_cn and c.ten = m.phong
      join co o on o.k <> 'M' || m.i::text and o.phong = m.phong and o.bd < m.kt and o.kt > m.bd
  ),
  cho_max as (
    select x.i, x.cid, max((select count(*) from cho_o y where y.i = x.i and y.cid = x.cid and y.bd <= p.t and y.kt > p.t)) dinh
      from (select distinct i, cid from cho_o) x
      cross join lateral (select x2.mbd t from cho_o x2 where x2.i = x.i and x2.cid = x.cid union select y.bd from cho_o y where y.i = x.i and y.cid = x.cid and y.bd > y.mbd) p
     group by x.i, x.cid
  ),
  cho as (
    select distinct on (o.i, o.cid) o.i, 'cho'::text loai, o.ten, false chan, o.khach, o.bd, o.kt
      from cho_o o join cho_max mx on mx.i = o.i and mx.cid = o.cid
     where mx.dinh + 1 > o.suc_chua
     order by o.i, o.cid, o.bd
  ),
  -- (c) Máy: dịch vụ của mục cần máy X; lịch khác cùng giờ có dịch vụ dùng máy X; hết số máy → chặn.
  may_o as (
    select m.i, t.id tid, t.ten, t.so_luong, m.bd mbd, o.khach, o.bd, o.kt
      from m join public.thiet_bi t on t.chi_nhanh_id = p_cn and t.hoat_dong
       and exists (select 1 from public.dich_vu_thiet_bi x where x.thiet_bi_id = t.id and x.dich_vu_id = any(m.dv))
      join co o on o.k <> 'M' || m.i::text and o.bd < m.kt and o.kt > m.bd
       and exists (select 1 from public.dich_vu_thiet_bi x where x.thiet_bi_id = t.id and x.dich_vu_id = any(o.dv))
  ),
  may_max as (
    select x.i, x.tid, max((select count(*) from may_o y where y.i = x.i and y.tid = x.tid and y.bd <= p.t and y.kt > p.t)) dinh
      from (select distinct i, tid from may_o) x
      cross join lateral (select x2.mbd t from may_o x2 where x2.i = x.i and x2.tid = x.tid union select y.bd from may_o y where y.i = x.i and y.tid = x.tid and y.bd > y.mbd) p
     group by x.i, x.tid
  ),
  may as (
    select distinct on (o.i, o.tid) o.i, 'may'::text loai, o.ten, true chan, o.khach, o.bd, o.kt
      from may_o o join may_max mx on mx.i = o.i and mx.tid = o.tid
     where mx.dinh + 1 > o.so_luong
     order by o.i, o.tid, o.bd
  )
  select r.i, r.loai, r.ten, r.chan, r.khach, r.bd, r.kt from (
    select * from nguoi union all select * from cho union all select * from may
  ) r order by r.i, r.chan desc, r.loai, r.ten
$$;
revoke all on function public.kiem_trung_lich(uuid, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.kiem_trung_lich(uuid, jsonb, uuid[]) to service_role;

-- 3) Cờ xâm lấn + mẫu cam kết theo dịch vụ ---------------------------------------------------------------------
alter table public.dich_vu add column if not exists xam_lan boolean not null default false;
alter table public.dich_vu add column if not exists cam_ket_noi_dung text check (cam_ket_noi_dung is null or char_length(cam_ket_noi_dung) <= 8000);
alter table public.dich_vu add column if not exists cam_ket_phien_ban int not null default 0;

-- Phiên bản nội dung do DB giữ: đổi nội dung mẫu thì tăng 1, không cho ghi tay.
create or replace function public.dich_vu_phien_ban_cam_ket() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.cam_ket_phien_ban := case when nullif(btrim(coalesce(new.cam_ket_noi_dung, '')), '') is null then 0 else 1 end;
  else
    new.cam_ket_phien_ban := old.cam_ket_phien_ban + case when new.cam_ket_noi_dung is distinct from old.cam_ket_noi_dung then 1 else 0 end;
  end if;
  return new;
end $$;
create trigger dich_vu_phien_ban_cam_ket before insert or update on public.dich_vu
  for each row execute function public.dich_vu_phien_ban_cam_ket();

create table public.phieu_cam_ket (
  id uuid primary key default gen_random_uuid(),
  luot_id uuid not null references public.buoi_cho_lam (id),
  khach_id uuid not null references public.khach_hang (id),
  chi_nhanh_id uuid not null references public.chi_nhanh (id),
  dich_vu_id uuid not null references public.dich_vu (id),
  noi_dung text not null check (char_length(noi_dung) between 20 and 8000),
  phien_ban int not null check (phien_ban >= 0),
  anh_chu_ky text not null check (char_length(anh_chu_ky) between 5 and 300),
  ky_luc timestamptz not null default now(),
  nguoi_lam_chung_id uuid not null references public.nhan_vien (id),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now()
);
create index phieu_cam_ket_luot_idx on public.phieu_cam_ket (luot_id);
create index phieu_cam_ket_khach_idx on public.phieu_cam_ket (khach_id, ky_luc desc);

-- Khách / chi nhánh / dịch vụ lấy từ lượt (không tin dữ liệu gửi lên); chỉ ký cho lượt còn mở.
create or replace function public.phieu_cam_ket_theo_luot() returns trigger language plpgsql set search_path = public as $$
declare l public.buoi_cho_lam;
begin
  select * into l from public.buoi_cho_lam where id = new.luot_id;
  if l.id is null then raise exception 'Không tìm thấy lượt làm để ký cam kết' using errcode = 'P0001'; end if;
  if l.trang_thai not in ('cho_lam', 'dang_lam') then raise exception 'Lượt này đã kết thúc, không ký cam kết thêm được' using errcode = 'P0001'; end if;
  new.khach_id := l.khach_id; new.chi_nhanh_id := l.chi_nhanh_id; new.dich_vu_id := l.dich_vu_id;
  new.ky_luc := now(); new.tao_luc := now();
  return new;
end $$;
create trigger phieu_cam_ket_theo_luot before insert on public.phieu_cam_ket
  for each row execute function public.phieu_cam_ket_theo_luot();

create or replace function public.phieu_cam_ket_khong_sua() returns trigger language plpgsql as $$
begin
  raise exception 'Phiếu cam kết đã ký không sửa, không xoá được. Cần thì ký phiếu mới.' using errcode = 'P0001';
end $$;
create trigger phieu_cam_ket_khong_sua before update or delete on public.phieu_cam_ket
  for each row execute function public.phieu_cam_ket_khong_sua();

-- 4) Chặn Bắt đầu làm / Kết thúc khi dịch vụ xâm lấn chưa có cam kết --------------------------------------------
alter table public.buoi_cho_lam add column if not exists bo_qua_cam_ket_ly_do text check (bo_qua_cam_ket_ly_do is null or char_length(bo_qua_cam_ket_ly_do) <= 300);
alter table public.buoi_cho_lam add column if not exists bo_qua_cam_ket_boi uuid references public.nhan_vien (id);

create or replace function public.chan_lam_thieu_cam_ket() returns trigger language plpgsql set search_path = public as $$
begin
  -- Mọi lần chuyển sang Đang làm / Xong (kể cả Đang làm → Xong sau khi đổi dịch vụ giữa buổi sang dịch vụ xâm lấn).
  if new.trang_thai in ('dang_lam', 'xong') and new.trang_thai is distinct from old.trang_thai
     and exists (select 1 from public.dich_vu d where d.id = new.dich_vu_id and d.xam_lan)
     and not exists (select 1 from public.phieu_cam_ket p where p.luot_id = new.id and p.dich_vu_id = new.dich_vu_id)
     and char_length(btrim(coalesce(new.bo_qua_cam_ket_ly_do, ''))) = 0 then
    raise exception 'Dịch vụ xâm lấn: khách chưa ký phiếu cam kết thủ thuật cho buổi này' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger chan_lam_thieu_cam_ket before update on public.buoi_cho_lam
  for each row execute function public.chan_lam_thieu_cam_ket();

select public.khoa_tat_ca_bang();

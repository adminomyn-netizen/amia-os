-- 0489 — Quản trị Marketing P1: Quy trình & SOP (đặc tả AMIA_Marketing_SRS mục 11).
-- SOP = mẫu quy trình (tên, người duyệt việc) + các PHIÊN BẢN (bước: vai trò, SLA giờ, checklist). Chỉ phiên bản 'hieu_luc' (đã duyệt) mới dùng để tạo việc.
-- Nội dung phiên bản khoá lại khi rời Nháp (trigger): muốn đổi thì tạo phiên bản mới. Mỗi SOP tối đa một bản hiệu lực + một bản đang soạn / chờ duyệt.
-- Tạo việc từ SOP: hàm mkt_tao_viec_tu_sop tạo việc gốc + việc con từng bước + phụ thuộc tuần tự trong MỘT giao dịch, lưu phiên bản áp dụng ở mkt_sop_ap_dung
--   (khoá = mã lần bấm sinh sẵn ở biểu mẫu: bấm lại không tạo trùng). KHÔNG thêm cột vào mkt_viec.
-- Hạn từng bước tính theo NGÀY LÀM VIỆC (bỏ thứ Bảy, Chủ nhật và ngày trong bảng ngay_le có sẵn) ở máy chủ web trước khi gọi hàm.
-- Không đụng bảng cũ nào. Tệp KHÔNG có begin/commit riêng. Chưa chạy lên DB thật.
-- ĐẢO (theo thứ tự):
--   drop function if exists public.mkt_tao_viec_tu_sop(uuid, uuid, jsonb, uuid), public.mkt_sop_duyet(uuid, uuid), public.mkt_sop_phien_ban_khoa();
--   drop table if exists public.mkt_sop_ap_dung, public.mkt_sop_phien_ban, public.mkt_sop;
set local lock_timeout = '4s';

create table if not exists public.mkt_sop (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  ten text not null check (char_length(btrim(ten)) between 1 and 200),
  mo_ta text check (mo_ta is null or char_length(mo_ta) <= 2000),
  loai_viec text check (loai_viec is null or loai_viec in ('content', 'design', 'video', 'posm', 'ads', 'koc', 'event', 'khac')),
  nguoi_duyet_id uuid references public.nhan_vien (id),          -- người duyệt mặc định của việc tạo từ SOP
  trang_thai text not null default 'dang_dung' check (trang_thai in ('dang_dung', 'ngung')),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now()
);

create table if not exists public.mkt_sop_phien_ban (
  id uuid primary key default gen_random_uuid(),
  sop_id uuid not null references public.mkt_sop (id) on delete restrict,
  phien_ban int not null check (phien_ban between 1 and 1000),
  buoc jsonb not null check (jsonb_typeof(buoc) = 'array' and jsonb_array_length(buoc) between 1 and 30),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'cho_duyet', 'hieu_luc', 'thay_the')),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  gui_luc timestamptz,
  duyet_boi uuid references public.nhan_vien (id),
  duyet_luc timestamptz,
  ly_do_cuoi text check (ly_do_cuoi is null or char_length(ly_do_cuoi) <= 500),
  unique (sop_id, phien_ban)
);
create unique index if not exists mkt_sop_phien_ban_hieu_luc_mot on public.mkt_sop_phien_ban (sop_id) where trang_thai = 'hieu_luc';
create unique index if not exists mkt_sop_phien_ban_soan_mot on public.mkt_sop_phien_ban (sop_id) where trang_thai in ('nhap', 'cho_duyet');

-- Khoá nội dung: rời Nháp rồi thì không đổi bước / số phiên bản / SOP; không xoá bản đã từng duyệt.
create or replace function public.mkt_sop_phien_ban_khoa() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if tg_op = 'DELETE' then
    if old.trang_thai <> 'nhap' then raise exception 'Phiên bản SOP đã gửi / đã duyệt: không xoá.' using errcode = 'P0001'; end if;
    return old;
  end if;
  if old.trang_thai <> 'nhap' and (new.buoc is distinct from old.buoc or new.phien_ban <> old.phien_ban or new.sop_id <> old.sop_id) then
    raise exception 'Phiên bản SOP đã gửi / đã duyệt: không sửa nội dung, tạo phiên bản mới.' using errcode = 'P0001';
  end if;
  if old.trang_thai in ('hieu_luc', 'thay_the') and new.trang_thai not in ('hieu_luc', 'thay_the') then
    raise exception 'Phiên bản SOP đã duyệt không quay lại nháp.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists mkt_sop_phien_ban_khoa_tg on public.mkt_sop_phien_ban;
create trigger mkt_sop_phien_ban_khoa_tg before update or delete on public.mkt_sop_phien_ban for each row execute function public.mkt_sop_phien_ban_khoa();

-- Việc đã tạo từ SOP + phiên bản áp dụng. Chỉ thêm dòng.
create table if not exists public.mkt_sop_ap_dung (
  id uuid primary key,                                              -- mã lần bấm (sinh ở biểu mẫu)
  phien_ban_id uuid not null references public.mkt_sop_phien_ban (id) on delete restrict,
  viec_goc_id uuid not null unique references public.mkt_viec (id) on delete restrict,
  tao_boi uuid references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index if not exists mkt_sop_ap_dung_pb_idx on public.mkt_sop_ap_dung (phien_ban_id);
drop trigger if exists mkt_sop_ap_dung_chi_them on public.mkt_sop_ap_dung;
create trigger mkt_sop_ap_dung_chi_them before update or delete on public.mkt_sop_ap_dung for each row execute function public.chi_them_dong();

-- Duyệt phiên bản: bản hiệu lực cũ → 'thay_the', bản chờ duyệt → 'hieu_luc', cùng một giao dịch. Máy chủ web kiểm quyền (không tự duyệt bản mình soạn) trước khi gọi.
create or replace function public.mkt_sop_duyet(p_phien_ban uuid, p_nguoi uuid) returns void
language plpgsql set search_path = public, pg_temp as $$
declare v record;
begin
  select * into v from public.mkt_sop_phien_ban where id = p_phien_ban for update;
  if not found then raise exception 'Phiên bản SOP không tồn tại.' using errcode = 'P0001'; end if;
  if v.trang_thai <> 'cho_duyet' then raise exception 'Phiên bản này không ở trạng thái chờ duyệt.' using errcode = 'P0001'; end if;
  if v.tao_boi is not distinct from p_nguoi then raise exception 'Không tự duyệt phiên bản SOP mình soạn.' using errcode = 'P0001'; end if;
  update public.mkt_sop_phien_ban set trang_thai = 'thay_the' where sop_id = v.sop_id and trang_thai = 'hieu_luc';
  update public.mkt_sop_phien_ban set trang_thai = 'hieu_luc', duyet_boi = p_nguoi, duyet_luc = now(), ly_do_cuoi = null where id = p_phien_ban;
end $$;

-- Tạo việc từ SOP: p_viec = mảng dòng việc (phần tử đầu = việc gốc, sau đó từng bước theo thứ tự). Bước sau phụ thuộc bước trước.
-- Đã có lần bấm cùng p_khoa ⇒ trả lại việc gốc cũ, không tạo thêm.
create or replace function public.mkt_tao_viec_tu_sop(p_khoa uuid, p_phien_ban uuid, p_viec jsonb, p_nguoi uuid) returns uuid
language plpgsql set search_path = public, pg_temp as $$
declare v_goc uuid; v_truoc uuid; v_id uuid; r jsonb; i int := 0;
begin
  select viec_goc_id into v_goc from public.mkt_sop_ap_dung where id = p_khoa;
  if found then return v_goc; end if;
  if not exists (select 1 from public.mkt_sop_phien_ban where id = p_phien_ban and trang_thai = 'hieu_luc') then
    raise exception 'Chỉ tạo việc từ phiên bản SOP đang hiệu lực (đã duyệt).' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_viec) <> 'array' or jsonb_array_length(p_viec) < 2 then raise exception 'SOP chưa có bước.' using errcode = 'P0001'; end if;
  for r in select value from jsonb_array_elements(p_viec) loop
    insert into public.mkt_viec (ma, tieu_de, brief, loai, chien_dich_id, viec_cha_id, nguoi_tao_id, nguoi_lam_id, nguoi_duyet_id, bat_dau, han, han_goc, gio_du_kien, bat_buoc, sua_boi)
    values (r ->> 'ma', r ->> 'tieu_de', nullif(r ->> 'brief', ''), coalesce(nullif(r ->> 'loai', ''), 'khac'), nullif(r ->> 'chien_dich_id', '')::uuid, v_goc, p_nguoi,
            nullif(r ->> 'nguoi_lam_id', '')::uuid, nullif(r ->> 'nguoi_duyet_id', '')::uuid, nullif(r ->> 'bat_dau', '')::date, nullif(r ->> 'han', '')::date, nullif(r ->> 'han', '')::date,
            nullif(r ->> 'gio_du_kien', '')::numeric, coalesce((r ->> 'bat_buoc')::boolean, true), p_nguoi)
    returning id into v_id;
    if i = 0 then
      v_goc := v_id;
    else
      if v_truoc is not null then insert into public.mkt_viec_phu_thuoc (viec_id, can_truoc_id) values (v_id, v_truoc); end if;
      v_truoc := v_id;
    end if;
    i := i + 1;
  end loop;
  insert into public.mkt_sop_ap_dung (id, phien_ban_id, viec_goc_id, tao_boi) values (p_khoa, p_phien_ban, v_goc, p_nguoi);
  return v_goc;
end $$;

revoke all on function public.mkt_sop_phien_ban_khoa() from public, anon, authenticated;
grant execute on function public.mkt_sop_phien_ban_khoa() to service_role;
revoke all on function public.mkt_sop_duyet(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mkt_sop_duyet(uuid, uuid) to service_role;
revoke all on function public.mkt_tao_viec_tu_sop(uuid, uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.mkt_tao_viec_tu_sop(uuid, uuid, jsonb, uuid) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

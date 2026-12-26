-- 0441 — Social Hub đợt 1 (26/12/2026): nối / gỡ khách ↔ hội thoại BẰNG TAY, có lý do, gỡ được. CHƯA CHẠY: chờ Sếp duyệt.
-- Vì sao cần: hiện 3 đường tự gắn khach_id theo SĐT (đồng bộ Pancake, trigger khach_lead_sau, lead_gan_hop_thu, hop_thu_gan).
-- Người gỡ một liên kết sai thì lượt đồng bộ sau gắn lại ngay. Cờ khach_tay = true: máy không tự gắn / đổi khach_id của hội thoại đó nữa.
-- Chỉ THÊM: 1 cột, 1 bảng nhật ký chỉ thêm dòng, 1 hàm; sửa 3 trigger chỉ thêm điều kiện "not khach_tay". Không đụng dữ liệu cũ (cờ mặc định false).
-- Chạy khô: tệp tự có begin/commit, chạy khô thì đổi "commit" cuối thành "rollback" (bài học 25/12).
begin;
set local lock_timeout = '4s';

alter table public.hop_thu_hoi_thoai add column if not exists khach_tay boolean not null default false;
comment on column public.hop_thu_hoi_thoai.khach_tay is 'true = khách của hội thoại do người nối/gỡ bằng tay (hop_thu_lien_ket); đồng bộ và trigger không tự gắn lại theo SĐT';

create table if not exists public.hop_thu_lien_ket (
  id bigint generated always as identity primary key,
  hoi_thoai_id uuid not null references public.hop_thu_hoi_thoai (id) on delete cascade,
  hanh_dong text not null check (hanh_dong in ('noi', 'go')),
  khach_id uuid,            -- nối: khách được nối; gỡ: khách vừa bị gỡ. Cố ý không khoá ngoại: nhật ký không làm hỏng nghiệp vụ.
  khach_truoc_id uuid,      -- khách đang gắn trước thao tác (null = chưa gắn)
  ly_do text not null check (char_length(btrim(ly_do)) between 5 and 500),
  nguoi_id uuid,
  luc timestamptz not null default now()
);
create index if not exists hop_thu_lien_ket_ht_idx on public.hop_thu_lien_ket (hoi_thoai_id, luc desc);
alter table public.hop_thu_lien_ket enable row level security;
alter table public.hop_thu_lien_ket force row level security;
revoke all on public.hop_thu_lien_ket from anon, authenticated;
drop policy if exists chan_het on public.hop_thu_lien_ket;
create policy chan_het on public.hop_thu_lien_ket for all to anon, authenticated using (false) with check (false);

create or replace function public.hop_thu_lien_ket_chi_doc() returns trigger language plpgsql as $$
begin
  raise exception 'Nhật ký nối khách chỉ được thêm, không sửa hay xoá' using errcode = 'P0001';
end $$;
revoke all on function public.hop_thu_lien_ket_chi_doc() from public, anon, authenticated;
drop trigger if exists hop_thu_lien_ket_chi_them on public.hop_thu_lien_ket;
create trigger hop_thu_lien_ket_chi_them before update or delete on public.hop_thu_lien_ket for each row execute function public.hop_thu_lien_ket_chi_doc();

-- Nối (p_khach có giá trị) hoặc gỡ (p_khach null) trong MỘT giao dịch: đổi khach_id + bật khach_tay + ghi nhật ký. Không đụng lead_id.
create or replace function public.hop_thu_noi_khach(p_hoi_thoai uuid, p_khach uuid, p_ly_do text, p_nguoi uuid)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_cu uuid;
begin
  if char_length(btrim(coalesce(p_ly_do, ''))) < 5 then raise exception 'Cần ghi lý do (ít nhất 5 ký tự)' using errcode = 'P0001'; end if;
  select khach_id into v_cu from public.hop_thu_hoi_thoai where id = p_hoi_thoai for update;
  if not found then raise exception 'Không tìm thấy hội thoại' using errcode = 'P0001'; end if;
  if p_khach is null and v_cu is null then raise exception 'Hội thoại chưa gắn khách nào' using errcode = 'P0001'; end if;
  if p_khach is not null and v_cu = p_khach then raise exception 'Hội thoại đã gắn đúng khách này' using errcode = 'P0001'; end if;
  if p_khach is not null and not exists (select 1 from public.khach_hang where id = p_khach) then raise exception 'Không tìm thấy khách' using errcode = 'P0001'; end if;
  update public.hop_thu_hoi_thoai set khach_id = p_khach, khach_tay = true where id = p_hoi_thoai;
  insert into public.hop_thu_lien_ket (hoi_thoai_id, hanh_dong, khach_id, khach_truoc_id, ly_do, nguoi_id)
  values (p_hoi_thoai, case when p_khach is null then 'go' else 'noi' end, coalesce(p_khach, v_cu), v_cu, btrim(p_ly_do), p_nguoi);
end $$;
revoke all on function public.hop_thu_noi_khach(uuid, uuid, text, uuid) from public, anon, authenticated;

-- 3 trigger của 0381: giữ nguyên, chỉ thêm điều kiện bỏ qua hội thoại đã nối/gỡ tay.
create or replace function public.trg_khach_lead_sau() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.lead_dau_id is not null then update public.lead set khach_id = new.id where id = new.lead_dau_id and khach_id is null; end if;
  update public.hop_thu_hoi_thoai set khach_id = new.id where sdt = new.dien_thoai and khach_id is null and not khach_tay;
  return null;
end $$;

create or replace function public.trg_lead_gan_hop_thu() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  update public.hop_thu_hoi_thoai set lead_id = new.id, khach_id = case when khach_tay then khach_id else coalesce(khach_id, new.khach_id) end
   where lead_id is null and (sdt = new.sdt or (new.ma_ngoai is not null and ma_ngoai = new.ma_ngoai));
  return null;
end $$;

create or replace function public.trg_hop_thu_gan() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  -- Đồng bộ Pancake (mọi phiên bản script) upsert luôn kèm sdt nên trigger này chạy: hội thoại đã nối/gỡ tay thì giữ nguyên khách.
  -- hop_thu_noi_khach không đổi sdt nên không qua đây.
  if tg_op = 'UPDATE' and old.khach_tay then new.khach_id := old.khach_id; new.khach_tay := true; end if;
  if new.sdt is not null then
    new.sdt := regexp_replace(regexp_replace(new.sdt, '[^0-9+]', '', 'g'), '^\+?84', '0');
    if new.khach_id is null and not coalesce(new.khach_tay, false) then select id into new.khach_id from public.khach_hang where dien_thoai = new.sdt limit 1; end if;
    if new.lead_id is null then
      select id into new.lead_id from public.lead where sdt = new.sdt and ket_qua = 'open' order by thoi_diem_phat_sinh limit 1;
    end if;
  end if;
  if new.lead_id is null then
    select id into new.lead_id from public.lead where ma_ngoai = new.ma_ngoai order by thoi_diem_phat_sinh limit 1;
  end if;
  return new;
end $$;

commit;

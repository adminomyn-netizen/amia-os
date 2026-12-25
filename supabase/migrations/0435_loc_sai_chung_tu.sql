-- 0435 — Kế toán đợt 2 (mục 10.2 "lọc sai form"): chỉ chặn hai thứ chắc chắn sai, chỉ với dữ liệu GHI MỚI.
--  1) Ngày chứng từ ở tương lai (giờ VN): sổ quỹ, thanh toán, sổ công nợ NCC, hoá đơn bán, hoá đơn đầu vào.
--  2) Hoá đơn đầu vào trùng số + ký hiệu + MST dưới hai mã nhà cung cấp khác nhau (cùng một mã đã có index 0039).
-- Không quét lại dữ liệu cũ. Số tiền/số lượng âm, bằng 0 đã có CHECK sẵn; kỳ đã khoá đã có 0037/0385.
begin;
set local lock_timeout = '4s';

create function public.chan_ngay_tuong_lai() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare
  v_cot text := tg_argv[0];
  v_moi date := (to_jsonb(new) ->> v_cot)::date;
begin
  -- Dữ liệu chép từ SalonHero / đợt nhập: không chặn, một dòng lạ không được làm hỏng cả lượt đồng bộ.
  if current_setting('amia.go_dot', true) = 'on' or to_jsonb(new) ->> 'sh_id' is not null
     or to_jsonb(new) ->> 'la_lich_su' = 'true' or to_jsonb(new) ->> 'nhap_dot' is not null then return new; end if;
  -- Sửa dòng cũ mà không đổi ngày thì cho qua.
  if tg_op = 'UPDATE' and v_moi is not distinct from (to_jsonb(old) ->> v_cot)::date then return new; end if;
  if v_moi > public.hom_nay() then
    raise exception 'Ngày chứng từ % đang ở tương lai. Chọn hôm nay hoặc ngày đã qua.', to_char(v_moi, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger so_quy_ngay_tuong_lai before insert on public.so_quy for each row execute function public.chan_ngay_tuong_lai('ngay');
create trigger thanh_toan_ngay_tuong_lai before insert on public.thanh_toan for each row execute function public.chan_ngay_tuong_lai('ngay');
create trigger ncc_so_cai_ngay_tuong_lai before insert on public.ncc_so_cai for each row execute function public.chan_ngay_tuong_lai('ngay');
create trigger hoa_don_ngay_tuong_lai before insert or update of ngay_hd on public.hoa_don for each row execute function public.chan_ngay_tuong_lai('ngay_hd');
create trigger hoa_don_dau_vao_ngay_tuong_lai before insert or update of ngay_hd on public.hoa_don_dau_vao for each row execute function public.chan_ngay_tuong_lai('ngay_hd');

create function public.chan_trung_hoa_don_dau_vao() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare v_mst text;
begin
  if new.trang_thai = 'huy' or coalesce(btrim(new.so_hd), '') = '' or coalesce(btrim(new.ky_hieu), '') = '' then return new; end if;
  if tg_op = 'UPDATE' and (new.so_hd, new.ky_hieu, new.ncc_id) is not distinct from (old.so_hd, old.ky_hieu, old.ncc_id) then return new; end if;
  select nullif(regexp_replace(ma_so_thue, '[\s.-]', '', 'g'), '') into v_mst from public.nha_cung_cap where id = new.ncc_id;
  if v_mst is null then return new; end if;
  perform pg_advisory_xact_lock(hashtext('hddv:' || v_mst));
  if exists (
    select 1 from public.hoa_don_dau_vao h join public.nha_cung_cap n on n.id = h.ncc_id
     where h.id <> new.id and h.trang_thai <> 'huy' and h.ncc_id <> new.ncc_id
       and upper(btrim(h.so_hd)) = upper(btrim(new.so_hd)) and upper(btrim(h.ky_hieu)) = upper(btrim(new.ky_hieu))
       and regexp_replace(n.ma_so_thue, '[\s.-]', '', 'g') = v_mst
  ) then
    -- 23505: màn Hoá đơn đầu vào đã có câu báo trùng cho mã này.
    raise exception 'Hoá đơn % ký hiệu % của mã số thuế này đã được ghi.', new.so_hd, new.ky_hieu using errcode = '23505';
  end if;
  return new;
end $$;
create trigger hoa_don_dau_vao_trung before insert or update of so_hd, ky_hieu, ncc_id on public.hoa_don_dau_vao
  for each row execute function public.chan_trung_hoa_don_dau_vao();

revoke all on function public.chan_ngay_tuong_lai() from public, anon, authenticated;
revoke all on function public.chan_trung_hoa_don_dau_vao() from public, anon, authenticated;
select public.khoa_tat_ca_bang();

commit;
notify pgrst, 'reload schema';

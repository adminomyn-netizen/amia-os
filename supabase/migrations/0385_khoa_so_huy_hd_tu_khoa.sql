-- 0385 — Khoá sổ chặn huỷ hoá đơn + tự khoá tháng trước vào đầu ngày 05 (chỉ từ kỳ 2026-12).
-- huy_hoa_don: thân lấy NGUYÊN từ 0324, chỉ thêm kiểm khoá sổ theo ngay_hd (dòng hoàn ghi ngày hôm nay nên trigger thanh_toan không bắt được).
-- Không đổi phân quyền. Không khoá tháng nào khi áp.
begin;

CREATE OR REPLACE FUNCTION public.huy_hoa_don(p_id uuid, p_ly_do text, p_nguoi uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.hoa_don; r record;
begin
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Huỷ hoá đơn phải ghi lý do' using errcode = 'P0001'; end if;
  select * into h from public.hoa_don where id = p_id for update;
  if not found then raise exception 'Không có hoá đơn này' using errcode = 'P0001'; end if;
  if h.trang_thai = 'huy' then raise exception 'Hoá đơn % đã huỷ rồi', h.ma using errcode = 'P0001'; end if;
  if exists (select 1 from public.ky_ke_toan where thang = to_char(h.ngay_hd, 'YYYY-MM') and trang_thai = 'da_khoa') then
    raise exception 'Tháng %/% đã khoá sổ, không huỷ hoá đơn % được', to_char(h.ngay_hd, 'MM'), to_char(h.ngay_hd, 'YYYY'), h.ma using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
     where d.hoa_don_id = p_id and exists (select 1 from public.the_so_cai c where c.the_id = t.id and c.loai in ('dung_buoi','tru_tien'))
  ) then
    raise exception 'Thẻ bán trong hoá đơn % đã được dùng, không huỷ được — điều chỉnh thẻ trước', h.ma using errcode = 'P0001';
  end if;

  for r in
    select phuong_thuc, the_id, ngan_hang, tai_khoan_id, loai_vi, sum(case loai when 'thu' then so_tien else -so_tien end) as rong
      from public.thanh_toan where hoa_don_id = p_id group by phuong_thuc, the_id, ngan_hang, tai_khoan_id, loai_vi
  loop
    if r.rong > 0 then
      insert into public.thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, the_id, ngan_hang, tai_khoan_id, loai_vi, nguoi_id, ghi_chu)
      values (p_id, 'hoan', r.phuong_thuc, r.rong, r.the_id, r.ngan_hang, r.tai_khoan_id, r.loai_vi, p_nguoi, 'Hoàn do huỷ hoá đơn: ' || p_ly_do);
    end if;
  end loop;

  for r in
    select t.id, coalesce(sum(c.so_buoi), 0) as sb, coalesce(sum(c.so_tien), 0) as st
      from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
      left join public.the_so_cai c on c.the_id = t.id
     where d.hoa_don_id = p_id group by t.id
  loop
    insert into public.the_so_cai (the_id, loai, so_buoi, so_tien, hoa_don_id, nguoi_id, ghi_chu)
    values (r.id, 'thu_hoi', -r.sb, -r.st, p_id, p_nguoi, 'Thu hồi do huỷ hoá đơn');
    update public.the_khach set trang_thai = 'thu_hoi' where id = r.id;
  end loop;

  insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, hoa_don_id, nguoi_id, ghi_chu)
  select chi_nhanh_id, san_pham_id, 'dieu_chinh', -sum(so_luong), p_id, p_nguoi, 'Trả kho do huỷ hoá đơn'
    from public.kho_so_cai where hoa_don_id = p_id and loai in ('xuat_ban', 'dieu_chinh')
   group by chi_nhanh_id, san_pham_id having sum(so_luong) <> 0;

  update public.hoa_don set trang_thai = 'huy', huy_luc = now(), ly_do_huy = p_ly_do where id = p_id;
end $function$;

revoke all on function public.huy_hoa_don(uuid, text, uuid) from public, anon, authenticated;

-- Tự khoá không có người thao tác: nhật ký cho phép nguoi_id trống, CHỈ với việc 'khoa'.
alter table public.ky_ke_toan_nhat_ky alter column nguoi_id drop not null;
alter table public.ky_ke_toan_nhat_ky drop constraint if exists ky_ke_toan_nhat_ky_nguoi_chk;
alter table public.ky_ke_toan_nhat_ky add constraint ky_ke_toan_nhat_ky_nguoi_chk check (nguoi_id is not null or hanh_dong = 'khoa');

-- Khoá mọi kỳ đã tới hạn mà CHƯA có dòng nào. Kỳ đã có dòng (đang khoá hoặc đã mở lại tay) giữ nguyên.
create or replace function public.tu_khoa_ky(p_luc timestamptz default now()) returns integer
language plpgsql set search_path = public, pg_temp as $$
declare
  v_nay date := (p_luc at time zone 'Asia/Ho_Chi_Minh')::date;
  v_tu constant date := date '2026-12-01'; -- mốc: tháng 11/2026 trở về trước chỉ khoá tay
  v_so integer;
begin
  with den_han as (
    select to_char(m, 'YYYY-MM') as thang
      from generate_series(v_tu::timestamp, date_trunc('month', v_nay::timestamp) - interval '1 month', interval '1 month') as m
     where v_nay >= (m + interval '1 month 4 days')::date
  ), moi as (
    insert into public.ky_ke_toan (thang, trang_thai, khoa_boi, khoa_luc, ghi_chu)
    select thang, 'da_khoa', null, p_luc, 'Tự khoá ngày 05' from den_han
    on conflict (thang) do nothing
    returning thang
  )
  insert into public.ky_ke_toan_nhat_ky (thang, hanh_dong, nguoi_id, ly_do)
  select thang, 'khoa', null, 'Tự khoá ngày 05' from moi;
  get diagnostics v_so = row_count;
  return v_so;
end $$;
revoke all on function public.tu_khoa_ky(timestamptz) from public, anon, authenticated;

-- Lịch mỗi giờ (00:00 VN ngày 05 = 17:00 UTC ngày 04). PGlite không có pg_cron thì bỏ qua.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'tu-khoa-ky';
    perform cron.schedule('tu-khoa-ky', '0 * * * *', 'select public.tu_khoa_ky()');
  end if;
end $$;

notify pgrst, 'reload schema';
commit;

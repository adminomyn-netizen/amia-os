-- 0482 — Nhắc kỳ trả góp đến hạn cho thu ngân (theo chi nhánh) và người phụ trách khoản nợ. Chỉ THÊM: 1 bảng, 1 hàm, 1 lịch pg_cron.
-- Theo đúng mẫu 0476: pg_cron ghi bảng, chuông chỉ ĐỌC bảng (không tính lại nợ). Không thêm mã chuông mới: chuông gộp vào mã 'nhacno' sẵn có.
--  · Kỳ cần nhắc: còn lại > 0 và đến hạn ≤ hôm nay + p_truoc ngày (mặc định 3), theo hàm tra_gop_tinh (0481).
--  · Người phụ trách: lấy ĐÚNG phu_trach_id của hàm no_den_han (0476: kế toán giao → tư vấn trên hoá đơn → phụ trách khách), không viết lại thứ tự.
--  · 07:30 giờ VN hằng ngày (00:30 UTC). Khoá (ngày, loại, đối tượng) nên chạy lại trong ngày không trùng.
set local lock_timeout = '4s';

-- loai 'nv' = một người phụ trách (doi_tuong_id = nhan_vien.id); 'cn' = cả chi nhánh cho quầy / kế toán (doi_tuong_id = chi_nhanh.id).
create table public.nhac_tra_gop_ngay (
  ngay date not null,
  loai text not null check (loai in ('nv', 'cn')),
  doi_tuong_id uuid not null,
  so_khach int not null,
  so_ky int not null,
  so_qua_han int not null,
  tong numeric not null,
  tao_luc timestamptz not null default now(),
  primary key (ngay, loai, doi_tuong_id)
);
alter table public.nhac_tra_gop_ngay enable row level security;

-- p_chay_kho = true: chỉ trả danh sách sẽ ghi, không ghi gì (một câu SELECT, chạy được trong giao dịch chỉ đọc).
create or replace function public.tao_nhac_tra_gop(p_chay_kho boolean default false, p_truoc int default 3)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_ngay date := public.hom_nay();
  v_ds jsonb;
  v_moi int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('tao_nhac_tra_gop'));
  with k as (
    select t.* from public.tra_gop_tinh(null, null) t
     where t.con_lai > 0 and not t.lech and t.den_han <= v_ngay + greatest(p_truoc, 0)),
  pt as (
    select d.hoa_don_id, d.phu_trach_id from public.no_den_han(null, 30) d
     where exists (select 1 from k) and d.hoa_don_id in (select k.hoa_don_id from k)),
  g as (
    select 'nv'::text as loai, pt.phu_trach_id as dt, count(distinct k.khach_id)::int as so_khach, count(*)::int as so_ky,
           count(*) filter (where k.trang_thai = 'qua_han')::int as so_qua_han, sum(k.con_lai) as tong
      from k join pt on pt.hoa_don_id = k.hoa_don_id where pt.phu_trach_id is not null group by pt.phu_trach_id
    union all
    select 'cn', k.chi_nhanh_id, count(distinct k.khach_id)::int, count(*)::int,
           count(*) filter (where k.trang_thai = 'qua_han')::int, sum(k.con_lai)
      from k group by k.chi_nhanh_id)
  select coalesce(jsonb_agg(jsonb_build_object('loai', g.loai, 'doi_tuong_id', g.dt, 'so_khach', g.so_khach, 'so_ky', g.so_ky, 'so_qua_han', g.so_qua_han, 'tong', g.tong)
                            order by g.loai, g.tong desc), '[]'::jsonb)
    into v_ds from g;
  if not p_chay_kho then
    with moi as (
      insert into public.nhac_tra_gop_ngay (ngay, loai, doi_tuong_id, so_khach, so_ky, so_qua_han, tong)
      select v_ngay, x->>'loai', (x->>'doi_tuong_id')::uuid, (x->>'so_khach')::int, (x->>'so_ky')::int, (x->>'so_qua_han')::int, (x->>'tong')::numeric
        from jsonb_array_elements(v_ds) x
      on conflict (ngay, loai, doi_tuong_id) do nothing returning 1)
    select count(*) into v_moi from moi;
  end if;
  return jsonb_build_object('ngay', v_ngay, 'chay_kho', p_chay_kho, 'da_ghi', v_moi, 'ds', v_ds);
end $$;
revoke all on function public.tao_nhac_tra_gop(boolean, int) from public, anon, authenticated;
grant execute on function public.tao_nhac_tra_gop(boolean, int) to service_role;

-- 07:30 giờ VN = 00:30 UTC hằng ngày. PGlite khi kiểm thử không có pg_cron thì bỏ qua.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'nhac-tra-gop';
    perform cron.schedule('nhac-tra-gop', '30 0 * * *', 'select public.tao_nhac_tra_gop()');
  end if;
end $$;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

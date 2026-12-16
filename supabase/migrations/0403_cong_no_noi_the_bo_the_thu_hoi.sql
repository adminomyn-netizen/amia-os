-- 0403 (chị Dung 16/12/2026, khách Đoàn Thị Thu HD000170): cách nối thẻ SalonHero (cùng khách, cùng gói, cùng ngày)
-- đã kéo nhầm các thẻ ĐÃ THU HỒI khi sửa đơn AMIA vào dòng hoá đơn đã có thẻ nối thẳng → đếm 8 thẻ cho dòng 2 thẻ,
-- không tách được, cả 52tr nợ rơi vào "nợ không gắn được vào thẻ". Sửa: chỉ nối kiểu SalonHero khi thẻ còn sống
-- và dòng hoá đơn chưa có thẻ nào nối thẳng. Còn lại giữ nguyên như 0390.
create or replace function public.cong_no_the_dong(p_cn uuid default null, p_khach uuid default null, p_tu date default null, p_den date default null)
returns table (the_id uuid, ma text, khach_id uuid, chi_nhanh_id uuid, ngay_cap date, ten text, dong_id uuid, hoa_don_id uuid, hoa_don_ma text,
               tach boolean, so_the int, c numeric, d numeric, xoa numeric, e numeric, f int, g numeric, h int, i numeric, j int, k numeric,
               e_dong numeric, canh text, buoi_canh int, trong_ky boolean)
language plpgsql stable set search_path = public, pg_temp set plan_cache_mode = 'force_custom_plan' as $$
#variable_conflict use_column
begin
  return query
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  tien as materialized (select * from public.cong_no_dong(null, p_khach, p_den)),
  the as materialized (
    select v.id, v.ma, v.khach_id, v.chi_nhanh_id, v.goi_id, v.loai, v.hoa_don_dong_id, v.so_buoi_tong, v.so_buoi_con, v.trang_thai, v.ngay_cap,
           coalesce(v.tong_tien::numeric, case when v.loai = 'lan' and v.so_buoi_tong < 999999 then v.gia_tri_buoi::numeric * v.so_buoi_tong end) as gia
      from public.v_the_khach v
     where v.khach_id is not null and (p_khach is null or v.khach_id = p_khach)),
  noi as materialized (
    select t.id as the_id, d.id as dong_id
      from the t
      join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
      join public.hoa_don hd on hd.id = d.hoa_don_id and hd.trang_thai = 'hoan_thanh' and hd.khach_id = t.khach_id
    union all
    -- Thẻ chuyển từ SalonHero không có nối: cùng khách, cùng gói, đúng ngày bán, và chỉ có đúng một dòng như vậy.
    select t.id, (array_agg(d.id))[1]
      from the t
      join public.hoa_don hd on hd.khach_id = t.khach_id and hd.ngay_hd = t.ngay_cap and hd.trang_thai = 'hoan_thanh' and not hd.la_so_du_dau
      join public.hoa_don_dong d on d.hoa_don_id = hd.id and d.loai = 'goi_the' and d.goi_id = t.goi_id
     where t.hoa_don_dong_id is null
       and t.trang_thai <> 'thu_hoi'
       and not exists (select 1 from the t2 where t2.hoa_don_dong_id = d.id)
     group by t.id having count(*) = 1),
  nhom as (
    select n.dong_id, count(*)::int as n_tat, (count(*) filter (where t.trang_thai <> 'thu_hoi'))::int as n_song
      from noi n join the t on t.id = n.the_id group by 1),
  the_dong as (
    select t.*, n.dong_id, x.hoa_don_id, hd.ma as hoa_don_ma,
           coalesce(hd.ngay_hd, t.ngay_cap) as ngay_mua,   -- đơn ghi lùi ngày thì thẻ mang ngày bấm, lấy ngày hoá đơn
           coalesce(x.chi_nhanh_id, t.chi_nhanh_id) as cn,
           g.n_tat, x.c as c_dong, x.d as d_dong, x.xoa as xoa_dong, x.e as e_dong,
           coalesce(x.dong_id is not null and g.n_tat = dd.so_luong and g.n_song = dd.so_luong
             and (t.gia is null or x.c <= 0 or abs(t.gia * g.n_tat - x.c) <= 0.2 * greatest(t.gia * g.n_tat, x.c)), false) as tach
      from the t
      left join noi n on n.the_id = t.id
      left join tien x on x.dong_id = n.dong_id
      left join nhom g on g.dong_id = n.dong_id
      left join public.hoa_don_dong dd on dd.id = n.dong_id
      left join public.hoa_don hd on hd.id = x.hoa_don_id),
  lan as (
    select t.*,
           case when t.tach then t.c_dong / t.n_tat end as c_the,
           -- Buổi đã làm tính tới đến-ngày: lùi các buổi làm sau ngày đó. Dòng nhập từ SalonHero không có buổi nên luôn tính là đã làm.
           (t.so_buoi_tong - t.so_buoi_con + coalesce((
              select sum(s.so_buoi) from public.the_so_cai s join public.buoi_thuc_hien b on b.id = s.buoi_id, den
               where s.the_id = t.id and b.ngay_lam > den.ngay), 0))::int as da_lam
      from the_dong t, den
     where t.loai = 'lan' and t.so_buoi_tong > 0 and t.so_buoi_tong < 999999 and t.trang_thai <> 'thu_hoi' and t.ngay_mua <= den.ngay
       and (p_cn is null or t.cn = p_cn)),
  buoi as (
    select l.*, l.c_the / l.so_buoi_tong as g1, l.so_buoi_tong - l.da_lam as con from lan l),
  dong_tong as (
    select b.dong_id, coalesce(sum(b.da_lam * b.g1), 0) as da_dung, sum(b.con) as con from buoi b where b.tach group by 1),
  xet as (
    select b.*,
           case when not b.tach or b.e_dong <= 0.5 then null
                when t.con <= 0 then 'lam_het'
                when b.con > 0 and b.g1 > 0 and t.da_dung + b.g1 > b.d_dong + 1000 then case when b.n_tat = 1 then 'tu_buoi' else 'qua_tien' end
           end as canh
      from buoi b left join dong_tong t on t.dong_id = b.dong_id)
  select x.id, x.ma, x.khach_id, x.cn, x.ngay_mua, gt.ten, x.dong_id, x.hoa_don_id, x.hoa_don_ma,
         x.tach, x.n_tat, x.c_the,
         case when x.tach then x.d_dong / x.n_tat end,
         case when x.tach then x.xoa_dong / x.n_tat end,
         case when x.tach then x.e_dong / x.n_tat end,
         x.so_buoi_tong::int, x.g1, x.da_lam, x.da_lam * x.g1, x.con::int, x.con * x.g1,
         x.e_dong, x.canh,
         case when x.canh = 'tu_buoi' then (floor((x.d_dong + 1000) / x.g1) + 1)::int end,
         -- Có phát sinh trong khoảng: mua, trả tiền hoặc làm buổi; đơn còn nợ thì luôn hiện.
         (p_tu is null or x.ngay_mua >= p_tu or coalesce(x.e_dong, 0) > 0.5
            or exists (select 1 from public.thanh_toan tt, den where tt.hoa_don_id = x.hoa_don_id and tt.ngay between p_tu and den.ngay)
            or exists (select 1 from public.buoi_thuc_hien b, den where b.the_id = x.id and b.trang_thai = 'da_lam' and b.ngay_lam between p_tu and den.ngay))
    from xet x left join public.goi_the gt on gt.id = x.goi_id;
end $$;
revoke all on function public.cong_no_the_dong(uuid, uuid, date, date) from public, anon, authenticated;

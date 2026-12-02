-- Đo lường 5 ways cho một chi nhánh theo từng tháng của một năm (chị Lâm 2/12/2026: "đo lường theo 5ways, từ phòng MKT + Sale + CSKH, không số liệu dư thừa").
-- Chỉ dùng số có dữ liệu thật trong hệ thống: hoá đơn (đúng nguồn "Doanh số" của bc_doanh_thu_ngay) và lịch hẹn đã check-in.
--   khach_moi   = khách có hoạt động ĐẦU TIÊN trong đời (check-in hoặc hoá đơn) rơi vào tháng đó  → cách 1 (MKT kéo khách)
--   moi_mua     = trong số đó, khách có hoá đơn ngay trong tháng đầu
--   ds_moi      = doanh số hoá đơn của nhóm khách mới đó trong tháng đầu                              → cách 2 (giá trị đơn khách mới = ds_moi / moi_mua)
--   cu_ve       = khách cũ quay lại sau ≥ 90 ngày vắng (không check-in, không hoá đơn)               → cách 3 (CSKH kéo khách cũ)
--   khach_den   = số lượt khách thực đến = mỗi khách mỗi ngày có check-in HOẶC hoá đơn, tính 1         → cách 4 (tần suất đến cửa)
-- Tỷ lệ chốt KHÔNG đo được: hệ thống chưa ghi khách đến mà không mua (khách mới nào cũng có hoá đơn).
create or replace function public.bc_5_ways(p_nam int, p_cn uuid default null)
returns table(thang int, ds_tong bigint, ds_moi bigint, khach_moi int, moi_mua int, cu_ve int, khach_den int)
language sql stable set search_path to 'public', 'pg_temp'
as $$
  with hd as (
    select h.khach_id, h.ngay_hd as d, (v.tong_don - v.tru_the)::numeric as dt
      from public.v_hd_doanh_thu v join public.hoa_don h on h.id = v.hoa_don_id
     where (p_cn is null or h.chi_nhanh_id = p_cn)),
  den as (
    select l.khach_id, (l.checkin_luc at time zone 'Asia/Ho_Chi_Minh')::date as d
      from public.lich_hen l
     where l.checkin_luc is not null and l.khach_id is not null and (p_cn is null or l.chi_nhanh_id = p_cn)
     group by 1, 2),
  hoat as (select khach_id, d from den union select khach_id, d from hd where khach_id is not null),
  dau as (select khach_id, min(d) as d1 from hoat group by 1),
  gap as (select khach_id, d, lag(d) over (partition by khach_id order by d) as truoc from hoat),
  thg as (select m from generate_series(1, 12) m),
  tong as (select extract(month from d)::int m, sum(dt) s from hd where extract(year from d) = p_nam group by 1),
  moi as (select extract(month from d1)::int m, count(*)::int n from dau where extract(year from d1) = p_nam group by 1),
  mua as (
    select extract(month from a.d1)::int m, count(distinct a.khach_id)::int n, sum(h.dt) s
      from dau a join hd h on h.khach_id = a.khach_id and date_trunc('month', h.d) = date_trunc('month', a.d1)
     where extract(year from a.d1) = p_nam group by 1),
  cu as (
    select extract(month from d)::int m, count(distinct khach_id)::int n from gap
     where truoc is not null and d - truoc >= 90 and extract(year from d) = p_nam group by 1),
  luot as (select extract(month from d)::int m, count(*)::int n from hoat where extract(year from d) = p_nam group by 1)
  select t.m, coalesce(tong.s, 0)::bigint, coalesce(mua.s, 0)::bigint, coalesce(moi.n, 0), coalesce(mua.n, 0), coalesce(cu.n, 0), coalesce(luot.n, 0)
    from thg t left join tong on tong.m = t.m left join moi on moi.m = t.m left join mua on mua.m = t.m left join cu on cu.m = t.m left join luot on luot.m = t.m
   order by t.m
$$;
revoke all on function public.bc_5_ways(int, uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';

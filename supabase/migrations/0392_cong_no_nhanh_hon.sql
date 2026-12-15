-- 0392 — Tổng hợp công nợ chạy quá trần 8 giây của web (đo 15/12: 3/5 lượt bị cắt). Công thức giữ nguyên, chỉ bớt việc:
-- bỏ sớm phiếu 0 đồng, và lấy nợ mỗi khách thẳng từ hoá đơn thay vì chia tiền toàn bộ lần thứ hai.

create or replace function public.cong_no_dong(p_cn uuid default null, p_khach uuid default null, p_den date default null)
returns table (dong_id uuid, hoa_don_id uuid, khach_id uuid, chi_nhanh_id uuid, ngay_hd date, c numeric, d numeric, xoa numeric, e numeric)
language plpgsql stable set search_path = public, pg_temp set plan_cache_mode = 'force_custom_plan' as $$
#variable_conflict use_column
begin
  return query
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  hd as (
    select h.id, h.khach_id, h.chi_nhanh_id, h.ngay_hd, h.tong_phai_thu::numeric as tpt,
           case when h.tong_hang > 0 then (h.tong_hang - h.giam_gia_don)::numeric / h.tong_hang else 0 end as he_so   -- như v_doanh_so_dong
      from public.hoa_don h, den
     where h.trang_thai = 'hoan_thanh' and h.khach_id is not null and h.ngay_hd <= den.ngay
       and (p_cn is null or h.chi_nhanh_id = p_cn) and (p_khach is null or h.khach_id = p_khach)
       -- Phiếu 0 đồng không thu, không xoá nợ (phiếu làm buổi) không góp đồng nào: bỏ từ đầu, chiếm 7/10 số hoá đơn.
       and (h.tong_phai_thu <> 0 or h.id in (select tt.hoa_don_id from public.thanh_toan tt where tt.hoa_don_id is not null
                                             union all select dc.hoa_don_id from public.hoa_don_dieu_chinh_no dc))),
  thu as (
    select t.hoa_don_id, sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as p
      from public.thanh_toan t join hd on hd.id = t.hoa_don_id, den
     where t.ngay <= den.ngay group by 1),
  xn as (
    select x.hoa_don_id, sum(case x.loai when 'xoa_no' then x.so_tien else -x.so_tien end)::numeric as x
      from public.hoa_don_dieu_chinh_no x join hd on hd.id = x.hoa_don_id, den
     where x.ngay <= den.ngay group by 1),
  dong0 as (
    select d.id, d.hoa_don_id, d.loai, d.no_dong, coalesce(d.thanh_tien * hd.he_so, 0)::numeric as a
      from public.hoa_don_dong d join hd on hd.id = d.hoa_don_id),
  tong0 as (
    select hoa_don_id, sum(a) as s, bool_or(a < 0) as am, bool_or(no_dong is not null) as co_no_dong
      from dong0 group by 1),
  -- Đơn chia được theo dòng: có doanh số và có số phải thu.
  chia as (
    select h.*, g.s, g.am, g.co_no_dong,
           coalesce(thu.p, 0) as p, coalesce(xn.x, 0) as x
      from hd h join tong0 g on g.hoa_don_id = h.id
      left join thu on thu.hoa_don_id = h.id left join xn on xn.hoa_don_id = h.id
     where g.s <> 0 and h.tpt <> 0),
  dong as (
    select d.id, d.hoa_don_id, d.a,
           case when g.co_no_dong then greatest(least(d.a - coalesce(d.no_dong, 0) * g.s / g.tpt, d.a), 0)
                when d.loai = 'san_pham' then greatest(d.a, 0) else 0 end as t1
      from dong0 d join chia g on g.id = d.hoa_don_id),
  tang as (select hoa_don_id, sum(t1) as s1, sum(a - t1) as s2 from dong group by 1),
  lap as (
    select d.id, g.id as hd_id, g.khach_id, g.chi_nhanh_id, g.ngay_hd, g.tpt * d.a / g.s as c, f.d, f.f - f.d as xoa
      from dong d
      join chia g on g.id = d.hoa_don_id
      join tang t on t.hoa_don_id = d.hoa_don_id
      cross join lateral (
        -- y1 = tiền đã thu, y2 = đã thu + đã xoá, đều đổi sang đơn vị doanh số.
        select max(v) filter (where k = 1) as d, max(v) filter (where k = 2) as f
          from (
            select z.k,
                   case when g.am then d.a * z.y / g.s
                        else coalesce(d.t1 / nullif(t.s1, 0), 0) * greatest(least(z.y, t.s1), 0)
                           + coalesce((d.a - d.t1) / nullif(t.s2, 0), 0) * greatest(least(z.y - t.s1, t.s2), 0)
                           + d.a / g.s * (greatest(z.y - g.s, 0) + least(z.y, 0))
                   end * g.tpt / g.s as v
              from (values (1, g.p * g.s / g.tpt), (2, (g.p + g.x) * g.s / g.tpt)) as z(k, y)) q) f)
  select id, hd_id, khach_id, chi_nhanh_id, ngay_hd, c, d, xoa, c - d - xoa from lap
  union all
  -- Đơn không chia được (không có doanh số dòng, hoặc phải thu 0 mà vẫn có thu/xoá): một dòng không gắn món.
  select null::uuid, h.id, h.khach_id, h.chi_nhanh_id, h.ngay_hd, h.tpt, coalesce(thu.p, 0), coalesce(xn.x, 0),
         h.tpt - coalesce(thu.p, 0) - coalesce(xn.x, 0)
    from hd h left join thu on thu.hoa_don_id = h.id left join xn on xn.hoa_don_id = h.id
    left join chia g on g.id = h.id
   where g.id is null
     and (h.tpt <> 0 or coalesce(thu.p, 0) + coalesce(xn.x, 0) <> 0);
end $$;
revoke all on function public.cong_no_dong(uuid, uuid, date) from public, anon, authenticated;

create or replace function public.cong_no_tong_hop(p_cn uuid default null, p_tu date default null, p_den date default null)
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  the as (select * from public.cong_no_the_dong(p_cn, null, p_tu, p_den)),
  lt as (
    select khach_id, sum(c) filter (where tach) as c, sum(d) filter (where tach) as d, sum(xoa) filter (where tach) as xoa, sum(e) filter (where tach) as e,
           sum(i) filter (where tach) as i, sum(k) filter (where tach) as k,
           count(*) filter (where not tach) as khong_tach, count(*) filter (where canh is not null) as canh
      from the where trong_ky group by 1),
  -- Nợ gắn thẻ tính trên MỌI thẻ (cả thẻ ngoài khoảng), để "nợ khác" không đổi theo từ-ngày.
  gan as (select khach_id, sum(e) as e from the where tach group by 1),
  -- Nợ mỗi khách = phải thu − đã thu − đã xoá của từng hoá đơn (bằng Σ e của cong_no_dong, không cần chia theo dòng).
  hd as (
    select h.id, h.khach_id, h.tong_phai_thu::numeric as tpt from public.hoa_don h, den
     where h.trang_thai = 'hoan_thanh' and h.khach_id is not null and h.ngay_hd <= den.ngay and (p_cn is null or h.chi_nhanh_id = p_cn)),
  thu as (
    select t.hoa_don_id, sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as p
      from public.thanh_toan t, den where t.ngay <= den.ngay group by 1),
  xn as (
    select x.hoa_don_id, sum(case x.loai when 'xoa_no' then x.so_tien else -x.so_tien end)::numeric as x
      from public.hoa_don_dieu_chinh_no x, den where x.ngay <= den.ngay group by 1),
  no as (
    select hd.khach_id, sum(hd.tpt - coalesce(thu.p, 0) - coalesce(xn.x, 0)) as e
      from hd left join thu on thu.hoa_don_id = hd.id left join xn on xn.hoa_don_id = hd.id group by 1),
  coc as (
    select s.khach_id,
      sum(case when s.kieu = 'chuyen' or (p_tu is not null and s.ngay < p_tu) then case s.kieu when 'tru' then -s.so_tien else s.so_tien end else 0 end) as dau,
      sum(case when s.kieu = 'dat' and (p_tu is null or s.ngay >= p_tu) then s.so_tien else 0 end) as dat,
      sum(case when s.kieu = 'tru' and (p_tu is null or s.ngay >= p_tu) then s.so_tien else 0 end) as tru,
      sum(case when s.kieu = 'dieu_chinh' and (p_tu is null or s.ngay >= p_tu) then s.so_tien else 0 end) as dc
      from public.so_coc_dong(p_cn, null) s, den where s.kieu = 'chuyen' or s.ngay <= den.ngay group by 1),
  ids as (
    select khach_id from lt
    union select khach_id from no where abs(e) > 0.5
    union select khach_id from coc where dau <> 0 or dat <> 0 or tru <> 0 or dc <> 0),
  dong as (
    select kh.id as khach_id, kh.ma, kh.ho_ten,
           round(coalesce(lt.c, 0)) as c, round(coalesce(lt.d, 0)) as d, round(coalesce(lt.xoa, 0)) as xoa, round(coalesce(lt.e, 0)) as e,
           round(coalesce(lt.i, 0)) as i, round(coalesce(lt.k, 0)) as k,
           round(coalesce(no.e, 0) - coalesce(gan.e, 0)) as no_khac, round(coalesce(no.e, 0)) as con_no,
           coalesce(coc.dau, 0) as coc_dau, coalesce(coc.dat, 0) as coc_dat, coalesce(coc.tru, 0) as coc_tru, coalesce(coc.dc, 0) as coc_dc,
           coalesce(coc.dau + coc.dat - coc.tru + coc.dc, 0) as coc_con,
           coalesce(lt.khong_tach, 0) as khong_tach, coalesce(lt.canh, 0) as canh
      from ids join public.khach_hang kh on kh.id = ids.khach_id
      left join lt on lt.khach_id = ids.khach_id left join gan on gan.khach_id = ids.khach_id
      left join no on no.khach_id = ids.khach_id left join coc on coc.khach_id = ids.khach_id)
  select jsonb_build_object(
    'den', (select ngay from den),
    'so_khach', (select count(*) from dong),
    'tong', (select jsonb_build_object('c', coalesce(sum(c), 0), 'd', coalesce(sum(d), 0), 'xoa', coalesce(sum(xoa), 0), 'e', coalesce(sum(e), 0),
                     'i', coalesce(sum(i), 0), 'k', coalesce(sum(k), 0), 'no_khac', coalesce(sum(no_khac), 0), 'con_no', coalesce(sum(con_no), 0),
                     'coc_dau', coalesce(sum(coc_dau), 0), 'coc_dat', coalesce(sum(coc_dat), 0), 'coc_tru', coalesce(sum(coc_tru), 0),
                     'coc_dc', coalesce(sum(coc_dc), 0), 'coc_con', coalesce(sum(coc_con), 0)) from dong),
    'dong', coalesce((select jsonb_agg(to_jsonb(r) order by r.con_no desc, r.coc_con desc, r.ho_ten, r.ma) from dong r), '[]'::jsonb))
$$;
revoke all on function public.cong_no_tong_hop(uuid, date, date) from public, anon, authenticated;

notify pgrst, 'reload schema';

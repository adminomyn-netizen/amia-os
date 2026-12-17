-- 0404 (chị Dung 17/12/2026, khách Đoàn Thị Thu HD000170): đánh giá nợ (0402) tính nhầm thẻ ĐÃ THU HỒI khi sửa đơn
-- (so_buoi_con = 0 nhưng chưa làm buổi nào) thành "đã dùng hết" → báo "dùng quá tiền trả" sai.
-- Sửa: chỉ nối thẻ kiểu SalonHero (không có dòng HĐ, cùng ngày) khi dòng chưa có thẻ nối thẳng; dòng có thẻ còn sống thì
-- chỉ tính thẻ còn sống; thẻ AMIA (TH...) thu hồi thì buổi đã làm = số buổi thực hiện thật (thẻ SalonHero giữ số buổi còn).
-- Chữ chi tiết rút gọn: "Tên gói đã làm x/y buổi".
create or replace function public.cong_no_danh_gia(p_ids uuid[])
returns table (hoa_don_id uuid, tong_dong numeric, dung_goc numeric, co_the boolean, the_thu_hoi_het boolean,
               the_txt text, chua_thay_the text, hd_cuoi date, buoi_cuoi date)
language sql stable set search_path = public, pg_temp as $$
  with hd as (
    select h.id, h.khach_id, h.ngay_hd from public.hoa_don h where h.id = any (p_ids[1:2000])),
  dong as (
    select hd.id as hid, hd.khach_id, hd.ngay_hd, d.id as did, d.ten, coalesce(d.thanh_tien, 0) as tt, d.goi_id
      from hd join public.hoa_don_dong d on d.hoa_don_id = hd.id),
  the as (
    select dg.did, v.id as tid, v.so_buoi_tong as tong,
           case when v.trang_thai = 'thu_hoi' and v.ma like 'TH%'  -- thẻ AMIA thu hồi: số buổi còn bị đặt 0, lấy buổi làm thật
                then least(v.so_buoi_tong, (select count(*) from public.buoi_thuc_hien b where b.the_id = v.id))
                else v.so_buoi_tong - v.so_buoi_con end as da_lam,
           v.trang_thai = 'thu_hoi' as thu_hoi
      from dong dg join public.v_the_khach v
        on dg.goi_id is not null and v.khach_id = dg.khach_id and v.goi_id = dg.goi_id
       and v.so_buoi_tong > 0 and v.so_buoi_tong < 999999
       and (v.hoa_don_dong_id = dg.did
            or (v.hoa_don_dong_id is null and v.ngay_cap::date = dg.ngay_hd::date
                and not exists (select 1 from public.the_khach t2 where t2.hoa_don_dong_id = dg.did)))),
  the_dung as (  -- dòng có thẻ còn sống thì bỏ thẻ thu hồi
    select t.* from the t
     where not t.thu_hoi or not exists (select 1 from the t3 where t3.did = t.did and not t3.thu_hoi)),
  ln as (
    select dg.hid, dg.ten, dg.tt, dg.goi_id, c.tong, c.da_lam, c.n, c.thuhoi
      from dong dg left join lateral (
        select sum(t.tong) as tong, sum(t.da_lam) as da_lam, count(*) as n, count(*) filter (where t.thu_hoi) as thuhoi
          from the_dung t where t.did = dg.did) c on true)
  select hd.id,
         coalesce(sum(ln.tt), 0),
         coalesce(sum(case when ln.goi_id is not null and ln.tong > 0 then ln.tt * ln.da_lam / ln.tong else ln.tt end), 0),
         coalesce(bool_or(ln.tong > 0), false),
         coalesce(bool_and(ln.tong is null or ln.da_lam >= ln.tong or ln.thuhoi = ln.n), true),
         string_agg(distinct ln.ten || ' đã làm ' || ln.da_lam || '/' || ln.tong || ' buổi'
                    || case when ln.thuhoi = ln.n then ' (thẻ đã thu hồi)' else '' end, '; ') filter (where ln.tong > 0),
         string_agg(distinct ln.ten, ', ') filter (where ln.goi_id is not null and ln.tong is null),
         (select max(h2.ngay_hd)::date from public.hoa_don h2 where h2.khach_id = hd.khach_id and h2.trang_thai = 'hoan_thanh'),
         (select max(b.ngay_lam)::date from public.buoi_thuc_hien b where b.khach_id = hd.khach_id)
    from hd left join ln on ln.hid = hd.id
   group by hd.id, hd.khach_id
$$;
revoke all on function public.cong_no_danh_gia(uuid[]) from public, anon, authenticated;
notify pgrst, 'reload schema';

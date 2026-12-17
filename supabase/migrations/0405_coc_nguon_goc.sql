-- Chị Dung 17/12/2026 15:55: báo cáo Đặt cọc tổng hợp ghi rõ từng khách cọc ngày nào, hình thức gì (CK/TM/quẹt thẻ…)
-- hay chỉ là thẻ cọc 0đ (tặng / không thu tiền). Mỗi thẻ cọc còn số dư > 0 được lần về hoá đơn đã cấp thẻ:
-- nối thẳng qua hoa_don_dong_id, không có thì lấy hoá đơn cùng khách, cùng gói, cùng ngày cấp (thẻ chuyển từ SalonHero).
create or replace function public.cong_no_coc_nguon(p_cn uuid default null)
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with con as (
    select s.the_id, s.khach_id, s.ma_the, sum(case s.kieu when 'tru' then -s.so_tien else s.so_tien end) as con
      from public.so_coc_dong(p_cn, null) s group by 1, 2, 3
    having sum(case s.kieu when 'tru' then -s.so_tien else s.so_tien end) > 0),
  th as (
    select c.*, t.ngay_cap,
           coalesce((select d.hoa_don_id from public.hoa_don_dong d where d.id = t.hoa_don_dong_id),
                    (select d.hoa_don_id from public.hoa_don_dong d join public.hoa_don h on h.id = d.hoa_don_id
                      where h.khach_id = t.khach_id and d.goi_id = t.goi_id and h.ngay_hd = t.ngay_cap and h.trang_thai <> 'huy'
                      order by d.thanh_tien desc limit 1)) as hd_id
      from con c join public.the_khach t on t.id = c.the_id)
  select coalesce(jsonb_agg(jsonb_build_object(
           'khach_id', th.khach_id, 'ma_the', th.ma_the, 'ngay_cap', th.ngay_cap, 'con', th.con,
           'hd_id', h.id, 'hd_ma', h.ma, 'ngay_hd', h.ngay_hd, 'da_thu', h.da_thu,
           'gia_coc', (select coalesce(sum(d.thanh_tien), 0) from public.hoa_don_dong d where d.hoa_don_id = h.id and d.goi_id = (select goi_id from public.the_khach where id = th.the_id)),
           'ghi_chu', nullif(trim(regexp_replace(coalesce(h.ghi_chu, ''), '\s*·?\s*Người lập \(SalonHero\):.*$', '')), ''),
           'tt', (select jsonb_object_agg(x.pt, x.s) from (select tt.phuong_thuc as pt, sum(tt.so_tien) as s from public.thanh_toan tt
                    where tt.hoa_don_id = h.id and tt.loai = 'thu' group by 1) x))
         order by th.con desc), '[]'::jsonb)
    from th left join public.hoa_don h on h.id = th.hd_id
$$;
revoke all on function public.cong_no_coc_nguon(uuid) from public, anon, authenticated;

-- 0359 — Doanh số theo NGÀY THANH TOÁN của một chi nhánh trong một khoảng (timeline cả năm, chị Lâm 29/11/2026): một lần gọi cho cả tháng. Chia tiền từng ngày theo đúng cách kpi_thu_theo_gio (r.tt x tiền thu của ngày / tổng tiền thu cả khoảng) nên tổng các ngày = số tháng của kpi_ds_nguoi_thang. Chỉ đọc.
create or replace function public.kpi_ds_theo_ngay(p_cn uuid, p_tu date, p_den date) returns table (ngay date, doanh_so numeric)
language sql stable set search_path = public, pg_temp as $$
  with g as (
    select t.hoa_don_id, t.ngay, sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as tien
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and t.phuong_thuc <> 'the_tien' and h.chi_nhanh_id = p_cn
     group by t.hoa_don_id, t.ngay),
  tg as (select hoa_don_id, sum(tien) as tong from g group by hoa_don_id)
  select g.ngay, sum(r.tt * g.tien / tg.tong)::numeric
    from public.bc_cs_hh_dong(p_tu, p_den, p_cn) r
    join g on g.hoa_don_id = r.hoa_don_id
    join tg on tg.hoa_don_id = r.hoa_don_id and tg.tong <> 0
   group by g.ngay
$$;
revoke all on function public.kpi_ds_theo_ngay(uuid, date, date) from public, anon, authenticated;
notify pgrst, 'reload schema';

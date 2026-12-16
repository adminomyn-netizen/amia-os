-- 0395 — BÁO CÁO QUỸ NGÀY CHIA THEO NGÂN HÀNG (16/12/2026, chị Dung: "mục này chia giúp c theo ngân hàng").
-- Cùng bộ lọc với bao_cao_quy_ngay (0387) nhưng gộp cả kỳ và tách theo tài khoản ngân hàng:
-- phiếu sổ quỹ theo so_quy.tai_khoan_id (0394), tiền khách theo thanh_toan.tai_khoan_id (0323). Null = chưa gán / quỹ tiền mặt.
-- Chỉ đọc, không đổi số liệu nào. Tổng theo quỹ phải khớp bao_cao_quy_ngay cùng kỳ.
begin;

create or replace function public.bao_cao_quy_theo_tai_khoan(p_chi_nhanh uuid, p_tu date, p_den date)
returns table (quy_id uuid, tai_khoan_id uuid, nhom text, huong text, tien bigint)
language sql stable set search_path = public, pg_temp as $$
  with q as (select id, loai, ngay_bat_dau from public.quy where chi_nhanh_id = p_chi_nhanh and hoat_dong)
  select s.quy_id, case when q.loai = 'ngan_hang' then s.tai_khoan_id end,
         coalesce(lt.nhom, case when s.loai = 'thu' then 'Thu nội bộ' when s.loai = 'chi' then 'Chi nội bộ' else null end), s.loai, sum(s.so_tien)::bigint
    from public.so_quy s join q on q.id = s.quy_id left join public.loai_thu_chi lt on lt.id = s.loai_thu_chi_id
   where s.ngay between p_tu and p_den and (q.ngay_bat_dau is null or s.ngay >= q.ngay_bat_dau)
     and s.nguon <> 'dao_phieu' and not exists (select 1 from public.so_quy g where g.phieu_goc_id = s.id)
   group by 1, 2, 3, 4
  union all
  select q.id, case when q.loai = 'ngan_hang' then t.tai_khoan_id end,
         case t.loai when 'thu' then 'Thu từ khách' else 'Chi cho khách' end, case t.loai when 'thu' then 'thu' else 'chi' end, sum(t.so_tien)::bigint
    from public.thanh_toan t
    join public.hoa_don h on h.id = t.hoa_don_id and h.chi_nhanh_id = p_chi_nhanh
    join q on q.loai = case t.phuong_thuc when 'tien_mat' then 'tien_mat' else 'ngan_hang' end
   where t.ngay between p_tu and p_den and (q.ngay_bat_dau is null or t.ngay >= q.ngay_bat_dau) and t.phuong_thuc <> all (array['the_tien', 'ship_cod'])
   group by 1, 2, 3, 4
$$;
revoke all on function public.bao_cao_quy_theo_tai_khoan(uuid, date, date) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

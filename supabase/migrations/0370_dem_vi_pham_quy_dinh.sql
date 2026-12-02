-- 0370: đếm đơn vi phạm các quy định đặc tả CRM 02/12/2026 (trả trước dưới mức tối thiểu, bán dưới giá tối thiểu) cho chuông thông báo / báo cáo.
-- CHỈ ĐỌC; công tắc chặn ở cau_hinh quyết định có chặn hay chỉ cảnh báo. p_cn null = mọi chi nhánh. Không tính hoá đơn lịch sử (la_lich_su).
drop function if exists public.dem_vi_pham_quy_dinh(uuid, date, numeric);
-- p_cn có default null để gọi qua PostgREST bỏ trống được (không có default thì tên tham số bắt buộc phải gửi, và báo "không tìm thấy hàm").
create or replace function public.dem_vi_pham_quy_dinh(p_tu date, p_pct numeric default 30, p_cn uuid default null) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with hd as (
    select h.id, h.tong_phai_thu, h.da_thu, h.con_no from public.hoa_don h
    where h.trang_thai = 'hoan_thanh' and h.la_lich_su = false and h.ngay_hd >= p_tu and (p_cn is null or h.chi_nhanh_id = p_cn)
  ), thieu as (
    select id from hd where con_no > 0 and tong_phai_thu > 0 and da_thu * 100 < tong_phai_thu * p_pct
  ), duoi as (
    select d.id, d.hoa_don_id from public.hoa_don_dong d
    join hd on hd.id = d.hoa_don_id
    left join public.dich_vu dv on dv.id = d.dich_vu_id
    left join public.goi_the g on g.id = d.goi_id
    where coalesce(dv.gia_toi_thieu, g.gia_toi_thieu, 0) > 0 and d.so_luong > 0
      and (d.don_gia * d.so_luong - d.giam_gia)::numeric / d.so_luong < coalesce(dv.gia_toi_thieu, g.gia_toi_thieu)
  )
  select jsonb_build_object(
    'don_thieu_tra_truoc', (select count(*) from thieu),
    'dong_duoi_gia_toi_thieu', (select count(*) from duoi),
    'don_duoi_gia_toi_thieu', (select count(distinct hoa_don_id) from duoi));
$$;
revoke all on function public.dem_vi_pham_quy_dinh(date, numeric, uuid) from public, anon, authenticated;
grant execute on function public.dem_vi_pham_quy_dinh(date, numeric, uuid) to service_role;

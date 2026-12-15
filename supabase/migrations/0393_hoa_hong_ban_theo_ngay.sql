-- 0393 — Hoa hồng bán theo TỪNG NGÀY THU cho trang "Thu nhập tạm tính của tôi" (họp 15/12: làm ngày nào hiện ngay ngày đó).
-- Hoa hồng bán tính trên tiền thực thu nên ngày của nó là ngày thu tiền, không phải ngày hoá đơn (khách trả nợ sau thì hiện vào ngày trả).
-- Không chép lại cách chia tiền: gọi đúng phan_bo_thu_dong (0380) cho từng ngày. Hàm đó xếp vị trí lấp trên MỌI lần thu rồi mới lọc kỳ,
-- nên cộng các ngày lại đúng bằng số cả tháng mà bảng tính hoa hồng đang dùng. Chỉ đọc, không đổi công thức tiền.

create or replace function public.bc_hh_ban_ngay(p_tu date, p_den date, p_nv uuid)
returns jsonb language sql stable set search_path = public, pg_temp as $$
  with ngay as (
    select distinct t.ngay from public.thanh_toan t where t.ngay between p_tu and p_den),
  p as (
    select n.ngay, x.dong_id, x.tt
      from ngay n cross join lateral public.phan_bo_thu_dong(n.ngay, n.ngay, null, true) x
     where x.tt <> 0)
  select coalesce(jsonb_agg(jsonb_build_object('ngay', p.ngay, 'dong_id', d.id, 'ma_hd', h.ma, 'khach', k.ho_ten, 'ten', d.ten, 'tt', p.tt)
                            order by p.ngay desc, h.ma, d.id), '[]'::jsonb)
    from p
    join public.hoa_don_dong d on d.id = p.dong_id
    join public.hoa_don h on h.id = d.hoa_don_id
    left join public.khach_hang k on k.id = h.khach_id
   where exists (select 1 from public.dong_nhan_vien c where c.dong_id = d.id and c.vai in ('tu_van', 'ban') and c.nhan_vien_id = p_nv)
     -- dòng mua tiền đặt cọc không tính (như bc_cs_hh_dong_hh, 0377): tính khi khách dùng cọc
     and not (d.loai = 'goi_the' and h.ngay_hd >= date '2026-11-17' and exists (select 1 from public.goi_the g where g.id = d.goi_id and g.la_coc))
$$;
revoke all on function public.bc_hh_ban_ngay(date, date, uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';

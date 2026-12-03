-- 0377 — Tiền đặt cọc để ngoài hoa hồng cho đến khi khách dùng (PL05: "Tiền đặt cọc chưa sử dụng dịch vụ chưa được tính;
-- được tính vào tháng khách sử dụng dịch vụ lần đầu hoặc thanh toán đủ"; chị Lâm xác nhận 03/12/2026).
-- bc_cs_hh_dong_hh = bc_cs_hh_dong + 2 điều chỉnh, chỉ cho thẻ cọc (goi_the.la_coc) bán từ 17/11/2026:
--   1. Dòng bán cọc không vào thực thu tính hoa hồng.
--   2. Khi khách trả hoá đơn bằng chính thẻ cọc đó, số tiền trừ thẻ được cộng vào thực thu của hoá đơn dùng (theo ngày trừ thẻ).
-- Cọc bán trước 17/11 giữ cách cũ (tính lúc thu, không cộng lại lúc dùng): hoá đơn chuyển từ SalonHero không ghi thẻ nào bị trừ.
-- Khách mới: hoá đơn chỉ có cọc không được coi là đơn đầu.
-- bc_cs_hh_dong giữ nguyên cho báo cáo KPI.

create or replace function public.bc_cs_hh_dong_hh(p_tu date, p_den date, p_cn uuid default null)
returns table (dong_id uuid, hoa_don_id uuid, chi_nhanh_id uuid, ngay_hd date, khach_id uuid, khach_nguon text, khach_moi boolean,
               loai text, dich_vu_id uuid, goi_id uuid, san_pham_id uuid, so_luong numeric, gia_rong numeric, tt numeric, nguoi jsonb)
language sql stable set search_path = public, pg_temp as $$
  with dong_coc as (
    select d.id, d.hoa_don_id
      from public.hoa_don_dong d
      join public.goi_the g on g.id = d.goi_id and g.la_coc
      join public.hoa_don h on h.id = d.hoa_don_id
     where d.loai = 'goi_the' and h.ngay_hd >= date '2026-11-17'),
  the_coc as (
    select t.id from public.the_khach t join dong_coc c on c.id = t.hoa_don_dong_id),
  tt as (
    select t.hoa_don_id,
           sum(case when t.phuong_thuc <> 'the_tien' or t.the_id in (select id from the_coc)
                    then (case t.loai when 'thu' then t.so_tien else -t.so_tien end) else 0 end)::numeric as tien
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and h.trang_thai = 'hoan_thanh' and h.tong_phai_thu > 0 and not h.la_so_du_dau and (p_cn is null or h.chi_nhanh_id = p_cn)
     group by t.hoa_don_id)
  select d.id, h.id, h.chi_nhanh_id, h.ngay_hd, h.khach_id, k.nguon,
         (h.khach_id is not null and not exists (
            select 1 from public.hoa_don h2 where h2.khach_id = h.khach_id and h2.trang_thai = 'hoan_thanh' and h2.id <> h.id and not h2.la_so_du_dau
               and (h2.ngay_hd < h.ngay_hd or (h2.ngay_hd = h.ngay_hd and h2.tao_luc < h.tao_luc)) and h2.ngay_hd >= h.ngay_hd - 365
               and not (exists (select 1 from dong_coc c where c.hoa_don_id = h2.id)
                        and not exists (select 1 from public.hoa_don_dong x where x.hoa_don_id = h2.id and x.id not in (select id from dong_coc))))),
         d.loai, d.dich_vu_id, d.goi_id, d.san_pham_id, d.so_luong,
         v.doanh_so / nullif(d.so_luong, 0),
         v.doanh_so * tt.tien / h.tong_phai_thu,
         (select coalesce(jsonb_agg(jsonb_build_object('nv', c.nhan_vien_id, 'vai', c.vai, 'tl', c.ti_le)), '[]'::jsonb)
            from public.dong_nhan_vien c where c.dong_id = d.id and c.vai in ('tu_van', 'ban'))
    from tt join public.hoa_don h on h.id = tt.hoa_don_id
    join public.hoa_don_dong d on d.hoa_don_id = h.id
    join public.v_doanh_so_dong v on v.dong_id = d.id
    left join public.khach_hang k on k.id = h.khach_id
   where tt.tien <> 0 and v.doanh_so <> 0 and d.id not in (select id from dong_coc)
$$;
revoke all on function public.bc_cs_hh_dong_hh(date, date, uuid) from public, anon, authenticated;

-- Báo cáo "Theo nhân viên" lấy thực thu từ cùng nguồn với Bảng tính hoa hồng tháng.
create or replace function public.bc_ban_chia(p_tu date default null, p_den date default null, p_cn uuid default null)
returns table (dong_id uuid, hoa_don_id uuid, ma_hd text, ngay date, khach text, ten text, loai text, so_luong numeric, doanh_so numeric, thuc_thu numeric, tru_the_hd bigint, nguoi jsonb)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with s as (
    select v.dong_id, v.doanh_so from public.v_doanh_so_dong v join public.hoa_don h on h.id = v.hoa_don_id
     where v.ngay_hd between p_tu and p_den and (p_cn is null or v.chi_nhanh_id = p_cn) and v.doanh_so <> 0 and not h.la_so_du_dau),
  t as (select c.dong_id, c.tt from public.bc_cs_hh_dong_hh(p_tu, p_den, p_cn) c),
  x as (select coalesce(s.dong_id, t.dong_id) dong_id, coalesce(s.doanh_so, 0) ds, coalesce(t.tt, 0) tt from s full join t on t.dong_id = s.dong_id)
  select d.id, h.id, h.ma, h.ngay_hd, k.ho_ten, d.ten, d.loai, d.so_luong::numeric, x.ds::numeric, x.tt::numeric,
         case when h.ngay_hd between p_tu and p_den then coalesce(r.tru_the, 0)::bigint else 0 end,
         coalesce((select jsonb_agg(jsonb_build_object('nv', c.nhan_vien_id, 'ten', n.ho_ten, 'vai', c.vai, 'tl', c.ti_le) order by c.vai, c.ti_le desc, n.ho_ten)
                     from public.dong_nhan_vien c join public.nhan_vien n on n.id = c.nhan_vien_id where c.dong_id = d.id and c.vai in ('ban', 'tu_van')), '[]'::jsonb)
    from x
    join public.hoa_don_dong d on d.id = x.dong_id
    join public.hoa_don h on h.id = d.hoa_don_id
    left join public.khach_hang k on k.id = h.khach_id
    left join public.v_hd_doanh_thu r on r.hoa_don_id = h.id
   order by h.ngay_hd desc, h.ma, d.id
$$;
revoke all on function public.bc_ban_chia(date, date, uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';

-- 0380 — Tiền thu của hoá đơn trả nhiều lần chia vào ĐÚNG dòng còn nợ (chị Lâm 05/12/2026, đơn SH-26110125 chị Chu Thị Bình:
-- khách trả nợ 8tr là nợ gói Pico nám, nhưng phần mềm chia cả vào mỹ phẩm — mỹ phẩm không cho nợ, đã trả đủ lần đầu).
-- Trước: mỗi lần thu chia cho mọi dòng theo tỉ lệ giá trị (doanh_so × tiền / tổng phải thu).
-- Nay: các lần thu của hoá đơn xếp theo ngày, lấp dần 2 tầng:
--   Tầng 1 (trả lúc chốt): hoá đơn có ghi nợ từng dòng (no_dong) → phần đã trả của dòng = doanh_so − no_dong;
--                          không ghi (hoá đơn SalonHero) → toàn bộ dòng MỸ PHẨM (san_pham), vì mỹ phẩm không bán nợ.
--   Tầng 2 (phần nợ): phần còn lại của mỗi dòng. Tiền lấp hết tầng 1 rồi mới sang tầng 2; trong một tầng chia theo tỉ lệ.
--   Trả dư / hoàn tiền vượt (âm) chia theo tỉ lệ cả đơn như cũ. Cộng mọi dòng của một lần thu vẫn đúng bằng số tiền lần đó.
-- Vị trí lấp tính trên MỌI lần thu của hoá đơn (cả thẻ tiền, cả trước kỳ); sau đó mới lọc lần thu trong kỳ được tính.
-- Chỉ đổi cách chia giữa các dòng của cùng hoá đơn: tổng theo hoá đơn, theo kỳ không đổi. Hai hàm giữ nguyên chữ ký.

create or replace function public.phan_bo_thu_dong(p_tu date, p_den date, p_cn uuid, p_hh boolean)
returns table (dong_id uuid, hoa_don_id uuid, tt numeric)
language sql stable set search_path = public, pg_temp as $$
  with the_coc as (
    select t.id from public.the_khach t
      join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
      join public.goi_the g on g.id = d.goi_id and g.la_coc
      join public.hoa_don h on h.id = d.hoa_don_id
     where d.loai = 'goi_the' and h.ngay_hd >= date '2026-11-17'),
  hd as (
    select distinct h.id, h.tong_phai_thu
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and h.trang_thai = 'hoan_thanh' and h.tong_phai_thu > 0 and not h.la_so_du_dau
       and (p_cn is null or h.chi_nhanh_id = p_cn)),
  tra as (   -- mọi lần thu của các hoá đơn đó, cộng dồn theo thứ tự
    select t.hoa_don_id, t.ngay,
           (case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as tien,
           (t.ngay between p_tu and p_den
              and (t.phuong_thuc <> 'the_tien' or (p_hh and t.the_id in (select id from the_coc)))) as tinh,
           sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)
             over (partition by t.hoa_don_id order by t.ngay, (t.loai <> 'thu'), t.id rows between unbounded preceding and current row)::numeric as c1
      from public.thanh_toan t join hd on hd.id = t.hoa_don_id),
  lan as (select hoa_don_id, tien, c1 - tien as c0, c1 from tra where tinh and tien <> 0),
  dong as (
    select d.id, d.hoa_don_id, v.doanh_so::numeric as a,
           case when bool_or(d.no_dong is not null) over (partition by d.hoa_don_id)
                then greatest(least(v.doanh_so - coalesce(d.no_dong, 0), v.doanh_so), 0)
                when d.loai = 'san_pham' then v.doanh_so else 0 end::numeric as t1
      from public.hoa_don_dong d join hd on hd.id = d.hoa_don_id
      join public.v_doanh_so_dong v on v.dong_id = d.id
     where v.doanh_so <> 0),
  tong as (
    select hoa_don_id, sum(t1) as s1, sum(a - t1) as s2, sum(a) as s, bool_or(a < 0) as am
      from dong group by hoa_don_id)
  select d.id, d.hoa_don_id,
         sum(case when g.am then d.a * l.tien / g.s   -- dòng âm: giữ cách chia tỉ lệ cũ
                  else (  coalesce(d.t1 / nullif(g.s1, 0), 0) * (greatest(least(l.c1, g.s1), 0) - greatest(least(l.c0, g.s1), 0))
                        + coalesce((d.a - d.t1) / nullif(g.s2, 0), 0) * (greatest(least(l.c1 - g.s1, g.s2), 0) - greatest(least(l.c0 - g.s1, g.s2), 0))
                        + d.a / g.s * (greatest(l.c1 - g.s, 0) - greatest(l.c0 - g.s, 0) + least(l.c1, 0) - least(l.c0, 0)))
             end * g.s / h.tong_phai_thu)
    from lan l join tong g on g.hoa_don_id = l.hoa_don_id
    join dong d on d.hoa_don_id = l.hoa_don_id
    join hd h on h.id = l.hoa_don_id
   group by d.id, d.hoa_don_id
$$;
revoke all on function public.phan_bo_thu_dong(date, date, uuid, boolean) from public, anon, authenticated;

create or replace function public.bc_cs_hh_dong(p_tu date, p_den date, p_cn uuid default null)
returns table (dong_id uuid, hoa_don_id uuid, chi_nhanh_id uuid, ngay_hd date, khach_id uuid, khach_nguon text, khach_moi boolean,
               loai text, dich_vu_id uuid, goi_id uuid, san_pham_id uuid, so_luong numeric, gia_rong numeric, tt numeric, nguoi jsonb)
language sql stable set search_path = public, pg_temp as $$
  select d.id, h.id, h.chi_nhanh_id, h.ngay_hd, h.khach_id, k.nguon,
         (h.khach_id is not null and not exists (
            select 1 from public.hoa_don h2 where h2.khach_id = h.khach_id and h2.trang_thai = 'hoan_thanh' and h2.id <> h.id and not h2.la_so_du_dau
               and (h2.ngay_hd < h.ngay_hd or (h2.ngay_hd = h.ngay_hd and h2.tao_luc < h.tao_luc)) and h2.ngay_hd >= h.ngay_hd - 365)),
         d.loai, d.dich_vu_id, d.goi_id, d.san_pham_id, d.so_luong,
         v.doanh_so / nullif(d.so_luong, 0),
         p.tt,
         (select coalesce(jsonb_agg(jsonb_build_object('nv', c.nhan_vien_id, 'vai', c.vai, 'tl', c.ti_le)), '[]'::jsonb)
            from public.dong_nhan_vien c where c.dong_id = d.id and c.vai in ('tu_van', 'ban'))
    from public.phan_bo_thu_dong(p_tu, p_den, p_cn, false) p
    join public.hoa_don_dong d on d.id = p.dong_id
    join public.hoa_don h on h.id = d.hoa_don_id
    join public.v_doanh_so_dong v on v.dong_id = d.id
    left join public.khach_hang k on k.id = h.khach_id
   where p.tt <> 0
$$;
revoke all on function public.bc_cs_hh_dong(date, date, uuid) from public, anon, authenticated;

create or replace function public.bc_cs_hh_dong_hh(p_tu date, p_den date, p_cn uuid default null)
returns table (dong_id uuid, hoa_don_id uuid, chi_nhanh_id uuid, ngay_hd date, khach_id uuid, khach_nguon text, khach_moi boolean,
               loai text, dich_vu_id uuid, goi_id uuid, san_pham_id uuid, so_luong numeric, gia_rong numeric, tt numeric, nguoi jsonb)
language sql stable set search_path = public, pg_temp as $$
  with dong_coc as (
    select d.id, d.hoa_don_id
      from public.hoa_don_dong d
      join public.goi_the g on g.id = d.goi_id and g.la_coc
      join public.hoa_don h on h.id = d.hoa_don_id
     where d.loai = 'goi_the' and h.ngay_hd >= date '2026-11-17')
  select d.id, h.id, h.chi_nhanh_id, h.ngay_hd, h.khach_id, k.nguon,
         (h.khach_id is not null and not exists (
            select 1 from public.hoa_don h2 where h2.khach_id = h.khach_id and h2.trang_thai = 'hoan_thanh' and h2.id <> h.id and not h2.la_so_du_dau
               and (h2.ngay_hd < h.ngay_hd or (h2.ngay_hd = h.ngay_hd and h2.tao_luc < h.tao_luc)) and h2.ngay_hd >= h.ngay_hd - 365
               and not (exists (select 1 from dong_coc c where c.hoa_don_id = h2.id)
                        and not exists (select 1 from public.hoa_don_dong x where x.hoa_don_id = h2.id and x.id not in (select id from dong_coc))))),
         d.loai, d.dich_vu_id, d.goi_id, d.san_pham_id, d.so_luong,
         v.doanh_so / nullif(d.so_luong, 0),
         p.tt,
         (select coalesce(jsonb_agg(jsonb_build_object('nv', c.nhan_vien_id, 'vai', c.vai, 'tl', c.ti_le)), '[]'::jsonb)
            from public.dong_nhan_vien c where c.dong_id = d.id and c.vai in ('tu_van', 'ban'))
    from public.phan_bo_thu_dong(p_tu, p_den, p_cn, true) p
    join public.hoa_don_dong d on d.id = p.dong_id
    join public.hoa_don h on h.id = d.hoa_don_id
    join public.v_doanh_so_dong v on v.dong_id = d.id
    left join public.khach_hang k on k.id = h.khach_id
   where p.tt <> 0 and d.id not in (select id from dong_coc)
$$;
revoke all on function public.bc_cs_hh_dong_hh(date, date, uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';

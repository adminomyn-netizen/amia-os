-- 0417: "Khách gần đây / Khách đến" bỏ sót khách chỉ đến làm buổi trừ thẻ (không có hoá đơn): 01-23/12 hiện 94 khách, đúng ra 254
-- (AVI 23/12/2026 "Có những khách đến không làm dịch vụ nữa", "Đáng lẽ phải hơn"). Danh sách = khách có hoá đơn HOẶC buổi thẻ đã làm
-- trong khoảng "Ngày đến"; số lần đến = số ngày khác nhau có hoá đơn hoặc buổi thẻ; doanh số / đã trả / còn nợ / số HĐ vẫn chỉ từ hoá đơn.
-- Chỉ đọc, giữ nguyên chữ ký (create or replace). khach_gan_den_het (Xuất Excel toàn bộ) để nguyên.
begin;
set local lock_timeout = '4s';

create or replace function public.khach_gan_den_tich_luy(
  p_cn uuid default null, p_lim int default 30, p_off int default 0, p_tu date default null, p_den date default null,
  p_q text default null, p_xep text default 'gan_nhat', p_tang boolean default false,
  p_chua_tu int default null, p_chua_den int default null)
returns table(khach_id uuid, lan_cuoi date, hd_id uuid, hd_ma text, so_lan int, so_hd int, doanh_so bigint, da_tra bigint, con_no bigint, so_ngay int)
language sql stable
set search_path = public, pg_temp
as $$
  with m as (select coalesce(p_tu, '-infinity'::date) tu, least(coalesce(p_den, public.hom_nay()), public.hom_nay()) den, nullif(trim(coalesce(p_q, '')), '') q, public.hom_nay() hn),
  kq as (
    select k.id from public.khach_hang k, m
     where m.q is not null
       and (k.ho_ten_khong_dau like '%' || public.bo_dau(m.q) || '%' or k.ma ilike '%' || m.q || '%'
            or (length(regexp_replace(m.q, '\D', '', 'g')) >= 3 and k.dien_thoai like '%' || regexp_replace(m.q, '\D', '', 'g') || '%'))),
  h as (
    select h.* from public.hoa_don h, m
     where h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.khach_id is not null and h.ngay_hd <= m.den and h.ngay_hd >= m.tu
       and (p_cn is null or h.chi_nhanh_id = p_cn)
       and (m.q is null or h.khach_id in (select id from kq))
       and not exists (select 1 from public.khach_hang kx where kx.id = h.khach_id and kx.an_sh_xoa)),
  -- 0417: khách đến chỉ làm buổi trừ thẻ (không có hoá đơn) cũng là khách đến.
  bk as (
    select bt.khach_id, bt.ngay_lam from public.buoi_thuc_hien bt, m
     where bt.trang_thai = 'da_lam' and bt.khach_id is not null and bt.ngay_lam <= m.den and bt.ngay_lam >= m.tu
       and (p_cn is null or bt.chi_nhanh_id = p_cn)
       and (m.q is null or bt.khach_id in (select id from kq))
       and not exists (select 1 from public.khach_hang kx where kx.id = bt.khach_id and kx.an_sh_xoa)),
  d as (select khach_id, ngay_hd ngay from h union select khach_id, ngay_lam from bk),
  gh as (
    select h.khach_id,
           max(h.ngay_hd) lan_cuoi,
           (array_agg(h.id order by h.ngay_hd desc, h.tao_luc desc, h.id desc))[1] hd_id,
           (array_agg(coalesce(h.sh_ma, h.ma) order by h.ngay_hd desc, h.tao_luc desc, h.id desc))[1] hd_ma,
           count(*)::int so_hd,
           coalesce(sum(h.tong_phai_thu), 0)::bigint doanh_so, coalesce(sum(h.da_thu), 0)::bigint da_tra, coalesce(sum(h.con_no), 0)::bigint con_no
      from h group by h.khach_id),
  g as (
    select d.khach_id, gh.lan_cuoi, gh.hd_id, gh.hd_ma, count(distinct d.ngay)::int so_lan, coalesce(gh.so_hd, 0) so_hd,
           coalesce(gh.doanh_so, 0)::bigint doanh_so, coalesce(gh.da_tra, 0)::bigint da_tra, coalesce(gh.con_no, 0)::bigint con_no
      from d left join gh on gh.khach_id = d.khach_id
     group by d.khach_id, gh.lan_cuoi, gh.hd_id, gh.hd_ma, gh.so_hd, gh.doanh_so, gh.da_tra, gh.con_no),
  -- Hoá đơn cuối CHUNG (mọi ngày tới hôm nay): chỉ cần tra thêm khi "đến ngày" < hôm nay; còn lại chính là hoá đơn cuối trong g.
  c as (
    select distinct on (h.khach_id) h.khach_id, h.ngay_hd lc, h.id hd_id, coalesce(h.sh_ma, h.ma) hd_ma from public.hoa_don h, m
     where p_den < m.hn and h.khach_id in (select khach_id from g)
       and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.ngay_hd <= m.hn and (p_cn is null or h.chi_nhanh_id = p_cn)
     order by h.khach_id, h.ngay_hd desc, h.tao_luc desc, h.id desc),
  -- Buổi trừ thẻ đã làm gần nhất (không có hoá đơn), cùng chi nhánh.
  b as (
    select bt.khach_id, max(bt.ngay_lam) nl from public.buoi_thuc_hien bt, m
     where bt.trang_thai = 'da_lam' and bt.ngay_lam <= m.hn and (p_cn is null or bt.chi_nhanh_id = p_cn)
       and bt.khach_id in (select khach_id from g)
     group by bt.khach_id),
  y as (
    select g.*, coalesce(c.lc, g.lan_cuoi) hd_ngay, coalesce(c.hd_id, g.hd_id) hd_cuoi_id, coalesce(c.hd_ma, g.hd_ma) hd_cuoi_ma, b.nl, m.hn
      from g cross join m left join c on c.khach_id = g.khach_id left join b on b.khach_id = g.khach_id),
  x as (
    select y.khach_id, greatest(y.hd_ngay, y.nl) lan_cuoi,
           case when y.nl > y.hd_ngay then null else y.hd_cuoi_id end hd_id,
           case when y.nl > y.hd_ngay then null else y.hd_cuoi_ma end hd_ma,
           y.so_lan, y.so_hd, y.doanh_so, y.da_tra, y.con_no, (y.hn - greatest(y.hd_ngay, y.nl))::int so_ngay
      from y)
  select x.khach_id, x.lan_cuoi, x.hd_id, x.hd_ma, x.so_lan, x.so_hd, x.doanh_so, x.da_tra, x.con_no, x.so_ngay
    from x
   where (p_chua_tu is null or x.so_ngay >= p_chua_tu) and (p_chua_den is null or x.so_ngay <= p_chua_den)
   order by
     case when not p_tang then case p_xep when 'doanh_so' then x.doanh_so when 'da_tra' then x.da_tra when 'con_no' then x.con_no
                                          when 'so_lan' then x.so_lan when 'so_hd' then x.so_hd end end desc nulls last,
     case when p_tang then case p_xep when 'doanh_so' then x.doanh_so when 'da_tra' then x.da_tra when 'con_no' then x.con_no
                                      when 'so_lan' then x.so_lan when 'so_hd' then x.so_hd end end asc nulls last,
     case when p_tang and p_xep = 'gan_nhat' then x.lan_cuoi end asc nulls last,
     x.lan_cuoi desc, x.khach_id
   limit greatest(p_lim, 1) offset greatest(p_off, 0);
$$;
revoke all on function public.khach_gan_den_tich_luy(uuid, int, int, date, date, text, text, boolean, int, int) from public, anon, authenticated;
grant execute on function public.khach_gan_den_tich_luy(uuid, int, int, date, date, text, text, boolean, int, int) to service_role;

create or replace function public.khach_gan_den_tong(
  p_cn uuid default null, p_tu date default null, p_den date default null, p_q text default null,
  p_chua_tu int default null, p_chua_den int default null)
returns bigint
language sql stable
set search_path = public, pg_temp
as $$
  with m as (select coalesce(p_tu, '-infinity'::date) tu, least(coalesce(p_den, public.hom_nay()), public.hom_nay()) den, nullif(trim(coalesce(p_q, '')), '') q, public.hom_nay() hn,
                    (p_chua_tu is not null or p_chua_den is not null) loc),
  kq as (
    select k.id from public.khach_hang k, m
     where m.q is not null
       and (k.ho_ten_khong_dau like '%' || public.bo_dau(m.q) || '%' or k.ma ilike '%' || m.q || '%'
            or (length(regexp_replace(m.q, '\D', '', 'g')) >= 3 and k.dien_thoai like '%' || regexp_replace(m.q, '\D', '', 'g') || '%'))),
  d as (
    select h.khach_id, h.ngay_hd ngay, true co_hd from public.hoa_don h, m
     where h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.khach_id is not null and h.ngay_hd <= m.den and h.ngay_hd >= m.tu and (p_cn is null or h.chi_nhanh_id = p_cn)
       and (m.q is null or h.khach_id in (select id from kq))
    union all
    select bt.khach_id, bt.ngay_lam, false from public.buoi_thuc_hien bt, m  -- 0417: tính cả khách chỉ làm buổi thẻ
     where bt.trang_thai = 'da_lam' and bt.khach_id is not null and bt.ngay_lam <= m.den and bt.ngay_lam >= m.tu and (p_cn is null or bt.chi_nhanh_id = p_cn)
       and (m.q is null or bt.khach_id in (select id from kq))),
  g as (
    select d.khach_id, max(d.ngay) filter (where d.co_hd) lan_cuoi from d
     where not exists (select 1 from public.khach_hang kx where kx.id = d.khach_id and kx.an_sh_xoa)
     group by d.khach_id),
  c as (
    select h.khach_id, max(h.ngay_hd) lc from public.hoa_don h, m
     where m.loc and p_den < m.hn and h.khach_id in (select khach_id from g)
       and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.ngay_hd <= m.hn and (p_cn is null or h.chi_nhanh_id = p_cn)
     group by h.khach_id),
  b as (
    select bt.khach_id, max(bt.ngay_lam) nl from public.buoi_thuc_hien bt, m
     where m.loc and bt.trang_thai = 'da_lam' and bt.ngay_lam <= m.hn and (p_cn is null or bt.chi_nhanh_id = p_cn)
       and bt.khach_id in (select khach_id from g)
     group by bt.khach_id)
  select count(*) from g cross join m left join c on c.khach_id = g.khach_id left join b on b.khach_id = g.khach_id
   where (p_chua_tu is null or m.hn - greatest(coalesce(c.lc, g.lan_cuoi), b.nl) >= p_chua_tu)
     and (p_chua_den is null or m.hn - greatest(coalesce(c.lc, g.lan_cuoi), b.nl) <= p_chua_den);
$$;
revoke all on function public.khach_gan_den_tong(uuid, date, date, text, int, int) from public, anon, authenticated;
grant execute on function public.khach_gan_den_tong(uuid, date, date, text, int, int) to service_role;

notify pgrst, 'reload schema';
commit;

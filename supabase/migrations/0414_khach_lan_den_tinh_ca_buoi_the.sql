-- 0414: sửa 0413 (chị Lâm 22/12) — "Lần đến gần nhất" / "Số ngày chưa tới" / bộ lọc "Chưa tới" phải tính cả BUỔI TRỪ THẺ
-- (buoi_thuc_hien trang_thai = 'da_lam', không có hoá đơn), không chỉ hoá đơn. Ví dụ KHAVI22005471: hoá đơn cuối 17/12, buổi thẻ 20/12
-- → hôm 22/12 phải ra 2 ngày (0413 ra 5).
-- Lần đến gần nhất = greatest(max ngay_hd hoá đơn hoàn thành, max ngay_lam buổi đã làm), cả hai cùng lọc chi nhánh, tới hôm nay (giờ VN).
-- Áp cho khach_gan_den_tich_luy (cột lan_cuoi + so_ngay + sắp xếp "gần nhất" + bộ lọc), khach_gan_den_tong (bộ lọc) và
-- khach_gan_den_het (Xuất Excel, thêm so_ngay tính trong SQL). Nếu lần đến gần nhất là buổi thẻ thì hd_id/hd_ma (và tien ở Excel) = null.
-- Danh sách khách vẫn như cũ: khách có hoá đơn trong khoảng "Ngày đến". Chỉ đọc, không đổi dữ liệu.
-- DROP rồi tạo lại, xoá mọi chữ ký cũ để không còn hàm trùng tên.
begin;
set local lock_timeout = '4s';

do $$
declare r record;
begin
  for r in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('khach_gan_den_tich_luy', 'khach_gan_den_tong', 'khach_gan_den_het') loop
    execute format('drop function %s', r.sig);
  end loop;
end $$;

create function public.khach_gan_den_tich_luy(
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
  g as (
    select h.khach_id,
           max(h.ngay_hd) lan_cuoi,
           (array_agg(h.id order by h.ngay_hd desc, h.tao_luc desc, h.id desc))[1] hd_id,
           (array_agg(coalesce(h.sh_ma, h.ma) order by h.ngay_hd desc, h.tao_luc desc, h.id desc))[1] hd_ma,
           count(distinct h.ngay_hd)::int so_lan, count(*)::int so_hd,
           coalesce(sum(h.tong_phai_thu), 0)::bigint doanh_so, coalesce(sum(h.da_thu), 0)::bigint da_tra, coalesce(sum(h.con_no), 0)::bigint con_no
      from h group by h.khach_id),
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

create function public.khach_gan_den_tong(
  p_cn uuid default null, p_tu date default null, p_den date default null, p_q text default null,
  p_chua_tu int default null, p_chua_den int default null)
returns bigint
language sql stable
set search_path = public, pg_temp
as $$
  with m as (select coalesce(p_tu, '-infinity'::date) tu, least(coalesce(p_den, public.hom_nay()), public.hom_nay()) den, nullif(trim(coalesce(p_q, '')), '') q, public.hom_nay() hn,
                    (p_chua_tu is not null or p_chua_den is not null) loc),
  g as (
    select h.khach_id, max(h.ngay_hd) lan_cuoi from public.hoa_don h, m
     where h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.khach_id is not null and h.ngay_hd <= m.den and h.ngay_hd >= m.tu and (p_cn is null or h.chi_nhanh_id = p_cn)
       and not exists (select 1 from public.khach_hang kx where kx.id = h.khach_id and kx.an_sh_xoa)  -- 0330
       and (m.q is null or h.khach_id in (select k.id from public.khach_hang k
             where k.ho_ten_khong_dau like '%' || public.bo_dau(m.q) || '%' or k.ma ilike '%' || m.q || '%'
                or (length(regexp_replace(m.q, '\D', '', 'g')) >= 3 and k.dien_thoai like '%' || regexp_replace(m.q, '\D', '', 'g') || '%')))
     group by h.khach_id),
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

-- Xuất Excel "Khách gần đây": mỗi khách có hoá đơn một dòng; ngay = lần đến gần nhất (hoá đơn hoặc buổi thẻ), so_ngay tính ở đây theo giờ VN.
create function public.khach_gan_den_het(p_cn uuid default null)
returns table(khach_id uuid, ngay date, hd_ma text, tien bigint, so_ngay int)
language sql stable
set search_path = public, pg_temp
as $$
  with m as (select public.hom_nay() hn),
  h as (
    select distinct on (h.khach_id) h.khach_id, h.ngay_hd, coalesce(h.sh_ma, h.ma) hd_ma, h.tong_phai_thu
      from public.hoa_don h, m
     where h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.khach_id is not null and h.ngay_hd <= m.hn and (p_cn is null or h.chi_nhanh_id = p_cn)
     order by h.khach_id, h.ngay_hd desc, h.tao_luc desc, h.id desc),
  b as (
    select bt.khach_id, max(bt.ngay_lam) nl from public.buoi_thuc_hien bt, m
     where bt.trang_thai = 'da_lam' and bt.ngay_lam <= m.hn and (p_cn is null or bt.chi_nhanh_id = p_cn)
     group by bt.khach_id)
  select h.khach_id, greatest(h.ngay_hd, b.nl),
         case when b.nl > h.ngay_hd then null else h.hd_ma end,
         case when b.nl > h.ngay_hd then null else h.tong_phai_thu end::bigint,
         (m.hn - greatest(h.ngay_hd, b.nl))::int
    from h cross join m left join b on b.khach_id = h.khach_id
   order by h.khach_id;
$$;
revoke all on function public.khach_gan_den_het(uuid) from public, anon, authenticated;
grant execute on function public.khach_gan_den_het(uuid) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';
commit;

-- 0408: "Khách gần đây" kiểu SalonHero (chị Thuý 21/12): mỗi khách MỘT dòng, cộng dồn doanh số trong khoảng ngày đang lọc,
-- cột riêng, bấm tiêu đề cột để sắp xếp (mặc định: đến gần nhất). Cùng luật lọc với khach_gan_den / khach_gan_den_tong
-- (hoá đơn hoàn thành, không phải số dư đầu, có hồ sơ khách, khách không bị ẩn do SalonHero xoá; khoảng ngày mặc định tới hôm nay).
-- Chỉ đọc, không đổi dữ liệu. Đếm tổng số khách vẫn dùng khach_gan_den_tong.
create or replace function public.khach_gan_den_tich_luy(
  p_cn uuid default null, p_lim int default 30, p_off int default 0, p_tu date default null, p_den date default null,
  p_q text default null, p_xep text default 'gan_nhat', p_tang boolean default false)
returns table(khach_id uuid, lan_cuoi date, hd_id uuid, hd_ma text, so_lan int, so_hd int, doanh_so bigint, da_tra bigint, con_no bigint)
language sql stable
set search_path = public, pg_temp
as $$
  with m as (select coalesce(p_tu, '-infinity'::date) tu, least(coalesce(p_den, public.hom_nay()), public.hom_nay()) den, nullif(trim(coalesce(p_q, '')), '') q),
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
      from h group by h.khach_id)
  select g.khach_id, g.lan_cuoi, g.hd_id, g.hd_ma, g.so_lan, g.so_hd, g.doanh_so, g.da_tra, g.con_no
    from g
   order by
     case when not p_tang then case p_xep when 'doanh_so' then g.doanh_so when 'da_tra' then g.da_tra when 'con_no' then g.con_no
                                          when 'so_lan' then g.so_lan when 'so_hd' then g.so_hd end end desc nulls last,
     case when p_tang then case p_xep when 'doanh_so' then g.doanh_so when 'da_tra' then g.da_tra when 'con_no' then g.con_no
                                      when 'so_lan' then g.so_lan when 'so_hd' then g.so_hd end end asc nulls last,
     case when p_tang and p_xep = 'gan_nhat' then g.lan_cuoi end asc nulls last,
     g.lan_cuoi desc, g.khach_id
   limit greatest(p_lim, 1) offset greatest(p_off, 0);
$$;
revoke all on function public.khach_gan_den_tich_luy(uuid, int, int, date, date, text, text, boolean) from public, anon, authenticated;
grant execute on function public.khach_gan_den_tich_luy(uuid, int, int, date, date, text, text, boolean) to service_role;

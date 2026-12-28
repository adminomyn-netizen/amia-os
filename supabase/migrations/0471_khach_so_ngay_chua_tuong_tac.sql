-- 0471: "Khách gần đây" thêm cột "Số ngày chưa tương tác" (28/12/2026): số ngày từ lần liên hệ gần nhất giữa phòng khám và khách
-- NGOÀI lần đến làm (hoá đơn / buổi thẻ đã có cột "Số ngày chưa tới") tới hôm nay (giờ VN). Tính theo khách, mọi chi nhánh.
-- Nguồn (chỉ dữ liệu đã lưu trong CSDL): ghi chú CSKH (khach_ghi_chu loai='cskh', gồm cả ghi chú "knm" = gọi không nghe máy nhập từ SalonHero),
-- cuộc gọi chăm sóc (cham_soc_cuoc_goi), lịch hẹn đặt TRƯỚC ngày hẹn (lịch tạo trong ngày hẹn = khách vãng lai, là lần đến),
-- nhắc chăm sóc đã xong (khach_nhac), hội thoại hộp thư chat (hop_thu_hoi_thoai), tin Zalo/SMS đã gửi (tin_nhan_hang_doi),
-- khiếu nại, đánh giá ZNS, liên hệ + ghi chú lead đã gắn khách, nhắc tái khám / gợi ý lịch đã gọi-đã hẹn.
-- Chỉ THÊM: view khach_tuong_tac_cuoi + 2 hàm mới khach_gan_den_tich_luy_2 / khach_gan_den_tong_2 (thêm cột + sắp + lọc chưa tương tác).
-- Hàm cũ khach_gan_den_tich_luy / khach_gan_den_tong để nguyên (đổi kiểu trả về thì phải drop; thêm tham số thì PostgREST lẫn overload).
-- Không begin/commit trong tệp. Chạy lại nhiều lần không hỏng.

create or replace view public.khach_tuong_tac_cuoi with (security_invoker = true) as
  select u.khach_id, max(u.luc) tt_luc from (
    select khach_id, tao_luc luc from public.khach_ghi_chu where loai = 'cskh'
    union all select khach_id, tao_luc from public.cham_soc_cuoc_goi
    union all select khach_id, tao_luc from public.lich_hen
     where khach_id is not null and (tao_luc at time zone 'Asia/Ho_Chi_Minh')::date < (bat_dau at time zone 'Asia/Ho_Chi_Minh')::date
    union all select khach_id, hoan_thanh_luc from public.khach_nhac where trang_thai = 'da_xong' and hoan_thanh_luc is not null
    union all select khach_id, tin_cuoi_luc from public.hop_thu_hoi_thoai where khach_id is not null and tin_cuoi_luc is not null
    union all select khach_id, gui_luc from public.tin_nhan_hang_doi where trang_thai = 'da_gui' and khach_id is not null and gui_luc is not null
    union all select khach_id, tiep_nhan_luc from public.khieu_nai where khach_id is not null
    union all select khach_id, nhan_luc from public.zns_danh_gia where khach_id is not null
    union all select l.khach_id, x.tao_luc from public.lead_lien_he x join public.lead l on l.id = x.lead_id where l.khach_id is not null
    union all select l.khach_id, x.tao_luc from public.lead_hoat_dong x join public.lead l on l.id = x.lead_id where l.khach_id is not null and x.loai = 'ghi_chu'
    union all select khach_id, cap_nhat_luc from public.tai_kham_xu_ly where trang_thai in ('da_goi', 'da_hen')
    union all select khach_id, cap_nhat_luc from public.lich_goi_y_xu_ly where trang_thai in ('da_goi', 'da_hen')
  ) u where u.khach_id is not null and u.luc is not null
  group by u.khach_id;
revoke all on public.khach_tuong_tac_cuoi from public, anon, authenticated;
grant select on public.khach_tuong_tac_cuoi to service_role;

create or replace function public.khach_gan_den_tich_luy_2(
  p_cn uuid default null, p_lim int default 30, p_off int default 0, p_tu date default null, p_den date default null,
  p_q text default null, p_xep text default 'gan_nhat', p_tang boolean default false,
  p_chua_tu int default null, p_chua_den int default null, p_tt_tu int default null, p_tt_den int default null)
returns table(khach_id uuid, lan_cuoi date, hd_id uuid, hd_ma text, so_lan int, so_hd int, doanh_so bigint, da_tra bigint, con_no bigint, so_ngay int, tt_luc timestamptz, so_ngay_tt int)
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
      from y),
  -- 0471: lần tương tác gần nhất (ngoài lần đến) theo khách, mọi chi nhánh. Chưa có tương tác: so_ngay_tt null, coi như vô hạn
  -- (lọc "từ N ngày" vẫn ra, xếp nhiều → ít thì đứng đầu).
  xt as (
    select x.*, v.tt_luc, (public.hom_nay() - (v.tt_luc at time zone 'Asia/Ho_Chi_Minh')::date)::int so_ngay_tt
      from x left join public.khach_tuong_tac_cuoi v on v.khach_id = x.khach_id)
  select x.khach_id, x.lan_cuoi, x.hd_id, x.hd_ma, x.so_lan, x.so_hd, x.doanh_so, x.da_tra, x.con_no, x.so_ngay, x.tt_luc, x.so_ngay_tt
    from xt x
   where (p_chua_tu is null or x.so_ngay >= p_chua_tu) and (p_chua_den is null or x.so_ngay <= p_chua_den)
     and (p_tt_tu is null or coalesce(x.so_ngay_tt, 2147483647) >= p_tt_tu) and (p_tt_den is null or x.so_ngay_tt <= p_tt_den)
   order by
     case when not p_tang then case p_xep when 'doanh_so' then x.doanh_so when 'da_tra' then x.da_tra when 'con_no' then x.con_no
                                          when 'so_lan' then x.so_lan when 'so_hd' then x.so_hd
                                          when 'chua_tt' then coalesce(x.so_ngay_tt, 2147483647) end end desc nulls last,
     case when p_tang then case p_xep when 'doanh_so' then x.doanh_so when 'da_tra' then x.da_tra when 'con_no' then x.con_no
                                      when 'so_lan' then x.so_lan when 'so_hd' then x.so_hd
                                      when 'chua_tt' then coalesce(x.so_ngay_tt, 2147483647) end end asc nulls last,
     case when p_tang and p_xep = 'gan_nhat' then x.lan_cuoi end asc nulls last,
     x.lan_cuoi desc, x.khach_id
   limit greatest(p_lim, 1) offset greatest(p_off, 0);
$$;
revoke all on function public.khach_gan_den_tich_luy_2(uuid, int, int, date, date, text, text, boolean, int, int, int, int) from public, anon, authenticated;
grant execute on function public.khach_gan_den_tich_luy_2(uuid, int, int, date, date, text, text, boolean, int, int, int, int) to service_role;

create or replace function public.khach_gan_den_tong_2(
  p_cn uuid default null, p_tu date default null, p_den date default null, p_q text default null,
  p_chua_tu int default null, p_chua_den int default null, p_tt_tu int default null, p_tt_den int default null)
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
     group by bt.khach_id),
  -- 0471: chỉ tra lần tương tác khi đang lọc "Chưa tương tác"; cùng cách tính với khach_gan_den_tich_luy_2.
  t as (
    select v.khach_id, (m.hn - (v.tt_luc at time zone 'Asia/Ho_Chi_Minh')::date)::int so_ngay_tt
      from public.khach_tuong_tac_cuoi v, m
     where (p_tt_tu is not null or p_tt_den is not null) and v.khach_id in (select khach_id from g))
  select count(*) from g cross join m left join c on c.khach_id = g.khach_id left join b on b.khach_id = g.khach_id left join t on t.khach_id = g.khach_id
   where (p_chua_tu is null or m.hn - greatest(coalesce(c.lc, g.lan_cuoi), b.nl) >= p_chua_tu)
     and (p_chua_den is null or m.hn - greatest(coalesce(c.lc, g.lan_cuoi), b.nl) <= p_chua_den)
     and (p_tt_tu is null or coalesce(t.so_ngay_tt, 2147483647) >= p_tt_tu) and (p_tt_den is null or t.so_ngay_tt <= p_tt_den);
$$;
revoke all on function public.khach_gan_den_tong_2(uuid, date, date, text, int, int, int, int) from public, anon, authenticated;
grant execute on function public.khach_gan_den_tong_2(uuid, date, date, text, int, int, int, int) to service_role;

notify pgrst, 'reload schema';

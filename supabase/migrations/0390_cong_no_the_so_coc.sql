-- 0390 — Công nợ phải thu theo gói và sổ tiền cọc (chị Dung, họp 15/12/2026). Chỉ thêm hàm đọc, không đổi dữ liệu.
-- Một gốc tiền duy nhất là tong_phai_thu của hoá đơn, nên với đến-ngày = hôm nay: Σ còn phải thu = Σ con_no.
-- Cách chia tiền giữa các dòng lấy đúng 2 tầng của phan_bo_thu_dong (0380, hoa hồng đang dùng): tầng 1 = trả lúc chốt
-- (doanh số − no_dong; không ghi no_dong thì mỹ phẩm), tầng 2 = phần còn lại. Khác 0380: tiền được quy đổi về đơn vị
-- doanh số trước khi lấp tầng (đơn có VAT thì tong_phai_thu > tổng doanh số), và tính mọi phương thức kể cả thẻ tiền.

create or replace function public.cong_no_dong(p_cn uuid default null, p_khach uuid default null, p_den date default null)
returns table (dong_id uuid, hoa_don_id uuid, khach_id uuid, chi_nhanh_id uuid, ngay_hd date, c numeric, d numeric, xoa numeric, e numeric)
language plpgsql stable set search_path = public, pg_temp set plan_cache_mode = 'force_custom_plan' as $$
#variable_conflict use_column
begin
  return query
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  hd as (
    select h.id, h.khach_id, h.chi_nhanh_id, h.ngay_hd, h.tong_phai_thu::numeric as tpt,
           case when h.tong_hang > 0 then (h.tong_hang - h.giam_gia_don)::numeric / h.tong_hang else 0 end as he_so   -- như v_doanh_so_dong
      from public.hoa_don h, den
     where h.trang_thai = 'hoan_thanh' and h.khach_id is not null and h.ngay_hd <= den.ngay
       and (p_cn is null or h.chi_nhanh_id = p_cn) and (p_khach is null or h.khach_id = p_khach)),
  thu as (
    select t.hoa_don_id, sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as p
      from public.thanh_toan t join hd on hd.id = t.hoa_don_id, den
     where t.ngay <= den.ngay group by 1),
  xn as (
    select x.hoa_don_id, sum(case x.loai when 'xoa_no' then x.so_tien else -x.so_tien end)::numeric as x
      from public.hoa_don_dieu_chinh_no x join hd on hd.id = x.hoa_don_id, den
     where x.ngay <= den.ngay group by 1),
  dong0 as (
    select d.id, d.hoa_don_id, d.loai, d.no_dong, coalesce(d.thanh_tien * hd.he_so, 0)::numeric as a
      from public.hoa_don_dong d join hd on hd.id = d.hoa_don_id),
  tong0 as (
    select hoa_don_id, sum(a) as s, bool_or(a < 0) as am, bool_or(no_dong is not null) as co_no_dong
      from dong0 group by 1),
  -- Đơn chia được theo dòng: có doanh số và có số phải thu.
  chia as (
    select h.*, g.s, g.am, g.co_no_dong,
           coalesce(thu.p, 0) as p, coalesce(xn.x, 0) as x
      from hd h join tong0 g on g.hoa_don_id = h.id
      left join thu on thu.hoa_don_id = h.id left join xn on xn.hoa_don_id = h.id
     where g.s <> 0 and h.tpt <> 0),
  dong as (
    select d.id, d.hoa_don_id, d.a,
           case when g.co_no_dong then greatest(least(d.a - coalesce(d.no_dong, 0) * g.s / g.tpt, d.a), 0)
                when d.loai = 'san_pham' then greatest(d.a, 0) else 0 end as t1
      from dong0 d join chia g on g.id = d.hoa_don_id),
  tang as (select hoa_don_id, sum(t1) as s1, sum(a - t1) as s2 from dong group by 1),
  lap as (
    select d.id, g.id as hd_id, g.khach_id, g.chi_nhanh_id, g.ngay_hd, g.tpt * d.a / g.s as c, f.d, f.f - f.d as xoa
      from dong d
      join chia g on g.id = d.hoa_don_id
      join tang t on t.hoa_don_id = d.hoa_don_id
      cross join lateral (
        -- y1 = tiền đã thu, y2 = đã thu + đã xoá, đều đổi sang đơn vị doanh số.
        select max(v) filter (where k = 1) as d, max(v) filter (where k = 2) as f
          from (
            select z.k,
                   case when g.am then d.a * z.y / g.s
                        else coalesce(d.t1 / nullif(t.s1, 0), 0) * greatest(least(z.y, t.s1), 0)
                           + coalesce((d.a - d.t1) / nullif(t.s2, 0), 0) * greatest(least(z.y - t.s1, t.s2), 0)
                           + d.a / g.s * (greatest(z.y - g.s, 0) + least(z.y, 0))
                   end * g.tpt / g.s as v
              from (values (1, g.p * g.s / g.tpt), (2, (g.p + g.x) * g.s / g.tpt)) as z(k, y)) q) f)
  select id, hd_id, khach_id, chi_nhanh_id, ngay_hd, c, d, xoa, c - d - xoa from lap
  union all
  -- Đơn không chia được (không có doanh số dòng, hoặc phải thu 0 mà vẫn có thu/xoá): một dòng không gắn món.
  select null::uuid, h.id, h.khach_id, h.chi_nhanh_id, h.ngay_hd, h.tpt, coalesce(thu.p, 0), coalesce(xn.x, 0),
         h.tpt - coalesce(thu.p, 0) - coalesce(xn.x, 0)
    from hd h left join thu on thu.hoa_don_id = h.id left join xn on xn.hoa_don_id = h.id
    left join chia g on g.id = h.id
   where g.id is null
     and (h.tpt <> 0 or coalesce(thu.p, 0) + coalesce(xn.x, 0) <> 0);
end $$;
revoke all on function public.cong_no_dong(uuid, uuid, date) from public, anon, authenticated;

-- Phần I: một dòng cho mỗi thẻ liệu trình. p_cn lọc theo chi nhánh HOÁ ĐƠN (thẻ không nối được thì theo chi nhánh thẻ).
create or replace function public.cong_no_the_dong(p_cn uuid default null, p_khach uuid default null, p_tu date default null, p_den date default null)
returns table (the_id uuid, ma text, khach_id uuid, chi_nhanh_id uuid, ngay_cap date, ten text, dong_id uuid, hoa_don_id uuid, hoa_don_ma text,
               tach boolean, so_the int, c numeric, d numeric, xoa numeric, e numeric, f int, g numeric, h int, i numeric, j int, k numeric,
               e_dong numeric, canh text, buoi_canh int, trong_ky boolean)
language plpgsql stable set search_path = public, pg_temp set plan_cache_mode = 'force_custom_plan' as $$
#variable_conflict use_column
begin
  return query
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  tien as materialized (select * from public.cong_no_dong(null, p_khach, p_den)),
  the as materialized (
    select v.id, v.ma, v.khach_id, v.chi_nhanh_id, v.goi_id, v.loai, v.hoa_don_dong_id, v.so_buoi_tong, v.so_buoi_con, v.trang_thai, v.ngay_cap,
           coalesce(v.tong_tien::numeric, case when v.loai = 'lan' and v.so_buoi_tong < 999999 then v.gia_tri_buoi::numeric * v.so_buoi_tong end) as gia
      from public.v_the_khach v
     where v.khach_id is not null and (p_khach is null or v.khach_id = p_khach)),
  noi as materialized (
    select t.id as the_id, d.id as dong_id
      from the t
      join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
      join public.hoa_don hd on hd.id = d.hoa_don_id and hd.trang_thai = 'hoan_thanh' and hd.khach_id = t.khach_id
    union all
    -- Thẻ chuyển từ SalonHero không có nối: cùng khách, cùng gói, đúng ngày bán, và chỉ có đúng một dòng như vậy.
    select t.id, (array_agg(d.id))[1]
      from the t
      join public.hoa_don hd on hd.khach_id = t.khach_id and hd.ngay_hd = t.ngay_cap and hd.trang_thai = 'hoan_thanh' and not hd.la_so_du_dau
      join public.hoa_don_dong d on d.hoa_don_id = hd.id and d.loai = 'goi_the' and d.goi_id = t.goi_id
     where t.hoa_don_dong_id is null
     group by t.id having count(*) = 1),
  nhom as (
    select n.dong_id, count(*)::int as n_tat, (count(*) filter (where t.trang_thai <> 'thu_hoi'))::int as n_song
      from noi n join the t on t.id = n.the_id group by 1),
  the_dong as (
    select t.*, n.dong_id, x.hoa_don_id, hd.ma as hoa_don_ma,
           coalesce(hd.ngay_hd, t.ngay_cap) as ngay_mua,   -- đơn ghi lùi ngày thì thẻ mang ngày bấm, lấy ngày hoá đơn
           coalesce(x.chi_nhanh_id, t.chi_nhanh_id) as cn,
           g.n_tat, x.c as c_dong, x.d as d_dong, x.xoa as xoa_dong, x.e as e_dong,
           coalesce(x.dong_id is not null and g.n_tat = dd.so_luong and g.n_song = dd.so_luong
             and (t.gia is null or x.c <= 0 or abs(t.gia * g.n_tat - x.c) <= 0.2 * greatest(t.gia * g.n_tat, x.c)), false) as tach
      from the t
      left join noi n on n.the_id = t.id
      left join tien x on x.dong_id = n.dong_id
      left join nhom g on g.dong_id = n.dong_id
      left join public.hoa_don_dong dd on dd.id = n.dong_id
      left join public.hoa_don hd on hd.id = x.hoa_don_id),
  lan as (
    select t.*,
           case when t.tach then t.c_dong / t.n_tat end as c_the,
           -- Buổi đã làm tính tới đến-ngày: lùi các buổi làm sau ngày đó. Dòng nhập từ SalonHero không có buổi nên luôn tính là đã làm.
           (t.so_buoi_tong - t.so_buoi_con + coalesce((
              select sum(s.so_buoi) from public.the_so_cai s join public.buoi_thuc_hien b on b.id = s.buoi_id, den
               where s.the_id = t.id and b.ngay_lam > den.ngay), 0))::int as da_lam
      from the_dong t, den
     where t.loai = 'lan' and t.so_buoi_tong > 0 and t.so_buoi_tong < 999999 and t.trang_thai <> 'thu_hoi' and t.ngay_mua <= den.ngay
       and (p_cn is null or t.cn = p_cn)),
  buoi as (
    select l.*, l.c_the / l.so_buoi_tong as g1, l.so_buoi_tong - l.da_lam as con from lan l),
  dong_tong as (
    select b.dong_id, coalesce(sum(b.da_lam * b.g1), 0) as da_dung, sum(b.con) as con from buoi b where b.tach group by 1),
  xet as (
    select b.*,
           case when not b.tach or b.e_dong <= 0.5 then null
                when t.con <= 0 then 'lam_het'
                when b.con > 0 and b.g1 > 0 and t.da_dung + b.g1 > b.d_dong + 1000 then case when b.n_tat = 1 then 'tu_buoi' else 'qua_tien' end
           end as canh
      from buoi b left join dong_tong t on t.dong_id = b.dong_id)
  select x.id, x.ma, x.khach_id, x.cn, x.ngay_mua, gt.ten, x.dong_id, x.hoa_don_id, x.hoa_don_ma,
         x.tach, x.n_tat, x.c_the,
         case when x.tach then x.d_dong / x.n_tat end,
         case when x.tach then x.xoa_dong / x.n_tat end,
         case when x.tach then x.e_dong / x.n_tat end,
         x.so_buoi_tong::int, x.g1, x.da_lam, x.da_lam * x.g1, x.con::int, x.con * x.g1,
         x.e_dong, x.canh,
         case when x.canh = 'tu_buoi' then (floor((x.d_dong + 1000) / x.g1) + 1)::int end,
         -- Có phát sinh trong khoảng: mua, trả tiền hoặc làm buổi; đơn còn nợ thì luôn hiện.
         (p_tu is null or x.ngay_mua >= p_tu or coalesce(x.e_dong, 0) > 0.5
            or exists (select 1 from public.thanh_toan tt, den where tt.hoa_don_id = x.hoa_don_id and tt.ngay between p_tu and den.ngay)
            or exists (select 1 from public.buoi_thuc_hien b, den where b.the_id = x.id and b.trang_thai = 'da_lam' and b.ngay_lam between p_tu and den.ngay))
    from xet x left join public.goi_the gt on gt.id = x.goi_id;
end $$;
revoke all on function public.cong_no_the_dong(uuid, uuid, date, date) from public, anon, authenticated;

-- Phần II: sổ tiền cọc. kieu: chuyen = số dư mang từ SalonHero (luôn thuộc đầu kỳ), dat = đặt cọc, tru = trừ cọc (dương = trừ),
-- dieu_chinh = sửa tay. Thẻ đã thu hồi không nằm ở đây.
create or replace function public.so_coc_dong(p_cn uuid default null, p_khach uuid default null)
returns table (id bigint, the_id uuid, ma_the text, khach_id uuid, ngay date, tao_luc timestamptz, kieu text, so_tien numeric, loai text, hoa_don_ma text, ghi_chu text)
language plpgsql stable set search_path = public, pg_temp set plan_cache_mode = 'force_custom_plan' as $$
#variable_conflict use_column
begin
  return query
  select s.id, t.id, t.ma, t.khach_id,
         coalesce(
           case when s.loai in ('nap', 'thu_hoi') then h.ngay_hd
                when s.loai in ('tru_tien', 'hoan_tien') then (
                  select min(tt.ngay) from public.thanh_toan tt
                   where tt.the_id = s.the_id and tt.hoa_don_id = s.hoa_don_id
                     and tt.loai = case s.loai when 'tru_tien' then 'thu' else 'hoan' end and tt.so_tien = abs(s.so_tien)) end,
           (s.tao_luc at time zone 'Asia/Ho_Chi_Minh')::date),
         s.tao_luc,
         case when s.loai in ('tru_tien', 'hoan_tien') then 'tru'
              when s.loai = 'cap' and (t.sh_id is not null or t.nhap_dot is not null) then 'chuyen'
              when s.loai = 'dieu_chinh' and s.nhap_dot is not null then 'chuyen'
              when s.loai = 'dieu_chinh' then 'dieu_chinh'
              else 'dat' end,
         case when s.loai in ('tru_tien', 'hoan_tien') then -s.so_tien else s.so_tien end::numeric,
         s.loai, h.ma, s.ghi_chu
    from public.the_so_cai s
    join public.the_khach t on t.id = s.the_id
    join public.goi_the g on g.id = t.goi_id and g.la_coc
    left join public.hoa_don h on h.id = s.hoa_don_id
   where t.trang_thai <> 'thu_hoi' and t.khach_id is not null and s.so_tien <> 0
     and (p_cn is null or t.chi_nhanh_id = p_cn) and (p_khach is null or t.khach_id = p_khach);
end $$;
revoke all on function public.so_coc_dong(uuid, uuid) from public, anon, authenticated;

-- Báo cáo 1: chi tiết công nợ một khách. Trả jsonb để không bị cắt 1.000 dòng.
create or replace function public.cong_no_chi_tiet(p_khach uuid, p_cn uuid default null, p_tu date default null, p_den date default null)
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  the as (select * from public.cong_no_the_dong(p_cn, p_khach, p_tu, p_den)),
  no as (select coalesce(sum(e), 0) as e from public.cong_no_dong(p_cn, p_khach, p_den)),
  coc as (
    select s.*, (s.kieu = 'chuyen' or (p_tu is not null and s.ngay < p_tu)) as dau
      from public.so_coc_dong(p_cn, p_khach) s, den where s.kieu = 'chuyen' or s.ngay <= den.ngay)
  select jsonb_build_object(
    'khach', (select jsonb_build_object('id', k.id, 'ma', k.ma, 'ho_ten', k.ho_ten) from public.khach_hang k where k.id = p_khach),
    'den', (select ngay from den),
    'the', coalesce((select jsonb_agg(to_jsonb(t) order by t.ngay_cap, t.ma) from the t where t.trong_ky), '[]'::jsonb),
    'con_no', (select round(e) from no),
    -- Nợ không gắn được vào thẻ nào (mỹ phẩm, dịch vụ lẻ, thẻ không tách được).
    'no_khac', (select round(no.e - coalesce((select sum(t.e) from the t where t.tach), 0)) from no),
    'coc', jsonb_build_object(
      'dau_ky', (select coalesce(sum(case kieu when 'tru' then -so_tien else so_tien end), 0) from coc where dau),
      'dong', coalesce((select jsonb_agg(jsonb_build_object('ngay', ngay, 'kieu', kieu, 'loai', loai, 'so_tien', so_tien, 'ma_the', ma_the, 'hoa_don_ma', hoa_don_ma, 'ghi_chu', ghi_chu)
                          order by ngay, tao_luc, id) from coc where not dau), '[]'::jsonb),
      'thu_hoi_du', (select coalesce(sum(s.so_tien), 0) from public.the_so_cai s join public.the_khach t on t.id = s.the_id join public.goi_the g on g.id = t.goi_id and g.la_coc
                      where t.khach_id = p_khach and t.trang_thai = 'thu_hoi' and (p_cn is null or t.chi_nhanh_id = p_cn))))
$$;
revoke all on function public.cong_no_chi_tiet(uuid, uuid, date, date) from public, anon, authenticated;

-- Báo cáo 2: tổng hợp, mỗi khách một dòng. Khách vào bảng khi có thẻ phát sinh trong khoảng, còn nợ, hoặc có cọc.
create or replace function public.cong_no_tong_hop(p_cn uuid default null, p_tu date default null, p_den date default null)
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  with den as (select coalesce(p_den, public.hom_nay()) as ngay),
  the as (select * from public.cong_no_the_dong(p_cn, null, p_tu, p_den)),
  lt as (
    select khach_id, sum(c) filter (where tach) as c, sum(d) filter (where tach) as d, sum(xoa) filter (where tach) as xoa, sum(e) filter (where tach) as e,
           sum(i) filter (where tach) as i, sum(k) filter (where tach) as k,
           count(*) filter (where not tach) as khong_tach, count(*) filter (where canh is not null) as canh
      from the where trong_ky group by 1),
  -- Nợ gắn thẻ tính trên MỌI thẻ (cả thẻ ngoài khoảng), để "nợ khác" không đổi theo từ-ngày.
  gan as (select khach_id, sum(e) as e from the where tach group by 1),
  no as (select khach_id, sum(e) as e from public.cong_no_dong(p_cn, null, p_den) group by 1),
  coc as (
    select s.khach_id,
      sum(case when s.kieu = 'chuyen' or (p_tu is not null and s.ngay < p_tu) then case s.kieu when 'tru' then -s.so_tien else s.so_tien end else 0 end) as dau,
      sum(case when s.kieu = 'dat' and (p_tu is null or s.ngay >= p_tu) then s.so_tien else 0 end) as dat,
      sum(case when s.kieu = 'tru' and (p_tu is null or s.ngay >= p_tu) then s.so_tien else 0 end) as tru,
      sum(case when s.kieu = 'dieu_chinh' and (p_tu is null or s.ngay >= p_tu) then s.so_tien else 0 end) as dc
      from public.so_coc_dong(p_cn, null) s, den where s.kieu = 'chuyen' or s.ngay <= den.ngay group by 1),
  ids as (
    select khach_id from lt
    union select khach_id from no where abs(e) > 0.5
    union select khach_id from coc where dau <> 0 or dat <> 0 or tru <> 0 or dc <> 0),
  dong as (
    select kh.id as khach_id, kh.ma, kh.ho_ten,
           round(coalesce(lt.c, 0)) as c, round(coalesce(lt.d, 0)) as d, round(coalesce(lt.xoa, 0)) as xoa, round(coalesce(lt.e, 0)) as e,
           round(coalesce(lt.i, 0)) as i, round(coalesce(lt.k, 0)) as k,
           round(coalesce(no.e, 0) - coalesce(gan.e, 0)) as no_khac, round(coalesce(no.e, 0)) as con_no,
           coalesce(coc.dau, 0) as coc_dau, coalesce(coc.dat, 0) as coc_dat, coalesce(coc.tru, 0) as coc_tru, coalesce(coc.dc, 0) as coc_dc,
           coalesce(coc.dau + coc.dat - coc.tru + coc.dc, 0) as coc_con,
           coalesce(lt.khong_tach, 0) as khong_tach, coalesce(lt.canh, 0) as canh
      from ids join public.khach_hang kh on kh.id = ids.khach_id
      left join lt on lt.khach_id = ids.khach_id left join gan on gan.khach_id = ids.khach_id
      left join no on no.khach_id = ids.khach_id left join coc on coc.khach_id = ids.khach_id)
  select jsonb_build_object(
    'den', (select ngay from den),
    'so_khach', (select count(*) from dong),
    'tong', (select jsonb_build_object('c', coalesce(sum(c), 0), 'd', coalesce(sum(d), 0), 'xoa', coalesce(sum(xoa), 0), 'e', coalesce(sum(e), 0),
                     'i', coalesce(sum(i), 0), 'k', coalesce(sum(k), 0), 'no_khac', coalesce(sum(no_khac), 0), 'con_no', coalesce(sum(con_no), 0),
                     'coc_dau', coalesce(sum(coc_dau), 0), 'coc_dat', coalesce(sum(coc_dat), 0), 'coc_tru', coalesce(sum(coc_tru), 0),
                     'coc_dc', coalesce(sum(coc_dc), 0), 'coc_con', coalesce(sum(coc_con), 0)) from dong),
    'dong', coalesce((select jsonb_agg(to_jsonb(r) order by r.con_no desc, r.coc_con desc, r.ho_ten) from dong r), '[]'::jsonb))
$$;
revoke all on function public.cong_no_tong_hop(uuid, date, date) from public, anon, authenticated;

notify pgrst, 'reload schema';

-- 0386 — CƠ CẤU THỰC THU ở báo cáo "Doanh số theo ngày" (chị Dung 12/12/2026: "thu nợ bn, thu từ dịch vụ bn, thu từ bán mỹ phẩm bn, thu đặt cọc bn").
-- Chỉ thêm 1 hàm đọc, không đổi cách tính nào khác. Cộng các phần = Thực thu của báo cáo (bc_doanh_thu_chi_so: bán mới + thu nợ).
--   Thực thu  = Σ thanh_toan ròng (thu − hoàn) có ngày trong kỳ, KHÔNG kể thẻ tiền (tiền trừ thẻ / dùng cọc không phải tiền vào quỹ).
--   Thu nợ    = phần thu sau ngày lập đơn (h.ngay_hd < t.ngay) — đúng định nghĩa "thu nợ" sẵn có của báo cáo (như SalonHero),
--               tách thêm: đơn lập trong kỳ / đơn lập trước kỳ.
--   Phần thu cùng ngày lập đơn (bán mới) chia vào dòng hoá đơn bằng ĐÚNG cách chia của phan_bo_thu_dong (0380):
--     Đặt cọc   = dòng gói thẻ tiền loại cọc (goi_the.la_coc).
--     Mỹ phẩm   = dòng sản phẩm (san_pham).
--     Dịch vụ   = dịch vụ lẻ + bán thẻ liệu trình + bán thẻ tiền không phải cọc (tách riêng 3 phần để đọc).
--     Khác      = tiền bán mới của đơn không chia được theo dòng (đơn huỷ, sổ dư đầu, đơn tổng phải thu ≤ 0).
--   Dịch vụ lấy phần còn lại (bán mới − cọc − mỹ phẩm − khác) để cộng các ô luôn khớp đúng Thực thu, kể cả làm tròn.
-- Cọc không đếm 2 lần: khi khách dùng cọc trả đơn sau, đó là thanh toán "thẻ tiền" nên không vào thực thu lần nữa.
-- Cọc thu sau ngày lập đơn (trả góp cọc) nằm ở Thu nợ như mọi khoản thu sau ngày đơn.
create or replace function public.bc_doanh_thu_co_cau(p_tu date, p_den date, p_cn uuid default null)
returns table (thuc_thu bigint, thu_no bigint, thu_no_trong_ky bigint, ban_moi bigint, dat_coc bigint, my_pham bigint,
               dich_vu bigint, dv_le bigint, the_lieu_trinh bigint, the_tien bigint, khac bigint)
language sql stable set search_path = public, pg_temp as $$
  with t as (
    select t.id, t.hoa_don_id, t.ngay, h.ngay_hd,
           (h.trang_thai = 'hoan_thanh' and h.tong_phai_thu > 0 and not h.la_so_du_dau) as chia_duoc,
           (case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as v
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and t.phuong_thuc <> 'the_tien' and (p_cn is null or h.chi_nhanh_id = p_cn)),
  tong as (
    select coalesce(sum(v) filter (where ngay_hd <= ngay), 0) as thuc_thu,
           coalesce(sum(v) filter (where ngay_hd < ngay), 0) as thu_no,
           coalesce(sum(v) filter (where ngay_hd < ngay and ngay_hd >= p_tu), 0) as thu_no_trong_ky,
           coalesce(sum(v) filter (where ngay_hd = ngay), 0) as ban_moi,
           coalesce(sum(v) filter (where ngay_hd = ngay and not chia_duoc), 0) as khac
      from t),
  -- Chia vào dòng: chép nguyên phan_bo_thu_dong(…, false) (0380), chỉ giữ thêm cờ "thu cùng ngày đơn" cho từng lần thu.
  hd as (
    select distinct h.id, h.tong_phai_thu
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and h.trang_thai = 'hoan_thanh' and h.tong_phai_thu > 0 and not h.la_so_du_dau
       and (p_cn is null or h.chi_nhanh_id = p_cn)),
  tra as (
    select t.hoa_don_id,
           (case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as tien,
           (t.ngay between p_tu and p_den and t.phuong_thuc <> 'the_tien' and t.ngay = h.ngay_hd) as tinh,
           sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)
             over (partition by t.hoa_don_id order by t.ngay, (t.loai <> 'thu'), t.id rows between unbounded preceding and current row)::numeric as c1
      from public.thanh_toan t join hd on hd.id = t.hoa_don_id join public.hoa_don h on h.id = t.hoa_don_id),
  lan as (select hoa_don_id, tien, c1 - tien as c0, c1 from tra where tinh and tien <> 0),
  dong as (
    select d.id, d.hoa_don_id, v.doanh_so::numeric as a,
           case when d.loai = 'san_pham' then 'my_pham'
                when d.loai = 'goi_the' and g.la_coc then 'coc'
                when d.loai = 'goi_the' and g.loai = 'tien' then 'the_tien'
                when d.loai = 'goi_the' then 'the_lt'
                else 'dv_le' end as nhom,
           case when bool_or(d.no_dong is not null) over (partition by d.hoa_don_id)
                then greatest(least(v.doanh_so - coalesce(d.no_dong, 0), v.doanh_so), 0)
                when d.loai = 'san_pham' then v.doanh_so else 0 end::numeric as t1
      from public.hoa_don_dong d join hd on hd.id = d.hoa_don_id
      join public.v_doanh_so_dong v on v.dong_id = d.id
      left join public.goi_the g on g.id = d.goi_id
     where v.doanh_so <> 0),
  tg as (
    select hoa_don_id, sum(t1) as s1, sum(a - t1) as s2, sum(a) as s, bool_or(a < 0) as am
      from dong group by hoa_don_id),
  pb as (
    select d.nhom,
           sum(case when g.am then d.a * l.tien / g.s
                    else (  coalesce(d.t1 / nullif(g.s1, 0), 0) * (greatest(least(l.c1, g.s1), 0) - greatest(least(l.c0, g.s1), 0))
                          + coalesce((d.a - d.t1) / nullif(g.s2, 0), 0) * (greatest(least(l.c1 - g.s1, g.s2), 0) - greatest(least(l.c0 - g.s1, g.s2), 0))
                          + d.a / g.s * (greatest(l.c1 - g.s, 0) - greatest(l.c0 - g.s, 0) + least(l.c1, 0) - least(l.c0, 0)))
               end * g.s / h.tong_phai_thu) as tt
      from lan l join tg g on g.hoa_don_id = l.hoa_don_id
      join dong d on d.hoa_don_id = l.hoa_don_id
      join hd h on h.id = l.hoa_don_id
     group by d.nhom),
  n as (
    select round(coalesce(sum(tt) filter (where nhom = 'coc'), 0)) as coc,
           round(coalesce(sum(tt) filter (where nhom = 'my_pham'), 0)) as mp,
           round(coalesce(sum(tt) filter (where nhom = 'dv_le'), 0)) as le,
           round(coalesce(sum(tt) filter (where nhom = 'the_tien'), 0)) as tien
      from pb)
  select tong.thuc_thu::bigint, tong.thu_no::bigint, tong.thu_no_trong_ky::bigint, tong.ban_moi::bigint, n.coc::bigint, n.mp::bigint,
         (tong.ban_moi - n.coc - n.mp - tong.khac)::bigint,
         n.le::bigint, (tong.ban_moi - n.coc - n.mp - tong.khac - n.le - n.tien)::bigint, n.tien::bigint, tong.khac::bigint
    from tong, n
$$;
revoke all on function public.bc_doanh_thu_co_cau(date, date, uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';

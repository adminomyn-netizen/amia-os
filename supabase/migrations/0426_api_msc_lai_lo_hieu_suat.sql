-- 0426 — Hàm ĐỌC cho cổng API MSC (việc 8 rà soát 24/12/2026): màn CEO bên MSC OS ra LÃI LỖ THẬT + hiệu suất Sale/KTV.
-- CHỈ THÊM HÀM ĐỌC (language sql stable), không đổi bảng, không đổi dữ liệu, không đổi hàm cũ. Chỉ service_role (máy chủ AMIA) gọi được.
--  1) msc_doanh_thu_buoi: "Doanh thu đã thực hiện" (tên kế toán trưởng chốt 19/12) theo ngày × chi nhánh × dịch vụ.
--     ĐÚNG định nghĩa cột doanh_thu_buoi của bc_doanh_thu_ngay (0329): buổi luồng mới buoi_thuc_hien 'da_lam' (giá trị = doanh_thu_buoi = giá 1 buổi của thẻ)
--     + dòng dùng thẻ SalonHero trên hoá đơn hoàn thành (số lượng × gia_tri_buoi của thẻ có giới hạn buổi; thẻ không giới hạn = 0).
--     Kèm riêng dịch vụ lẻ (dòng dịch vụ có thành tiền trên hoá đơn hoàn thành, không phải dùng thẻ): làm ngay khi bán, KHÔNG nằm trong số trên.
--  2) msc_gia_von_vat_tu: vật tư tiêu hao theo phiếu cấp (kho_so_cai 'cap_ca' âm / 'tra_ca' dương có phieu_cap_id) = Σ(−so_luong × don_gia).
--     Ngày = ngày làm của buổi (phieu_cap.buoi_id) nếu có, không thì ngày ghi sổ (giờ VN). Dòng sổ thiếu đơn giá báo riêng, KHÔNG coi là 0.
--     Phiếu đã đóng mà chua_tru_kho (kho không đủ lúc kết thúc buổi, 0410) chưa có dòng sổ: báo riêng số phiếu + giá trị ước tính theo phiếu.
--  3) msc_gia_von_hang_ban: giá vốn hàng bán theo ngày × chi nhánh, cùng bộ lọc bc_ban_san_pham (0421): gia_von_luc_ban × số lượng;
--     dòng cũ gia_von_luc_ban null báo riêng "chưa có giá vốn" (số dòng + doanh thu), không suy 0.
--  4) msc_hieu_suat: theo chi nhánh × nhân viên trong khoảng: ghi công (bc_ghi_cong, 0374 — nguồn báo cáo "Theo nhân viên"),
--     số phiếu tư vấn / chốt (phieu_tu_van, như bc_ti_le_chot), phút thực hiện dịch vụ (buoi_cho_lam bắt đầu → xong).

create or replace function public.msc_doanh_thu_buoi(p_tu date, p_den date)
returns table (ngay date, chi_nhanh_id uuid, dich_vu_id uuid, so_buoi integer, doanh_thu_buoi bigint, so_dv_le integer, doanh_so_dv_le bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with buoi0 as (
    select b.ngay_lam as d, b.chi_nhanh_id as cn, b.dich_vu_id as dv, 1::bigint as sl, coalesce(b.doanh_thu_buoi, 0)::numeric as dt
      from public.buoi_thuc_hien b where b.trang_thai = 'da_lam' and b.ngay_lam between p_tu and p_den
    union all
    select h.ngay_hd, h.chi_nhanh_id, d.dich_vu_id, d.so_luong::bigint,
           d.so_luong::numeric * coalesce((select t.gia_tri_buoi from public.the_khach t where t.sh_id = d.the_khach_sh_id and t.so_buoi_tong < 999999), 0)
      from public.hoa_don_dong d join public.hoa_don h on h.id = d.hoa_don_id
     where d.loai = 'dich_vu' and (d.the_khach_sh_id is not null or d.thanh_tien = 0)
       and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.ngay_hd between p_tu and p_den),
  le as (
    select v.ngay_hd as d, v.chi_nhanh_id as cn, d.dich_vu_id as dv, d.so_luong::bigint as sl, coalesce(v.doanh_so, 0)::numeric as ds
      from public.v_doanh_so_dong v join public.hoa_don_dong d on d.id = v.dong_id join public.hoa_don h on h.id = v.hoa_don_id
     where d.loai = 'dich_vu' and d.the_khach_sh_id is null and coalesce(d.thanh_tien, 0) <> 0
       and not h.la_so_du_dau and v.ngay_hd between p_tu and p_den),
  g as (
    select d, cn, dv, sl, dt, 0::bigint as sl_le, 0::numeric as ds_le from buoi0
    union all
    select d, cn, dv, 0, 0, sl, ds from le)
  select g.d, g.cn, g.dv, sum(g.sl)::int, round(sum(g.dt))::bigint, sum(g.sl_le)::int, round(sum(g.ds_le))::bigint
    from g group by g.d, g.cn, g.dv order by g.d, g.cn, g.dv
$$;

create or replace function public.msc_gia_von_vat_tu(p_tu date, p_den date)
returns table (ngay date, chi_nhanh_id uuid, dich_vu_id uuid, so_phieu integer, gia_von bigint, so_dong_thieu_gia integer, so_luong_thieu_gia numeric,
               so_phieu_chua_tru_kho integer, gia_tri_chua_tru_kho bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with s as (
    select coalesce(b.ngay_lam, (k.tao_luc at time zone 'Asia/Ho_Chi_Minh')::date) as d, k.chi_nhanh_id as cn, p.dich_vu_id as dv, p.id as pid,
           -k.so_luong::numeric as sl, k.don_gia::numeric as gia
      from public.kho_so_cai k join public.phieu_cap p on p.id = k.phieu_cap_id left join public.buoi_thuc_hien b on b.id = p.buoi_id
     where k.loai in ('cap_ca', 'tra_ca')),
  c as (
    -- Phiếu đã đóng nhưng CHƯA trừ kho: không có dòng sổ của chính phiếu. Ước tính = Σ(số cấp − số trả) × đơn giá trên phiếu (dòng thiếu đơn giá bỏ qua).
    select coalesce(b.ngay_lam, (coalesce(p.lam_xong_luc, p.tao_luc) at time zone 'Asia/Ho_Chi_Minh')::date) as d, p.chi_nhanh_id as cn, p.dich_vu_id as dv, p.id as pid,
           (select coalesce(sum((x.so_cap - coalesce(x.so_tra, 0))::numeric * x.don_gia), 0) from public.phieu_cap_dong x where x.phieu_id = p.id and x.don_gia is not null) as gt
      from public.phieu_cap p left join public.buoi_thuc_hien b on b.id = p.buoi_id
     where p.chua_tru_kho and p.trang_thai in ('da_lam', 'da_doi_chieu')
       and not exists (select 1 from public.kho_so_cai k where k.phieu_cap_id = p.id)),
  g as (
    select s.d, s.cn, s.dv, s.pid, case when s.gia is not null then s.sl * s.gia end as von, (s.gia is null)::int as thieu, case when s.gia is null then s.sl end as sl_thieu,
           null::uuid as pid_ct, 0::numeric as gt from s where s.d between p_tu and p_den
    union all
    select c.d, c.cn, c.dv, null, null, 0, null, c.pid, c.gt from c where c.d between p_tu and p_den)
  select g.d, g.cn, g.dv, count(distinct g.pid)::int, round(coalesce(sum(g.von), 0))::bigint, sum(g.thieu)::int, coalesce(sum(g.sl_thieu), 0),
         count(distinct g.pid_ct)::int, round(sum(g.gt))::bigint
    from g group by g.d, g.cn, g.dv order by g.d, g.cn, g.dv
$$;

create or replace function public.msc_gia_von_hang_ban(p_tu date, p_den date)
returns table (ngay date, chi_nhanh_id uuid, so_dong integer, doanh_thu bigint, doanh_thu_co_gia_von bigint, gia_von bigint, so_dong_chua_co_gia_von integer, doanh_thu_chua_co_gia_von bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with l as (
    select h.ngay_hd as d, h.chi_nhanh_id as cn, d.so_luong::numeric as sl, round(v.doanh_so) as dt, d.gia_von_luc_ban as von
      from public.hoa_don_dong d join public.hoa_don h on h.id = d.hoa_don_id join public.v_doanh_so_dong v on v.dong_id = d.id
     where d.loai = 'san_pham' and h.ngay_hd between p_tu and p_den)
  select l.d, l.cn, count(*)::int, round(coalesce(sum(l.dt), 0))::bigint,
         round(coalesce(sum(l.dt) filter (where l.von is not null), 0))::bigint,
         round(coalesce(sum(l.von * l.sl) filter (where l.von is not null), 0))::bigint,
         (count(*) filter (where l.von is null))::int,
         round(coalesce(sum(l.dt) filter (where l.von is null), 0))::bigint
    from l group by l.d, l.cn order by l.d, l.cn
$$;

create or replace function public.msc_hieu_suat(p_tu date, p_den date)
returns table (chi_nhanh_id uuid, nhan_vien_id uuid, ds_ban bigint, so_dong_ban integer, so_don_ban integer, ds_tu_van bigint, so_don_tu_van integer,
               so_ca_phuc_vu integer, ds_phuc_vu bigint, so_phieu_tu_van integer, so_phieu_chot integer, so_phieu_cho_chot integer,
               so_luot_co_gio integer, phut_thuc_hien integer)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with gc as (
    select c.id as cn, l.nhan_vien_id as nv, l.vai, l.loai, l.ds, case when l.nguon = 'hoa_don' then 'h:' || d.hoa_don_id::text else 'b:' || l.dong_id::text end as don
      from public.chi_nhanh c cross join lateral public.bc_ghi_cong(p_tu, p_den, c.id) l
      left join public.hoa_don_dong d on l.nguon = 'hoa_don' and d.id = l.dong_id),
  tv as (
    select p.chi_nhanh_id as cn, p.tu_van_vien_id as nv, count(*)::int as so, (count(*) filter (where p.ket_qua = 'chot'))::int as chot, (count(*) filter (where p.ket_qua = 'cho_chot'))::int as cho
      from public.phieu_tu_van p where p.ngay_tu_van between p_tu and p_den and p.tu_van_vien_id is not null group by 1, 2),
  gio as (
    select l.chi_nhanh_id as cn, n.nv, count(*)::int as luot, round(sum(greatest(extract(epoch from (l.xong_luc - l.bat_dau_luc)) / 60, 0)))::int as phut
      from public.buoi_cho_lam l cross join lateral unnest(l.nv_ids) as n(nv)
     where l.trang_thai = 'xong' and l.ngay between p_tu and p_den and l.bat_dau_luc is not null and l.xong_luc is not null group by 1, 2),
  a as (
    select gc.cn, gc.nv,
           round(coalesce(sum(gc.ds) filter (where gc.vai = 'ban'), 0))::bigint as ds_ban, (count(*) filter (where gc.vai = 'ban'))::int as so_dong_ban,
           (count(distinct gc.don) filter (where gc.vai = 'ban'))::int as so_don_ban,
           round(coalesce(sum(gc.ds) filter (where gc.vai = 'tu_van'), 0))::bigint as ds_tu_van, (count(distinct gc.don) filter (where gc.vai = 'tu_van'))::int as so_don_tu_van,
           (count(*) filter (where gc.vai = 'phuc_vu' and gc.loai = 'dich_vu'))::int as so_ca, round(coalesce(sum(gc.ds) filter (where gc.vai = 'phuc_vu' and gc.loai = 'dich_vu'), 0))::bigint as ds_pv
      from gc where gc.nv is not null group by gc.cn, gc.nv),
  k as (select cn, nv from a union select cn, nv from tv union select cn, nv from gio)
  select k.cn, k.nv, coalesce(a.ds_ban, 0), coalesce(a.so_dong_ban, 0), coalesce(a.so_don_ban, 0), coalesce(a.ds_tu_van, 0), coalesce(a.so_don_tu_van, 0),
         coalesce(a.so_ca, 0), coalesce(a.ds_pv, 0), coalesce(tv.so, 0), coalesce(tv.chot, 0), coalesce(tv.cho, 0), coalesce(gio.luot, 0), coalesce(gio.phut, 0)
    from k left join a on a.cn = k.cn and a.nv = k.nv left join tv on tv.cn = k.cn and tv.nv = k.nv left join gio on gio.cn = k.cn and gio.nv = k.nv
   order by k.cn, k.nv
$$;

revoke all on function public.msc_doanh_thu_buoi(date, date) from public, anon, authenticated;
revoke all on function public.msc_gia_von_vat_tu(date, date) from public, anon, authenticated;
revoke all on function public.msc_gia_von_hang_ban(date, date) from public, anon, authenticated;
revoke all on function public.msc_hieu_suat(date, date) from public, anon, authenticated;
grant execute on function public.msc_doanh_thu_buoi(date, date) to service_role;
grant execute on function public.msc_gia_von_vat_tu(date, date) to service_role;
grant execute on function public.msc_gia_von_hang_ban(date, date) to service_role;
grant execute on function public.msc_hieu_suat(date, date) to service_role;

select public.khoa_tat_ca_bang();

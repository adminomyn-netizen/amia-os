-- 0358 — Kiểm soát KPI theo NĂM / QUÝ / THÁNG / NGÀY / GIỜ (chị Lâm 29/11/2026).
--  1. muc_tieu_nam: chỉ tiêu NĂM (cả chi nhánh nhan_vien_id null, hoặc từng người). Quý = tổng 3 tháng của muc_tieu_doanh_so, không có bảng riêng.
--  2. kpi_xac_nhan_ngay: mỗi người mỗi ngày một dòng khi bấm "Đã xem" số liệu hôm nay (ngày theo giờ Việt Nam).
--  3. kpi_ds_nguoi_thang: doanh số 12 tháng của một năm theo người chốt (đúng luật bc_cs_hh_dong + người chốt = tư vấn, không có thì người bán), một lần gọi, chỉ tính đến p_den (hôm qua; phần hôm nay lấy tươi từ kpi_thu_theo_gio); dòng nhan_vien_id null = cả chi nhánh (kể cả phần chưa gắn người).
--  4. kpi_thu_theo_gio: thực thu của một ngày theo GIỜ thanh toán (giờ Việt Nam) và theo người chốt; dòng nhan_vien_id null = cả chi nhánh.
--  5. kpi_ty_trong_gio: tỉ trọng doanh thu theo giờ CHỐT hoá đơn trong một khoảng ngày (dữ liệu import SalonHero có tao_luc của thanh toán là giờ nạp, không dùng được; giờ chốt hoá đơn thì khớp giờ làm việc thật).
create table public.muc_tieu_nam (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nam int not null check (nam between 2024 and 2100),
  nhan_vien_id uuid references public.nhan_vien (id) on delete cascade,   -- null = chỉ tiêu năm của cả chi nhánh
  muc_tieu numeric(16, 0) not null check (muc_tieu >= 0),
  ghi_chu text,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now()
);
create unique index muc_tieu_nam_nv_uq on public.muc_tieu_nam (chi_nhanh_id, nam, nhan_vien_id) where nhan_vien_id is not null;
create unique index muc_tieu_nam_cn_uq on public.muc_tieu_nam (chi_nhanh_id, nam) where nhan_vien_id is null;
comment on table public.muc_tieu_nam is 'Chỉ tiêu doanh số NĂM theo chi nhánh / người. Quý = tổng 3 tháng của muc_tieu_doanh_so.';
create table public.kpi_xac_nhan_ngay (
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  ngay date not null,
  luc_xac_nhan timestamptz not null default now(),
  primary key (nhan_vien_id, ngay)
);
comment on table public.kpi_xac_nhan_ngay is 'Nhân viên có chỉ tiêu bấm "Đã xem" số liệu KPI hôm nay (mỗi người một dòng mỗi ngày).';
select public.khoa_tat_ca_bang();
create or replace function public.kpi_ds_nguoi_thang(p_nam int, p_cn uuid, p_den date) returns table (thang int, nhan_vien_id uuid, doanh_so numeric)
language sql stable set search_path = public, pg_temp as $$
  select m.thang, p.nv, sum(p.ds)
    from generate_series(1, 12) as m(thang)
   cross join lateral public.bc_cs_hh_dong(make_date(p_nam, m.thang, 1), least((make_date(p_nam, m.thang, 1) + interval '1 month - 1 day')::date, p_den), p_cn) r
   cross join lateral (
     select (e ->> 'nv')::uuid as nv, r.tt * (e ->> 'tl')::numeric / 100 as ds
       from jsonb_array_elements(r.nguoi) e
      where e ->> 'vai' = case when exists (select 1 from jsonb_array_elements(r.nguoi) e2 where e2 ->> 'vai' = 'tu_van') then 'tu_van' else 'ban' end
     union all
     select null::uuid, r.tt
   ) p
   where make_date(p_nam, m.thang, 1) <= p_den
   group by m.thang, p.nv
$$;
create or replace function public.kpi_thu_theo_gio(p_ngay date, p_cn uuid) returns table (gio int, nhan_vien_id uuid, so_tien numeric)
language sql stable set search_path = public, pg_temp as $$
  with g as (
    select t.hoa_don_id, extract(hour from t.tao_luc at time zone 'Asia/Ho_Chi_Minh')::int as gio,
           sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as tien
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay = p_ngay and t.phuong_thuc <> 'the_tien' and h.chi_nhanh_id = p_cn
     group by t.hoa_don_id, 2),
  tg as (select hoa_don_id, sum(tien) as tong from g group by hoa_don_id)
  select g.gio, p.nv, sum(p.ds)
    from public.bc_cs_hh_dong(p_ngay, p_ngay, p_cn) r
    join g on g.hoa_don_id = r.hoa_don_id
    join tg on tg.hoa_don_id = r.hoa_don_id and tg.tong <> 0
   cross join lateral (
     select (e ->> 'nv')::uuid as nv, r.tt * g.tien / tg.tong * (e ->> 'tl')::numeric / 100 as ds
       from jsonb_array_elements(r.nguoi) e
      where e ->> 'vai' = case when exists (select 1 from jsonb_array_elements(r.nguoi) e2 where e2 ->> 'vai' = 'tu_van') then 'tu_van' else 'ban' end
     union all
     select null::uuid, r.tt * g.tien / tg.tong
   ) p
   group by g.gio, p.nv
$$;
create or replace function public.kpi_ty_trong_gio(p_cn uuid, p_tu date, p_den date) returns table (gio int, tien numeric, so_hd int)
language sql stable set search_path = public, pg_temp as $$
  select extract(hour from h.chot_luc at time zone 'Asia/Ho_Chi_Minh')::int, sum(h.tong_phai_thu)::numeric, count(*)::int
    from public.hoa_don h
   where h.chi_nhanh_id = p_cn and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.tong_phai_thu > 0 and h.ngay_hd between p_tu and p_den and h.chot_luc is not null
   group by 1
$$;
revoke all on function public.kpi_ds_nguoi_thang(int, uuid, date), public.kpi_thu_theo_gio(date, uuid), public.kpi_ty_trong_gio(uuid, date, date) from public, anon, authenticated;
notify pgrst, 'reload schema';

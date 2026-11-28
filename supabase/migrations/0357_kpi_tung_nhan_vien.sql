-- 0357 — KPI TỪNG NHÂN VIÊN theo mẫu chị Lâm (3 cột THỰC ĐẠT | % đạt | CẦN ĐẠT, mỗi tháng).
--  1. muc_tieu_chi_so_nv: "Cần đạt" do quản lý nhập, mỗi dòng = một nhân viên x một chỉ số x một tháng (trống = chưa đặt, KHÔNG có số mặc định).
--     Đơn vị theo chỉ số: lượt = số; doanh thu / GTTB = đồng; TLCĐ = % (nhập 25 nghĩa là 25%).
--  2. kpi_khach_da_co_thu: trong danh sách khách, ai đã có khoản thu tiền thật (không tính thẻ tiền) TRƯỚC một ngày (toàn lịch sử, kể cả SalonHero, mọi chi nhánh) → khách CŨ; còn lại là MỚI.
--  3. kpi_khach_phuc_vu: khách từng người đã PHỤC VỤ trong kỳ (theo ngày hoá đơn), để tính "số lượt tiếp" của người làm dịch vụ.
create table public.muc_tieu_chi_so_nv (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nam int not null check (nam between 2024 and 2100),
  thang int not null check (thang between 1 and 12),
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  chi_so text not null check (chi_so ~ '^[a-z0-9_]{2,40}$'),
  gia_tri numeric(15, 2) not null check (gia_tri >= 0),
  ghi_chu text,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  unique (chi_nhanh_id, nam, thang, nhan_vien_id, chi_so)
);
comment on table public.muc_tieu_chi_so_nv is 'Cần đạt từng nhân viên x chỉ số x tháng (mẫu KPI chị Lâm). Quản lý nhập; không có dòng = chưa đặt.';
select public.khoa_tat_ca_bang();
create or replace function public.kpi_khach_da_co_thu(p_truoc date, p_ids uuid[]) returns uuid[]
language sql stable set search_path = public, pg_temp as $$
  select coalesce(array_agg(distinct h.khach_id), '{}'::uuid[]) from public.hoa_don h
   where h.khach_id = any (p_ids) and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.tong_phai_thu > 0
     and exists (select 1 from public.thanh_toan t where t.hoa_don_id = h.id and t.loai = 'thu' and t.phuong_thuc <> 'the_tien' and t.ngay < p_truoc)
$$;
create or replace function public.kpi_khach_phuc_vu(p_tu date, p_den date, p_cn uuid) returns table (nhan_vien_id uuid, khach_ids uuid[])
language sql stable set search_path = public, pg_temp as $$
  select c.nhan_vien_id, array_agg(distinct h.khach_id) from public.dong_nhan_vien c
    join public.hoa_don_dong d on d.id = c.dong_id join public.hoa_don h on h.id = d.hoa_don_id
   where c.vai = 'phuc_vu' and h.khach_id is not null and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.ngay_hd between p_tu and p_den and h.chi_nhanh_id = p_cn
   group by c.nhan_vien_id
$$;
revoke all on function public.kpi_khach_da_co_thu(date, uuid[]), public.kpi_khach_phuc_vu(date, date, uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';

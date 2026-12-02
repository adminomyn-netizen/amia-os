-- 0372: BẢO LƯU LIỆU TRÌNH + NGỦ ĐÔNG (đặc tả CRM 02/12/2026, mục E và A).
-- the_bao_luu: mỗi thẻ bảo lưu tối đa 1 lần (còn trên 50% buổi, có lý do), 90 ngày (cau_hinh the.bao_luu_ngay), thẻ chuyển "khoá" qua cơ chế khoá thẻ có sẵn.
-- Quá hạn KHÔNG tự huỷ thẻ (huỷ không hoàn tiền là việc quản lý quyết định): chuông nhắc 14 và 7 ngày trước hạn, và báo khi đã quá hạn.
create table if not exists public.the_bao_luu (
  id uuid primary key default gen_random_uuid(),
  the_id uuid not null references public.the_khach(id) on delete cascade,
  khach_id uuid not null references public.khach_hang(id) on delete cascade,
  chi_nhanh_id uuid not null references public.chi_nhanh(id),
  tu_ngay date not null,
  het_han date not null,
  ly_do text not null,
  buoi_con_luc_bao_luu integer,
  buoi_tong integer,
  nguoi_id uuid references public.nhan_vien(id),
  tao_luc timestamptz not null default now(),
  ket_thuc_luc timestamptz,
  ket_thuc_ly_do text,
  unique (the_id)  -- mỗi thẻ chỉ bảo lưu 1 lần
);
create index if not exists the_bao_luu_han on public.the_bao_luu (het_han) where ket_thuc_luc is null;
alter table public.the_bao_luu enable row level security;

-- Khách NGỦ ĐÔNG: đã đủ p_ngay ngày kể từ hoạt động cuối (đơn, lịch hẹn đã qua, hoặc buổi trị liệu cuối), không có lịch hẹn sắp tới, chưa đánh dấu "mất".
-- Khác mốc 180 ngày "mất khách" của báo cáo KPI (migration 0347): khách ngủ đông vẫn còn trong chăm sóc, chỉ là "nên đánh thức".
drop function if exists public.ds_khach_ngu_dong(uuid, integer, integer);
create or replace function public.ds_khach_ngu_dong(p_cn uuid default null, p_ngay integer default 90, p_gioi_han integer default 500)
returns table (khach_id uuid, ma text, ho_ten text, nguoi_phu_trach_id uuid, cuoi date, so_ngay integer)
language sql stable set search_path = public, pg_temp as $$
  select k.id, k.ma, k.ho_ten, k.nguoi_phu_trach_id, m.cuoi, (public.hom_nay() - m.cuoi)::integer
  from public.khach_hang k
  cross join lateral (select greatest(
      (select max(d.ngay_hd) from public.hoa_don d where d.khach_id = k.id and d.trang_thai = 'hoan_thanh' and not d.la_so_du_dau),
      (select max((l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date) from public.lich_hen l where l.khach_id = k.id and l.huy_luc is null and l.la_lich_su = false),
      (select max(b.ngay_lam) from public.buoi_thuc_hien b where b.khach_id = k.id and b.huy_luc is null)) as cuoi) m
  where k.an_sh_xoa = false and k.danh_dau_mat = false and (p_cn is null or k.chi_nhanh_id = p_cn)
    and m.cuoi is not null and m.cuoi <= public.hom_nay() - p_ngay
    and not exists (select 1 from public.lich_hen l where l.khach_id = k.id and l.huy_luc is null and l.la_lich_su = false and l.bat_dau >= now())
  order by m.cuoi desc
  limit p_gioi_han;
$$;
revoke all on function public.ds_khach_ngu_dong(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.ds_khach_ngu_dong(uuid, integer, integer) to service_role;

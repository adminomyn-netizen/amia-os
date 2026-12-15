-- 0389: Cổng API CHỈ ĐỌC cho app MSC Group (noibo.mscvn.com) lấy số liệu tổng hợp (route /api/msc/tong-hop, chị Lâm duyệt 15/12/2026).
--  1. khoa_api_ngoai: khoá API của hệ thống ngoài, CHỈ lưu băm sha256 (hex) của khoá. Không đọc được từ trình duyệt (RLS bật, không policy, thu hồi quyền anon/authenticated),
--     chỉ service role (máy chủ AMIA) đọc. Xoay khoá: thêm dòng mới (khoá mới) → đổi khoá phía MSC → tắt dòng cũ (bat = false). Thu hồi: bat = false.
--  2. msc_khach_den_ngay: số khách đến theo ngày × chi nhánh, một truy vấn gom. Cùng luật trang "Khách gần đây" (khach_gan_den_tong):
--     hoá đơn hoàn thành, không phải số dư đầu, có hồ sơ khách, khách không bị ẩn do SalonHero xoá; đếm khách riêng biệt.
--     Kèm khach_le = số hoá đơn hoàn thành không gắn hồ sơ khách (như cột "lẻ" của thong_ke_khach_ngay). Dòng ngay = null là số khách riêng biệt của cả khoảng.

create table if not exists public.khoa_api_ngoai (
  id uuid primary key default gen_random_uuid(),
  ten text not null unique,
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  pham_vi text[] not null default '{}',
  bat boolean not null default true,
  tao_luc timestamptz not null default now(),
  dung_lan_cuoi timestamptz
);
comment on table public.khoa_api_ngoai is 'Khoá API của hệ thống ngoài (MSC Group...). Chỉ lưu sha256 hex của khoá. Chỉ service role đọc.';
alter table public.khoa_api_ngoai enable row level security;
revoke all on table public.khoa_api_ngoai from public, anon, authenticated;

create or replace function public.msc_khach_den_ngay(p_tu date, p_den date)
returns table(ngay date, chi_nhanh_id uuid, khach_den integer, khach_le integer)
language sql stable
set search_path = public, pg_temp
as $$
  with h as (
    select h.ngay_hd, h.chi_nhanh_id, h.khach_id
      from public.hoa_don h
     where h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau and h.ngay_hd between p_tu and p_den
       and (h.khach_id is null or not exists (select 1 from public.khach_hang kx where kx.id = h.khach_id and kx.an_sh_xoa))
  )
  select h.ngay_hd, h.chi_nhanh_id, count(distinct h.khach_id)::int, count(*) filter (where h.khach_id is null)::int
    from h
   group by grouping sets ((h.ngay_hd, h.chi_nhanh_id), (h.chi_nhanh_id))
$$;
revoke all on function public.msc_khach_den_ngay(date, date) from public, anon, authenticated;
grant execute on function public.msc_khach_den_ngay(date, date) to service_role;

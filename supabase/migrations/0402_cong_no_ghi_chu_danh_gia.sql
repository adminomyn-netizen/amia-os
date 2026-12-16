-- 0402 — Báo cáo công nợ khách: ghi chú kế toán từng hoá đơn + số liệu để đánh giá "dịch vụ đã dùng so với tiền đã trả" (chị Dung 16/12/2026).
-- Không đổi hàm/bảng nào có sẵn. Không tự xoá hay giảm nợ.

-- Ghi chú kế toán theo hoá đơn: thực tế nợ (gọi khách, khách nói gì) và phương án xử lý.
create table if not exists public.cong_no_ghi_chu_kt (
  hoa_don_id uuid primary key references public.hoa_don (id),
  thuc_te text,
  phuong_an text,
  nguoi_id uuid references public.nhan_vien (id),
  cap_nhat_luc timestamptz not null default now()
);
alter table public.cong_no_ghi_chu_kt enable row level security;
revoke all on table public.cong_no_ghi_chu_kt from anon, authenticated;

-- Số liệu đánh giá cho một nhóm hoá đơn (tối đa 2000 mỗi lượt).
-- Mỗi dòng hoá đơn: dòng gói tìm được thẻ thì tiền đã dùng = thành tiền × buổi đã làm / tổng buổi; dòng khác (hoặc gói không thấy thẻ) tính là đã dùng hết.
-- Màn hình nhân thêm tỉ lệ tổng phải thu / tổng các dòng (giảm giá cả hoá đơn).
create or replace function public.cong_no_danh_gia(p_ids uuid[])
returns table (hoa_don_id uuid, tong_dong numeric, dung_goc numeric, co_the boolean, the_thu_hoi_het boolean,
               the_txt text, chua_thay_the text, hd_cuoi date, buoi_cuoi date)
language sql stable set search_path = public, pg_temp as $$
  with hd as (
    select h.id, h.khach_id, h.ngay_hd from public.hoa_don h where h.id = any (p_ids[1:2000])),
  ln as (
    select hd.id as hid, d.ten, coalesce(d.thanh_tien, 0) as tt, d.goi_id, c.*
      from hd join public.hoa_don_dong d on d.hoa_don_id = hd.id
      left join lateral (
        select sum(v.so_buoi_tong) as tong, sum(v.so_buoi_con) as con, count(*) as n,
               count(*) filter (where v.trang_thai = 'thu_hoi') as thuhoi,
               string_agg(v.ma || ': đã làm ' || (v.so_buoi_tong - v.so_buoi_con) || '/' || v.so_buoi_tong
                 || case v.trang_thai when 'thu_hoi' then ', thu hồi' when 'khoa' then ', đã khoá' else '' end, '; ' order by v.ma) as the
          from public.v_the_khach v
         where d.goi_id is not null and v.khach_id = hd.khach_id and v.goi_id = d.goi_id
           and v.so_buoi_tong > 0 and v.so_buoi_tong < 999999
           and (v.hoa_don_dong_id = d.id or (v.hoa_don_dong_id is null and v.ngay_cap::date = hd.ngay_hd::date))) c on true)
  select hd.id,
         coalesce(sum(ln.tt), 0),
         coalesce(sum(case when ln.goi_id is not null and ln.tong > 0 then ln.tt * (ln.tong - ln.con) / ln.tong else ln.tt end), 0),
         coalesce(bool_or(ln.tong > 0), false),
         coalesce(bool_and(ln.tong is null or ln.con = 0 or ln.thuhoi = ln.n), true),
         string_agg(distinct ln.ten || ' (' || ln.the || ')', ' · ') filter (where ln.the is not null),
         string_agg(distinct ln.ten, ', ') filter (where ln.goi_id is not null and ln.the is null),
         (select max(h2.ngay_hd)::date from public.hoa_don h2 where h2.khach_id = hd.khach_id and h2.trang_thai = 'hoan_thanh'),
         (select max(b.ngay_lam)::date from public.buoi_thuc_hien b where b.khach_id = hd.khach_id)
    from hd left join ln on ln.hid = hd.id
   group by hd.id, hd.khach_id
$$;
revoke all on function public.cong_no_danh_gia(uuid[]) from public, anon, authenticated;
notify pgrst, 'reload schema';

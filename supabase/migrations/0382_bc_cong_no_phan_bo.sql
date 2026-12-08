-- 0382 — Báo cáo công nợ & phân bổ doanh thu theo khách (yêu cầu chị Dung 08/12/2026, Base Tổng hợp lỗi):
-- "báo cáo chi tiết công nợ phải thu của khách hàng: tổng đơn bao nhiêu tiền, đã thu bao nhiêu, đã làm bao nhiêu buổi,
--  phân bổ doanh thu các buổi đã làm, còn bao nhiêu doanh thu chưa phân bổ".
-- Định nghĩa (dùng lại các định nghĩa sẵn có để số khớp các màn khác):
--   Tổng đơn   = Σ tong_phai_thu hoá đơn hoàn thành − phần trả bằng thẻ tiền (như v_hd_doanh_thu: tong_don − tru_the; tránh đếm 2 lần tiền nạp thẻ).
--   Đã thu     = Σ thanh_toan ròng (thu − hoàn) KHÔNG kể thẻ tiền.   Xoá nợ = Σ no_da_xoa.   Còn nợ = Σ con_no.
--   → Tổng đơn − Đã thu − Xoá nợ = Còn nợ (kiểm 7.644 khách ngày 08/12: lệch 0).
--   Thẻ liệu trình có giới hạn buổi (so_buoi_tong < 999999), trừ thẻ đã thu hồi:
--     Buổi đã làm = so_buoi_tong − so_buoi_con (theo sổ thẻ, gồm cả buổi đã dùng trước khi chuyển từ SalonHero).
--     Đã phân bổ  = buổi đã làm × giá 1 buổi.
--     Chưa phân bổ = buổi còn × giá 1 buổi, thẻ còn dùng được (hoat_dong/sap_het) — khớp "Giá trị buổi chưa làm" của bc_the_con_du.
--     Hết hạn/khoá chưa làm = buổi còn × giá 1 buổi của thẻ hết hạn hoặc bị khoá (tách riêng, không cộng vào chưa phân bổ).
--   Số dư thẻ tiền: thẻ tiền còn dùng được. Thẻ không giới hạn buổi chỉ đếm số thẻ.
-- p_loc: 'no' = còn nợ, 'chua_pb' = còn doanh thu chưa phân bổ, 'no_hoac_pb' (mặc định) = một trong hai, 'tat_ca'.
-- Trả jsonb {tong, so_khach, dong[≤ p_gioi_han]}: tổng tính trên MỌI khách khớp lọc, dòng xếp theo còn nợ rồi chưa phân bổ.

create or replace function public.bc_cong_no_phan_bo(p_cn uuid default null, p_q text default null, p_loc text default 'no_hoac_pb', p_gioi_han int default 500)
returns jsonb
language sql stable
set search_path to 'public', 'pg_temp'
as $$
  with hd as (
    select h.khach_id, sum(h.tong_phai_thu)::numeric tpt, sum(h.no_da_xoa)::numeric xoa, sum(h.con_no)::numeric no, count(*)::int so_hd
      from public.hoa_don h
     where h.trang_thai = 'hoan_thanh' and h.khach_id is not null and (p_cn is null or h.chi_nhanh_id = p_cn)
     group by 1),
  tt as (
    select h.khach_id,
      sum(case when t.phuong_thuc = 'the_tien' then case t.loai when 'thu' then t.so_tien else -t.so_tien end else 0 end)::numeric tru_the,
      sum(case when t.phuong_thuc <> 'the_tien' then case t.loai when 'thu' then t.so_tien else -t.so_tien end else 0 end)::numeric thu
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where h.trang_thai = 'hoan_thanh' and h.khach_id is not null and (p_cn is null or h.chi_nhanh_id = p_cn)
     group by 1),
  the as (
    select v.khach_id,
      coalesce(sum(v.so_buoi_tong - v.so_buoi_con) filter (where v.loai = 'lan' and v.so_buoi_tong < 999999), 0)::bigint buoi,
      coalesce(sum(v.so_buoi_con) filter (where v.loai = 'lan' and v.so_buoi_tong < 999999 and v.tinh_trang in ('hoat_dong', 'sap_het')), 0)::bigint buoi_con,
      coalesce(sum((v.so_buoi_tong - v.so_buoi_con)::numeric * v.gia_tri_buoi) filter (where v.loai = 'lan' and v.so_buoi_tong < 999999), 0) pb,
      coalesce(sum(v.so_buoi_con::numeric * v.gia_tri_buoi) filter (where v.loai = 'lan' and v.so_buoi_tong < 999999 and v.tinh_trang in ('hoat_dong', 'sap_het')), 0) chua,
      coalesce(sum(v.so_buoi_con::numeric * v.gia_tri_buoi) filter (where v.loai = 'lan' and v.so_buoi_tong < 999999 and v.tinh_trang in ('het_han', 'khoa')), 0) het,
      count(*) filter (where v.loai = 'lan' and v.so_buoi_tong >= 999999 and v.tinh_trang in ('hoat_dong', 'sap_het'))::int khong_gh,
      coalesce(sum(v.so_du_tien) filter (where v.loai = 'tien' and v.tinh_trang in ('hoat_dong', 'sap_het')), 0) du_tien
      from public.v_the_khach v
     where v.trang_thai <> 'thu_hoi' and v.khach_id is not null and (p_cn is null or v.chi_nhanh_id = p_cn)
     group by 1),
  ids as (select khach_id from hd union select khach_id from the),
  k as (
    select i.khach_id, kh.ma, kh.ho_ten, kh.dien_thoai,
           coalesce(hd.so_hd, 0) so_hd,
           coalesce(hd.tpt, 0) - coalesce(tt.tru_the, 0) tong_don, coalesce(tt.thu, 0) da_thu, coalesce(hd.xoa, 0) xoa_no, coalesce(hd.no, 0) con_no,
           coalesce(the.buoi, 0) buoi_da_lam, coalesce(the.buoi_con, 0) buoi_con, coalesce(the.pb, 0) da_phan_bo, coalesce(the.chua, 0) chua_phan_bo,
           coalesce(the.het, 0) het_han, coalesce(the.khong_gh, 0) the_khong_gh, coalesce(the.du_tien, 0) du_the_tien
      from ids i join public.khach_hang kh on kh.id = i.khach_id
      left join hd on hd.khach_id = i.khach_id left join tt on tt.khach_id = i.khach_id left join the on the.khach_id = i.khach_id
     where (coalesce(nullif(trim(p_q), ''), null) is null
            or kh.ho_ten ilike '%' || trim(p_q) || '%' or kh.ma ilike '%' || trim(p_q) || '%' or kh.dien_thoai ilike '%' || trim(p_q) || '%')),
  loc as (
    select * from k
     where case coalesce(p_loc, 'no_hoac_pb')
             when 'no' then con_no > 0
             when 'chua_pb' then chua_phan_bo > 0
             when 'tat_ca' then true
             else con_no > 0 or chua_phan_bo > 0 end)
  select jsonb_build_object(
    'so_khach', (select count(*) from loc),
    'tong', (select jsonb_build_object(
        'tong_don', round(coalesce(sum(tong_don), 0)), 'da_thu', round(coalesce(sum(da_thu), 0)), 'xoa_no', round(coalesce(sum(xoa_no), 0)), 'con_no', round(coalesce(sum(con_no), 0)),
        'buoi_da_lam', coalesce(sum(buoi_da_lam), 0), 'buoi_con', coalesce(sum(buoi_con), 0), 'da_phan_bo', round(coalesce(sum(da_phan_bo), 0)), 'chua_phan_bo', round(coalesce(sum(chua_phan_bo), 0)),
        'het_han', round(coalesce(sum(het_han), 0)), 'the_khong_gh', coalesce(sum(the_khong_gh), 0), 'du_the_tien', round(coalesce(sum(du_the_tien), 0))) from loc),
    'dong', coalesce((select jsonb_agg(jsonb_build_object(
        'khach_id', khach_id, 'ma', ma, 'ho_ten', ho_ten, 'so_hd', so_hd,
        'tong_don', round(tong_don), 'da_thu', round(da_thu), 'xoa_no', round(xoa_no), 'con_no', round(con_no),
        'buoi_da_lam', buoi_da_lam, 'buoi_con', buoi_con, 'da_phan_bo', round(da_phan_bo), 'chua_phan_bo', round(chua_phan_bo),
        'het_han', round(het_han), 'the_khong_gh', the_khong_gh, 'du_the_tien', round(du_the_tien)) order by con_no desc, chua_phan_bo desc, ho_ten)
      from (select * from loc order by con_no desc, chua_phan_bo desc, ho_ten limit greatest(coalesce(p_gioi_han, 500), 1)) x), '[]'::jsonb))
$$;
revoke all on function public.bc_cong_no_phan_bo(uuid, text, text, int) from public, anon, authenticated;

notify pgrst, 'reload schema';

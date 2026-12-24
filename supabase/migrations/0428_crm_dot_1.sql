-- 0428 — CRM ĐỢT 1 (ra-soat-toan-bo-24-12/amia-crm-marketing-tu-duy.md, phần 3 "Đợt 1"). Không thêm bảng nguồn.
--   1. Sổ gọi chăm sóc cham_soc_cuoc_goi nhận thêm 2 loại gốc cho màn "Việc gọi hôm nay" (1.2): 'the_sap_het' (thẻ sắp hết) và 'coc_den_han' (phiếu cọc đến hạn tất toán).
--      Ghi bằng đúng nút Ghi kết quả của màn Chăm sóc (ghiKetQuaGoi). Hẹn gọi lại của 2 loại này tự hiện ở hàng "Hẹn gọi lại" như các loại cũ (cham_soc_hien đọc mọi loại).
--   2. bc_chot_luot_den (1.7): tỉ lệ chốt theo tháng, theo tư vấn viên, đọc từ ĐÚNG luật hàng đợi "Đến mà không mua" (cham_soc_ung_vien mục 7, 0364):
--      lượt đến = (khách, ngày) có lịch hoàn thành ở chi nhánh; KHÔNG chốt = không hoá đơn (hoàn thành / nháp) cùng ngày hoặc gắn lịch, không buổi trừ thẻ đã làm cùng ngày hoặc gắn lịch.
--      Hôm nay chưa tính (như hàng đợi: hoá đơn có thể lên muộn). Tư vấn viên = phiếu tư vấn của khách trong ngày đó (phiếu ghi sớm nhất); không có phiếu thì để trống.
set lock_timeout = '4s';

-- 1. Hai loại gốc mới ─────────────────────────────────────────────────────────
alter table public.cham_soc_cuoc_goi drop constraint if exists cham_soc_cuoc_goi_loai_check;
alter table public.cham_soc_cuoc_goi add constraint cham_soc_cuoc_goi_loai_check
  check (loai in ('nhac_lich', 'khong_den', 'huy_lich', 'sau_dieu_tri', 'dinh_ky', 'sinh_nhat', 'den_khong_mua', 'the_sap_het', 'coc_den_han'));

-- 2. Tỉ lệ chốt theo tháng × tư vấn viên ────────────────────────────────────
create or replace function public.bc_chot_luot_den(p_nam int, p_cn uuid default null)
returns table (thang int, tu_van_id uuid, den int, chot int)
language sql stable set search_path = public, pg_temp as $$
  with luot as (
    select l.khach_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date ngay, array_agg(l.id) lich_ids
      from public.lich_hen l
     where l.trang_thai = 'hoan_thanh'
       and l.bat_dau >= make_date(p_nam, 1, 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
       and l.bat_dau < least(make_date(p_nam + 1, 1, 1), public.hom_nay())::timestamp at time zone 'Asia/Ho_Chi_Minh'
       and (p_cn is null or l.chi_nhanh_id = p_cn)
       and not exists (select 1 from public.khach_hang k where k.id = l.khach_id and k.an_sh_xoa)  -- 0330
     group by l.khach_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date),
  kq as (
    select extract(month from v.ngay)::int thang,
           (select p.tu_van_vien_id from public.phieu_tu_van p where p.khach_id = v.khach_id and p.ngay_tu_van = v.ngay order by p.tao_luc, p.id limit 1) tv,
           (exists (select 1 from public.hoa_don h where h.khach_id = v.khach_id and h.ngay_hd = v.ngay and h.trang_thai in ('hoan_thanh', 'nhap'))
            or exists (select 1 from public.hoa_don h where h.lich_hen_id = any (v.lich_ids) and h.trang_thai in ('hoan_thanh', 'nhap'))
            or exists (select 1 from public.buoi_thuc_hien b where b.khach_id = v.khach_id and b.ngay_lam = v.ngay and b.trang_thai = 'da_lam')
            or exists (select 1 from public.buoi_thuc_hien b where b.lich_hen_id = any (v.lich_ids) and b.trang_thai = 'da_lam')) co_mua
      from luot v)
  select kq.thang, kq.tv, count(*)::int, count(*) filter (where kq.co_mua)::int
    from kq group by kq.thang, kq.tv
$$;
revoke all on function public.bc_chot_luot_den(int, uuid) from public, anon, authenticated;
grant execute on function public.bc_chot_luot_den(int, uuid) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

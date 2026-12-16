-- 0398 (16/12/2026, Kế toán trưởng): "bổ sung bên phiếu chi một mục nữa là chi tiền cho chi nhánh khác".
-- Hạng mục noi_bo "VI. Chi nội bộ" + khoản chi_cho_chi_nhanh "Chi cho chi nhánh khác" (mã y hệt bên noibo), không thuộc chi phí, vẫn lên dòng tiền.
alter table public.loai_thu_chi drop constraint if exists loai_thu_chi_hang_muc_check;
alter table public.loai_thu_chi add constraint loai_thu_chi_hang_muc_check
  check (hang_muc is null or hang_muc in ('chi_phi', 'cho_vay', 'thanh_toan_mua_hang', 'trich_loi_nhuan', 'cong_doan', 'noi_bo'));

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Chi cho chi nhánh khác', 'chi', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Chi nội bộ', 'noi_bo', 'chi_cho_chi_nhanh'
 where not exists (select 1 from public.loai_thu_chi where ma = 'chi_cho_chi_nhanh' or ten = 'Chi cho chi nhánh khác');

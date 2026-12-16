-- 0397 (16/12/2026, Kế toán trưởng): "chi công đoàn là hạng mục riêng, không phải là chi phí, nhưng vẫn phải thể hiện trên bc dòng tiền cuối tháng".
-- Hạng mục mới cong_doan "V. Chi công đoàn" + khoản chi_cong_doan "Chi công đoàn" (mã y hệt bên noibo để 2 bên dùng chung danh mục).
alter table public.loai_thu_chi drop constraint if exists loai_thu_chi_hang_muc_check;
alter table public.loai_thu_chi add constraint loai_thu_chi_hang_muc_check
  check (hang_muc is null or hang_muc in ('chi_phi', 'cho_vay', 'thanh_toan_mua_hang', 'trich_loi_nhuan', 'cong_doan'));

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Chi công đoàn', 'chi', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Chi nội bộ', 'cong_doan', 'chi_cong_doan'
 where not exists (select 1 from public.loai_thu_chi where ma = 'chi_cong_doan' or ten = 'Chi công đoàn');

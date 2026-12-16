-- 0399 (16/12/2026, Kế toán trưởng): "phần chi nội bộ e bổ sung giúp chi: chi tạm ứng nhân viên và chi hoàn trả ký quỹ".
-- 2 khoản mới trong hạng mục noi_bo "VI. Chi nội bộ" (mã y hệt bên noibo).
insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Chi tạm ứng nhân viên', 'chi', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Chi nội bộ', 'noi_bo', 'chi_tam_ung_nhan_vien'
 where not exists (select 1 from public.loai_thu_chi where ma = 'chi_tam_ung_nhan_vien' or ten = 'Chi tạm ứng nhân viên');

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Chi hoàn trả ký quỹ', 'chi', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Chi nội bộ', 'noi_bo', 'chi_hoan_tra_ky_quy'
 where not exists (select 1 from public.loai_thu_chi where ma = 'chi_hoan_tra_ky_quy' or ten = 'Chi hoàn trả ký quỹ');

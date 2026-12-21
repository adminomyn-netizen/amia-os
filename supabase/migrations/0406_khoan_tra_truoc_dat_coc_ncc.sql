-- 0406 (21/12/2026, Kế toán trưởng 13:02): thêm "Trả trước NCC" (mục III, trừ công nợ NCC) và "Đặt cọc NCC" (theo dõi riêng, không vào công nợ),
-- hạng mục mới coc_ky_quy "VII. Cọc / ký quỹ" (không phải chi phí) + khoản thu đối ứng "Thu hồi cọc NCC". Mã y hệt bên noibo. Chỉ thêm.
alter table public.loai_thu_chi drop constraint if exists loai_thu_chi_hang_muc_check;
alter table public.loai_thu_chi add constraint loai_thu_chi_hang_muc_check
  check (hang_muc is null or hang_muc in ('chi_phi', 'cho_vay', 'thanh_toan_mua_hang', 'trich_loi_nhuan', 'cong_doan', 'noi_bo', 'coc_ky_quy'));

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Trả trước NCC', 'chi', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Chi đối tác - NCC', 'thanh_toan_mua_hang', 'tra_truoc_ncc'
 where not exists (select 1 from public.loai_thu_chi where ma = 'tra_truoc_ncc' or ten = 'Trả trước NCC');

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Đặt cọc NCC', 'chi', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Chi đối tác - NCC', 'coc_ky_quy', 'dat_coc_ncc'
 where not exists (select 1 from public.loai_thu_chi where ma = 'dat_coc_ncc' or ten = 'Đặt cọc NCC');

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select 'Thu hồi cọc NCC', 'thu', false, (select coalesce(max(thu_tu), 0) + 1 from public.loai_thu_chi), true, 'Thu từ đối tác - NCC', null, 'thu_hoi_coc_ncc'
 where not exists (select 1 from public.loai_thu_chi where ma = 'thu_hoi_coc_ncc' or ten = 'Thu hồi cọc NCC');

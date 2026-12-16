-- 0396 (16/12/2026, chị Dung): thêm 2 khoản chi vào hạng mục I. Chi phí, đặt ngay sau "Thuế":
-- cp_phat_thue "Phạt chậm nộp thuế", cp_phap_ly "Pháp lý". Mã y hệt bên noibo (migration 0272 của noibo) để 2 bên dùng chung danh mục.
update public.loai_thu_chi set thu_tu = thu_tu + 2
 where hang_muc = 'chi_phi' and thu_tu > (select thu_tu from public.loai_thu_chi where ma = 'cp_thue')
   and not exists (select 1 from public.loai_thu_chi where ma in ('cp_phat_thue', 'cp_phap_ly'));

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select x.ten, 'chi', false, (select thu_tu from public.loai_thu_chi where ma = 'cp_thue') + x.tt, true, 'Chi nội bộ', 'chi_phi', x.ma
  from (values ('Phạt chậm nộp thuế', 'cp_phat_thue', 1), ('Pháp lý', 'cp_phap_ly', 2)) x(ten, ma, tt)
 where not exists (select 1 from public.loai_thu_chi l where l.ma = x.ma or l.ten = x.ten);

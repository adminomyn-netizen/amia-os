-- PL02 mục X "Exion" của bác sĩ: các dòng 30-32 chưa gắn dịch vụ nên ca EXION có bác sĩ không được tính phí bác sĩ.
-- Gắn theo tên dịch vụ trong danh mục, cùng cách chia như 0354 đã làm cho trị liệu viên. Giảm mỡ bụng / Thon gọn tay không nằm trong PL02.
update public.phi_tl_don_gia g set
  dich_vu_ids = (select coalesce(array_agg(d.id), '{}') from public.dich_vu d where lower(trim(d.ten)) = any(
    case g.stt
      when 30 then array['exion vùng mắt','exion vùng môi','exion vùng trán']
      when 31 then array['exion full face','exion bikini vùng trong','exion bikini vùng ngoài']
      when 32 then array['exion bikini full'] end))
where g.doi_tuong = 'bac_si' and g.stt in (30,31,32) and cardinality(g.dich_vu_ids) = 0;

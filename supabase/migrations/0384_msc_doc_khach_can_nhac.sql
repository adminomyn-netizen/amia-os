-- 0384 — CẦU NỐI MSC: view khách cần nhắc chăm sóc / tái khám (bước 4 CRM của MSC Group OS). BẢN NHÁP, CHƯA ÁP vào DB.
-- Bổ sung cho 0365 (vai msc_doc + schema msc_doc, đã áp; tệp 0365 hiện chỉ nằm trên nhánh sao-luu/may-chinh-3-12). Chỉ THÊM một view, không đổi bảng, dữ liệu hay quyền public.
-- Chạy lại nhiều lần không hỏng.
-- Nguyên tắc giống 0365:
--   * Tối thiểu cột: KHÔNG tên khách, KHÔNG số điện thoại, KHÔNG chữ tự do (noi_dung, ghi_chu có thể chứa thông tin sức khoẻ hay lời hứa với khách).
--   * Chỉ nhắc đang mở (dang_nhac), bỏ dòng lịch sử.
--   * Bỏ khách đã ẩn khỏi danh sách (an_sh_xoa, theo 0330), cùng cách bc_nhac_cham_soc đang lọc.
--   * MSC chỉ lấy MÃ khách (khach_id) để đếm và gắn việc. Muốn hiện tên hay số điện thoại phải thêm view riêng có che số, đi qua cổng quyền và nhật ký đọc của MSC, không nằm trong tệp này.
-- Cách tắt: `drop view msc_doc.khach_can_nhac;`
set lock_timeout = '4s';

do $$ begin
  if not exists (select 1 from pg_namespace where nspname = 'msc_doc') then
    raise exception 'Chưa có schema msc_doc: áp 0365 (cầu nối MSC) trước.';
  end if;
end $$;

create or replace view msc_doc.khach_can_nhac with (security_barrier = true) as
  select n.id, n.khach_id, n.ngay_nhac, n.dich_vu_id, n.dich_vu_ten, n.so_cuoc_goi, n.kieu_lap,
         n.nguoi_phu_trach_id, n.chi_nhanh_id, n.tao_luc
    from public.khach_nhac n
   where n.trang_thai = 'dang_nhac'
     and not coalesce(n.la_lich_su, false)
     and not exists (select 1 from public.khach_hang k where k.id = n.khach_id and k.an_sh_xoa);

revoke all on msc_doc.khach_can_nhac from public;
grant select on msc_doc.khach_can_nhac to msc_doc;

-- 0412 — SỬA SỐ VẬT TƯ LÚC "BẮT ĐẦU LÀM" (22/12/2026, kế toán trưởng).
-- Hộp "Bắt đầu làm" ở /the/cho-lam hiện danh sách vật tư theo định mức của dịch vụ; chuyên viên trị liệu sửa số ngay đó (dòng định mức "cố định" — 0411 — khoá).
-- Số đã sửa lưu ở lượt (chỉ dòng khác định mức: {san_pham_id: so_luong}); khi Kết thúc, phiếu vật tư của buổi ra theo định mức rồi áp số này
-- (qua sua_dong_phieu_buoi / xoa_dong_phieu_buoi, nên dòng cố định vẫn bị chặn ở CSDL) TRƯỚC khi xác nhận + trừ kho (0410).
-- Chỉ THÊM một cột, không đổi hàm nào, không đụng dữ liệu cũ (null = dùng đúng định mức).
begin;
set local lock_timeout = '4s';
alter table public.buoi_cho_lam add column if not exists vat_tu_sua jsonb;
comment on column public.buoi_cho_lam.vat_tu_sua is 'Số vật tư chuyên viên sửa lúc Bắt đầu làm, chỉ dòng khác định mức: {san_pham_id: so_luong} (0 = không dùng). Null = theo định mức (0412).';
notify pgrst, 'reload schema';
commit;

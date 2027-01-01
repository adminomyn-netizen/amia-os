-- 0479 — Lịch sử TỪNG BUỔI dùng thẻ thời SalonHero: tra nhanh theo thẻ + người làm gốc (01/01/2027). Chỉ THÊM: 1 chỉ mục, 1 bảng tra.
-- Bối cảnh (đếm lại từ bản xuất 01/01/2027): hoá đơn SalonHero không nháp đã chuyển ĐỦ (hoa_don.sh_id), mỗi lần dùng 1 buổi thẻ
--   đã nằm sẵn ở hoa_don_dong có the_khach_sh_id (dòng dịch vụ 0đ trừ vào thẻ). KHÔNG chép sang buoi_thuc_hien / the_so_cai:
--   · bc_doanh_thu_ngay / bc_dung_dich_vu (0329) đếm "Buổi đã làm" = buoi_thuc_hien + dòng dùng thẻ này → chép sang là đếm đôi;
--   · số dư thẻ chuyển sang đã trừ gộp bằng 1 dòng điều chỉnh "Số buổi đã dùng trước khi chuyển" → thêm dung_buoi là trừ 2 lần.
-- Thiếu thật: phần lớn người làm gốc của dòng dùng thẻ là nhân viên SalonHero không còn trong nhan_vien (đã nghỉ) nên dong_nhan_vien
--   không có dòng. KHÔNG thêm dong_nhan_vien (đổi số báo cáo nhân viên các tháng đã chốt); ghi tên gốc vào bảng tra riêng dưới đây,
--   chỉ màn thẻ đọc. Bảng không có trigger: không trừ kho, không chuông/push, không hoa hồng, không đụng sổ quỹ / sổ thẻ.
set local lock_timeout = '4s';

-- Màn thẻ tra các buổi SalonHero theo mã thẻ gốc (the_khach.sh_id) — trước đây quét cả bảng.
create index if not exists hoa_don_dong_the_sh_idx on public.hoa_don_dong (the_khach_sh_id) where the_khach_sh_id is not null;

-- Người làm / tư vấn GỐC (tên như SalonHero ghi) của từng dòng dùng thẻ. Khoá dong_sh_id = hoa_don_dong.sh_id = mã dòng SalonHero: nạp lại không nhân đôi.
create table public.hoa_don_dong_nguoi_lam_sh (
  dong_sh_id bigint primary key,
  dong_id uuid not null references public.hoa_don_dong (id),
  the_sh_id bigint not null,
  nguoi_lam text,                    -- operator_name_1..5, nối ", "
  nguoi_lam_sh_ids bigint[] not null default '{}',
  tu_van text,                       -- presale_operator_name_1..5, nối ", "
  la_lich_su boolean not null default true check (la_lich_su),
  nhap_dot text references public.nhap_dot (ma),
  tao_luc timestamptz not null default now()
);
create index hoa_don_dong_nguoi_lam_sh_the on public.hoa_don_dong_nguoi_lam_sh (the_sh_id);
create index hoa_don_dong_nguoi_lam_sh_dong on public.hoa_don_dong_nguoi_lam_sh (dong_id);
alter table public.hoa_don_dong_nguoi_lam_sh enable row level security;
create trigger hoa_don_dong_nguoi_lam_sh_chi_them before update or delete on public.hoa_don_dong_nguoi_lam_sh for each row execute function public.chi_them_dong();
comment on table public.hoa_don_dong_nguoi_lam_sh is 'Lịch sử SalonHero (chỉ đọc, chỉ thêm): tên người làm / tư vấn gốc của dòng dùng thẻ. Không báo cáo nào đọc bảng này.';
notify pgrst, 'reload schema';

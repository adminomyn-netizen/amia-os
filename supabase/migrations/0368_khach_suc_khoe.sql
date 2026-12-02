-- 0368 — HỒ SƠ SỨC KHỎE KHÁCH (đặc tả "AMIA OS CRM" chị Lâm 2/12/2026, bước 3: bốn mục sức khỏe lễ tân hỏi khi lập hồ sơ).
-- Bốn mục: tiền sử dị ứng, thuốc đang dùng, mang thai / cho con bú, từng điều trị da ở nơi khác. Mỗi khách một dòng; chưa có dòng = CHƯA KHAI.
-- Chỉ THÊM bảng mới, không đổi bảng cũ. Chưa chặn việc gì (chặn đặt lịch/tư vấn là cờ cấu hình, chờ chị bật). Mỗi lần sửa ghi vào nhat_ky_truy_cap ở ứng dụng.
create table if not exists public.khach_suc_khoe (
  khach_id uuid primary key references public.khach_hang (id) on delete cascade,
  di_ung text,                               -- null/rỗng = chưa hỏi; "Không" = đã hỏi, không dị ứng
  thuoc_dang_dung text,
  thai_ky text check (thai_ky is null or thai_ky in ('khong', 'mang_thai', 'cho_con_bu')),
  tung_dieu_tri text,                        -- đã từng điều trị da ở nơi khác (nơi nào, bao giờ); "Chưa" = đã hỏi, chưa từng
  khai_luc timestamptz not null default now(),
  khai_boi uuid references public.nhan_vien (id) on delete set null,
  sua_luc timestamptz not null default now(),
  sua_boi uuid references public.nhan_vien (id) on delete set null
);
comment on table public.khach_suc_khoe is 'Bốn mục sức khỏe bắt buộc hỏi khách trước khi tư vấn/làm dịch vụ (dị ứng, thuốc, thai kỳ, điều trị nơi khác). Dữ liệu nhạy cảm: chỉ đọc qua service-role ở ứng dụng, lọc theo quyền hoso.xem.';
alter table public.khach_suc_khoe enable row level security;

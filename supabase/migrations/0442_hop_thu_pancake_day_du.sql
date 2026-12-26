-- 0442 — Social Hub (26/12/2026, Sếp: "kéo lấy api và realtime của pancake sang"): Hộp thư nhận đủ dữ liệu Pancake. CHƯA CHẠY: chờ Sếp duyệt.
-- Chỉ THÊM cột (mặc định rỗng), không đụng dữ liệu cũ, không bảng mới, không trigger mới. Pancake vẫn CHỈ ĐỌC.
--   hop_thu_hoi_thoai: loai (tin riêng / bình luận bài viết), the_ngoai (thẻ Pancake: tên + màu), nguoi_phan_cong (người Pancake giao),
--                      bai_viet (đoạn đầu bài viết có bình luận), quang_cao_id (khách vào từ quảng cáo nào).
--   hop_thu_tin:       nguoi_gui_ngoai (tên nhân viên trả lời trên Pancake), tu_dong (tin trang KHÔNG có nhân viên = bot/kịch bản),
--                      tep (ảnh khách gửi: [{loai:'anh', url}] — URL CDN Facebook, không chứa token).
-- Sau khi chạy: máy đồng bộ (scripts/pancake/dong-bo-hop-thu.mjs, bản nhánh social-hub) tự nhận cột mới và ghi; trang Hộp thư tự hiện.
-- Tin cũ đã đồng bộ trước 0442 có tu_dong = false, nguoi_gui_ngoai = null (hiện "Trang"); chỉ tin mới mới tách được bot / người.
-- Chạy khô: tệp tự có begin/commit, chạy khô thì đổi "commit" cuối thành "rollback" (bài học 25/12).
begin;
set local lock_timeout = '4s';

alter table public.hop_thu_hoi_thoai
  add column if not exists loai text not null default 'tin_rieng' check (loai in ('tin_rieng', 'binh_luan')),
  add column if not exists the_ngoai jsonb not null default '[]'::jsonb check (jsonb_typeof(the_ngoai) = 'array'),
  add column if not exists nguoi_phan_cong text[] not null default '{}',
  add column if not exists bai_viet text check (bai_viet is null or char_length(bai_viet) <= 300),
  add column if not exists quang_cao_id text check (quang_cao_id is null or char_length(quang_cao_id) <= 60);
comment on column public.hop_thu_hoi_thoai.loai is 'tin_rieng = Messenger; binh_luan = bình luận bài viết fanpage (Pancake COMMENT)';
comment on column public.hop_thu_hoi_thoai.the_ngoai is 'Thẻ Pancake của hội thoại [{ten, mau}] — chỉ đọc từ Pancake, AMIA không gắn ngược';
comment on column public.hop_thu_hoi_thoai.nguoi_phan_cong is 'Tên người được Pancake phân công (chỉ đọc). Người tư vấn trong AMIA vẫn là owner của lead';

alter table public.hop_thu_tin
  add column if not exists nguoi_gui_ngoai text check (nguoi_gui_ngoai is null or char_length(nguoi_gui_ngoai) <= 120),
  add column if not exists tu_dong boolean not null default false,
  add column if not exists tep jsonb not null default '[]'::jsonb check (jsonb_typeof(tep) = 'array');
comment on column public.hop_thu_tin.tu_dong is 'true = tin trang gửi không có nhân viên (bot / kịch bản / tin chào tự động của Pancake)';

-- Lọc Hộp thư theo loại (nhỏ, một chỉ mục phụ).
create index if not exists hop_thu_hoi_thoai_loai_idx on public.hop_thu_hoi_thoai (loai, tin_cuoi_luc desc nulls last);

commit;

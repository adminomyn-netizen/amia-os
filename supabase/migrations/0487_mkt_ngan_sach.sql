-- 0487 — Quản trị Marketing P1: Ngân sách (đặc tả AMIA_Marketing_SRS mục 9).
-- Khoản ngân sách là SỐ KẾ HOẠCH của phòng Marketing: dự toán, cam kết, thực chi. KHÔNG tạo phiếu chi, KHÔNG ghi sổ quỹ / thanh toán / công nợ.
-- Thực chi lấy từ nguồn đã có (CHỈ ĐỌC): loại Ads = chi_phi_qc_ngay của chiến dịch trong tháng; loại Outsource = mkt_os_thanh_toan 'da_tra' của hợp đồng.
--   Chống cộng trùng ở DB: mỗi (chiến dịch, tháng) chỉ MỘT khoản Ads còn hiệu lực; mỗi hợp đồng outsource chỉ MỘT khoản còn hiệu lực.
-- Loại khác (KOC / PR / POSM / Event / Khác): phòng MKT ghi nhận đợt đã chi ở bảng mkt_ns_chi (chỉ thêm dòng; sai thì ghi dòng 'dao'). Chỉ là số theo dõi, không phải chứng từ kế toán.
-- Ngưỡng bắt buộc Sếp (vai Chủ) duyệt: dòng cài đặt có sẵn public.cau_hinh 'mkt.nguong_chu_duyet' = '0' (MẶC ĐỊNH 0 đ: mọi khoản có tiền Chủ duyệt),
--   chỉ THÊM nếu chưa có (on conflict do nothing), Chủ / quản trị phòng chỉnh ở /marketing/quan-tri/cai-dat. Chủ duyệt khoản do chính mình đề xuất: cờ tu_duyet + lịch sử ghi "tự duyệt".
-- Không đụng bảng cũ nào ngoài việc thêm MỘT dòng cài đặt (không alter / update / delete). Tệp KHÔNG có begin/commit riêng. Chưa chạy lên DB thật.
-- ĐẢO (theo thứ tự):
--   drop table if exists public.mkt_ns_chi, public.mkt_ns_lich_su, public.mkt_ns_khoan;
--   delete from public.cau_hinh where khoa = 'mkt.nguong_chu_duyet';
set local lock_timeout = '4s';

create table if not exists public.mkt_ns_khoan (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique check (char_length(ma) between 2 and 40),
  ten text not null check (char_length(btrim(ten)) between 1 and 200),
  thang date not null check (extract(day from thang) = 1),
  loai_chi text not null check (loai_chi in ('ads', 'koc', 'pr', 'posm', 'event', 'outsource', 'khac')),
  chien_dich_id uuid references public.chien_dich (id),
  doi_tac_id uuid references public.mkt_os_doi_tac (id),
  hop_dong_id uuid references public.mkt_os_hop_dong (id),
  du_toan bigint not null check (du_toan >= 0 and du_toan <= 100000000000),
  cam_ket bigint check (cam_ket is null or (cam_ket >= 0 and cam_ket <= 100000000000)),   -- số đã chốt với bên ngoài (booking / hợp đồng), chưa chắc đã trả
  tien_te text not null default 'VND' check (tien_te = 'VND'),
  ngay date,
  chung_tu text check (chung_tu is null or char_length(chung_tu) <= 500),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 1000),
  trang_thai text not null default 'nhap' check (trang_thai in ('nhap', 'da_gui', 'da_duyet', 'tu_choi', 'da_cam_ket', 'da_dong', 'huy')),
  de_xuat_boi uuid references public.nhan_vien (id),
  gui_luc timestamptz,
  duyet_boi uuid references public.nhan_vien (id),
  duyet_luc timestamptz,
  tu_duyet boolean not null default false,                          -- Chủ duyệt khoản chính mình đề xuất (ghi lịch sử)
  ly_do_cuoi text check (ly_do_cuoi is null or char_length(ly_do_cuoi) <= 500),
  tao_luc timestamptz not null default now(),
  sua_luc timestamptz not null default now(),
  check (loai_chi <> 'ads' or chien_dich_id is not null),
  check (loai_chi <> 'outsource' or hop_dong_id is not null),
  check (duyet_boi is null or de_xuat_boi is null or duyet_boi <> de_xuat_boi or tu_duyet)
);
create index if not exists mkt_ns_khoan_thang_idx on public.mkt_ns_khoan (thang, trang_thai);
create index if not exists mkt_ns_khoan_cd_idx on public.mkt_ns_khoan (chien_dich_id);
create unique index if not exists mkt_ns_khoan_ads_mot on public.mkt_ns_khoan (chien_dich_id, thang) where loai_chi = 'ads' and trang_thai not in ('tu_choi', 'huy');
create unique index if not exists mkt_ns_khoan_os_mot on public.mkt_ns_khoan (hop_dong_id) where loai_chi = 'outsource' and trang_thai not in ('tu_choi', 'huy');

-- Lịch sử đổi trạng thái / số: chỉ thêm dòng (ghi ở máy chủ cùng lúc đổi).
create table if not exists public.mkt_ns_lich_su (
  id bigint generated always as identity primary key,
  khoan_id uuid not null references public.mkt_ns_khoan (id) on delete restrict,
  tu_trang_thai text,
  den_trang_thai text,
  truoc jsonb,
  sau jsonb,
  ly_do text check (ly_do is null or char_length(ly_do) <= 500),
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index if not exists mkt_ns_lich_su_idx on public.mkt_ns_lich_su (khoan_id, luc);
drop trigger if exists mkt_ns_lich_su_chi_them on public.mkt_ns_lich_su;
create trigger mkt_ns_lich_su_chi_them before update or delete on public.mkt_ns_lich_su for each row execute function public.chi_them_dong();

-- Đợt đã chi (ghi nhận của phòng MKT) cho loại không có nguồn tự động. `ma` sinh sẵn ở biểu mẫu: bấm trùng không ghi hai lần.
create table if not exists public.mkt_ns_chi (
  id bigint generated always as identity primary key,
  ma text not null unique check (char_length(ma) between 8 and 60),
  khoan_id uuid not null references public.mkt_ns_khoan (id) on delete restrict,
  loai text not null default 'ghi' check (loai in ('ghi', 'dao')),
  dao_cua_id bigint unique references public.mkt_ns_chi (id) on delete restrict,
  so_tien bigint not null check (so_tien > 0 and so_tien <= 100000000000),
  ngay date not null,
  chung_tu text check (chung_tu is null or char_length(chung_tu) <= 500),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 500),
  nguoi_id uuid references public.nhan_vien (id),
  luc timestamptz not null default now(),
  check ((loai = 'dao') = (dao_cua_id is not null)),
  check (loai <> 'dao' or char_length(btrim(coalesce(ghi_chu, ''))) > 0)
);
create index if not exists mkt_ns_chi_khoan_idx on public.mkt_ns_chi (khoan_id);
drop trigger if exists mkt_ns_chi_chi_them on public.mkt_ns_chi;
create trigger mkt_ns_chi_chi_them before update or delete on public.mkt_ns_chi for each row execute function public.chi_them_dong();

-- Cài đặt ngưỡng (bảng cau_hinh có sẵn, chỉ thêm khi chưa có).
insert into public.cau_hinh (khoa, gia_tri, ghi_chu) values
  ('mkt.nguong_chu_duyet', '0', 'Quản trị Marketing: ngân sách / đề xuất có số tiền LỚN HƠN ngưỡng này (đ) thì chỉ Sếp duyệt. Mặc định 0 = mọi khoản có tiền Sếp duyệt.')
on conflict (khoa) do nothing;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

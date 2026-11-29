-- 0362 — MÔ TẢ CÔNG VIỆC (JD), CHECKLIST CÔNG VIỆC NGÀY THEO VAI, CHỈ SỐ GỌI DATA (chị Lâm 29/11/2026; phạm vi KINH DOANH, chi nhánh Vinh).
--  1. mo_ta_cong_viec: JD từng vai của từng chi nhánh (mỗi chi nhánh một bộ, sửa trên phần mềm). Dòng seed ghi rõ nguồn + trạng thái "dự thảo 2027".
--  2. checklist_mau: mục checklist ngày theo vai (giờ ghi trong tài liệu, hạn giờ để cảnh báo, bắt buộc, tần suất, nguồn đo tự động nếu phần mềm đo được).
--  3. checklist_tick: nhân viên tick mục thủ công, mỗi người × ngày × mục một dòng (có thời điểm tick). Mục tự đo không có dòng ở đây (tính từ phần mềm).
--  4. goi_nhap_tay: số gọi/liên lạc NGOÀI phần mềm nhập tay theo ngày (cộng thêm vào số ghi nhận trong phần mềm), mỗi người × ngày × chỉ số một dòng.
--  5. chi_so_goi: danh mục 18 chỉ số/quy tắc gọi data đã rà từ Drive (tham chiếu; chỉ tiêu mặc định chỉ khi tài liệu có số rõ, KHÔNG bịa số).
-- KHÔNG có chế tài phạt tiền (chưa chốt). Cần đạt chỉ số gọi dùng lại bảng muc_tieu_chi_so_nv (mã goi_cuoc, goi_lich, goi_cskh, goi_phut: SỐ MỖI NGÀY làm việc).
create table public.mo_ta_cong_viec (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  ma text not null check (ma ~ '^[a-z0-9_]{2,40}$'),
  chuc_danh text not null check (char_length(chuc_danh) between 2 and 200),
  muc_dich text check (muc_dich is null or char_length(muc_dich) <= 2000),
  nhiem_vu jsonb not null default '[]'::jsonb check (jsonb_typeof(nhiem_vu) = 'array'),
  quyen_han jsonb not null default '[]'::jsonb check (jsonb_typeof(quyen_han) = 'array'),
  kpi jsonb not null default '[]'::jsonb check (jsonb_typeof(kpi) = 'array'),
  bao_cao_cho text check (bao_cao_cho is null or char_length(bao_cao_cho) <= 500),
  nguon text check (nguon is null or char_length(nguon) <= 1000),
  trang_thai text not null default 'du_thao_2027' check (trang_thai in ('du_thao_2027', 'dang_ap_dung', 'chi_doi_chieu')),
  hoat_dong boolean not null default true,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  unique (chi_nhanh_id, ma)
);
comment on table public.mo_ta_cong_viec is 'JD từng vai của từng chi nhánh. trang_thai du_thao_2027 = dự thảo chờ duyệt (áp dụng từ 01/01/2027); chi_doi_chieu = bản cũ chỉ để đối chiếu, không hiện cho nhân viên.';

create table public.checklist_mau (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  vai text not null check (vai ~ '^[a-z0-9_]{2,40}$'),
  thu_tu int not null check (thu_tu >= 0),
  gio text not null default '' check (char_length(gio) <= 200),
  han_gio text check (han_gio is null or han_gio ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  noi_dung text not null check (char_length(noi_dung) between 2 and 1000),
  bat_buoc boolean not null default false,
  tan_suat text not null default 'hang_ngay' check (tan_suat in ('hang_ngay', 'thu_2', 'khi_co', 'dinh_ky')),
  tu_do_so_lieu boolean not null default false,
  do_bang text check (do_bang is null or do_bang in ('xac_nhan_lich', 'lich_ket_qua', 'goi_cuoc', 'goi_lich', 'bao_cao_ngay')),
  nguon text check (nguon is null or char_length(nguon) <= 1000),
  hoat_dong boolean not null default true,
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  unique (chi_nhanh_id, vai, thu_tu)
);
comment on column public.checklist_mau.tu_do_so_lieu is 'Tài liệu gốc ghi mục này đo được từ số liệu. Chỉ do_bang khác null mới thật sự tự đo trên phần mềm; còn lại nhân viên tick tay.';
comment on column public.checklist_mau.han_gio is 'Hạn giờ (HH:MM, giờ Việt Nam) để cảnh báo vàng/đỏ khi mục bắt buộc chưa xong. Chỉ ghi giờ tài liệu nêu rõ; mục khác là hạn mặc định của phần mềm (sửa ở trang quản lý).';

create table public.checklist_tick (
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  ngay date not null,
  muc_id uuid not null references public.checklist_mau (id) on delete cascade,
  luc_tick timestamptz not null default now(),
  primary key (nhan_vien_id, ngay, muc_id)
);
create index checklist_tick_ngay_idx on public.checklist_tick (ngay);
comment on table public.checklist_tick is 'Tick tay checklist ngày: người × ngày (giờ Việt Nam) × mục. Mục có do_bang không ghi ở đây.';

create table public.goi_nhap_tay (
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  ngay date not null,
  chi_so text not null check (chi_so in ('goi_cuoc', 'goi_lich', 'goi_cskh', 'goi_phut')),
  so_luong numeric(10, 1) not null check (so_luong >= 0),
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 300),
  nhap_boi uuid not null references public.nhan_vien (id),
  nhap_luc timestamptz not null default now(),
  primary key (nhan_vien_id, ngay, chi_so)
);
comment on table public.goi_nhap_tay is 'Số gọi/liên lạc NGOÀI phần mềm, nhập tay theo ngày; cộng thêm vào số phần mềm đã ghi (cham_soc_cuoc_goi, lead_lien_he, lich_hen). Ghi rõ "nhập tay" ở mọi nơi hiển thị.';

create table public.chi_so_goi (
  ma text primary key check (ma ~ '^CG[0-9]{2}$'),
  thu_tu int not null,
  ten text not null,
  dinh_nghia text,
  ap_dung text,
  chi_tieu_mac_dinh text,
  nguon text,
  chi_so_phan_mem text check (chi_so_phan_mem is null or chi_so_phan_mem in ('goi_cuoc', 'goi_lich', 'goi_cskh', 'goi_phut')),
  sua_luc timestamptz not null default now()
);
comment on table public.chi_so_goi is 'Danh mục chỉ số/quy tắc gọi data rà từ Drive (tham chiếu). chi_so_phan_mem = chỉ số đã nối với phần mềm (muc_tieu_chi_so_nv); null = quy tắc/tỉ lệ chưa đo tự động.';

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

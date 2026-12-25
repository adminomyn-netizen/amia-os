-- 0431 — Kế toán đợt 1 (thiết kế mục 0.2, 0.3, 12): một bảng canh_bao cho mọi báo động + các số tạm sửa được ở Cài đặt.
-- Đợt này báo động CHỈ hiện trên phần mềm: không ghi gì vào tin_nhan_hang_doi / Zalo.
set lock_timeout = '4s';

create table public.canh_bao (
  id bigint generated always as identity primary key,
  mang text not null check (mang in ('kho','cong_no_thu','cong_no_tra','quy','doi_chieu','thue','noi_bo')),
  loai text not null,
  muc_do text not null check (muc_do in ('do','vang','xanh')),
  chi_nhanh_id uuid references public.chi_nhanh (id),
  doi_tuong_bang text,
  doi_tuong_id text,
  khoa_trung text not null,
  noi_dung text not null,
  so_lieu jsonb,
  trang_thai text not null default 'mo' check (trang_thai in ('mo','da_xu_ly','bo_qua')),
  phat_hien_luc timestamptz not null default now(),
  lan_bao int not null default 1,
  bao_lan_cuoi timestamptz,
  xu_ly_boi uuid references public.nhan_vien (id),
  xu_ly_luc timestamptz,
  ly_do_xu_ly text,
  -- Đóng phải có lý do ≥ 10 ký tự; riêng 'tu_het' chỉ dành cho hệ thống tự đóng (không có người xử lý).
  constraint canh_bao_dong_co_ly_do check (
    trang_thai = 'mo'
    or (trang_thai = 'da_xu_ly' and xu_ly_boi is null and coalesce(ly_do_xu_ly, '') = 'tu_het')
    or coalesce(length(btrim(ly_do_xu_ly)), 0) >= 10)
);
create unique index canh_bao_khoa_mo_uq on public.canh_bao (khoa_trung) where trang_thai = 'mo';
create index canh_bao_mo_idx on public.canh_bao (trang_thai, muc_do, chi_nhanh_id);
create index canh_bao_khoa_idx on public.canh_bao (khoa_trung, xu_ly_luc desc);

-- Người đóng cảnh báo. Ai được bỏ qua (Chủ / Kế toán trưởng) kiểm ở máy chủ ứng dụng (vai trò theo chi nhánh).
create or replace function public.dong_canh_bao(p_id bigint, p_nguoi uuid, p_trang_thai text, p_ly_do text) returns void language plpgsql as $$
begin
  if p_nguoi is null then raise exception 'Thiếu người xử lý.' using errcode = 'P0001'; end if;
  if p_trang_thai not in ('da_xu_ly','bo_qua') then raise exception 'Trạng thái đóng không hợp lệ.' using errcode = 'P0001'; end if;
  if coalesce(length(btrim(p_ly_do)), 0) < 10 then raise exception 'Ghi lý do ít nhất 10 ký tự.' using errcode = 'P0001'; end if;
  update public.canh_bao set trang_thai = p_trang_thai, xu_ly_boi = p_nguoi, xu_ly_luc = now(), ly_do_xu_ly = btrim(p_ly_do) where id = p_id and trang_thai = 'mo';
  if not found then raise exception 'Cảnh báo này đã được đóng.' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.dong_canh_bao(bigint, uuid, text, text) from public, anon, authenticated;
grant execute on function public.dong_canh_bao(bigint, uuid, text, text) to service_role;

insert into public.cau_hinh (khoa, gia_tri, ghi_chu) values
  ('canh_bao.chi_han_muc_ktt', '5000000', 'Kế toán trưởng tự duyệt chi tới mức này, trên đó Chủ duyệt (số tạm, chưa nối vào luồng chi).'),
  ('canh_bao.kiem_ke_pct', '2', 'Chênh kiểm kê quá % này thì báo đỏ (số tạm).'),
  ('canh_bao.kiem_ke_tien', '500000', 'Chênh kiểm kê có giá trị quá số tiền này thì báo đỏ (số tạm).'),
  ('canh_bao.tran_tien_mat', '10000000', 'Trần tiền mặt tại quầy (số tạm, chưa nối vào luồng quỹ).'),
  ('ke_toan.ke_toan_truong', '', 'id nhân viên là Kế toán trưởng (trống = chưa gán).'),
  ('canh_bao.gui_zalo', '0', 'Gửi cảnh báo qua Zalo: đang TẮT, chưa có đường gửi.')
on conflict (khoa) do nothing;

-- Mã chuông mới "canhbao": số cảnh báo ĐỎ đang mở.
alter table public.thong_bao_trang_thai drop constraint if exists thong_bao_trang_thai_ma_check;
alter table public.thong_bao_trang_thai add constraint thong_bao_trang_thai_ma_check
  check (ma in ('lich', 'phieu', 'the', 'no', 'kho', 'han', 'chuyen', 'xuatkhan', 'hdv', 'vb', 'hdld', 'ccvao', 'ccra', 'ccquen', 'luong', 'ccnguoi', 'cckhoa', 'ccnghi', 'klduyet', 'klhan', 'tomtat_tuan', 'tomtat_thang', 'tomtat_nam', 'tonam', 'tdyc', 'tduv', 'tdtin', 'knai', 'bchung', 'lead', 'leadnhac', 'buoicho', 'lichonl', 'phieu-buoi', 'buoidl', 'buoithieu', 'goiy',
                'qdno', 'qdtra', 'qdgia', 'qdsk', 'coc', 'cocqua', 'coclich', 'bluu', 'qdmuon', 'leadsla', 'canhbao'));

reset lock_timeout;
select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

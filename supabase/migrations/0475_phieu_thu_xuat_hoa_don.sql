-- 0475 — Phiếu thu cần xuất hoá đơn VAT (Kế toán, 29/12/2026, bước 1).
-- Mỗi ngày Kế toán xem các phiếu thu (thanh_toan loai = 'thu', tiền vào) vào tài khoản Techcombank / Vietcombank và đánh dấu "Đã xuất" kèm số hoá đơn.
-- Trạng thái lưu RIÊNG ở bảng này: thanh_toan chỉ thêm dòng, không sửa. Mỗi phiếu thu tối đa một bản ghi.
-- Chỉ THÊM bảng mới, không đổi bảng cũ.
create table public.phieu_thu_xuat_hoa_don (
  thanh_toan_id uuid primary key references public.thanh_toan (id) on delete restrict,
  so_hoa_don text not null check (char_length(btrim(so_hoa_don)) between 1 and 30),
  ky_hieu text check (ky_hieu is null or char_length(ky_hieu) between 1 and 20),
  ngay_xuat date not null,
  ghi_chu text check (ghi_chu is null or char_length(ghi_chu) <= 300),
  nguoi_id uuid references public.nhan_vien (id) on delete set null,
  luc timestamptz not null default now()
);

create index phieu_thu_xuat_hoa_don_ngay_xuat on public.phieu_thu_xuat_hoa_don (ngay_xuat);

comment on table public.phieu_thu_xuat_hoa_don is 'Phiếu thu (TCB/VCB) đã xuất hoá đơn VAT: số hoá đơn, ai đánh dấu, lúc nào. Không sửa thanh_toan.';

select public.khoa_tat_ca_bang();

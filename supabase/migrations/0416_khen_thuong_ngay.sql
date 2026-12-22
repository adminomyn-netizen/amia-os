-- 0416 — Khen thưởng bán hàng hằng ngày: mục tiêu từng ngày (sửa tay), thành tích đạt 100% trong ngày, lời chúc mừng.
-- Mục tiêu THÁNG từng người dùng lại muc_tieu_doanh_so (0355). Ngày không sửa tay được chia tự động ở mã (khen-thuong-tinh.ts).
create table public.muc_tieu_ngay (
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  ngay date not null,
  muc_tieu numeric(15, 0) not null check (muc_tieu >= 0),   -- 0 = ngày nghỉ
  sua_boi uuid references public.nhan_vien (id),
  sua_luc timestamptz not null default now(),
  primary key (chi_nhanh_id, nhan_vien_id, ngay)
);
comment on table public.muc_tieu_ngay is 'Mục tiêu doanh số MỘT ngày do quản lý sửa tay (đè lên phần chia tự động từ mục tiêu tháng). 0 = ngày nghỉ.';

create table public.thanh_tich_ngay (
  id uuid primary key default gen_random_uuid(),
  ngay date not null,
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  chi_nhanh_id uuid references public.chi_nhanh (id) on delete set null,
  thuc numeric(15, 0) not null,                -- doanh số lúc ghi nhận (in trên thẻ)
  muc_tieu numeric(15, 0) not null check (muc_tieu > 0),
  thuc_cuoi numeric(15, 0) not null,           -- doanh số mới nhất của ngày (huỷ hoá đơn / trả tiền thì tụt)
  thu_tu int not null,                         -- người thứ mấy đạt trong ngày (toàn công ty)
  chuoi int not null default 1,                -- số ngày làm việc liên tiếp đạt
  dat_luc timestamptz not null default now(),
  unique (ngay, nhan_vien_id)
);
comment on table public.thanh_tich_ngay is 'Mỗi người mỗi ngày tối đa một dòng khi đạt từ 100% mục tiêu ngày.';

create table public.chuc_mung (
  thanh_tich_id uuid not null references public.thanh_tich_ngay (id) on delete cascade,
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  luc timestamptz not null default now(),
  primary key (thanh_tich_id, nhan_vien_id)
);

-- Ghi thành tích: khoá theo ngày để "người thứ N" không trùng khi nhiều máy cùng kiểm. Đã có thì chỉ cập nhật doanh số mới nhất.
create or replace function public.kt_ghi_thanh_tich(p_ngay date, p_nv uuid, p_cn uuid, p_thuc numeric, p_muc_tieu numeric, p_chuoi int) returns boolean
language plpgsql set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('thanh_tich_ngay:' || p_ngay::text));
  if exists (select 1 from public.thanh_tich_ngay where ngay = p_ngay and nhan_vien_id = p_nv) then
    update public.thanh_tich_ngay set thuc_cuoi = p_thuc where ngay = p_ngay and nhan_vien_id = p_nv and thuc_cuoi is distinct from round(p_thuc);
    return false;
  end if;
  if p_muc_tieu is null or p_muc_tieu <= 0 or p_thuc < p_muc_tieu then return false; end if;
  insert into public.thanh_tich_ngay (ngay, nhan_vien_id, chi_nhanh_id, thuc, muc_tieu, thuc_cuoi, thu_tu, chuoi, dat_luc)
  values (p_ngay, p_nv, p_cn, p_thuc, p_muc_tieu, p_thuc,
          (select coalesce(max(thu_tu), 0) + 1 from public.thanh_tich_ngay where ngay = p_ngay), greatest(p_chuoi, 1),
          -- Ghi bù ngày trước thì giờ đạt không được nhảy sang hôm sau.
          least(now(), ((p_ngay + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh') - interval '1 second'));
  return true;
end $$;
revoke all on function public.kt_ghi_thanh_tich(date, uuid, uuid, numeric, numeric, int) from public, anon, authenticated;

-- Có người mới đạt thì phát tín hiệu rỗng trên kênh 'canh-bao' (hàm sẵn có 0021) để máy đang mở hỏi lại ngay.
create trigger bao_thanh_tich_moi after insert on public.thanh_tich_ngay for each statement execute function public.bao_canh_bao_doi();

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

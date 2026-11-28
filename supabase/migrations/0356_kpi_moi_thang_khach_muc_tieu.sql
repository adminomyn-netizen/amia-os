-- 0356 — KPI mọi tháng theo mẫu file Lark của chị Thuý (Giám đốc chi nhánh Vinh):
--  A. số ngày làm việc do chị đặt (cột so_ngay_lam, chỉ dùng ở dòng cả chi nhánh); KHÔNG trừ bảng ngay_le (đó là ngày nghỉ của nhân sự, spa vẫn mở)
--  C. số liệu thật tháng 10/2026 (chị Thuý giao 1/10) và tháng 11/2026 (tạm theo T10, chờ chị xác nhận). Chỉ 8 người có chỉ tiêu: bác sĩ và Giám đốc chi nhánh không phải người chốt
--     nên doanh số theo luật hoa hồng của họ ~0 → không seed (chỉ tiêu 410/500/450tr của Thuý, Huyền, Bình An nằm trong 3 tỷ cả chi nhánh nhưng không có dòng người).
--  E. khách mục tiêu hằng ngày (tab "Khách hàng mục tiêu"): mỗi nhân viên ghi khách tiềm năng trong ngày; kết quả chốt tự tính từ hoá đơn.
alter table public.muc_tieu_doanh_so add column so_ngay_lam smallint check (so_ngay_lam between 1 and 31);
comment on column public.muc_tieu_doanh_so.so_ngay_lam is 'Số ngày làm việc của tháng do Giám đốc chi nhánh đặt (chỉ ở dòng cả chi nhánh, nhan_vien_id null). Trống = số ngày lịch của tháng.';
comment on table public.muc_tieu_doanh_so is 'Mục tiêu doanh số tháng. Số ngày làm việc = so_ngay_lam của dòng chi nhánh, trống thì cả tháng (KHÔNG trừ ngay_le); mục tiêu ngày = mục tiêu tháng / số ngày làm việc.';

do $$
declare
  cn constant uuid := '65636a91-511f-449c-a57a-1c53382bd8f4';
  nguoi constant text[][] := array[
    ['Nguyễn Hoài Thương', '1000000000'], ['Lê Thị Bích', '250000000'], ['Chu Thị Hương Ly', '80000000'], ['Trần Thị Huế', '50000000'],
    ['Nguyễn Thị Thư', '80000000'], ['Nguyễn Thị Thùy Dung', '80000000'], ['Đinh Thị Hôngg Mây', '50000000'], ['Nguyễn Thị Mơ', '50000000']];
  t int; i int; nv uuid; dem int;
begin
  if not exists (select 1 from public.chi_nhanh where id = cn) then return; end if;   -- CSDL trống (bài test chạy lại toàn bộ migration): không có số liệu thật để nạp
  for t in 10..11 loop
    insert into public.muc_tieu_doanh_so (chi_nhanh_id, nam, thang, nhan_vien_id, muc_tieu, so_ngay_lam, ghi_chu)
    values (cn, 2026, t, null, 3000000000, case when t = 10 then 26 end,
            case when t = 10 then 'Chị Thuý giao 1/10' else 'Tạm lấy theo chỉ tiêu T10, chờ chị Thuý xác nhận tháng 11' end);
    for i in 1..array_length(nguoi, 1) loop
      select id into nv from public.nhan_vien where chi_nhanh_id = cn and ho_ten = nguoi[i][1];
      if nv is null then raise exception 'Không thấy nhân viên %', nguoi[i][1]; end if;
      insert into public.muc_tieu_doanh_so (chi_nhanh_id, nam, thang, nhan_vien_id, muc_tieu, ghi_chu)
      values (cn, 2026, t, nv, nguoi[i][2]::numeric, case when t = 10 then 'Chị Thuý giao 1/10' else 'Tạm lấy theo chỉ tiêu T10, chờ chị Thuý xác nhận tháng 11' end);
    end loop;
    select count(*) into dem from public.muc_tieu_doanh_so where chi_nhanh_id = cn and nam = 2026 and thang = t;
    if dem <> 9 then raise exception 'Tháng % phải có 9 dòng, đang có %', t, dem; end if;
  end loop;
end $$;

create table public.khach_muc_tieu_ngay (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  ngay date not null,
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  khach_id uuid references public.khach_hang (id) on delete set null,
  ten_khach text not null,
  sdt text,
  goi_ban text,
  doanh_thu_muc_tieu numeric(15, 0) not null default 0 check (doanh_thu_muc_tieu >= 0),
  ghi_chu text,
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now()
);
create index khach_muc_tieu_ngay_cn_ngay_idx on public.khach_muc_tieu_ngay (chi_nhanh_id, ngay);
comment on table public.khach_muc_tieu_ngay is 'Khách tiềm năng mỗi nhân viên ghi cho từng ngày (mẫu tab "Khách hàng mục tiêu" của chị Thuý). Kết quả chốt không lưu: tự tính từ hoá đơn của khách (khach_id) từ ngày lập đến hết tháng.';
select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

-- 0443: XIN ĐIỀU CHỈNH THẺ (kế toán 26/12/2026). Thu ngân / tuyến đầu không có quyền the.dieuchinh nên không tự gia hạn, khoá, mở khoá, thu hồi thẻ:
-- họ gửi YÊU CẦU (bắt buộc lý do), người có the.dieuchinh (kế toán hoặc quản lý) duyệt ở Trung tâm phê duyệt. Duyệt là hệ thống làm ĐÚNG việc đó
-- bằng chính cơ chế đang có: gia hạn = sua_the (0203), thu hồi = thu_hoi_the (0202), khoá / mở khoá = đổi trạng thái + 1 dòng sổ cái (như doiTrangThaiThe, 0188).
-- Chỉ THÊM: 1 bảng mới + 1 hàm mới. Không sửa bảng hay hàm cũ; the_so_cai chỉ thêm dòng (qua các hàm có sẵn).
-- Một thẻ chỉ có tối đa 1 yêu cầu đang chờ (chỉ mục duy nhất có điều kiện).

create table if not exists public.the_yeu_cau_dieu_chinh (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique default ('YCT' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 5))),
  the_id uuid not null references public.the_khach(id) on delete cascade,
  chi_nhanh_id uuid not null references public.chi_nhanh(id),
  loai text not null check (loai in ('gia_han', 'khoa', 'mo_khoa', 'thu_hoi')),
  han_cu date,                 -- hạn thẻ lúc xin (để người duyệt thấy cũ → mới)
  han_moi date,                -- chỉ dùng cho gia_han
  ly_do text not null check (length(trim(ly_do)) between 3 and 500),
  trang_thai text not null default 'cho_duyet' check (trang_thai in ('cho_duyet', 'da_duyet', 'tu_choi', 'huy')),
  nguoi_xin_id uuid not null references public.nhan_vien(id),
  xin_luc timestamptz not null default now(),
  nguoi_duyet_id uuid references public.nhan_vien(id),   -- người duyệt / từ chối / huỷ
  duyet_luc timestamptz,
  ly_do_tu_choi text check (ly_do_tu_choi is null or length(ly_do_tu_choi) <= 500),
  check (loai <> 'gia_han' or han_moi is not null),
  check (trang_thai <> 'tu_choi' or length(trim(coalesce(ly_do_tu_choi, ''))) >= 3),
  check (trang_thai = 'cho_duyet' or duyet_luc is not null)
);
create unique index if not exists the_yeu_cau_dieu_chinh_mot_cho on public.the_yeu_cau_dieu_chinh (the_id) where trang_thai = 'cho_duyet';
create index if not exists the_yeu_cau_dieu_chinh_tt on public.the_yeu_cau_dieu_chinh (chi_nhanh_id, trang_thai, xin_luc desc);
create index if not exists the_yeu_cau_dieu_chinh_nguoi on public.the_yeu_cau_dieu_chinh (nguoi_xin_id, xin_luc desc);
alter table public.the_yeu_cau_dieu_chinh enable row level security;

-- Duyệt: khoá dòng yêu cầu (chống bấm 2 lần / 2 người cùng duyệt), làm việc trên thẻ, rồi chốt yêu cầu — tất cả trong MỘT giao dịch:
-- việc trên thẻ lỗi (thẻ đã thu hồi, hạn trước ngày cấp…) thì yêu cầu vẫn ở "chờ duyệt", không có gì bị ghi nửa chừng.
-- Kiểm quyền the.dieuchinh + chi nhánh ở máy chủ ứng dụng (như mọi hàm thẻ khác); hàm chỉ chạy bằng service_role.
create or replace function public.duyet_yeu_cau_dieu_chinh_the(p_yc uuid, p_nguoi uuid) returns void
language plpgsql set search_path = public, pg_temp as $$
declare y public.the_yeu_cau_dieu_chinh; t public.the_khach; v_ten text; v_ghi text;
begin
  select * into y from public.the_yeu_cau_dieu_chinh where id = p_yc for update;
  if not found then raise exception 'Không tìm thấy yêu cầu' using errcode = 'P0001'; end if;
  if y.trang_thai <> 'cho_duyet' then raise exception 'Yêu cầu này đã được xử lý rồi' using errcode = 'P0001'; end if;
  select ho_ten into v_ten from public.nhan_vien where id = y.nguoi_xin_id;
  v_ghi := left(format('%s · Theo yêu cầu %s của %s', trim(y.ly_do), y.ma, coalesce(v_ten, 'nhân viên')), 500);

  if y.loai = 'gia_han' then
    perform public.sua_the(p_the => y.the_id, p_nguoi => p_nguoi, p_doi_han => true, p_han => y.han_moi, p_ly_do => v_ghi);
  elsif y.loai = 'thu_hoi' then
    perform public.thu_hoi_the(y.the_id, v_ghi, p_nguoi);
  else
    select * into t from public.the_khach where id = y.the_id for update;
    if not found then raise exception 'Không tìm thấy thẻ' using errcode = 'P0001'; end if;
    if t.trang_thai = 'thu_hoi' then raise exception 'Thẻ đã thu hồi, không khoá hay mở khoá được' using errcode = 'P0001'; end if;
    if y.loai = 'khoa' and t.trang_thai = 'khoa' then raise exception 'Thẻ đang khoá rồi' using errcode = 'P0001'; end if;
    if y.loai = 'mo_khoa' and t.trang_thai = 'hoat_dong' then raise exception 'Thẻ đang dùng được, không cần mở khoá' using errcode = 'P0001'; end if;
    -- Thẻ đang bảo lưu (0372): mở khoá phải qua "Kết thúc bảo lưu" để đóng dòng bảo lưu, không mở ở đây.
    if y.loai = 'mo_khoa' and exists (select 1 from public.the_bao_luu b where b.the_id = y.the_id and b.ket_thuc_luc is null) then
      raise exception 'Thẻ đang bảo lưu: mở bằng nút "Kết thúc bảo lưu" trên thẻ' using errcode = 'P0001'; end if;
    update public.the_khach set trang_thai = case when y.loai = 'khoa' then 'khoa' else 'hoat_dong' end where id = y.the_id;
    insert into public.the_so_cai (the_id, loai, so_buoi, so_tien, nguoi_id, ghi_chu) values (y.the_id, y.loai, 0, 0, p_nguoi, v_ghi);
  end if;

  update public.the_yeu_cau_dieu_chinh set trang_thai = 'da_duyet', nguoi_duyet_id = p_nguoi, duyet_luc = now() where id = p_yc;
end $$;
revoke all on function public.duyet_yeu_cau_dieu_chinh_the(uuid, uuid) from public, anon, authenticated;
grant execute on function public.duyet_yeu_cau_dieu_chinh_the(uuid, uuid) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

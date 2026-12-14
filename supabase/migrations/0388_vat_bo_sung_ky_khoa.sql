-- 0388 — VAT cho hoá đơn thuộc tháng đã khoá sổ: giữ nguyên tháng đã khoá, phần chênh ghi vào kỳ hiện tại.
-- 1) Sổ VAT bổ sung (chỉ ghi thêm). KHÔNG đổi tiền hoá đơn, công nợ, sổ thu tiền, sổ quỹ.
-- 2) Chặn ghi / sửa / gỡ số hoá đơn VAT của hoá đơn tháng đã khoá (hddt_huy + trigger trên hoa_don).
-- Áp migration này không ghi dòng dữ liệu nào.
begin;

create table public.hoa_don_vat_bo_sung (
  id uuid primary key default gen_random_uuid(),
  hoa_don_id uuid not null references public.hoa_don (id),
  chi_nhanh_id uuid not null references public.chi_nhanh (id),
  ngay date not null,                              -- ngày ghi (giờ VN) = kỳ kê khai phần chênh
  chenh bigint not null check (chenh <> 0),        -- dương: kê thêm; âm: kê giảm
  so_chung_tu text,
  ky_hieu text,
  ly_do text not null check (trim(ly_do) <> ''),
  nguoi_id uuid not null references public.nhan_vien (id),
  tao_luc timestamptz not null default now()
);
create index hoa_don_vat_bo_sung_ngay_idx on public.hoa_don_vat_bo_sung (ngay);
create index hoa_don_vat_bo_sung_hd_idx on public.hoa_don_vat_bo_sung (hoa_don_id);

-- Kỳ của ngày ghi đã khoá thì không ghi thêm được (cùng hàm với sổ quỹ, sổ thu tiền).
create trigger hoa_don_vat_bo_sung_chan_ky before insert on public.hoa_don_vat_bo_sung
  for each row execute function public.chan_ky_da_khoa();

create function public.chan_sua_vat_bo_sung() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'Dòng VAT bổ sung chỉ ghi thêm, không sửa hay xoá. Ghi nhầm thì ghi thêm một dòng ngược lại.' using errcode = 'P0001';
end $$;
create trigger hoa_don_vat_bo_sung_chi_ghi_them before update or delete on public.hoa_don_vat_bo_sung
  for each row execute function public.chan_sua_vat_bo_sung();

create function public.ghi_vat_bo_sung(p_hoa_don uuid, p_chenh bigint, p_so_ct text, p_ky_hieu text, p_ly_do text, p_nguoi uuid, p_cn uuid)
returns uuid language plpgsql set search_path = public, pg_temp as $$
declare h public.hoa_don; v_id uuid; v_ngay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if coalesce(p_chenh, 0) = 0 then raise exception 'Nhập số tiền VAT chênh lớn hơn 0.' using errcode = 'P0001'; end if;
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Ghi VAT bổ sung phải ghi lý do.' using errcode = 'P0001'; end if;
  select * into h from public.hoa_don x where x.id = p_hoa_don for update;
  if not found or (p_cn is not null and h.chi_nhanh_id is distinct from p_cn) then raise exception 'Không tìm thấy hoá đơn.' using errcode = 'P0001'; end if;
  if h.trang_thai <> 'hoan_thanh' then raise exception 'Chỉ ghi VAT bổ sung cho hoá đơn đã hoàn thành.' using errcode = 'P0001'; end if;
  if h.la_so_du_dau then raise exception 'Hoá đơn % là số dư nợ đầu kỳ, không ghi VAT.', h.ma using errcode = 'P0001'; end if;
  if not exists (select 1 from public.ky_ke_toan k where k.thang = to_char(h.ngay_hd, 'YYYY-MM') and k.trang_thai = 'da_khoa') then
    raise exception 'Tháng %/% chưa khoá sổ: ghi thẳng ở mục Hoá đơn VAT, không ghi VAT bổ sung.', to_char(h.ngay_hd, 'MM'), to_char(h.ngay_hd, 'YYYY') using errcode = 'P0001';
  end if;
  insert into public.hoa_don_vat_bo_sung (hoa_don_id, chi_nhanh_id, ngay, chenh, so_chung_tu, ky_hieu, ly_do, nguoi_id)
  values (h.id, h.chi_nhanh_id, v_ngay, p_chenh, nullif(trim(p_so_ct), ''), nullif(trim(p_ky_hieu), ''), trim(p_ly_do), p_nguoi)
  returning id into v_id;
  insert into public.nhat_ky_truy_cap (nguoi_id, hanh_dong, doi_tuong, doi_tuong_id, chi_tiet)
  values (p_nguoi, 'ghi_vat_bo_sung', 'hoa_don', h.id, jsonb_build_object('chenh', p_chenh, 'so_chung_tu', nullif(trim(p_so_ct), ''), 'ly_do', trim(p_ly_do), 'vat_bo_sung_id', v_id));
  return v_id;
end $$;

-- Lưới đỡ cho mọi đường ghi số hoá đơn VAT: tháng của hoá đơn đã khoá thì không đổi được.
create function public.chan_sua_hddt_ky_khoa() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if exists (select 1 from public.ky_ke_toan k where k.thang = to_char(old.ngay_hd, 'YYYY-MM') and k.trang_thai = 'da_khoa') then
    raise exception 'Tháng %/% đã khoá sổ, không ghi, sửa hay gỡ số hoá đơn VAT của hoá đơn % được.', to_char(old.ngay_hd, 'MM'), to_char(old.ngay_hd, 'YYYY'), old.ma using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger hoa_don_chan_hddt_ky_khoa before update of vat_hd_so, vat_hd_ky_hieu, vat_hd_mau_so, vat_hd_ngay, vat_hd_luc, vat_hd_nguoi_id on public.hoa_don
  for each row when (
    old.vat_hd_so is distinct from new.vat_hd_so or old.vat_hd_ky_hieu is distinct from new.vat_hd_ky_hieu or old.vat_hd_mau_so is distinct from new.vat_hd_mau_so
    or old.vat_hd_ngay is distinct from new.vat_hd_ngay or old.vat_hd_luc is distinct from new.vat_hd_luc or old.vat_hd_nguoi_id is distinct from new.vat_hd_nguoi_id)
  execute function public.chan_sua_hddt_ky_khoa();

-- hddt_huy: thân lấy NGUYÊN từ 0291 (đã so với DB thật), chỉ thêm kiểm khoá sổ theo ngay_hd của hoá đơn bán.
create or replace function public.hddt_huy(p_id uuid, p_nguoi uuid, p_cn uuid, p_ly_do text)
returns void language plpgsql set search_path = public, pg_temp as $$
declare g public.hoa_don_gtgt; v_ngay date;
begin
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Huỷ hoá đơn GTGT phải ghi lý do.' using errcode = 'P0001'; end if;
  select * into g from public.hoa_don_gtgt x where x.id = p_id for update;
  if not found or (p_cn is not null and g.chi_nhanh_id is distinct from p_cn) then raise exception 'Không tìm thấy hoá đơn GTGT.' using errcode = 'P0001'; end if;
  if g.trang_thai <> 'da_xuat' then raise exception 'Hoá đơn GTGT này đã huỷ trước đó.' using errcode = 'P0001'; end if;
  select x.ngay_hd into v_ngay from public.hoa_don x where x.id = g.hoa_don_id;
  if exists (select 1 from public.ky_ke_toan k where k.thang = to_char(v_ngay, 'YYYY-MM') and k.trang_thai = 'da_khoa') then
    raise exception 'Tháng %/% đã khoá sổ, không huỷ hoá đơn GTGT được. Chênh VAT thì ghi ở VAT bổ sung.', to_char(v_ngay, 'MM'), to_char(v_ngay, 'YYYY') using errcode = 'P0001';
  end if;
  update public.hoa_don_gtgt x set trang_thai = 'da_huy', huy_boi = p_nguoi, huy_luc = now(), ly_do_huy = trim(p_ly_do) where x.id = g.id;
  if g.hoa_don_id is not null then
    update public.hoa_don x set vat_hd_so = null, vat_hd_ky_hieu = null, vat_hd_mau_so = null, vat_hd_ngay = null, vat_hd_luc = null, vat_hd_nguoi_id = null, vat_hd_tra_cuu = null
     where x.id = g.hoa_don_id and x.vat_hd_so = g.so::text and x.vat_hd_ky_hieu = g.ky_hieu;
  end if;
  insert into public.nhat_ky_truy_cap (nguoi_id, hanh_dong, doi_tuong, doi_tuong_id, chi_tiet)
  values (p_nguoi, 'huy_hd_gtgt', 'hoa_don', g.hoa_don_id, jsonb_build_object('so', g.so, 'ky_hieu', g.ky_hieu, 'ly_do', trim(p_ly_do), 'gtgt_id', g.id));
end $$;

revoke all on function public.ghi_vat_bo_sung(uuid, bigint, text, text, text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.hddt_huy(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.ghi_vat_bo_sung(uuid, bigint, text, text, text, uuid, uuid) to service_role;
grant execute on function public.hddt_huy(uuid, uuid, uuid, text) to service_role;

select public.khoa_tat_ca_bang();
commit;
notify pgrst, 'reload schema';

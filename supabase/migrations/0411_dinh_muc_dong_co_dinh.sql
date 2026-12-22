-- 0411 — DÒNG ĐỊNH MỨC "CỐ ĐỊNH" (22/12/2026, kế toán trưởng): chuyên viên trị liệu được sửa số vật tư trên phiếu theo buổi,
-- NHƯNG dòng sinh từ định mức có cờ cố định thì KHÔNG sửa số / bỏ dòng được (chặn ở đây và ở giao diện).
-- dinh_muc.co_dinh mặc định false (mọi định mức hiện có giữ như cũ, sửa ở màn Định mức). Khi ra phiếu, cờ được chép sang phieu_cap_dong.co_dinh
-- (đổi định mức sau đó không đổi phiếu đã ra). Chỉ THÊM cột + chặn trong sua/xoa dòng; thân hàm còn lại y như 0310/0410.
begin;
set local lock_timeout = '4s';

alter table public.dinh_muc add column if not exists co_dinh boolean not null default false;
comment on column public.dinh_muc.co_dinh is 'Dòng cố định: phiếu vật tư theo buổi ra từ định mức này không cho sửa số / bỏ dòng (0411).';
alter table public.phieu_cap_dong add column if not exists co_dinh boolean not null default false;
comment on column public.phieu_cap_dong.co_dinh is 'Chép từ dinh_muc.co_dinh lúc ra phiếu theo buổi: không sửa / bỏ được (0411).';

-- Ra phiếu: y như 0310, thêm chép cờ co_dinh.
create or replace function public.tao_phieu_theo_buoi(p_buoi uuid, p_nguoi uuid) returns uuid language plpgsql as $$
declare b public.buoi_thuc_hien; v_id uuid; v_ma text; v_ymd text;
begin
  select * into b from public.buoi_thuc_hien where id = p_buoi for update;
  if not found then raise exception 'Không có buổi này' using errcode = 'P0001'; end if;
  if b.trang_thai <> 'da_lam' then raise exception 'Buổi đã huỷ, không ra phiếu vật tư' using errcode = 'P0001'; end if;
  select id into v_id from public.phieu_cap where buoi_id = p_buoi;
  if found then return v_id; end if;
  if b.lich_hen_id is not null then
    select id into v_id from public.phieu_cap
     where lich_hen_id = b.lich_hen_id and dich_vu_id = b.dich_vu_id and khach_id = b.khach_id and buoi_id is null and trang_thai <> 'huy'
     order by tao_luc limit 1;
    if found then return v_id; end if;
  end if;
  v_ymd := to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMMDD');
  v_ma := 'PC-' || v_ymd || '-' || lpad(public.so_tiep_theo('pc-' || v_ymd)::text, 3, '0');
  insert into public.phieu_cap (ma, chi_nhanh_id, lich_hen_id, khach_id, dich_vu_id, bac_si_id, ktv_id, buoi_id, tao_boi)
  values (v_ma, b.chi_nhanh_id, b.lich_hen_id, b.khach_id, b.dich_vu_id, b.bac_si_id, b.nv_thuc_hien_id, b.id, p_nguoi)
  returning id into v_id;
  insert into public.phieu_cap_dong (phieu_id, san_pham_id, nhom_cap, dinh_muc, so_cap, don_gia, co_dinh)
  select v_id, d.san_pham_id, s.nhom_cap, d.so_luong, d.so_luong, s.gia_nhap_don_vi, d.co_dinh
    from public.dinh_muc d join public.san_pham s on s.id = d.san_pham_id
   where d.dich_vu_id = b.dich_vu_id and d.so_luong > 0;
  return v_id;
end $$;

-- Sửa số: y như 0410, thêm chặn dòng cố định.
create or replace function public.sua_dong_phieu_buoi(p_dong uuid, p_so_luong numeric, p_nguoi uuid) returns void language plpgsql as $$
declare v_phieu uuid; p public.phieu_cap; d public.phieu_cap_dong; v_ten text;
begin
  select phieu_id into v_phieu from public.phieu_cap_dong where id = p_dong;
  if not found then raise exception 'Không có dòng vật tư này' using errcode = 'P0001'; end if;
  p := public.khoa_phieu_buoi_de_sua(v_phieu);
  select * into d from public.phieu_cap_dong where id = p_dong;
  if d.co_dinh then
    select ten into v_ten from public.san_pham where id = d.san_pham_id;
    raise exception '"%" là dòng cố định theo định mức, không sửa số được', v_ten using errcode = 'P0001';
  end if;
  if p_so_luong is null or p_so_luong <= 0 then raise exception 'Số lượng phải lớn hơn 0 (không dùng thì bấm Bỏ dòng)' using errcode = 'P0001'; end if;
  update public.phieu_cap_dong set so_cap = p_so_luong where id = p_dong;
  if p.trang_thai = 'da_lam' then
    select ten into v_ten from public.san_pham where id = d.san_pham_id;
    perform public.ghi_chenh_kho_phieu_buoi(v_phieu, d.san_pham_id, p_so_luong - d.so_cap, d.don_gia, p_nguoi,
            format('"%s" %s → %s', v_ten, trim_scale(d.so_cap), trim_scale(p_so_luong)));
    update public.phieu_cap set sua_boi = p_nguoi, sua_luc = now() where id = v_phieu;
  else
    update public.phieu_cap set xac_nhan_boi = null, xac_nhan_luc = null, sua_boi = p_nguoi, sua_luc = now() where id = v_phieu;
  end if;
end $$;

-- Bỏ dòng: y như 0410, thêm chặn dòng cố định.
create or replace function public.xoa_dong_phieu_buoi(p_dong uuid, p_nguoi uuid) returns void language plpgsql as $$
declare v_phieu uuid; p public.phieu_cap; d public.phieu_cap_dong; v_ten text;
begin
  select phieu_id into v_phieu from public.phieu_cap_dong where id = p_dong;
  if not found then raise exception 'Không có dòng vật tư này' using errcode = 'P0001'; end if;
  p := public.khoa_phieu_buoi_de_sua(v_phieu);
  select * into d from public.phieu_cap_dong where id = p_dong;
  select ten into v_ten from public.san_pham where id = d.san_pham_id;
  if d.co_dinh then raise exception '"%" là dòng cố định theo định mức, không bỏ được', v_ten using errcode = 'P0001'; end if;
  delete from public.phieu_cap_dong where id = p_dong;
  if p.trang_thai = 'da_lam' then
    perform public.ghi_chenh_kho_phieu_buoi(v_phieu, d.san_pham_id, -d.so_cap, d.don_gia, p_nguoi, format('bỏ "%s" %s', v_ten, trim_scale(d.so_cap)));
    update public.phieu_cap set sua_boi = p_nguoi, sua_luc = now() where id = v_phieu;
  else
    update public.phieu_cap set xac_nhan_boi = null, xac_nhan_luc = null, sua_boi = p_nguoi, sua_luc = now() where id = v_phieu;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;

-- 0401: Kế toán trưởng 16/12/2026 — các hoá đơn chuyển từ SalonHero (la_lich_su) các bạn rà là "clear phần mềm" cần đưa nợ về 0 mà giữ lịch sử.
-- SalonHero đã ngừng đồng bộ từ 15/11 nên bỏ chặn la_lich_su ở dieu_chinh_no (xoá nợ chỉ thêm dòng hoa_don_dieu_chinh_no; tinh_lai_hoa_don với
-- hoá đơn lịch sử giữ tổng phải thu cũ, đã thu = tổng thanh_toan — đã kiểm khớp). huy_lan_tra_no: hoá đơn lịch sử chỉ huỷ được lần XOÁ NỢ, lần trả nợ cũ vẫn khoá.
CREATE OR REPLACE FUNCTION public.dieu_chinh_no(p_id uuid, p_no_moi bigint, p_ly_do text, p_nguoi uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.hoa_don; v_id bigint;
begin
  if coalesce(btrim(p_ly_do), '') = '' then raise exception 'Điều chỉnh nợ phải ghi lý do' using errcode = 'P0001'; end if;
  select * into h from public.hoa_don where id = p_id for update;
  if not found then raise exception 'Không có hoá đơn này' using errcode = 'P0001'; end if;
  if h.trang_thai <> 'hoan_thanh' then raise exception 'Chỉ điều chỉnh nợ hoá đơn đã hoàn thành' using errcode = 'P0001'; end if;
  if h.con_no <= 0 then raise exception 'Hoá đơn % không còn nợ', h.ma using errcode = 'P0001'; end if;
  if p_no_moi is null or p_no_moi < 0 or p_no_moi >= h.con_no then
    raise exception 'Số nợ mới phải từ 0 đến nhỏ hơn nợ hiện tại %', h.con_no using errcode = 'P0001';
  end if;
  insert into public.hoa_don_dieu_chinh_no (hoa_don_id, loai, so_tien, ly_do, nguoi_id) values (p_id, 'xoa_no', h.con_no - p_no_moi, btrim(p_ly_do), p_nguoi) returning id into v_id;
  perform public.tinh_lai_hoa_don(p_id);
  return v_id;
end $function$;

CREATE OR REPLACE FUNCTION public.huy_lan_tra_no(p_id uuid, p_ref text, p_nguoi uuid, p_ly_do text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.hoa_don; c record; t public.thanh_toan; x public.hoa_don_dieu_chinh_no;
begin
  select * into h from public.hoa_don where id = p_id for update;
  if not found then raise exception 'Không có hoá đơn này' using errcode = 'P0001'; end if;
  if h.trang_thai <> 'hoan_thanh' then raise exception 'Chỉ huỷ lần trả nợ của hoá đơn đã hoàn thành' using errcode = 'P0001'; end if;
  select * into c from public.lich_su_no_hoa_don(p_id) where la_cuoi;
  if not found then raise exception 'Hoá đơn % chưa có lần trả nợ nào để huỷ', h.ma using errcode = 'P0001'; end if;
  if c.ref is distinct from p_ref then raise exception 'Chỉ huỷ được dòng cuối cùng của lịch sử nợ. Tải lại trang rồi thử lại.' using errcode = 'P0001'; end if;
  if c.loai = 'tra_no' then
    if h.la_lich_su then raise exception 'Hoá đơn % chuyển từ SalonHero: lần trả nợ cũ không huỷ ở AMIA được (chỉ huỷ được lần xoá nợ)', coalesce(h.sh_ma, h.ma) using errcode = 'P0001'; end if;
    select * into t from public.thanh_toan where id = c.ref::uuid;
    if exists (select 1 from public.ky_ke_toan k where k.thang = to_char(t.ngay, 'YYYY-MM') and k.trang_thai = 'da_khoa') then
      raise exception 'Lần trả nợ PT% ngày % thuộc tháng %/% đã khoá sổ: không huỷ được. Đề nghị kế toán mở lại kỳ trước.',
        t.so_phieu, to_char(t.ngay, 'DD/MM/YYYY'), to_char(t.ngay, 'MM'), to_char(t.ngay, 'YYYY') using errcode = 'P0001';
    end if;
    insert into public.thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, ngan_hang, tai_khoan_id, loai_vi, ngay, nguoi_id, dao_cua_id, ghi_chu)
    values (p_id, 'hoan', t.phuong_thuc, t.so_tien, t.ngan_hang, t.tai_khoan_id, t.loai_vi, t.ngay, p_nguoi, t.id,
            'Huỷ lần trả nợ PT' || t.so_phieu || coalesce(': ' || nullif(btrim(p_ly_do), ''), ''));
  else
    select * into x from public.hoa_don_dieu_chinh_no where id = c.ref::bigint;
    insert into public.hoa_don_dieu_chinh_no (hoa_don_id, loai, so_tien, ly_do, dao_cua_id, nguoi_id)
    values (p_id, 'huy_xoa_no', x.so_tien, coalesce(nullif(btrim(p_ly_do), ''), 'Huỷ lần xoá nợ'), x.id, p_nguoi);
    perform public.tinh_lai_hoa_don(p_id);
  end if;
end $function$;

notify pgrst, 'reload schema';

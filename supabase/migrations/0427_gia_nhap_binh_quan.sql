-- 0427 — Giá nhập theo BÌNH QUÂN GIA QUYỀN khi nhận hàng đơn mua (rà soát 24/12/2026, hạng 4).
-- Trước đây nhan_hang_don_mua (0029) ghi đè san_pham.gia_nhap_don_vi bằng đơn giá dòng đơn mua lần cuối.
-- Sau bản này: giá mới = (tồn hiện có × giá cũ + số nhận × đơn giá) / (tồn + số nhận); tồn ≤ 0 hoặc giá cũ chưa có → lấy đơn giá lần này.
-- Tồn = tổng sổ kho MỌI chi nhánh, đọc TRƯỚC khi ghi dòng nhập (giá nhập là một giá chung của sản phẩm). Khớp công thức src/lib/gia-nhap-binh-quan.ts.
-- Dòng đơn giá 0 vẫn KHÔNG đổi giá (như cũ). Đơn giá dòng đơn mua tính theo đơn vị DÙNG (cùng đơn vị với số lượng ghi sổ kho).
-- Giá vốn hàng đã bán chốt theo dòng (0421 hoa_don_dong.gia_von_luc_ban) nên đổi giá nhập không làm đổi lãi cũ.

create or replace function public.gia_nhap_binh_quan(p_ton numeric, p_gia_cu numeric, p_sl numeric, p_don_gia numeric) returns numeric
language sql immutable as $$
  select case
    when p_don_gia is null or coalesce(p_sl, 0) <= 0 then p_gia_cu
    when coalesce(p_ton, 0) <= 0 or p_gia_cu is null then round(p_don_gia, 4)
    else round((p_ton * p_gia_cu + p_sl * p_don_gia) / (p_ton + p_sl), 4)
  end
$$;
revoke all on function public.gia_nhap_binh_quan(numeric, numeric, numeric, numeric) from public, anon, authenticated;
grant execute on function public.gia_nhap_binh_quan(numeric, numeric, numeric, numeric) to service_role;

create or replace function public.nhan_hang_don_mua(p_don uuid, p_nguoi uuid, p_dong jsonb) returns void language plpgsql as $$
declare d public.don_mua; x jsonb; l public.don_mua_dong; v_sl numeric; v_tong bigint := 0; v_con int; v_gia_cu numeric; v_ton numeric;
begin
  select * into d from public.don_mua where id = p_don for update;
  if not found then raise exception 'Không tìm thấy đơn mua.'; end if;
  if d.trang_thai not in ('da_duyet', 'dang_nhan') then raise exception 'Đơn chưa duyệt hoặc đã đóng, không nhận hàng được.'; end if;
  for x in select * from jsonb_array_elements(p_dong) loop
    v_sl := coalesce((x ->> 'so_luong')::numeric, 0);
    if v_sl = 0 then continue; end if;
    if v_sl < 0 then raise exception 'Số lượng nhận phải lớn hơn 0.'; end if;
    select * into l from public.don_mua_dong where id = (x ->> 'dong_id')::uuid and don_mua_id = p_don for update;
    if not found then raise exception 'Dòng hàng không thuộc đơn này.'; end if;
    if l.da_nhan + v_sl > l.so_luong then raise exception 'Nhận quá số lượng đặt (còn % chưa nhận).', l.so_luong - l.da_nhan; end if;
    if l.don_gia > 0 then
      -- Khoá dòng sản phẩm để hai lần nhận hàng cùng lúc không tính bình quân trên cùng một tồn cũ.
      select gia_nhap_don_vi into v_gia_cu from public.san_pham where id = l.san_pham_id for update;
      select coalesce(sum(so_luong), 0) into v_ton from public.kho_so_cai where san_pham_id = l.san_pham_id;
    end if;
    insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, so_lo, han_dung, ghi_chu, nguoi_id)
      values (d.chi_nhanh_id, l.san_pham_id, 'nhap', v_sl, nullif(l.don_gia, 0), nullif(x ->> 'so_lo', ''), nullif(x ->> 'han_dung', '')::date, 'Nhận hàng đơn ' || d.ma, p_nguoi);
    if l.don_gia > 0 then
      update public.san_pham set gia_nhap_don_vi = public.gia_nhap_binh_quan(v_ton, v_gia_cu, v_sl, l.don_gia) where id = l.san_pham_id;
    end if;
    update public.don_mua_dong set da_nhan = da_nhan + v_sl where id = l.id;
    v_tong := v_tong + round(v_sl * l.don_gia);
  end loop;
  if v_tong > 0 then
    insert into public.ncc_so_cai (ncc_id, loai, so_tien, don_mua_id, ghi_chu, nguoi_id) values (d.ncc_id, 'hoa_don', v_tong, d.id, 'Nhận hàng đơn ' || d.ma, p_nguoi);
  end if;
  select count(*) into v_con from public.don_mua_dong where don_mua_id = p_don and da_nhan < so_luong;
  update public.don_mua set trang_thai = case when v_con = 0 then 'da_nhan' else 'dang_nhan' end where id = p_don;
end $$;
revoke all on function public.nhan_hang_don_mua(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.nhan_hang_don_mua(uuid, uuid, jsonb) to service_role;

select public.khoa_tat_ca_bang();

-- 0418 — TRỪ KHO BÙ PHIẾU VẬT TƯ THEO BUỔI "CHƯA TRỪ KHO" (24/12/2026, rà soát W01).
-- 0410: kết thúc buổi mà kho không đủ / hết hạn / lỗi kỹ thuật → phiếu vẫn đóng 'da_lam', không ghi sổ kho, cờ chua_tru_kho = true;
-- sửa số khi còn cờ cũng không ghi sổ. Trước đây không có đường nào hạch toán bù: cờ chỉ là cảnh báo.
-- Hàm mới tru_kho_bu_phieu_buoi (thủ kho bấm "Trừ kho bù" trước khi chốt kỳ):
--   * Khoá phiếu (for update) rồi mới đọc sổ kho → hai lần bấm cùng lúc thì lần sau thấy đã đủ, không ghi thêm.
--   * Phần còn thiếu theo TỪNG vật tư = số thực dùng cuối cùng trên phiếu (so_cap − so_tra) − số đã xuất ròng của chính phiếu trong kho_so_cai
--     (cùng cơ sở). Vật tư đã bỏ khỏi phiếu mà sổ còn xuất → ghi hoàn 'tra_ca'. Không bao giờ ghi nguyên so_cap → không trừ trùng.
--   * Lượt 1 kiểm từng dòng cần xuất thêm: thiếu tồn / hết hạn (cùng công thức kiem_kho_xuat) / lỗi kỹ thuật. Còn dòng lỗi → KHÔNG ghi dòng nào, giữ cờ,
--     trả lý do theo từng dòng. Lượt 2 ghi các dòng chênh trong khối con: lỗi gì cũng huỷ hết, giữ cờ, báo 'ky_thuat'.
--   * Đủ hết → gỡ cờ, nối ghi chú. Giữ nguyên trạng thái, lam_xong_luc (ngày sử dụng), tru_kho_khi_xong_luc; dòng sổ có tao_luc = lúc ghi (ngày ghi sổ),
--     ngày làm buổi ghi trong ghi_chu (kho_so_cai không có cột ngày sử dụng).
--   * Không tự chọn lô: dòng xuất để so_lo/han_dung trống như 0410 (tồn theo lô vẫn tính FEFO ở v_ton_lo); dòng hoàn chép lô của dòng xuất gốc nếu có.
--   * Phiếu trống mà dịch vụ có định mức bắt buộc → không gỡ cờ trừ khi người bấm xác nhận buổi không dùng vật tư (p_xac_nhan_trong).
-- Không đụng thanh_toan, buoi_nhan_vien, cấu hình kho (kho.chan_ban_khi_het_ton giữ nguyên), không sửa hàm 0410.
begin;
set local lock_timeout = '4s';

create or replace function public.tru_kho_bu_phieu_buoi(p_id uuid, p_nguoi uuid, p_xac_nhan_trong boolean default false) returns jsonb language plpgsql as $$
declare
  p public.phieu_cap; v_ngay date; r record; v_ton numeric; v_het numeric; v_loai text; v_ly text;
  v_dong jsonb := '[]'::jsonb; v_co_loi boolean := false; v_ghi int := 0; v_dang text; v_loi_ghi text; v_lo record;
begin
  select * into p from public.phieu_cap where id = p_id for update;
  if not found then raise exception 'Không có phiếu này' using errcode = 'P0001'; end if;
  if p.buoi_id is null or not p.chua_tru_kho or p.trang_thai <> 'da_lam' then -- KHÔNG bù phiếu đã đối chiếu (chị Flora 24/12/2026)
    return jsonb_build_object('id', p.id, 'ma', p.ma, 'bo_qua', true, 'chua_tru_kho', p.chua_tru_kho, 'da_ghi', 0, 'dong', '[]'::jsonb);
  end if;
  select ngay_lam into v_ngay from public.buoi_thuc_hien where id = p.buoi_id;

  -- Phiếu trống nhưng dịch vụ có định mức luôn cấp: có thể đã bỏ nhầm dòng. Không tự gỡ cờ.
  if not exists (select 1 from public.phieu_cap_dong where phieu_id = p.id)
     and not exists (select 1 from public.kho_so_cai where phieu_cap_id = p.id)
     and exists (select 1 from public.dinh_muc where dich_vu_id = p.dich_vu_id and so_luong > 0 and not chon_theo_chi_dinh)
     and not coalesce(p_xac_nhan_trong, false) then
    return jsonb_build_object('id', p.id, 'ma', p.ma, 'da_ghi', 0, 'chua_tru_kho', true, 'dong', jsonb_build_array(jsonb_build_object(
      'loai', 'khac', 'ly_do', 'Phiếu không có dòng vật tư nhưng dịch vụ có định mức bắt buộc. Kiểm lại phiếu, hoặc xác nhận buổi không dùng vật tư.')));
  end if;

  -- Bảng chênh theo vật tư (tính SAU khi khoá phiếu): dùng thật cuối cùng − đã xuất ròng trong sổ của phiếu.
  -- Lượt 1: khoá theo vật tư (thứ tự cố định) + kiểm từng dòng cần xuất thêm. Chưa ghi gì.
  for r in
    select coalesce(d.san_pham_id, k.san_pham_id) as san_pham_id, s.ten, coalesce(d.dung, 0) as dung, coalesce(k.da_xuat, 0) as da_xuat,
           coalesce(d.dung, 0) - coalesce(k.da_xuat, 0) as chenh, coalesce(d.don_gia, k.don_gia) as don_gia
      from (select san_pham_id, so_cap - coalesce(so_tra, 0) as dung, don_gia from public.phieu_cap_dong where phieu_id = p.id) d
      full join (select san_pham_id, -sum(so_luong) as da_xuat, max(don_gia) as don_gia from public.kho_so_cai
                  where phieu_cap_id = p.id and chi_nhanh_id = p.chi_nhanh_id group by san_pham_id) k on k.san_pham_id = d.san_pham_id
      join public.san_pham s on s.id = coalesce(d.san_pham_id, k.san_pham_id)
     where coalesce(d.dung, 0) - coalesce(k.da_xuat, 0) <> 0
     order by 1
  loop
    perform pg_advisory_xact_lock(hashtext(p.chi_nhanh_id::text || r.san_pham_id::text));
    v_loai := null; v_ly := null; v_ton := null;
    if r.chenh > 0 then
      begin
        v_ton := public.ton_kho(p.chi_nhanh_id, r.san_pham_id);
        select coalesce(sum(con_lai), 0) into v_het from public.v_ton_lo
         where chi_nhanh_id = p.chi_nhanh_id and san_pham_id = r.san_pham_id and han_dung is not null and han_dung < public.hom_nay();
        if v_ton < r.chenh then
          v_loai := 'thieu_ton'; v_ly := format('Kho không đủ "%s": còn %s, cần xuất thêm %s', r.ten, trim_scale(v_ton), trim_scale(r.chenh));
        elsif v_het > 0 and v_ton - v_het < r.chenh then
          v_loai := 'het_han'; v_ly := format('"%s" có %s đã HẾT HẠN, chỉ còn %s còn hạn, cần %s. Làm phiếu Xử lý vật tư cho số hết hạn trước.',
                                              r.ten, trim_scale(v_het), trim_scale(greatest(v_ton - v_het, 0)), trim_scale(r.chenh));
        end if;
      exception when others then
        v_loai := 'ky_thuat'; v_ly := format('Lỗi kỹ thuật khi kiểm "%s": %s', r.ten, sqlerrm);
      end;
    end if;
    if v_loai is not null then v_co_loi := true; end if;
    v_dong := v_dong || jsonb_build_object('san_pham_id', r.san_pham_id, 'ten', r.ten, 'dung', r.dung, 'da_xuat', r.da_xuat, 'chenh', r.chenh,
                                           'don_gia', r.don_gia, 'ton', v_ton, 'loai', v_loai, 'ly_do', v_ly);
  end loop;
  if v_co_loi then
    return jsonb_build_object('id', p.id, 'ma', p.ma, 'da_ghi', 0, 'chua_tru_kho', true, 'dong', v_dong);
  end if;

  -- Lượt 2: ghi đúng phần chênh. Lỗi bất kỳ → khối con huỷ mọi dòng vừa ghi, giữ cờ.
  begin
    for r in select * from jsonb_to_recordset(v_dong) as x(san_pham_id uuid, ten text, chenh numeric, don_gia numeric) loop
      v_dang := r.ten;
      if r.chenh > 0 then
        insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id, ghi_chu)
        values (p.chi_nhanh_id, r.san_pham_id, 'cap_ca', -r.chenh, r.don_gia, p.id, p_nguoi,
                format('Trừ kho bù phiếu buổi %s (ngày dùng %s, chưa trừ lúc kết thúc buổi)', p.ma, to_char(v_ngay, 'DD/MM/YYYY')));
      else
        select so_lo, han_dung into v_lo from public.kho_so_cai
         where phieu_cap_id = p.id and san_pham_id = r.san_pham_id and so_luong < 0 order by id desc limit 1;
        insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, so_lo, han_dung, phieu_cap_id, nguoi_id, ghi_chu)
        values (p.chi_nhanh_id, r.san_pham_id, 'tra_ca', -r.chenh, r.don_gia, v_lo.so_lo, v_lo.han_dung, p.id, p_nguoi,
                format('Hoàn kho bù phiếu buổi %s (ngày dùng %s): sổ xuất nhiều hơn số dùng cuối cùng', p.ma, to_char(v_ngay, 'DD/MM/YYYY')));
      end if;
      v_ghi := v_ghi + 1;
    end loop;
  exception when others then
    v_loi_ghi := format('Lỗi kỹ thuật khi ghi sổ "%s": %s', v_dang, sqlerrm);
  end;
  if v_loi_ghi is not null then
    return jsonb_build_object('id', p.id, 'ma', p.ma, 'da_ghi', 0, 'chua_tru_kho', true,
                              'dong', jsonb_build_array(jsonb_build_object('ten', v_dang, 'loai', 'ky_thuat', 'ly_do', v_loi_ghi)));
  end if;

  -- Sổ đã khớp phiếu ở mọi vật tư → gỡ cờ. Không đổi trạng thái / ngày dùng.
  update public.phieu_cap set chua_tru_kho = false,
         ghi_chu = concat_ws(E'\n', ghi_chu, format('Đã trừ kho bù %s dòng lúc %s', v_ghi, to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI'))
                             || case when v_ghi = 0 and coalesce(p_xac_nhan_trong, false) then ' (xác nhận buổi không dùng vật tư)' else '' end)
   where id = p.id;
  return jsonb_build_object('id', p.id, 'ma', p.ma, 'da_ghi', v_ghi, 'chua_tru_kho', false, 'dong', v_dong);
end $$;

revoke all on function public.tru_kho_bu_phieu_buoi(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.tru_kho_bu_phieu_buoi(uuid, uuid, boolean) to service_role;

notify pgrst, 'reload schema';
commit;

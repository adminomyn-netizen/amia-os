-- 0410 — TRỪ KHO NGAY KHI KẾT THÚC BUỔI (22/12/2026, kế toán trưởng chốt: bỏ bước "Chốt cuối ngày" cho phiếu vật tư theo buổi).
-- Chuyên viên trị liệu bấm "Kết thúc, trừ N buổi" (/the/cho-lam) → phiếu vật tư của buổi được xác nhận (như trước) rồi XUẤT KHO NGAY
-- bằng tru_kho_phieu_buoi: cùng logic xuất kho của chot_phieu_ngay (kiểm tồn, kiểm hàng hết hạn qua kiem_kho_xuat, khoá theo vật tư, dòng sổ 'cap_ca' âm)
-- với lựa chọn "kho không đủ vẫn đóng": thiếu tồn / hết hạn → phiếu vẫn đóng 'da_lam', không ghi sổ kho, cờ chua_tru_kho = true. Phiếu 0 dòng đóng luôn.
-- Hàm gọi SAU khi buổi đã trừ (giao dịch riêng) nên lỗi gì cũng không làm hỏng việc trừ buổi.
-- Sửa phiếu đã tự trừ kho (trong ngày trừ kho): chỉ THÊM dòng chênh vào kho_so_cai (tăng → 'cap_ca' âm, giảm / bỏ dòng → 'tra_ca' dương), không sửa/xoá dòng cũ.
-- Phiếu chua_tru_kho thì sửa số không ghi sổ kho (chưa trừ gì). Tăng số khi kho không đủ vẫn ghi (kho.chan_ban_khi_het_ton = 0, tồn âm hiện ở cảnh báo kho).
-- Huỷ buổi có phiếu đã tự trừ kho (chưa đối chiếu) → ghi dòng hoàn kho 'tra_ca' bằng đúng phần đã xuất rồi huỷ phiếu (giữ hành vi cũ: buổi huỷ thì không tiêu vật tư).
-- chot_phieu_ngay KHÔNG đổi (phiếu cũ vẫn chốt bằng tab cũ). Không đụng thanh_toan, buoi_nhan_vien, cấu hình kho.
begin;
set local lock_timeout = '4s';

-- Mốc tự trừ kho khi kết thúc buổi. Phiếu cũ = null → giữ đường cũ (chốt cuối ngày), không sửa được sau khi chốt.
alter table public.phieu_cap add column if not exists tru_kho_khi_xong_luc timestamptz;
comment on column public.phieu_cap.tru_kho_khi_xong_luc is 'Lúc phần mềm tự xuất kho phiếu theo buổi khi kết thúc buổi (0410). Null = phiếu chốt cuối ngày (cũ) hoặc chưa trừ.';

-- 1. Chốt chặn trạng thái: thêm da_lam → huy cho phiếu đã tự trừ kho (huỷ buổi, đã ghi dòng hoàn kho). Còn lại y như 0310.
create or replace function public.trg_phieu_buoi_trang_thai() returns trigger language plpgsql as $$
begin
  if new.buoi_id is null or new.trang_thai is not distinct from old.trang_thai then return new; end if;
  if old.trang_thai = 'cho_cap' and new.trang_thai = 'huy' then return new; end if;
  if old.trang_thai = 'cho_cap' and new.trang_thai = 'da_lam' then
    if new.xac_nhan_luc is null then raise exception 'Phiếu % chưa được chuyên viên trị liệu xác nhận, chưa chốt được', new.ma using errcode = 'P0001'; end if;
    return new;
  end if;
  if old.trang_thai = 'da_lam' and new.trang_thai = 'da_doi_chieu' then return new; end if;
  if old.trang_thai = 'da_lam' and new.trang_thai = 'huy' and new.tru_kho_khi_xong_luc is not null then return new; end if;
  raise exception 'Phiếu % là phiếu vật tư theo buổi: chuyên viên trị liệu xác nhận rồi chốt cuối ngày, không đi theo bước kho cấp / nhận', new.ma using errcode = 'P0001';
end $$;

-- 2. Xuất kho NGAY một phiếu theo buổi đã xác nhận (gọi sau khi kết thúc buổi / khi chuyên viên xác nhận).
--    Thân vòng xuất kho chép từ chot_phieu_ngay (0310) với p_cho_am = true. Phiếu không phải theo buổi / không còn cho_cap / chưa xác nhận / buổi đã huỷ → bỏ qua.
--    Trả về {id, ma, da_dong, chua_tru_kho, loi, bo_qua}.
create or replace function public.tru_kho_phieu_buoi(p_id uuid, p_nguoi uuid) returns jsonb language plpgsql as $$
declare p public.phieu_cap; b public.buoi_thuc_hien; r record; v_ton numeric; v_ly text; v_xong timestamptz;
begin
  select * into p from public.phieu_cap where id = p_id for update;
  if not found or p.buoi_id is null or p.trang_thai <> 'cho_cap' or p.xac_nhan_luc is null then
    return jsonb_build_object('id', p_id, 'bo_qua', true);
  end if;
  select * into b from public.buoi_thuc_hien where id = p.buoi_id;
  if not found or b.trang_thai <> 'da_lam' then return jsonb_build_object('id', p_id, 'ma', p.ma, 'bo_qua', true); end if;
  -- Giờ "làm xong" nằm trong ngày làm của buổi (buổi ghi lùi ngày) để tab Đối chiếu ngày không lệch.
  v_xong := least(now(), ((b.ngay_lam + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh') - interval '1 second');
  begin
    for r in select d.*, s.ten from public.phieu_cap_dong d join public.san_pham s on s.id = d.san_pham_id where d.phieu_id = p.id order by d.san_pham_id loop
      perform pg_advisory_xact_lock(hashtext(p.chi_nhanh_id::text || r.san_pham_id::text));
      v_ton := public.ton_kho(p.chi_nhanh_id, r.san_pham_id);
      if v_ton < r.so_cap then raise exception 'Kho không đủ "%": còn %, cần xuất %', r.ten, trim_scale(v_ton), trim_scale(r.so_cap) using errcode = 'P0001'; end if;
      perform public.kiem_kho_xuat(p.chi_nhanh_id, r.san_pham_id, r.so_cap, r.ten, false);
      insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id, ghi_chu)
      values (p.chi_nhanh_id, r.san_pham_id, 'cap_ca', -r.so_cap, r.don_gia, p.id, p_nguoi, 'Xuất theo phiếu buổi ' || p.ma || ' (kết thúc buổi)');
    end loop;
  exception when others then
    v_ly := sqlerrm;   -- khối con huỷ mọi dòng sổ kho đã ghi của phiếu này
  end;
  update public.phieu_cap_dong set so_tra = 0 where phieu_id = p.id;
  update public.phieu_cap set trang_thai = 'da_lam', cap_boi = p_nguoi, cap_luc = now(),
         nhan_boi = xac_nhan_boi, nhan_luc = xac_nhan_luc, lam_xong_luc = v_xong, tru_kho_khi_xong_luc = now(),
         chua_tru_kho = (v_ly is not null),
         ghi_chu = case when v_ly is null then ghi_chu else concat_ws(E'\n', ghi_chu, 'Kết thúc buổi CHƯA trừ kho: ' || v_ly) end
   where id = p.id;
  return jsonb_build_object('id', p.id, 'ma', p.ma, 'da_dong', true, 'chua_tru_kho', v_ly is not null, 'loi', v_ly);
end $$;

-- 3. Dòng chênh khi sửa phiếu đã tự trừ kho: p_chenh = dùng thêm (dương → xuất thêm 'cap_ca'; âm → hoàn 'tra_ca'). Chỉ thêm dòng.
--    Phiếu chưa đóng / chua_tru_kho / chênh 0 → không ghi gì.
create or replace function public.ghi_chenh_kho_phieu_buoi(p_id uuid, p_san_pham uuid, p_chenh numeric, p_don_gia numeric, p_nguoi uuid, p_ly text) returns void language plpgsql as $$
declare p public.phieu_cap;
begin
  select * into p from public.phieu_cap where id = p_id;
  if not found or p.trang_thai <> 'da_lam' or p.tru_kho_khi_xong_luc is null or p.chua_tru_kho or coalesce(p_chenh, 0) = 0 then return; end if;
  perform pg_advisory_xact_lock(hashtext(p.chi_nhanh_id::text || p_san_pham::text));
  insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id, ghi_chu)
  values (p.chi_nhanh_id, p_san_pham, case when p_chenh > 0 then 'cap_ca' else 'tra_ca' end, -p_chenh, p_don_gia, p.id, p_nguoi,
          'Điều chỉnh phiếu buổi ' || p.ma || ' sau khi trừ kho: ' || p_ly);
end $$;

-- 4. Khoá phiếu để sửa: như 0310 (cho_cap), THÊM phiếu đã tự trừ kho khi kết thúc buổi, còn 'da_lam' và trừ kho trong HÔM NAY.
create or replace function public.khoa_phieu_buoi_de_sua(p_id uuid) returns public.phieu_cap language plpgsql as $$
declare p public.phieu_cap;
begin
  select * into p from public.phieu_cap where id = p_id for update;
  if not found then raise exception 'Không có phiếu này' using errcode = 'P0001'; end if;
  if p.buoi_id is null then raise exception 'Phiếu % do bác sĩ chỉ định, không sửa dòng ở đây', p.ma using errcode = 'P0001'; end if;
  if p.trang_thai = 'da_lam' and p.tru_kho_khi_xong_luc is not null then
    if (p.tru_kho_khi_xong_luc at time zone 'Asia/Ho_Chi_Minh')::date <> public.hom_nay() then
      raise exception 'Phiếu % đã trừ kho từ ngày trước, chỉ sửa được trong ngày. Báo kho / kế toán điều chỉnh.', p.ma using errcode = 'P0001';
    end if;
    return p;
  end if;
  if p.trang_thai <> 'cho_cap' then raise exception 'Phiếu % đã chốt hoặc đã huỷ, không sửa được', p.ma using errcode = 'P0001'; end if;
  return p;
end $$;

-- 5. Sửa / thêm / bỏ dòng. Phiếu chưa đóng: như 0310 (bỏ xác nhận). Phiếu đã tự trừ kho: giữ xác nhận, ghi dòng chênh vào sổ kho.
create or replace function public.sua_dong_phieu_buoi(p_dong uuid, p_so_luong numeric, p_nguoi uuid) returns void language plpgsql as $$
declare v_phieu uuid; p public.phieu_cap; d public.phieu_cap_dong; v_ten text;
begin
  select phieu_id into v_phieu from public.phieu_cap_dong where id = p_dong;
  if not found then raise exception 'Không có dòng vật tư này' using errcode = 'P0001'; end if;
  p := public.khoa_phieu_buoi_de_sua(v_phieu);
  if p_so_luong is null or p_so_luong <= 0 then raise exception 'Số lượng phải lớn hơn 0 (không dùng thì bấm Bỏ dòng)' using errcode = 'P0001'; end if;
  select * into d from public.phieu_cap_dong where id = p_dong;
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

create or replace function public.them_dong_phieu_buoi(p_phieu uuid, p_san_pham uuid, p_so_luong numeric, p_nguoi uuid) returns uuid language plpgsql as $$
declare p public.phieu_cap; s public.san_pham; v_dm numeric; v_id uuid;
begin
  p := public.khoa_phieu_buoi_de_sua(p_phieu);
  if p_so_luong is null or p_so_luong <= 0 then raise exception 'Số lượng phải lớn hơn 0' using errcode = 'P0001'; end if;
  select * into s from public.san_pham where id = p_san_pham;
  if not found then raise exception 'Không có vật tư này' using errcode = 'P0001'; end if;
  if exists (select 1 from public.phieu_cap_dong where phieu_id = p_phieu and san_pham_id = p_san_pham) then
    raise exception '"%" đã có trên phiếu, sửa số lượng ở dòng đó', s.ten using errcode = 'P0001';
  end if;
  select so_luong into v_dm from public.dinh_muc where dich_vu_id = p.dich_vu_id and san_pham_id = p_san_pham;
  insert into public.phieu_cap_dong (phieu_id, san_pham_id, nhom_cap, dinh_muc, so_cap, don_gia, so_tra)
  values (p_phieu, p_san_pham, s.nhom_cap, coalesce(v_dm, 0), p_so_luong, s.gia_nhap_don_vi, case when p.trang_thai = 'da_lam' then 0 end) returning id into v_id;
  if p.trang_thai = 'da_lam' then
    perform public.ghi_chenh_kho_phieu_buoi(p_phieu, p_san_pham, p_so_luong, s.gia_nhap_don_vi, p_nguoi, format('thêm "%s" %s', s.ten, trim_scale(p_so_luong)));
    update public.phieu_cap set sua_boi = p_nguoi, sua_luc = now() where id = p_phieu;
  else
    update public.phieu_cap set xac_nhan_boi = null, xac_nhan_luc = null, sua_boi = p_nguoi, sua_luc = now() where id = p_phieu;
  end if;
  return v_id;
end $$;

create or replace function public.xoa_dong_phieu_buoi(p_dong uuid, p_nguoi uuid) returns void language plpgsql as $$
declare v_phieu uuid; p public.phieu_cap; d public.phieu_cap_dong; v_ten text;
begin
  select phieu_id into v_phieu from public.phieu_cap_dong where id = p_dong;
  if not found then raise exception 'Không có dòng vật tư này' using errcode = 'P0001'; end if;
  p := public.khoa_phieu_buoi_de_sua(v_phieu);
  select * into d from public.phieu_cap_dong where id = p_dong;
  delete from public.phieu_cap_dong where id = p_dong;
  if p.trang_thai = 'da_lam' then
    select ten into v_ten from public.san_pham where id = d.san_pham_id;
    perform public.ghi_chenh_kho_phieu_buoi(v_phieu, d.san_pham_id, -d.so_cap, d.don_gia, p_nguoi, format('bỏ "%s" %s', v_ten, trim_scale(d.so_cap)));
    update public.phieu_cap set sua_boi = p_nguoi, sua_luc = now() where id = v_phieu;
  else
    update public.phieu_cap set xac_nhan_boi = null, xac_nhan_luc = null, sua_boi = p_nguoi, sua_luc = now() where id = v_phieu;
  end if;
end $$;

-- 6. Xác nhận: chỉ phiếu còn mở (khoá sửa giờ nhận cả phiếu đã đóng trong ngày).
create or replace function public.xac_nhan_phieu_buoi(p_id uuid, p_nguoi uuid) returns void language plpgsql as $$
declare p public.phieu_cap;
begin
  p := public.khoa_phieu_buoi_de_sua(p_id);
  if p.trang_thai <> 'cho_cap' then raise exception 'Phiếu % đã đóng, không cần xác nhận lại', p.ma using errcode = 'P0001'; end if;
  if p_nguoi is null then raise exception 'Thiếu người xác nhận' using errcode = 'P0001'; end if;
  update public.phieu_cap set xac_nhan_boi = p_nguoi, xac_nhan_luc = now() where id = p_id;
end $$;

-- 7. Huỷ buổi: phiếu chưa chốt → huỷ (như 0310). Phiếu ĐÃ tự trừ kho khi kết thúc buổi (chưa đối chiếu) → ghi dòng hoàn kho đúng phần đã xuất, rồi huỷ.
--    Phiếu chốt cuối ngày kiểu cũ vẫn giữ nguyên như trước.
create or replace function public.trg_buoi_huy_phieu() returns trigger language plpgsql as $$
declare p record;
begin
  if new.trang_thai = 'huy' and old.trang_thai is distinct from 'huy' then
    update public.phieu_cap set trang_thai = 'huy', ly_do_huy = 'Huỷ buổi: ' || coalesce(new.ly_do_huy, '')
     where buoi_id = new.id and trang_thai = 'cho_cap';
    for p in select id, ma, chi_nhanh_id from public.phieu_cap where buoi_id = new.id and trang_thai = 'da_lam' and tru_kho_khi_xong_luc is not null for update loop
      insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id, ghi_chu)
      select p.chi_nhanh_id, k.san_pham_id, case when sum(k.so_luong) < 0 then 'tra_ca' else 'cap_ca' end, -sum(k.so_luong), k.don_gia, p.id, null,
             'Hoàn kho do huỷ buổi, phiếu ' || p.ma
        from public.kho_so_cai k where k.phieu_cap_id = p.id
       group by k.san_pham_id, k.don_gia having sum(k.so_luong) <> 0;
      update public.phieu_cap set trang_thai = 'huy', ly_do_huy = 'Huỷ buổi: ' || coalesce(new.ly_do_huy, '') where id = p.id;
    end loop;
  end if;
  return new;
end $$;

revoke all on function public.tru_kho_phieu_buoi(uuid, uuid) from public, anon, authenticated;
revoke all on function public.ghi_chenh_kho_phieu_buoi(uuid, uuid, numeric, numeric, uuid, text) from public, anon, authenticated;
grant execute on function public.tru_kho_phieu_buoi(uuid, uuid) to service_role;
grant execute on function public.ghi_chenh_kho_phieu_buoi(uuid, uuid, numeric, numeric, uuid, text) to service_role;

notify pgrst, 'reload schema';
commit;

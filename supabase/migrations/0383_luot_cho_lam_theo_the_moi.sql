-- 0383 — CA ĐANG LÀM KẸT THẺ THU HỒI (10/12/2026).
-- Sửa hoá đơn đã chốt: mo_lai_hoa_don thu hồi thẻ, chốt lại cấp thẻ MỚI, lượt chờ / đang làm vẫn trỏ thẻ cũ nên Kết thúc không trừ được buổi.
-- 1) chuyen_luot_sang_the_moi: lúc chốt lại, chuyển các lượt mở sang thẻ mới cùng khách + cùng gói còn đủ buổi chưa bị giữ.
--    Doanh thu buổi lấy theo gia_tri_buoi của thẻ bị trừ nên ghép: trùng đúng giá trước, rồi tặng đi với tặng / trả tiền đi với trả tiền, rồi giá gần nhất.
-- 2) chot_hoa_don: thân đang chạy + đúng 1 dòng gọi hàm trên.
-- 3) xong_buoi_cho: thân đang chạy + câu báo lỗi rõ khi lượt không ghép được.
-- Không đụng mo_lai_hoa_don, huy_hoa_don, thuc_hien_buoi, giá, sổ tiền. Không sửa dữ liệu cũ.
begin;
set local lock_timeout = '4s';

create or replace function public.chuyen_luot_sang_the_moi(p_hd uuid) returns int
language plpgsql set search_path = public, pg_temp as $$
declare l record; v_the uuid; v_map jsonb := '{}'; v_n int := 0;
begin
  for l in
    select b.id, b.the_id, b.dich_vu_id, b.so_luong, o.khach_id, o.goi_id, o.gia_tri_buoi
      from public.buoi_cho_lam b join public.the_khach o on o.id = b.the_id
     where b.trang_thai in ('cho_lam','dang_lam') and o.trang_thai = 'thu_hoi'
       and exists (select 1 from public.the_so_cai s where s.the_id = o.id and s.loai = 'thu_hoi' and s.hoa_don_id = p_hd)
     order by exists (select 1 from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id  -- lượt có thẻ mới trùng ĐÚNG giá buổi ghép trước
                       where d.hoa_don_id = p_hd and t.trang_thai = 'hoat_dong' and t.loai = 'lan' and t.khach_id = o.khach_id
                         and t.goi_id = o.goi_id and t.gia_tri_buoi is not distinct from o.gia_tri_buoi) desc,
              b.chuyen_luc, b.id
     for update of b
  loop
    select t.id into v_the
      from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
     where d.hoa_don_id = p_hd and t.trang_thai = 'hoat_dong' and t.loai = 'lan'
       and t.khach_id = l.khach_id and t.goi_id = l.goi_id
       and (select coalesce(sum(s.so_buoi),0) from public.the_so_cai s where s.the_id = t.id)
         - (select coalesce(sum(x.so_luong),0) from public.buoi_cho_lam x where x.the_id = t.id and x.trang_thai in ('cho_lam','dang_lam')) >= l.so_luong
       and not exists (select 1 from public.buoi_cho_lam x where x.the_id = t.id and x.dich_vu_id = l.dich_vu_id and x.trang_thai in ('cho_lam','dang_lam'))
     order by (t.id::text = v_map ->> l.the_id::text) desc nulls last,  -- lượt chung thẻ cũ thì đi cùng nhau
              exists (select 1 from public.buoi_cho_lam x where x.the_id = t.id and x.trang_thai in ('cho_lam','dang_lam')),  -- ưu tiên thẻ chưa ai giữ (1-1)
              ((coalesce(t.gia_tri_buoi,0) = 0) = (coalesce(l.gia_tri_buoi,0) = 0)) desc,  -- thẻ tặng đi với thẻ tặng, trả tiền đi với trả tiền
              abs(coalesce(t.gia_tri_buoi,0) - coalesce(l.gia_tri_buoi,0)),                -- rồi giá gần nhất
              t.ma
     limit 1;
    continue when v_the is null;
    update public.buoi_cho_lam set the_id = v_the, cap_nhat_luc = now() where id = l.id;
    v_map := v_map || jsonb_build_object(l.the_id::text, v_the::text);
    insert into public.nhat_ky_truy_cap (hanh_dong, doi_tuong, doi_tuong_id, chi_tiet)
    values ('chuyen_luot_sang_the_moi', 'buoi_cho_lam', l.id, jsonb_build_object('hoa_don_id', p_hd, 'tu_the', l.the_id, 'sang_the', v_the));
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.chuyen_luot_sang_the_moi(uuid) from public, anon, authenticated;
grant execute on function public.chuyen_luot_sang_the_moi(uuid) to service_role;

CREATE OR REPLACE FUNCTION public.chot_hoa_don(p_id uuid, p_nguoi uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.hoa_don; r record; i int; v_net numeric; v_buoi bigint; v_the uuid; v_ma text;
begin
  select * into h from public.hoa_don where id = p_id for update;
  if not found then raise exception 'Không có hoá đơn này' using errcode = 'P0001'; end if;
  if h.trang_thai <> 'nhap' then raise exception 'Hoá đơn % không còn ở trạng thái nháp', h.ma using errcode = 'P0001'; end if;
  perform public.tinh_lai_hoa_don(p_id);
  select * into h from public.hoa_don where id = p_id;
  if not exists (select 1 from public.hoa_don_dong where hoa_don_id = p_id) then
    raise exception 'Hoá đơn chưa có dòng hàng nào' using errcode = 'P0001';
  end if;
  if h.giam_gia_don > h.tong_hang then raise exception 'Giảm giá cả đơn lớn hơn tổng tiền hàng' using errcode = 'P0001'; end if;
  if h.da_thu > h.tong_phai_thu then raise exception 'Đã thu % lớn hơn tổng phải thu % — kiểm tra lại giảm giá/dòng hàng', h.da_thu, h.tong_phai_thu using errcode = 'P0001'; end if;
  if h.khach_id is null and (h.con_no > 0 or exists (select 1 from public.hoa_don_dong where hoa_don_id = p_id and loai = 'goi_the')) then
    raise exception 'Hoá đơn còn nợ hoặc có bán thẻ thì phải gắn khách hàng' using errcode = 'P0001';
  end if;
  for r in
    select d.ten, dnv.vai, sum(dnv.ti_le) as tong
      from public.dong_nhan_vien dnv join public.hoa_don_dong d on d.id = dnv.dong_id
     where d.hoa_don_id = p_id group by d.id, d.ten, dnv.vai having abs(sum(dnv.ti_le) - 100) > 0.01
  loop
    raise exception 'Dòng "%": vai % chia mới được % — phải cộng đủ 100 phần trăm', r.ten, r.vai, r.tong using errcode = 'P0001';
  end loop;

  -- Bán thẻ → cấp thẻ cho khách (mỗi đơn vị 1 thẻ), ghi sổ cái thẻ.
  for r in
    select d.id as dong_id, d.so_luong, d.thanh_tien, g.id as goi_id, g.loai, g.so_buoi, g.ban_theo_buoi, case when g.loai = 'tien' and g.che_do_sua_so = 'tu_dong' then round(d.thanh_tien::numeric / nullif(d.so_luong, 0))::bigint else g.gia_tri_the end as gia_tri_the, g.han_dung_ngay, g.han_dung_thang
      from public.hoa_don_dong d join public.goi_the g on g.id = d.goi_id
     where d.hoa_don_id = p_id and d.loai = 'goi_the'
  loop
    v_net := case when h.tong_hang > 0 then (r.thanh_tien::numeric / r.so_luong) * (h.tong_hang - h.giam_gia_don) / h.tong_hang else 0 end;
    if r.loai = 'lan' and r.ban_theo_buoi then
      -- Gói bán theo buổi (EXION vùng mặt…): số lượng = số buổi → 1 thẻ SL buổi, giá 1 buổi = thành tiền dòng / SL.
      v_ma := 'TH' || lpad(public.so_tiep_theo('the')::text, 6, '0');
      insert into public.the_khach (ma, khach_id, goi_id, chi_nhanh_id, loai, hoa_don_dong_id, so_buoi_tong, tong_tien, gia_tri_buoi, han_dung)
      values (v_ma, h.khach_id, r.goi_id, h.chi_nhanh_id, r.loai, r.dong_id, r.so_luong, null, round(v_net)::bigint,
              public.tinh_han_the(r.han_dung_thang, r.han_dung_ngay, h.ngay_hd))
      returning id into v_the;
      insert into public.the_so_cai (the_id, loai, so_buoi, hoa_don_id, nguoi_id, ghi_chu) values (v_the, 'cap', r.so_luong, p_id, p_nguoi, 'Cấp khi bán thẻ (bán theo buổi)');
      continue;
    end if;
    v_buoi := case when r.loai = 'lan' then round(v_net / r.so_buoi)::bigint else 0 end;
    for i in 1..r.so_luong loop
      v_ma := 'TH' || lpad(public.so_tiep_theo('the')::text, 6, '0');
      insert into public.the_khach (ma, khach_id, goi_id, chi_nhanh_id, loai, hoa_don_dong_id, so_buoi_tong, tong_tien, gia_tri_buoi, han_dung)
      values (v_ma, h.khach_id, r.goi_id, h.chi_nhanh_id, r.loai, r.dong_id,
              case when r.loai = 'lan' then r.so_buoi end, case when r.loai = 'tien' then r.gia_tri_the end, v_buoi,
              public.tinh_han_the(r.han_dung_thang, r.han_dung_ngay, h.ngay_hd))
      returning id into v_the;
      if r.loai = 'lan' then
        insert into public.the_so_cai (the_id, loai, so_buoi, hoa_don_id, nguoi_id, ghi_chu) values (v_the, 'cap', r.so_buoi, p_id, p_nguoi, 'Cấp khi bán thẻ');
      else
        insert into public.the_so_cai (the_id, loai, so_tien, hoa_don_id, nguoi_id, ghi_chu) values (v_the, 'nap', r.gia_tri_the, p_id, p_nguoi, 'Nạp khi bán thẻ');
      end if;
    end loop;
  end loop;

  -- Chặn bán hàng đã hết hạn; hết tồn thì chặn khi bật cấu hình kho.chan_ban_khi_het_ton (mặc định tắt cho tới khi kho nhập đủ tồn đầu).
  for r in select d.san_pham_id, sum(d.so_luong) as sl, max(s.ten) as ten from public.hoa_don_dong d join public.san_pham s on s.id = d.san_pham_id
            where d.hoa_don_id = p_id and d.loai = 'san_pham' and s.theo_doi_kho group by d.san_pham_id loop
    perform pg_advisory_xact_lock(hashtext(h.chi_nhanh_id::text || r.san_pham_id::text));
    perform public.kiem_kho_xuat(h.chi_nhanh_id, r.san_pham_id, r.sl, r.ten, coalesce((select gia_tri from public.cau_hinh where khoa = 'kho.chan_ban_khi_het_ton'), '0') = '1');
  end loop;

  -- Bán sản phẩm → trừ kho (sản phẩm theo dõi kho).
  insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, hoa_don_id, nguoi_id)
  select h.chi_nhanh_id, d.san_pham_id, 'xuat_ban', -sum(d.so_luong), p_id, p_nguoi
    from public.hoa_don_dong d join public.san_pham s on s.id = d.san_pham_id
   where d.hoa_don_id = p_id and d.loai = 'san_pham' and s.theo_doi_kho
   group by d.san_pham_id;

  perform public.chuyen_luot_sang_the_moi(p_id);
  update public.hoa_don set trang_thai = 'hoan_thanh', chot_luc = now() where id = p_id;
end $function$;

CREATE OR REPLACE FUNCTION public.xong_buoi_cho(p_id uuid, p_nv uuid[], p_bac_si uuid, p_tham_so jsonb, p_ghi_chu text, p_tu_van uuid[], p_tinh_trang text, p_de_xuat text, p_nguoi uuid, p_ngay date DEFAULT NULL::date)
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
declare c public.buoi_cho_lam; v_nv uuid[]; v_buoi uuid; v_dau uuid; v_ds uuid[] := '{}'; i int; v_ngay date;
  v_the_ma text; v_the_tt text; v_hd_ma text; v_hd_tt text;
begin
  select * into c from public.buoi_cho_lam where id = p_id for update;
  if not found then raise exception 'Không có lượt chờ làm này' using errcode = 'P0001'; end if;
  if c.trang_thai not in ('cho_lam', 'dang_lam') then raise exception 'Lượt này đã xử lý rồi (đã xong / trả lại / huỷ)' using errcode = 'P0001'; end if;
  v_nv := case when cardinality(coalesce(p_nv, '{}')) > 0 then p_nv else c.nv_ids end;
  if c.the_id is null then
    -- Lượt từ hoá đơn dịch vụ: chuyên viên xác nhận đã làm. Không thẻ, không sổ cái, không buổi.
    update public.buoi_cho_lam set trang_thai = 'xong', nv_ids = v_nv, bac_si_id = coalesce(p_bac_si, c.bac_si_id), tham_so = coalesce(p_tham_so, c.tham_so),
      ghi_chu = coalesce(nullif(btrim(coalesce(p_ghi_chu, '')), ''), c.ghi_chu), xong_luc = now(), xu_ly_boi = p_nguoi, cap_nhat_luc = now(),
      bat_dau_luc = coalesce(bat_dau_luc, now()) where id = p_id;
    return null;
  end if;
  -- 0383: thẻ của lượt đã bị thu hồi do sửa / huỷ hoá đơn thì báo rõ việc cần làm. Thẻ thu hồi tay (không gắn hoá đơn) để thuc_hien_buoi báo như cũ.
  select t.ma, t.trang_thai into v_the_ma, v_the_tt from public.the_khach t where t.id = c.the_id;
  if v_the_tt = 'thu_hoi' then
    select h.ma, h.trang_thai into v_hd_ma, v_hd_tt
      from public.the_so_cai s join public.hoa_don h on h.id = s.hoa_don_id
     where s.the_id = c.the_id and s.loai = 'thu_hoi'
     order by s.tao_luc desc, s.id desc limit 1;
    if v_hd_tt = 'nhap' then
      raise exception 'Thẻ % của lượt này đã bị thu hồi do sửa hoá đơn %. Hoá đơn đang sửa dở: nhờ thu ngân chốt lại hoá đơn rồi bấm Kết thúc lại.', v_the_ma, v_hd_ma using errcode = 'P0001';
    elsif v_hd_tt is not null then
      raise exception 'Thẻ % của lượt này đã bị thu hồi do % hoá đơn %. Nhờ thu ngân/quản lý chọn lại thẻ cho lượt (Thu ngân → Sửa dịch vụ / chuyên viên) rồi bấm Kết thúc lại.',
        v_the_ma, case when v_hd_tt = 'huy' then 'huỷ' else 'sửa' end, v_hd_ma using errcode = 'P0001';
    end if;
  end if;
  v_ngay := coalesce(p_ngay, c.ngay);
  if v_ngay < c.ngay or v_ngay > public.hom_nay() then
    raise exception 'Ngày làm phải từ ngày gửi khách (%) đến hôm nay', to_char(c.ngay, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  for i in 1..greatest(c.so_luong, 1) loop
    v_buoi := public.thuc_hien_buoi(c.the_id, c.dich_vu_id, v_nv[1], coalesce(p_bac_si, c.bac_si_id), c.lich_hen_id, v_ngay,
      coalesce(p_tham_so, c.tham_so), coalesce(nullif(btrim(coalesce(p_ghi_chu, '')), ''), c.ghi_chu), p_nguoi);
    -- Tư vấn / phiếu tư vấn chỉ ghi vào buổi đầu (một lần tư vấn cho cả lượt); người làm ghi cho mọi buổi.
    if i = 1 then
      v_dau := v_buoi;
      perform public.ghi_nguoi_buoi(v_buoi, v_nv, case when p_tu_van is null then c.tu_van_ids else p_tu_van end,
        coalesce(p_tinh_trang, c.tu_van_tinh_trang), coalesce(p_de_xuat, c.tu_van_de_xuat), p_nguoi);
    else
      perform public.ghi_nguoi_buoi(v_buoi, v_nv, '{}'::uuid[], null, null, p_nguoi);
    end if;
    v_ds := v_ds || v_buoi;
  end loop;
  update public.buoi_cho_lam set trang_thai = 'xong', buoi_id = v_dau, buoi_ids = v_ds, xong_luc = now(), xu_ly_boi = p_nguoi, cap_nhat_luc = now(),
    bat_dau_luc = coalesce(bat_dau_luc, now()) where id = p_id;
  return v_dau;
end $function$;

notify pgrst, 'reload schema';
commit;

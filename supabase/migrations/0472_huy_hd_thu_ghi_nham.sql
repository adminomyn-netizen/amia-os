-- 0472 — Huỷ hoá đơn khi tiền đã thu là GHI NHẦM (khách không nhận lại tiền) + đảo dòng thanh toán của hoá đơn đã huỷ.
-- Trước: huy_hoa_don luôn thêm 1 dòng 'hoan' gộp, ngày hôm nay → sổ quỹ hiện như khoản chi trả khách, kể cả khi khoản thu chỉ là ghi trùng.
-- Nay:
--  1. huy_hoa_don thêm p_ghi_nham boolean default false. false = y như cũ. true = với từng dòng thu còn hiệu lực, thêm dòng 'hoan' đảo
--     (dao_cua_id = dòng thu, ngay = ngày dòng thu), giống mo_lai_hoa_don. Thu ở tháng đã khoá sổ, hoặc đơn đã có khoản hoàn thật chưa đảo → báo lỗi.
--     Chữ ký 3 tham số bị DROP rồi tạo hàm 4 tham số có default (tránh 2 hàm trùng tên gây "function is not unique"); app gọi rpc bằng tên tham số nên vẫn chạy.
--  2. trg_thanh_toan_truoc: MỌI dòng đảo phải khớp đúng 1 khoản của chính đơn (loại ngược, cùng tiền, ngày, hình thức, thẻ, NH, TK, ví), gốc chưa bị đảo
--     và không phải dòng đảo (không chuỗi). Các luồng có sẵn (sửa hoá đơn, huỷ lần trả nợ, Thu ngân) đều chép đủ các cột này; DB 28/12: 25 dòng đảo, 0 lệch.
--     Hoá đơn đã huỷ chỉ nhận dòng đảo. Các kiểm khác giữ nguyên (kể cả kiểm vượt số thu/đã thu; thẻ tiền).
--  3. Hàm mới dao_dong_thanh_toan_hd_huy: đảo 1 dòng thanh toán của hoá đơn đã huỷ (thu→hoan hoặc hoan→thu), cùng ngày dòng gốc.
-- Thân huy_hoa_don / trg_thanh_toan_truoc lấy NGUYÊN từ DB (pg_get_functiondef, 28/12/2026, sau 0468), chỉ thêm các khối ghi 0472.
-- Phân quyền: như huy_hoa_don / huy_lan_tra_no / mo_lai_hoa_don — SECURITY INVOKER, chỉ service_role được gọi.
-- Không đổi dữ liệu cũ. Tệp không mở giao dịch riêng.

drop function if exists public.huy_hoa_don(uuid, text, uuid);

CREATE OR REPLACE FUNCTION public.huy_hoa_don(p_id uuid, p_ly_do text, p_nguoi uuid, p_ghi_nham boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.hoa_don; r record;
begin
  if coalesce(trim(p_ly_do), '') = '' then raise exception 'Huỷ hoá đơn phải ghi lý do' using errcode = 'P0001'; end if;
  select * into h from public.hoa_don where id = p_id for update;
  if not found then raise exception 'Không có hoá đơn này' using errcode = 'P0001'; end if;
  if h.trang_thai = 'huy' then raise exception 'Hoá đơn % đã huỷ rồi', h.ma using errcode = 'P0001'; end if;
  if exists (select 1 from public.ky_ke_toan where thang = to_char(h.ngay_hd, 'YYYY-MM') and trang_thai = 'da_khoa') then
    raise exception 'Tháng %/% đã khoá sổ, không huỷ hoá đơn % được', to_char(h.ngay_hd, 'MM'), to_char(h.ngay_hd, 'YYYY'), h.ma using errcode = 'P0001';
  end if;

  -- 0468: khoá thẻ của đơn trước khi kiểm (thuc_hien_buoi cũng khoá dòng thẻ) để không lọt buổi trừ chen giữa lúc kiểm và lúc thu hồi.
  perform 1 from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
   where d.hoa_don_id = p_id for update of t;
  -- 0468: thẻ lần chặn theo số buổi dùng THUẦN (dung_buoi -1, Huỷ buổi ghi hoan_buoi +1) hoặc còn buổi thực hiện chưa huỷ; buổi đã hoàn hết thì cho huỷ.
  select t.ma,
         greatest(
           -coalesce((select sum(c.so_buoi) from public.the_so_cai c where c.the_id = t.id and c.loai in ('dung_buoi','hoan_buoi')), 0),
           (select count(*) from public.buoi_thuc_hien b where b.the_id = t.id and b.trang_thai <> 'huy')
         ) as so_buoi
    into r
    from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
   where d.hoa_don_id = p_id
     and (coalesce((select sum(c.so_buoi) from public.the_so_cai c where c.the_id = t.id and c.loai in ('dung_buoi','hoan_buoi')), 0) < 0
          or exists (select 1 from public.buoi_thuc_hien b where b.the_id = t.id and b.trang_thai <> 'huy'))
   order by t.ma limit 1;
  if found then
    raise exception 'Thẻ % của hoá đơn % còn % buổi đã dùng — vào hồ sơ thẻ bấm Huỷ buổi trước, rồi huỷ/sửa hoá đơn.', coalesce(r.ma, '(chưa có mã)'), h.ma, r.so_buoi using errcode = 'P0001';
  end if;
  -- Thẻ tiền: giữ nguyên như cũ (từng trừ tiền là chặn).
  if exists (
    select 1 from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
     where d.hoa_don_id = p_id and exists (select 1 from public.the_so_cai c where c.the_id = t.id and c.loai = 'tru_tien')
  ) then
    raise exception 'Thẻ bán trong hoá đơn % đã được dùng, không huỷ được — điều chỉnh thẻ trước', h.ma using errcode = 'P0001';
  end if;

  if not coalesce(p_ghi_nham, false) then
    -- Mặc định (như cũ): khách nhận lại tiền → 1 dòng hoàn gộp theo hình thức/tài khoản, ghi ngày hôm nay (phiếu chi trên sổ quỹ).
    for r in
      select phuong_thuc, the_id, ngan_hang, tai_khoan_id, loai_vi, sum(case loai when 'thu' then so_tien else -so_tien end) as rong
        from public.thanh_toan where hoa_don_id = p_id group by phuong_thuc, the_id, ngan_hang, tai_khoan_id, loai_vi
    loop
      if r.rong > 0 then
        insert into public.thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, the_id, ngan_hang, tai_khoan_id, loai_vi, nguoi_id, ghi_chu)
        values (p_id, 'hoan', r.phuong_thuc, r.rong, r.the_id, r.ngan_hang, r.tai_khoan_id, r.loai_vi, p_nguoi, 'Hoàn do huỷ hoá đơn: ' || p_ly_do);
      end if;
    end loop;
  else
    -- 0472: tiền đã thu là GHI NHẦM (khách không nhận lại tiền) → đảo TỪNG dòng thu còn hiệu lực, cùng ngày dòng gốc, không ra khoản hoàn ngày hôm nay.
    -- Đã có khoản hoàn thật (chưa bị đảo) thì không đoán: báo lỗi, để kế toán xử lý.
    select t.so_phieu, t.ngay into r from public.thanh_toan t
     where t.hoa_don_id = p_id and t.loai = 'hoan' and t.dao_cua_id is null
       and not exists (select 1 from public.thanh_toan x where x.dao_cua_id = t.id)
     order by t.ngay limit 1;
    if found then
      raise exception 'Hoá đơn % đã có khoản hoàn tiền PT% ngày %: không huỷ theo kiểu "thu ghi nhầm" được. Bỏ chọn ô ghi nhầm hoặc nhờ kế toán xử lý.',
        h.ma, r.so_phieu, to_char(r.ngay, 'DD/MM/YYYY') using errcode = 'P0001';
    end if;
    -- Khoá sổ: dòng đảo ghi CÙNG NGÀY khoản gốc → khoản thu ở tháng đã khoá thì không đảo được.
    select t.so_phieu, t.ngay into r from public.thanh_toan t
     where t.hoa_don_id = p_id and t.loai = 'thu' and t.dao_cua_id is null
       and not exists (select 1 from public.thanh_toan x where x.dao_cua_id = t.id)
       and exists (select 1 from public.ky_ke_toan k where k.thang = to_char(t.ngay, 'YYYY-MM') and k.trang_thai = 'da_khoa')
     order by t.ngay limit 1;
    if found then
      raise exception 'Hoá đơn % có khoản thu PT% ngày % thuộc tháng %/% đã khoá sổ: không đảo được (dòng đảo phải ghi vào ngày đó). Bỏ chọn ô ghi nhầm hoặc đề nghị kế toán mở lại kỳ.',
        h.ma, r.so_phieu, to_char(r.ngay, 'DD/MM/YYYY'), to_char(r.ngay, 'MM'), to_char(r.ngay, 'YYYY') using errcode = 'P0001';
    end if;
    -- Thẻ tiền: dòng hoàn đảo có the_id → trg_thanh_toan_sau ghi hoan_tien cộng lại thẻ, y như nhánh hoàn cũ.
    for r in
      select t.* from public.thanh_toan t
       where t.hoa_don_id = p_id and t.loai = 'thu' and t.dao_cua_id is null
         and not exists (select 1 from public.thanh_toan x where x.dao_cua_id = t.id)
       order by t.tao_luc
    loop
      insert into public.thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, the_id, ngan_hang, tai_khoan_id, loai_vi, ngay, nguoi_id, ghi_chu, dao_cua_id)
      values (p_id, 'hoan', r.phuong_thuc, r.so_tien, r.the_id, r.ngan_hang, r.tai_khoan_id, r.loai_vi, r.ngay, p_nguoi,
              'Đảo do huỷ hoá đơn, thu ghi nhầm: ' || p_ly_do, r.id);
    end loop;
  end if;

  for r in
    select t.id, coalesce(sum(c.so_buoi), 0) as sb, coalesce(sum(c.so_tien), 0) as st
      from public.the_khach t join public.hoa_don_dong d on d.id = t.hoa_don_dong_id
      left join public.the_so_cai c on c.the_id = t.id
     where d.hoa_don_id = p_id group by t.id
  loop
    insert into public.the_so_cai (the_id, loai, so_buoi, so_tien, hoa_don_id, nguoi_id, ghi_chu)
    values (r.id, 'thu_hoi', -r.sb, -r.st, p_id, p_nguoi, 'Thu hồi do huỷ hoá đơn');
    update public.the_khach set trang_thai = 'thu_hoi' where id = r.id;
  end loop;

  insert into public.kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, hoa_don_id, nguoi_id, ghi_chu)
  select chi_nhanh_id, san_pham_id, 'dieu_chinh', -sum(so_luong), p_id, p_nguoi, 'Trả kho do huỷ hoá đơn'
    from public.kho_so_cai where hoa_don_id = p_id and loai in ('xuat_ban', 'dieu_chinh')
   group by chi_nhanh_id, san_pham_id having sum(so_luong) <> 0;

  update public.hoa_don set trang_thai = 'huy', huy_luc = now(), ly_do_huy = p_ly_do where id = p_id;
end $function$;

CREATE OR REPLACE FUNCTION public.trg_thanh_toan_truoc()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare h public.hoa_don; t public.the_khach; v_du bigint; g public.thanh_toan;
begin
  select * into h from public.hoa_don where id = new.hoa_don_id for update;
  if not found then raise exception 'Không có hoá đơn này' using errcode = 'P0001'; end if;
  if h.la_lich_su then new.la_lich_su := true; return new; end if;
  -- 0472: mọi dòng đảo (dao_cua_id) phải khớp đúng 1 khoản của chính hoá đơn: loại ngược, cùng số tiền, cùng ngày,
  -- cùng hình thức / thẻ / ngân hàng / tài khoản / ví; khoản gốc chưa bị đảo và không phải dòng đảo (không có chuỗi đảo-của-đảo).
  -- Nhờ vậy mỗi cặp đảo luôn ròng 0 trong cùng quỹ, cùng ngày → sổ quỹ ẩn cả cặp (0474) không đổi số dư.
  if new.dao_cua_id is not null then
    select * into g from public.thanh_toan where id = new.dao_cua_id;
    if not found or g.hoa_don_id <> new.hoa_don_id or g.loai = new.loai or g.so_tien <> new.so_tien or g.ngay <> new.ngay
       or g.phuong_thuc <> new.phuong_thuc or g.the_id is distinct from new.the_id or g.ngan_hang is distinct from new.ngan_hang
       or g.tai_khoan_id is distinct from new.tai_khoan_id or g.loai_vi is distinct from new.loai_vi then
      raise exception 'Dòng đảo phải khớp đúng một khoản của chính hoá đơn này (loại ngược, cùng số tiền, ngày, hình thức, tài khoản)' using errcode = 'P0001';
    end if;
    if g.dao_cua_id is not null then raise exception 'Không đảo một dòng đảo được' using errcode = 'P0001'; end if;
    if exists (select 1 from public.thanh_toan x where x.dao_cua_id = g.id) then
      raise exception 'Khoản PT% đã được đảo rồi', g.so_phieu using errcode = 'P0001';
    end if;
  end if;
  -- 0472: hoá đơn đã huỷ chỉ nhận dòng đảo (đã kiểm ở trên).
  if h.trang_thai = 'huy' and new.dao_cua_id is null then raise exception 'Hoá đơn đã huỷ, không ghi thanh toán được' using errcode = 'P0001'; end if;
  if new.loai = 'thu' then
    if new.so_tien > h.tong_phai_thu - h.da_thu - h.no_da_xoa then
      raise exception 'Số thu % vượt phần còn phải thu % của hoá đơn %', new.so_tien, h.tong_phai_thu - h.da_thu - h.no_da_xoa, h.ma using errcode = 'P0001';
    end if;
  else
    if new.so_tien > h.da_thu then raise exception 'Hoàn vượt số đã thu của hoá đơn %', h.ma using errcode = 'P0001'; end if;
  end if;
  if new.phuong_thuc = 'the_tien' then
    if new.the_id is null then raise exception 'Trả bằng thẻ tiền phải chọn thẻ' using errcode = 'P0001'; end if;
    select * into t from public.the_khach where id = new.the_id for update;
    if not found or t.loai <> 'tien' then raise exception 'Đây không phải thẻ tiền' using errcode = 'P0001'; end if;
    if t.khach_id is distinct from h.khach_id then raise exception 'Thẻ không thuộc khách của hoá đơn' using errcode = 'P0001'; end if;
    if new.loai = 'thu' then
      if t.trang_thai <> 'hoat_dong' then raise exception 'Thẻ tiền đang bị khoá hoặc thu hồi' using errcode = 'P0001'; end if;
      if t.han_dung is not null and t.han_dung < new.ngay then raise exception 'Thẻ tiền đã hết hạn' using errcode = 'P0001'; end if;
      select coalesce(sum(so_tien), 0) into v_du from public.the_so_cai where the_id = t.id;
      if v_du < new.so_tien then raise exception 'Thẻ tiền chỉ còn % đ, không đủ trừ %', v_du, new.so_tien using errcode = 'P0001'; end if;
    end if;
  elsif new.the_id is not null then
    raise exception 'Chỉ thanh toán bằng thẻ tiền mới gắn thẻ' using errcode = 'P0001';
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.dao_dong_thanh_toan_hd_huy(p_tt_id uuid, p_ly_do text, p_nguoi uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare t public.thanh_toan; h public.hoa_don; v_id uuid;
begin
  if coalesce(btrim(p_ly_do), '') = '' then raise exception 'Đảo khoản thanh toán phải ghi lý do' using errcode = 'P0001'; end if;
  select * into t from public.thanh_toan where id = p_tt_id;
  if not found then raise exception 'Không có khoản thanh toán này' using errcode = 'P0001'; end if;
  select * into h from public.hoa_don where id = t.hoa_don_id for update;
  if h.trang_thai <> 'huy' then
    raise exception 'Hoá đơn % chưa huỷ: chỉ đảo khoản thanh toán của hoá đơn đã huỷ ở đây', h.ma using errcode = 'P0001';
  end if;
  if h.la_lich_su or t.la_lich_su then
    raise exception 'Hoá đơn % chuyển từ SalonHero: không đảo khoản thanh toán ở AMIA được', coalesce(h.sh_ma, h.ma) using errcode = 'P0001';
  end if;
  if t.dao_cua_id is not null then
    raise exception 'PT% là dòng đảo, không đảo tiếp được', t.so_phieu using errcode = 'P0001';
  end if;
  if exists (select 1 from public.thanh_toan x where x.dao_cua_id = t.id) then
    raise exception 'Khoản PT% của hoá đơn % đã được đảo rồi', t.so_phieu, h.ma using errcode = 'P0001';
  end if;
  if exists (select 1 from public.ky_ke_toan k where k.thang = to_char(t.ngay, 'YYYY-MM') and k.trang_thai = 'da_khoa') then
    raise exception 'Khoản PT% ngày % thuộc tháng %/% đã khoá sổ: không đảo được (dòng đảo phải ghi vào ngày đó). Đề nghị kế toán mở lại kỳ.',
      t.so_phieu, to_char(t.ngay, 'DD/MM/YYYY'), to_char(t.ngay, 'MM'), to_char(t.ngay, 'YYYY') using errcode = 'P0001';
  end if;
  insert into public.thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, the_id, ngan_hang, tai_khoan_id, loai_vi, ngay, nguoi_id, ghi_chu, dao_cua_id)
  values (t.hoa_don_id, case t.loai when 'thu' then 'hoan' else 'thu' end, t.phuong_thuc, t.so_tien, t.the_id, t.ngan_hang, t.tai_khoan_id, t.loai_vi,
          t.ngay, p_nguoi, 'Đảo PT' || t.so_phieu || ' của hoá đơn đã huỷ: ' || btrim(p_ly_do), t.id)
  returning id into v_id;
  insert into public.nhat_ky_truy_cap (nguoi_id, hanh_dong, doi_tuong, doi_tuong_id, chi_tiet)
  values (p_nguoi, 'dao_tt_hd_huy', 'hoa_don', h.id, jsonb_build_object('ma', h.ma, 'tt_goc', t.id, 'so_phieu_goc', t.so_phieu, 'loai_goc', t.loai,
          'so_tien', t.so_tien, 'ngay', t.ngay, 'dong_dao', v_id, 'ly_do', btrim(p_ly_do)));
  return v_id;
end $function$;

revoke all on function public.huy_hoa_don(uuid, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.huy_hoa_don(uuid, text, uuid, boolean) to service_role;
revoke all on function public.dao_dong_thanh_toan_hd_huy(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.dao_dong_thanh_toan_hd_huy(uuid, text, uuid) to service_role;

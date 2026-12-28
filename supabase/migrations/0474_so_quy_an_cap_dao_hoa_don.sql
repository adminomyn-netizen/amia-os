-- 0474 — Sổ quỹ ẩn CẢ cặp đảo của thanh_toan (dòng gốc đã bị đảo + dòng đảo có dao_cua_id), như phiếu thu/chi tay đã đảo (0387).
-- Kế toán trưởng chốt 28/12/2026: CHỈ áp cho cặp đảo có ngày >= mốc so_quy_an_cap_dao_tu() = 01/12/2026 (sửa hoá đơn, huỷ lần trả nợ,
-- đảo của hoá đơn đã huỷ 0472). Trước mốc (tháng 11 trở về trước, gồm kỳ đã khoá) giữ NGUYÊN hành vi cũ: hiện cả 2 dòng, Tổng thu/chi cộng như cũ.
-- Cặp đảo luôn cùng hoá đơn, cùng ngày, cùng hình thức/tài khoản, cùng số tiền (đã kiểm DB 28/12: 25 dòng đảo, 0 lệch, 0 chuỗi đảo-của-đảo;
-- 0472 chặn chuỗi từ nay) → bỏ cả cặp KHÔNG đổi số dư đầu/cuối kỳ của bất kỳ quỹ/tài khoản nào, chỉ giảm Tổng thu và Tổng chi bằng nhau.
--  1. v_so_quy: phần thanh_toan có da_dao = true cho dòng đảo và dòng gốc đã bị đảo (trước luôn false) → màn sổ quỹ ẩn khi tắt "Hiện phiếu đã đảo".
--  2. quy_tt_ngay_tinh / tinh_lai_quy_tt_ngay: bảng tính sẵn quy_tt_ngay (nguồn của so_quy_tong) bỏ cặp đảo. so_quy_tong không cần sửa.
--  3. so_quy_theo_tai_khoan: phần thanh_toan bỏ cặp đảo (Tổng thu/chi theo tài khoản).
--  4. quet_noi_bo: phép so quy_tt_ngay với thanh_toan dùng cùng quy tắc, để không báo lệch giả.
--  5. Cuối tệp: tinh_lai_quy_tt_ngay() tính lại quy_tt_ngay cho các (chi nhánh, ngày) lệch — chỉ ghi bảng tổng hợp quy_tt_ngay, không đụng thanh_toan.
--     Trước mốc quy tắc không đổi nên các ngày < 01/12/2026 không lệch, không bị ghi lại.
-- Thân hàm/view lấy NGUYÊN từ DB (pg_get_functiondef / pg_get_viewdef, 28/12/2026), chỉ thêm điều kiện ghi "0474". Giữ phân quyền (create or replace).
-- Chạy SAU 0472 và 0473. Tệp không mở giao dịch riêng.

-- Mốc bắt đầu ẩn cặp đảo thanh_toan trên sổ quỹ. Đổi mốc = sửa hàm này rồi chạy lại select public.tinh_lai_quy_tt_ngay();
create or replace function public.so_quy_an_cap_dao_tu() returns date
 language sql immutable parallel safe
 set search_path to 'public', 'pg_temp'
as $$ select date '2026-12-01' $$;

CREATE OR REPLACE VIEW public.v_so_quy WITH (security_invoker = true) AS
 SELECT (s.id)::text AS id,
    s.ma,
    s.ngay,
    s.quy_id,
    q.chi_nhanh_id,
    q.loai AS loai_quy,
    s.loai,
    s.so_tien,
        CASE
            WHEN (s.loai = ANY (ARRAY['thu'::text, 'nap'::text])) THEN s.so_tien
            ELSE (- s.so_tien)
        END AS bien_dong,
    lt.ten AS loai_thu_chi,
    s.noi_dung,
    s.doi_tuong,
    s.nguon,
    s.nguoi_id,
    s.tao_luc,
    s.phieu_goc_id,
    (EXISTS ( SELECT 1
           FROM so_quy d
          WHERE (d.phieu_goc_id = s.id))) AS da_dao,
    true AS sua_duoc,
    s.sh_id,
    s.sh_nguoi_tao AS nguoi_ten,
    NULL::uuid AS khach_id,
    NULL::text AS khach_ten,
    COALESCE(NULLIF(btrim(s.nguoi_nhan), ''::text), nn.ten,
        CASE
            WHEN ((s.sh_id IS NULL) AND (s.loai = ANY (ARRAY['chi'::text, 'rut'::text]))) THEN NULLIF(btrim(s.doi_tuong), ''::text)
            ELSE NULL::text
        END) AS nguoi_nhan,
    NULLIF(btrim(regexp_replace(COALESCE(tks.ngan_hang, ''::text), '^Ng[âa]n h[àa]ng\s+'::text, ''::text, 'i'::text)), ''::text) AS ngan_hang,
    s.tai_khoan_id
   FROM ((((so_quy s
     JOIN quy q ON ((q.id = s.quy_id)))
     LEFT JOIN loai_thu_chi lt ON ((lt.id = s.loai_thu_chi_id)))
     LEFT JOIN so_quy_nguoi_nhan_sh nn ON ((nn.sh_id = s.sh_id)))
     LEFT JOIN tai_khoan_ngan_hang tks ON ((tks.id = s.tai_khoan_id)))
UNION ALL
 SELECT (t.id)::text AS id,
    h.ma,
    t.ngay,
    q.id AS quy_id,
    h.chi_nhanh_id,
    q.loai AS loai_quy,
        CASE t.loai
            WHEN 'thu'::text THEN 'thu'::text
            ELSE 'chi'::text
        END AS loai,
    t.so_tien,
        CASE t.loai
            WHEN 'thu'::text THEN t.so_tien
            ELSE (- t.so_tien)
        END AS bien_dong,
        CASE t.loai
            WHEN 'thu'::text THEN 'Bán hàng'::text
            ELSE 'Hoàn tiền khách'::text
        END AS loai_thu_chi,
    (
        CASE t.loai
            WHEN 'thu'::text THEN 'Thu tiền hoá đơn '::text
            ELSE 'Hoàn tiền hoá đơn '::text
        END || h.ma) AS noi_dung,
    NULL::text AS doi_tuong,
    'ban_hang'::text AS nguon,
    t.nguoi_id,
    t.tao_luc,
    NULL::uuid AS phieu_goc_id,
    ((t.ngay >= public.so_quy_an_cap_dao_tu()) AND ((t.dao_cua_id IS NOT NULL) OR (EXISTS ( SELECT 1
           FROM thanh_toan dx
          WHERE (dx.dao_cua_id = t.id))))) AS da_dao,
    false AS sua_duoc,
    NULL::bigint AS sh_id,
    COALESCE(NULLIF(btrim("substring"(t.ghi_chu, 'SalonHero PAYMENT(?:_DEBT)? · (.*)$'::text)), ''::text),
        CASE
            WHEN (t.nhap_dot ~~ 'SH-%'::text) THEN ''::text
            ELSE NULL::text
        END) AS nguoi_ten,
    h.khach_id,
    k.ho_ten AS khach_ten,
    NULL::text AS nguoi_nhan,
        CASE
            WHEN (t.phuong_thuc = 'tien_mat'::text) THEN NULL::text
            ELSE NULLIF(btrim(regexp_replace(COALESCE(tk.ngan_hang, t.ngan_hang, ''::text), '^Ng[âa]n h[àa]ng\s+'::text, ''::text, 'i'::text)), ''::text)
        END AS ngan_hang,
    t.tai_khoan_id
   FROM ((((thanh_toan t
     JOIN hoa_don h ON ((h.id = t.hoa_don_id)))
     JOIN quy q ON (((q.chi_nhanh_id = h.chi_nhanh_id) AND (q.loai =
        CASE t.phuong_thuc
            WHEN 'tien_mat'::text THEN 'tien_mat'::text
            ELSE 'ngan_hang'::text
        END))))
     LEFT JOIN khach_hang k ON ((k.id = h.khach_id)))
     LEFT JOIN tai_khoan_ngan_hang tk ON ((tk.id = t.tai_khoan_id)))
  WHERE (t.phuong_thuc <> ALL (ARRAY['the_tien'::text, 'ship_cod'::text]));

CREATE OR REPLACE FUNCTION public.quy_tt_ngay_tinh(p_cn uuid[], p_ngay date[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if p_cn is null or cardinality(p_cn) = 0 then return; end if;
  -- Khoá các hoá đơn của nhóm không cần: dùng khoá tư vấn theo (chi nhánh, ngày) để 2 giao dịch cùng nhóm không ghi đè tổng cũ.
  perform pg_advisory_xact_lock(hashtextextended(x.c::text || x.d::text, 0))
     from (select distinct c, d from unnest(p_cn, p_ngay) u(c, d) order by 1, 2) x;
  delete from public.quy_tt_ngay q using (select distinct c, d from unnest(p_cn, p_ngay) u(c, d)) k
   where q.chi_nhanh_id = k.c and q.ngay = k.d;
  insert into public.quy_tt_ngay (chi_nhanh_id, loai_quy, ngay, huong, so_tien)
  select h.chi_nhanh_id, case t.phuong_thuc when 'tien_mat' then 'tien_mat' else 'ngan_hang' end, t.ngay,
         case t.loai when 'thu' then 'thu' else 'chi' end, sum(t.so_tien)
    from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
    join (select distinct c, d from unnest(p_cn, p_ngay) u(c, d)) k on k.c = h.chi_nhanh_id and k.d = t.ngay
   where t.phuong_thuc <> all (array['the_tien', 'ship_cod'])
     and (t.ngay < public.so_quy_an_cap_dao_tu() or (t.dao_cua_id is null and not exists (select 1 from public.thanh_toan dx where dx.dao_cua_id = t.id)))  -- 0474: bỏ cặp đảo từ mốc
   group by 1, 2, 3, 4;
end $function$;

CREATE OR REPLACE FUNCTION public.tinh_lai_quy_tt_ngay()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare c uuid[]; d date[];
begin
  with dung as (
    select h.chi_nhanh_id, case t.phuong_thuc when 'tien_mat' then 'tien_mat' else 'ngan_hang' end loai_quy, t.ngay,
           case t.loai when 'thu' then 'thu' else 'chi' end huong, sum(t.so_tien) so_tien
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.phuong_thuc <> all (array['the_tien', 'ship_cod']) and h.chi_nhanh_id is not null
       and (t.ngay < public.so_quy_an_cap_dao_tu() or (t.dao_cua_id is null and not exists (select 1 from public.thanh_toan dx where dx.dao_cua_id = t.id)))  -- 0474: bỏ cặp đảo từ mốc
     group by 1, 2, 3, 4),
  lech as (
    select distinct coalesce(a.chi_nhanh_id, b.chi_nhanh_id) c, coalesce(a.ngay, b.ngay) d
      from dung a full join public.quy_tt_ngay b using (chi_nhanh_id, loai_quy, ngay, huong)
     where a.so_tien is distinct from b.so_tien)
  select array_agg(lech.c), array_agg(lech.d) into c, d from lech;
  perform public.quy_tt_ngay_tinh(c, d);
  return coalesce(cardinality(c), 0);
end $function$;

CREATE OR REPLACE FUNCTION public.so_quy_theo_tai_khoan(p_tu date, p_den date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare kq jsonb;
begin
  with qnh as (select id, chi_nhanh_id, ngay_bat_dau from public.quy where loai = 'ngan_hang'),
  f as (
    select s.tai_khoan_id tk, s.ngay, s.loai, s.so_tien::numeric so_tien, q.ngay_bat_dau q_bd
      from public.so_quy s join qnh q on q.id = s.quy_id
     where s.nguon <> 'dao_phieu' and not exists (select 1 from public.so_quy g where g.phieu_goc_id = s.id)
    union all
    select t.tai_khoan_id, t.ngay, case t.loai when 'thu' then 'thu' else 'chi' end, t.so_tien::numeric, q.ngay_bat_dau
      from public.thanh_toan t
      join public.hoa_don h on h.id = t.hoa_don_id
      join qnh q on q.chi_nhanh_id = h.chi_nhanh_id
     where t.phuong_thuc <> all (array['tien_mat', 'the_tien', 'ship_cod'])
       and (t.ngay < public.so_quy_an_cap_dao_tu() or (t.dao_cua_id is null and not exists (select 1 from public.thanh_toan dx where dx.dao_cua_id = t.id)))  -- 0474: bỏ cặp đảo từ mốc
  ),
  d as (
    select f.*, tk.ngay_bat_dau tk_bd
      from f left join public.tai_khoan_ngan_hang tk on tk.id = f.tk
     where case when f.tk is null then (f.q_bd is null or f.ngay >= f.q_bd) else (tk.ngay_bat_dau is null or f.ngay >= tk.ngay_bat_dau) end
  ),
  a as (
    select d.tk,
      coalesce(sum(case when d.loai in ('thu', 'nap') then d.so_tien else -d.so_tien end) filter (where d.ngay < p_tu), 0) truoc,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'thu'), 0) thu,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'chi'), 0) chi,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'nap'), 0) nap,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'rut'), 0) rut,
      count(*) filter (where d.ngay between p_tu and p_den) n
    from d group by d.tk
  ),
  tkr as (
    select t.id, t.ngan_hang, t.so_tai_khoan, t.chu_tai_khoan, t.chi_nhanh_id, t.hoat_dong, t.so_du_dau, t.ngay_bat_dau, t.da_nhap_so_du,
           (t.so_du_dau + coalesce(a.truoc, 0))::bigint dau, coalesce(a.thu, 0)::bigint thu, coalesce(a.chi, 0)::bigint chi, coalesce(a.nap, 0)::bigint nap, coalesce(a.rut, 0)::bigint rut,
           (t.so_du_dau + coalesce(a.truoc, 0) + coalesce(a.thu, 0) - coalesce(a.chi, 0) + coalesce(a.nap, 0) - coalesce(a.rut, 0))::bigint cuoi, coalesce(a.n, 0)::int n
      from public.tai_khoan_ngan_hang t left join a on a.tk = t.id
     where t.hoat_dong or a.tk is not null or t.so_du_dau <> 0
  ),
  tq as (select * from public.so_quy_tong((select coalesce(array_agg(id), '{}') from qnh), p_tu, p_den))
  select jsonb_build_object(
    'tai_khoan', coalesce((select jsonb_agg(to_jsonb(r) order by r.hoat_dong desc, r.ngan_hang, r.so_tai_khoan) from tkr r), '[]'::jsonb),
    'chua_gan', (select jsonb_build_object('dau_phat_sinh', coalesce(a.truoc, 0)::bigint, 'thu', coalesce(a.thu, 0)::bigint, 'chi', coalesce(a.chi, 0)::bigint, 'nap', coalesce(a.nap, 0)::bigint, 'rut', coalesce(a.rut, 0)::bigint, 'n', coalesce(a.n, 0)::int)
                   from (select 1) x left join a on a.tk is null),
    'ton_quy', (select jsonb_build_object('dau', tq.dau, 'thu', tq.thu, 'chi', tq.chi, 'nap', tq.nap, 'rut', tq.rut, 'cuoi', tq.dau + tq.thu - tq.chi + tq.nap - tq.rut) from tq)
  ) into kq;
  return kq;
end $function$;

CREATE OR REPLACE FUNCTION public.quet_noi_bo()
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  r record;
  v_khoa text[] := '{}';
  v_k text;
  v_tu date := public.hom_nay() - 90;
begin
  perform pg_advisory_xact_lock(hashtext('quet_noi_bo'));

  for r in
    select 'lech_thu_hoa_don' as loai, h.chi_nhanh_id, 'hoa_don' as bang, h.id::text as dt, 'lech_thu_hoa_don:' || h.id as khoa,
           'Hoá đơn ' || h.ma || ' ngày ' || to_char(h.ngay_hd, 'DD/MM/YYYY') ||
           case when h.trang_thai = 'huy' then ' đã huỷ nhưng tiền thu chưa hoàn hết: còn ' || t.rong
                else ': đã thu ghi trên hoá đơn ' || h.da_thu || ', cộng các phiếu thu ra ' || t.rong end || ' đ.' as noi_dung,
           jsonb_build_object('da_thu', h.da_thu, 'phieu_thu', t.rong) as so_lieu
      from public.hoa_don h
      cross join lateral (select coalesce(sum(case x.loai when 'thu' then x.so_tien else -x.so_tien end), 0) as rong
                            from public.thanh_toan x where x.hoa_don_id = h.id) t
     where h.ngay_hd >= v_tu and not h.la_lich_su and not h.la_so_du_dau
       and ((h.trang_thai = 'hoan_thanh' and h.da_thu <> t.rong) or (h.trang_thai = 'huy' and t.rong <> 0))
    union all
    select 'lech_so_quy', coalesce(a.chi_nhanh_id, b.chi_nhanh_id), 'quy_tt_ngay', coalesce(a.ngay, b.ngay)::text,
           'lech_so_quy:' || coalesce(a.chi_nhanh_id, b.chi_nhanh_id) || ':' || coalesce(a.loai_quy, b.loai_quy) || ':' || coalesce(a.ngay, b.ngay) || ':' || coalesce(a.huong, b.huong),
           'Ngày ' || to_char(coalesce(a.ngay, b.ngay), 'DD/MM/YYYY') || ', quỹ ' ||
           case coalesce(a.loai_quy, b.loai_quy) when 'tien_mat' then 'tiền mặt' else 'ngân hàng' end || ', tiền ' || coalesce(a.huong, b.huong) ||
           ' từ hoá đơn: Sổ quỹ đang tính ' || coalesce(b.so_tien, 0) || ', cộng phiếu ra ' || coalesce(a.so_tien, 0) || ' đ.',
           jsonb_build_object('so_quy', coalesce(b.so_tien, 0), 'phieu', coalesce(a.so_tien, 0))
      from (select h.chi_nhanh_id, case x.phuong_thuc when 'tien_mat' then 'tien_mat' else 'ngan_hang' end as loai_quy, x.ngay,
                   case x.loai when 'thu' then 'thu' else 'chi' end as huong, sum(x.so_tien)::numeric as so_tien
              from public.thanh_toan x join public.hoa_don h on h.id = x.hoa_don_id
             where x.ngay >= v_tu and x.phuong_thuc not in ('the_tien', 'ship_cod') and h.chi_nhanh_id is not null
               and (x.ngay < public.so_quy_an_cap_dao_tu() or (x.dao_cua_id is null and not exists (select 1 from public.thanh_toan dx where dx.dao_cua_id = x.id)))  -- 0474: bỏ cặp đảo từ mốc
             group by 1, 2, 3, 4) a
      full join (select * from public.quy_tt_ngay where ngay >= v_tu) b
        on b.chi_nhanh_id = a.chi_nhanh_id and b.loai_quy = a.loai_quy and b.ngay = a.ngay and b.huong = a.huong
     where a.so_tien is distinct from b.so_tien
    limit 200
  loop
    v_khoa := v_khoa || r.khoa;
    -- Người vừa đóng thì im: Đã xử lý 24 giờ, Bỏ qua 30 ngày (cùng kiểu cảnh báo kho 0432).
    if exists (select 1 from public.canh_bao c where c.khoa_trung = r.khoa and c.trang_thai <> 'mo' and c.xu_ly_boi is not null
                and c.xu_ly_luc > now() - case c.trang_thai when 'bo_qua' then interval '30 days' else interval '24 hours' end) then
      continue;
    end if;
    insert into public.canh_bao (mang, loai, muc_do, chi_nhanh_id, doi_tuong_bang, doi_tuong_id, khoa_trung, noi_dung, so_lieu, bao_lan_cuoi)
      values ('noi_bo', r.loai, 'do', r.chi_nhanh_id, r.bang, r.dt, r.khoa, r.noi_dung, r.so_lieu, now())
    on conflict (khoa_trung) where trang_thai = 'mo'
    do update set noi_dung = excluded.noi_dung, so_lieu = excluded.so_lieu, bao_lan_cuoi = now();
  end loop;

  -- Hết lệch thì tự đóng. Lượt đầy 200 dòng thì không đóng (có thể còn lệch chưa đọc tới).
  if coalesce(cardinality(v_khoa), 0) < 200 then
    update public.canh_bao set trang_thai = 'da_xu_ly', xu_ly_luc = now(), ly_do_xu_ly = 'tu_het'
     where trang_thai = 'mo' and mang = 'noi_bo' and loai in ('lech_thu_hoa_don', 'lech_so_quy') and not (khoa_trung = any (v_khoa));
  end if;

  return (select count(*)::int from public.canh_bao where trang_thai = 'mo' and mang = 'noi_bo');
end $function$;

-- Tính lại bảng tổng hợp theo quy tắc mới (trả về số cặp chi nhánh-ngày đã tính lại).
select public.tinh_lai_quy_tt_ngay();

-- 0436 — Kế toán đợt 2 (mục 10.2): đối chiếu chéo 23h, bước đầu chỉ hai cặp đơn giản nhất, 90 ngày gần nhất.
--  a) Đã thu trên hoá đơn  <>  tổng thanh_toan của hoá đơn (hoá đơn đã huỷ thì tiền ròng phải bằng 0).
--  b) Số tiền thu/hoàn mà Sổ quỹ đang dùng (quy_tt_ngay, 0306)  <>  tổng thanh_toan theo chi nhánh/quỹ/ngày.
-- Chỉ đọc chứng từ và ghi canh_bao (mang 'noi_bo'). Không gửi Zalo. Chưa đối chiếu sao kê.
begin;
set local lock_timeout = '4s';

create function public.quet_noi_bo() returns int language plpgsql set search_path = public, pg_temp as $$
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
end $$;

revoke all on function public.quet_noi_bo() from public, anon, authenticated;
grant execute on function public.quet_noi_bo() to service_role;

-- 23h giờ VN = 16h UTC. PGlite khi kiểm thử không có pg_cron thì bỏ qua.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'quet-noi-bo';
    perform cron.schedule('quet-noi-bo', '0 16 * * *', 'select public.quet_noi_bo()');
  end if;
end $$;

select public.khoa_tat_ca_bang();
commit;
notify pgrst, 'reload schema';

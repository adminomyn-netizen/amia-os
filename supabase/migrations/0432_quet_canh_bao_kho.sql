-- 0432 — Báo động kho (thiết kế mục 1.2, 1.3): mức tồn, view tồn hiện tại, hàm quét + pg_cron 15 phút.
-- Chỉ đọc sổ kho và ghi bảng canh_bao; không chặn gì. Lô/hạn dùng lại view v_ton_lo (0037, FEFO).
set lock_timeout = '4s';

alter table public.san_pham
  add column if not exists ton_toi_da numeric(14,3) check (ton_toi_da >= 0),
  add column if not exists so_ngay_canh_bao_han int not null default 60,
  add column if not exists so_ngay_do_han int not null default 30,
  add column if not exists ngay_giao_hang_ncc int not null default 3;

create table public.ton_muc_chi_nhanh (
  chi_nhanh_id uuid not null references public.chi_nhanh (id),
  san_pham_id uuid not null references public.san_pham (id),
  ton_toi_thieu numeric(14,3) check (ton_toi_thieu >= 0),
  ton_toi_da numeric(14,3) check (ton_toi_da >= 0),
  primary key (chi_nhanh_id, san_pham_id)
);

-- Tồn hiện tại + mức tối thiểu/tối đa (mức riêng chi nhánh đè mức chung) + xuất tiêu hao ròng bình quân 14 ngày.
-- Loại xuất tiêu hao giống src/lib/kho-phan-tich.ts.
create view public.v_ton_hien_tai with (security_invoker = true) as
with so as (
  select chi_nhanh_id, san_pham_id, sum(so_luong) as ton,
         greatest(0, coalesce(-sum(so_luong) filter (where tao_luc >= now() - interval '14 days'
           and (loai in ('xuat_ban','cap_ca','xuat_khan','xuat_noi_bo','tra_ca') or (loai = 'dieu_chinh' and hoa_don_id is not null))), 0)) / 14.0 as xuat_bq
    from public.kho_so_cai group by chi_nhanh_id, san_pham_id
), cap as (
  select chi_nhanh_id, san_pham_id from so
  union select chi_nhanh_id, san_pham_id from public.ton_muc_chi_nhanh
)
select c.chi_nhanh_id, c.san_pham_id,
       coalesce(so.ton, 0)::numeric(14,3) as ton,
       coalesce(m.ton_toi_thieu, p.ton_toi_thieu) as ton_toi_thieu,
       coalesce(m.ton_toi_da, p.ton_toi_da) as ton_toi_da,
       round(coalesce(so.xuat_bq, 0), 4) as xuat_bq_14n,
       case when so.xuat_bq > 0 then round(greatest(so.ton, 0) / so.xuat_bq, 1) end as so_ngay_du_dung
  from cap c
  join public.san_pham p on p.id = c.san_pham_id
  left join so on so.chi_nhanh_id = c.chi_nhanh_id and so.san_pham_id = c.san_pham_id
  left join public.ton_muc_chi_nhanh m on m.chi_nhanh_id = c.chi_nhanh_id and m.san_pham_id = c.san_pham_id;

-- Ghi 1 cảnh báo. Đang mở thì cập nhật số đo; người vừa đóng thì im (Đã xử lý: 24 giờ, Bỏ qua: 30 ngày,
-- cảnh báo theo sự việc p_mot_lan: không báo lại nữa).
create or replace function public.ghi_canh_bao_kho(p_loai text, p_muc text, p_cn uuid, p_bang text, p_id text, p_khoa text, p_noi_dung text, p_so_lieu jsonb, p_mot_lan boolean default false)
returns void language plpgsql as $$
begin
  if exists (select 1 from public.canh_bao c where c.khoa_trung = p_khoa and c.trang_thai <> 'mo' and c.xu_ly_boi is not null
              and (p_mot_lan or c.xu_ly_luc > now() - case c.trang_thai when 'bo_qua' then interval '30 days' else interval '24 hours' end)) then
    return;
  end if;
  insert into public.canh_bao (mang, loai, muc_do, chi_nhanh_id, doi_tuong_bang, doi_tuong_id, khoa_trung, noi_dung, so_lieu, bao_lan_cuoi)
    values ('kho', p_loai, p_muc, p_cn, p_bang, p_id, p_khoa, p_noi_dung, p_so_lieu, now())
  on conflict (khoa_trung) where trang_thai = 'mo'
  do update set muc_do = excluded.muc_do, noi_dung = excluded.noi_dung, so_lieu = excluded.so_lieu, bao_lan_cuoi = now();
end $$;

create or replace function public.quet_canh_bao_kho() returns int language plpgsql as $$
declare
  r record;
  v_khoa text[] := '{}';
  v_k text;
  v_loai text;
  v_muc text;
  v_nd text;
  v_hn date := public.hom_nay();
  v_pct numeric := coalesce((select nullif(gia_tri, '')::numeric from public.cau_hinh where khoa = 'canh_bao.kiem_ke_pct'), 2);
  v_tien numeric := coalesce((select nullif(gia_tri, '')::numeric from public.cau_hinh where khoa = 'canh_bao.kiem_ke_tien'), 500000);
begin
  -- Hai lượt quét chồng nhau thì lượt sau chờ.
  perform pg_advisory_xact_lock(hashtext('quet_canh_bao_kho'));

  -- ── Theo mức tồn ──
  for r in
    select t.*, p.ten, p.don_vi, p.ngay_giao_hang_ncc, c.ten as cn_ten,
           exists (select 1 from public.kho_so_cai s where s.chi_nhanh_id = t.chi_nhanh_id and s.san_pham_id = t.san_pham_id and s.so_luong < 0
                    and s.loai in ('xuat_ban','cap_ca','xuat_khan','xuat_noi_bo') and s.tao_luc >= now() - interval '30 days') as xuat30,
           exists (select 1 from public.kho_so_cai s where s.chi_nhanh_id = t.chi_nhanh_id and s.san_pham_id = t.san_pham_id and s.so_luong < 0
                    and s.loai in ('xuat_ban','cap_ca','xuat_khan','xuat_noi_bo') and s.tao_luc >= now() - interval '90 days') as xuat90,
           exists (select 1 from public.kho_so_cai s where s.chi_nhanh_id = t.chi_nhanh_id and s.san_pham_id = t.san_pham_id and s.tao_luc <= now() - interval '90 days') as co_tu_90
      from public.v_ton_hien_tai t
      join public.san_pham p on p.id = t.san_pham_id and p.hoat_dong and p.theo_doi_kho
      join public.chi_nhanh c on c.id = t.chi_nhanh_id and c.hoat_dong
  loop
    v_loai := null;
    if r.ton < 0 then
      v_loai := 'ton_am'; v_muc := 'do';
      v_nd := format('%s: %s tồn ÂM %s %s. Kiểm lại phiếu xuất gần nhất, kiểm kê hoặc điều chỉnh.', r.cn_ten, r.ten, trim_scale(r.ton), r.don_vi);
    elsif r.ton = 0 and r.xuat30 then
      v_loai := 'het_hang'; v_muc := 'do';
      v_nd := format('%s: HẾT %s (có xuất trong 30 ngày).', r.cn_ten, r.ten);
    elsif r.ton > 0 and r.so_ngay_du_dung is not null and r.so_ngay_du_dung <= r.ngay_giao_hang_ncc + 2 then
      v_loai := 'sap_het'; v_muc := 'do';
      v_nd := format('%s: %s còn đủ dùng %s ngày, nhà cung cấp giao mất %s ngày, nên đặt ngay.', r.cn_ten, r.ten, trim_scale(r.so_ngay_du_dung), r.ngay_giao_hang_ncc);
    elsif r.ton_toi_thieu > 0 and r.ton < r.ton_toi_thieu then
      v_loai := 'ton_thap'; v_muc := 'vang';
      v_nd := format('%s: %s còn %s %s, mức tối thiểu %s.%s', r.cn_ten, r.ten, trim_scale(r.ton), r.don_vi, trim_scale(r.ton_toi_thieu),
                     case when r.ton_toi_da > r.ton then format(' Gợi ý đặt %s (tới mức tối đa).', trim_scale(r.ton_toi_da - r.ton)) else '' end);
    end if;
    if v_loai is not null then
      v_k := format('%s:%s:%s', v_loai, r.chi_nhanh_id, r.san_pham_id);
      v_khoa := v_khoa || v_k;
      perform public.ghi_canh_bao_kho(v_loai, v_muc, r.chi_nhanh_id, 'san_pham', r.san_pham_id::text, v_k, v_nd,
        jsonb_build_object('ton', r.ton, 'toi_thieu', r.ton_toi_thieu, 'toi_da', r.ton_toi_da, 'xuat_bq_14n', r.xuat_bq_14n));
    end if;

    if r.ton_toi_da > 0 and r.ton > r.ton_toi_da then
      v_k := format('vuot_toi_da:%s:%s', r.chi_nhanh_id, r.san_pham_id);
      v_khoa := v_khoa || v_k;
      perform public.ghi_canh_bao_kho('vuot_toi_da', 'xanh', r.chi_nhanh_id, 'san_pham', r.san_pham_id::text, v_k,
        format('%s: ôm hàng %s, tồn %s %s, tối đa %s.', r.cn_ten, r.ten, trim_scale(r.ton), r.don_vi, trim_scale(r.ton_toi_da)),
        jsonb_build_object('ton', r.ton, 'toi_da', r.ton_toi_da));
    end if;
    if r.ton > 0 and not r.xuat90 and r.co_tu_90 then
      v_k := format('hang_dung:%s:%s', r.chi_nhanh_id, r.san_pham_id);
      v_khoa := v_khoa || v_k;
      perform public.ghi_canh_bao_kho('hang_dung', 'xanh', r.chi_nhanh_id, 'san_pham', r.san_pham_id::text, v_k,
        format('%s: %s còn %s %s mà 90 ngày không xuất.', r.cn_ten, r.ten, trim_scale(r.ton), r.don_vi), jsonb_build_object('ton', r.ton));
    end if;
  end loop;

  -- ── Theo lô / hạn dùng (mỗi lô chỉ một mức: quá hạn > đỏ hạn > cận hạn) ──
  for r in
    select l.chi_nhanh_id, l.san_pham_id, l.so_lo, l.han_dung, l.con_lai, p.ten, p.don_vi, p.so_ngay_canh_bao_han, p.so_ngay_do_han, c.ten as cn_ten
      from public.v_ton_lo l
      join public.san_pham p on p.id = l.san_pham_id and p.hoat_dong and p.theo_doi_kho
      join public.chi_nhanh c on c.id = l.chi_nhanh_id and c.hoat_dong
     where l.con_lai > 0 and l.han_dung is not null
  loop
    if r.han_dung < v_hn then
      v_loai := 'qua_han'; v_muc := 'do';
      v_nd := format('%s: %s lô %s đã QUÁ HẠN %s, còn %s %s. Không được dùng, lập phiếu huỷ.', r.cn_ten, r.ten, coalesce(nullif(r.so_lo, ''), '(không số)'), to_char(r.han_dung, 'DD/MM/YYYY'), trim_scale(r.con_lai), r.don_vi);
    elsif r.han_dung - v_hn <= r.so_ngay_do_han then
      v_loai := 'do_han'; v_muc := 'do';
      v_nd := format('%s: %s lô %s hết hạn %s (còn %s ngày), còn %s %s.', r.cn_ten, r.ten, coalesce(nullif(r.so_lo, ''), '(không số)'), to_char(r.han_dung, 'DD/MM/YYYY'), r.han_dung - v_hn, trim_scale(r.con_lai), r.don_vi);
    elsif r.han_dung - v_hn <= r.so_ngay_canh_bao_han then
      v_loai := 'can_han'; v_muc := 'vang';
      v_nd := format('%s: %s lô %s hết hạn %s, còn %s %s, ưu tiên dùng trước.', r.cn_ten, r.ten, coalesce(nullif(r.so_lo, ''), '(không số)'), to_char(r.han_dung, 'DD/MM/YYYY'), trim_scale(r.con_lai), r.don_vi);
    else
      continue;
    end if;
    v_k := format('%s:%s:%s:%s:%s', v_loai, r.chi_nhanh_id, r.san_pham_id, r.so_lo, r.han_dung);
    v_khoa := v_khoa || v_k;
    perform public.ghi_canh_bao_kho(v_loai, v_muc, r.chi_nhanh_id, 'san_pham', r.san_pham_id::text, v_k, v_nd,
      jsonb_build_object('so_lo', r.so_lo, 'han_dung', r.han_dung, 'con_lai', r.con_lai));
  end loop;

  -- ── Phiếu chuyển kho gửi quá 24 giờ chưa nhận (báo cho chi nhánh nhận) ──
  for r in
    select f.id, f.ma, f.den_chi_nhanh_id, f.gui_luc, f.so_luong_gui, p.ten, p.don_vi, a.ten as tu_ten, b.ten as den_ten
      from public.phieu_chuyen_kho f
      join public.san_pham p on p.id = f.san_pham_id
      join public.chi_nhanh a on a.id = f.tu_chi_nhanh_id
      join public.chi_nhanh b on b.id = f.den_chi_nhanh_id
     where f.trang_thai = 'dang_chuyen' and f.gui_luc < now() - interval '24 hours'
  loop
    v_k := 'chuyen_kho_treo:' || r.id;
    v_khoa := v_khoa || v_k;
    perform public.ghi_canh_bao_kho('chuyen_kho_treo', 'vang', r.den_chi_nhanh_id, 'phieu_chuyen_kho', r.id::text, v_k,
      format('Phiếu %s: %s %s %s từ %s sang %s gửi quá 24 giờ chưa xác nhận nhận.', r.ma, trim_scale(r.so_luong_gui), r.don_vi, r.ten, r.tu_ten, r.den_ten), null);
  end loop;

  -- ── Sự việc (mỗi dòng báo một lần, người đóng rồi không báo lại) ──
  -- Chênh kiểm kê của phiếu đã nộp / đã duyệt trong 30 ngày.
  for r in
    select d.id, d.ton_so, d.ton_thuc, k.ma, k.chi_nhanh_id, p.ten, p.don_vi, c.ten as cn_ten,
           abs(d.ton_thuc - d.ton_so) * coalesce(p.gia_nhap_don_vi, 0) as gia_tri
      from public.phieu_kiem_ke_dong d
      join public.phieu_kiem_ke k on k.id = d.phieu_id and k.trang_thai in ('cho_duyet','da_duyet') and k.loai in ('thang','dot_xuat') and k.ngay >= v_hn - 30
      join public.san_pham p on p.id = d.san_pham_id
      join public.chi_nhanh c on c.id = k.chi_nhanh_id
     where d.ton_thuc is not null and d.ton_thuc <> d.ton_so
       and (abs(d.ton_thuc - d.ton_so) > abs(d.ton_so) * v_pct / 100 or abs(d.ton_thuc - d.ton_so) * coalesce(p.gia_nhap_don_vi, 0) > v_tien)
  loop
    perform public.ghi_canh_bao_kho('chenh_kiem_ke', 'do', r.chi_nhanh_id, 'phieu_kiem_ke_dong', r.id::text, 'chenh_kiem_ke:' || r.id,
      format('%s: kiểm kê %s, %s lệch %s %s (sổ %s, đếm %s). Ghi lý do và người chịu.', r.cn_ten, r.ma, r.ten, trim_scale(r.ton_thuc - r.ton_so), r.don_vi, trim_scale(r.ton_so), trim_scale(r.ton_thuc)),
      jsonb_build_object('gia_tri_lech', round(r.gia_tri)), true);
  end loop;

  -- Đơn giá nhập lệch > 10% so lần nhập trước (7 ngày gần nhất). Màn hình chỉ cho người có gia_von.xem; câu báo không ghi giá.
  for r in
    select s.id, s.chi_nhanh_id, s.san_pham_id, s.don_gia, t.don_gia as gia_truoc, p.ten, c.ten as cn_ten
      from public.kho_so_cai s
      join public.san_pham p on p.id = s.san_pham_id
      join public.chi_nhanh c on c.id = s.chi_nhanh_id
      join lateral (select x.don_gia from public.kho_so_cai x where x.san_pham_id = s.san_pham_id and x.loai = 'nhap' and x.don_gia > 0 and x.id < s.id order by x.id desc limit 1) t on true
     where s.loai = 'nhap' and s.don_gia > 0 and s.tao_luc >= now() - interval '7 days' and abs(s.don_gia - t.don_gia) > t.don_gia * 0.10
  loop
    perform public.ghi_canh_bao_kho('nhap_gia_lech', 'do', r.chi_nhanh_id, 'kho_so_cai', r.id::text, 'nhap_gia_lech:' || r.id,
      format('%s: đơn giá nhập %s lệch hơn 10%% so lần nhập trước. Kiểm lại phiếu nhập.', r.cn_ten, r.ten),
      jsonb_build_object('don_gia', r.don_gia, 'gia_truoc', r.gia_truoc), true);
  end loop;

  -- ── Tự đóng ──: điều kiện theo trạng thái không còn thì đóng 'tu_het'. Sự việc chỉ tự đóng khi phiếu kiểm kê bị từ chối.
  update public.canh_bao set trang_thai = 'da_xu_ly', xu_ly_luc = now(), ly_do_xu_ly = 'tu_het'
   where trang_thai = 'mo' and mang = 'kho'
     and loai in ('ton_am','het_hang','sap_het','ton_thap','vuot_toi_da','hang_dung','qua_han','do_han','can_han','chuyen_kho_treo')
     and not (khoa_trung = any (v_khoa));
  update public.canh_bao cb set trang_thai = 'da_xu_ly', xu_ly_luc = now(), ly_do_xu_ly = 'tu_het'
   where cb.trang_thai = 'mo' and cb.loai = 'chenh_kiem_ke'
     and exists (select 1 from public.phieu_kiem_ke_dong d join public.phieu_kiem_ke k on k.id = d.phieu_id where d.id::text = cb.doi_tuong_id and k.trang_thai = 'tu_choi');

  return (select count(*)::int from public.canh_bao where trang_thai = 'mo' and mang = 'kho');
end $$;

revoke all on function public.ghi_canh_bao_kho(text, text, uuid, text, text, text, text, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.quet_canh_bao_kho() from public, anon, authenticated;
grant execute on function public.ghi_canh_bao_kho(text, text, uuid, text, text, text, text, jsonb, boolean) to service_role;
grant execute on function public.quet_canh_bao_kho() to service_role;

-- Mỗi 15 phút, nếu máy có pg_cron (PGlite khi kiểm thử thì bỏ qua).
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'quet-canh-bao-kho';
    perform cron.schedule('quet-canh-bao-kho', '*/15 * * * *', 'select public.quet_canh_bao_kho()');
  end if;
end $$;

reset lock_timeout;
select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

-- 0364 — ĐỊNH KỲ: "lần đến cuối" tính thêm hoá đơn hoàn thành và buổi thực hiện (trừ buổi thẻ).
-- Lỗi Hero báo 29/11 (khách KHAVI20004404, chị Cao Thị Ngọc Ly): Định kỳ chỉ nhìn lan_den_cuoi SalonHero + lịch hoàn thành nên ghi "lần cuối 29/10" trong khi hồ sơ đã có dịch vụ gần hơn (buổi làm chưa gắn lịch hoàn thành) → nhân viên mời nhầm.
-- Sửa: lc = muộn nhất của lan_den_cuoi, lịch hoàn thành, hoá đơn hoàn thành (không tính số dư đầu), buổi thực hiện da_lam — cùng cách tính với danh sách khách (ds_khach) và tái khám (ds_tai_kham). Chỉ đổi mục 5 (định kỳ) của cham_soc_ung_vien; các loại khác giữ nguyên (nội dung còn lại sao nguyên văn từ 0330).
CREATE OR REPLACE FUNCTION public.cham_soc_ung_vien(p_cn uuid DEFAULT NULL::uuid, p_loai text DEFAULT NULL::text, p_sau_dt integer DEFAULT NULL::integer)
 RETURNS TABLE(loai text, khach_id uuid, ngay_goc date, lich_id uuid, moc integer, chi_nhanh_id uuid)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with cfg as (
    select public.hom_nay() hn,
           greatest(coalesce(p_sau_dt, public.cau_hinh_so('cs_sau_dt_ngay', 3)), 0) n_sdt,
           greatest(public.cau_hinh_so('cs_sau_dt_cua_so', 3), 1) w_sdt,
           greatest(public.cau_hinh_so('cs_khong_den_ngay', 14), 1) n_kd,
           greatest(public.cau_hinh_so('cs_den_khong_mua_ngay', 7), 1) n_dkm,
           greatest(public.cau_hinh_so('cs_sinh_nhat_truoc', 3), 0) n_sn,
           greatest(public.cau_hinh_so('cs_dinh_ky_cua_so', 7), 1) w_dk),
  moc as (select m.m, (cfg.hn - make_interval(months => m.m))::date den from cfg cross join unnest(array[1, 3, 6, 12]) m (m))
  -- 1) Nhắc lịch NGÀY MAI
  (select distinct on (l.khach_id) 'nhac_lich'::text, l.khach_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date, l.id, null::int, l.chi_nhanh_id
     from public.lich_hen l cross join cfg
    where (p_loai is null or p_loai = 'nhac_lich') and l.trang_thai in ('chua_xac_nhan', 'da_xac_nhan')
      and l.bat_dau >= (cfg.hn + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' and l.bat_dau < (cfg.hn + 2)::timestamp at time zone 'Asia/Ho_Chi_Minh'
      and (p_cn is null or l.chi_nhanh_id = p_cn)
    order by l.khach_id, l.bat_dau)
  union all
  -- 2) Hẹn KHÔNG ĐẾN và 3) HUỶ lịch: lịch mới nhất của khách trong cửa sổ, sau đó khách chưa có lịch/lần đến nào khác
  (select distinct on (l.khach_id) case l.trang_thai when 'khong_den' then 'khong_den' else 'huy_lich' end, l.khach_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date, l.id, null::int, l.chi_nhanh_id
     from public.lich_hen l cross join cfg
    where l.trang_thai in ('khong_den', 'huy')
      and (p_loai is null or p_loai = case l.trang_thai when 'khong_den' then 'khong_den' else 'huy_lich' end)
      and l.bat_dau >= (cfg.hn - cfg.n_kd)::timestamp at time zone 'Asia/Ho_Chi_Minh' and l.bat_dau < (cfg.hn + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
      and (p_cn is null or l.chi_nhanh_id = p_cn)
      and not exists (select 1 from public.lich_hen l2 where l2.khach_id = l.khach_id and l2.bat_dau > l.bat_dau and l2.trang_thai not in ('huy', 'khong_den'))
    order by l.khach_id, l.bat_dau desc)
  union all
  -- 4) SAU ĐIỀU TRỊ: lần hoàn thành mới nhất của khách, cách đây N..N+w-1 ngày
  (select distinct on (l.khach_id) 'sau_dieu_tri'::text, l.khach_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date, l.id, null::int, l.chi_nhanh_id
     from public.lich_hen l cross join cfg
    where (p_loai is null or p_loai = 'sau_dieu_tri') and l.trang_thai = 'hoan_thanh'
      and l.bat_dau >= (cfg.hn - cfg.n_sdt - cfg.w_sdt + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh' and l.bat_dau < (cfg.hn - cfg.n_sdt + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
      and (p_cn is null or l.chi_nhanh_id = p_cn)
      and not exists (select 1 from public.lich_hen l2 where l2.khach_id = l.khach_id and l2.trang_thai = 'hoan_thanh' and l2.bat_dau > l.bat_dau)
    order by l.khach_id, l.bat_dau desc)
  union all
  -- 5) ĐỊNH KỲ 1/3/6/12 tháng sau lần đến cuối (lần đến cuối = muộn nhất của lan_den_cuoi SalonHero, lịch hoàn thành, hoá đơn hoàn thành VÀ buổi thực hiện/trừ thẻ — 0364)
  (select 'dinh_ky'::text, t.khach_id, t.lc, null::uuid, moc.m, t.chi_nhanh_id
     from (
       select u.khach_id, u.chi_nhanh_id,
              greatest(k.lan_den_cuoi,
                       (select max((l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date) from public.lich_hen l where l.khach_id = u.khach_id and l.trang_thai = 'hoan_thanh'),
                       (select max(h.ngay_hd) from public.hoa_don h where h.khach_id = u.khach_id and h.trang_thai = 'hoan_thanh' and not h.la_so_du_dau),
                       (select max(b.ngay_lam) from public.buoi_thuc_hien b where b.khach_id = u.khach_id and b.trang_thai = 'da_lam')) lc
         from (
           select k0.id khach_id, k0.chi_nhanh_id from public.khach_hang k0 cross join cfg join moc on k0.lan_den_cuoi between moc.den - (cfg.w_dk - 1) and moc.den
            where (p_loai is null or p_loai = 'dinh_ky') and not k0.danh_dau_mat and not k0.an_sh_xoa and (p_cn is null or k0.chi_nhanh_id = p_cn)
           union
           select l0.khach_id, k1.chi_nhanh_id from public.lich_hen l0 join public.khach_hang k1 on k1.id = l0.khach_id cross join cfg
             join moc on l0.bat_dau >= (moc.den - (cfg.w_dk - 1))::timestamp at time zone 'Asia/Ho_Chi_Minh' and l0.bat_dau < (moc.den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
            where (p_loai is null or p_loai = 'dinh_ky') and l0.trang_thai = 'hoan_thanh' and not k1.danh_dau_mat and not k1.an_sh_xoa and (p_cn is null or k1.chi_nhanh_id = p_cn)
           union
           select h0.khach_id, k2.chi_nhanh_id from public.hoa_don h0 join public.khach_hang k2 on k2.id = h0.khach_id cross join cfg
             join moc on h0.ngay_hd between moc.den - (cfg.w_dk - 1) and moc.den
            where (p_loai is null or p_loai = 'dinh_ky') and h0.trang_thai = 'hoan_thanh' and not h0.la_so_du_dau and not k2.danh_dau_mat and not k2.an_sh_xoa and (p_cn is null or k2.chi_nhanh_id = p_cn)
           union
           select b0.khach_id, k3.chi_nhanh_id from public.buoi_thuc_hien b0 join public.khach_hang k3 on k3.id = b0.khach_id cross join cfg
             join moc on b0.ngay_lam between moc.den - (cfg.w_dk - 1) and moc.den
            where (p_loai is null or p_loai = 'dinh_ky') and b0.trang_thai = 'da_lam' and not k3.danh_dau_mat and not k3.an_sh_xoa and (p_cn is null or k3.chi_nhanh_id = p_cn)) u
         join public.khach_hang k on k.id = u.khach_id
     ) t
     cross join cfg
     join moc on t.lc between moc.den - (cfg.w_dk - 1) and moc.den
    where not exists (select 1 from public.lich_hen l3 where l3.khach_id = t.khach_id and l3.bat_dau >= now() and l3.trang_thai in ('chua_xac_nhan', 'da_xac_nhan', 'cho_phuc_vu', 'dang_phuc_vu')))
  union all
  -- 6) SINH NHẬT hôm nay → +N ngày (so theo tháng-ngày, ngày gốc = sinh nhật năm nay)
  (select 'sinh_nhat'::text, k.id, s.d, null::uuid, null::int, k.chi_nhanh_id
     from cfg
     cross join lateral (select (cfg.hn + i)::date d from generate_series(0, cfg.n_sn) i) s
     join public.khach_hang k on (extract(month from k.ngay_sinh)::int * 100 + extract(day from k.ngay_sinh)::int) = (extract(month from s.d)::int * 100 + extract(day from s.d)::int)
    where (p_loai is null or p_loai = 'sinh_nhat') and not k.danh_dau_mat and not k.an_sh_xoa and k.ngay_sinh is not null and (p_cn is null or k.chi_nhanh_id = p_cn))
  union all
  -- 7) ĐẾN MÀ KHÔNG MUA: lịch hoàn thành 1..N ngày qua, không hoá đơn (cùng lịch hoặc cùng ngày), không buổi trừ thẻ
  (select distinct on (l.khach_id) 'den_khong_mua'::text, l.khach_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date, l.id, null::int, l.chi_nhanh_id
     from public.lich_hen l cross join cfg
    where (p_loai is null or p_loai = 'den_khong_mua') and l.trang_thai = 'hoan_thanh'
      and l.bat_dau >= (cfg.hn - cfg.n_dkm)::timestamp at time zone 'Asia/Ho_Chi_Minh' and l.bat_dau < cfg.hn::timestamp at time zone 'Asia/Ho_Chi_Minh'
      and (p_cn is null or l.chi_nhanh_id = p_cn)
      and not exists (select 1 from public.hoa_don h where h.khach_id = l.khach_id and h.ngay_hd = (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date and h.trang_thai in ('hoan_thanh', 'nhap'))
      and not exists (select 1 from public.hoa_don h where h.lich_hen_id = l.id and h.trang_thai in ('hoan_thanh', 'nhap'))
      and not exists (select 1 from public.buoi_thuc_hien b where b.khach_id = l.khach_id and b.ngay_lam = (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date and b.trang_thai = 'da_lam')
      and not exists (select 1 from public.buoi_thuc_hien b where b.lich_hen_id = l.id and b.trang_thai = 'da_lam')
    order by l.khach_id, l.bat_dau desc);
$function$;

notify pgrst, 'reload schema';

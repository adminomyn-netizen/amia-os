-- 0373 — TRANG "GỢI Ý LỊCH HẸN" (nhân viên đề xuất qua chị Lâm 02/12/2026):
--  1) Khách đã có BẤT KỲ lịch hẹn sắp tới thì không gợi ý nữa (trước đây chỉ ẩn khi lịch đó gồm đúng dịch vụ gợi ý).
--  2) Hàm mới ds_khach_the_con_buoi: MỖI KHÁCH MỘT DÒNG, khách có thẻ liệu trình còn buổi + còn hạn mà đã quá p_ngay ngày (mặc định 7) chưa tới,
--     chưa có lịch sắp tới. Mốc "chưa tới" = muộn nhất của lan_den_cuoi, lịch hẹn hoàn thành, buổi thực hiện thẻ. Quá p_tre ngày thì thôi (khách thẻ cũ nhiều năm).
--     Trạng thái xử lý dùng chung bảng tai_kham_xu_ly (khách, ngày làm gần nhất) như trang Nhắc tái khám.
-- Chỉ thay/thêm hàm, không đụng dữ liệu, không gửi tin cho khách.
set lock_timeout = '4s';

create or replace function public.ds_goi_y_lich(p_cn uuid default null, p_dich_vu uuid default null, p_loai text default null, p_bao_truoc int default null,
  p_tre_toi_da int default null, p_tt text default 'can', p_khach uuid default null, p_gioi_han int default 500, p_nhom uuid default null)
returns table (tong bigint, khach_id uuid, ma text, ho_ten text, dien_thoai text, dich_vu_id uuid, ten_dich_vu text, loai text, so_ngay int, lan_cuoi date,
               den_han date, so_ngay_con int, ke_tiep_ngay date, lich_sap_toi date, trang_thai text, ghi_chu text, nhac_id uuid, chi_nhanh_id uuid)
language sql stable as $$
  with cfg as (
    select public.hom_nay() hn,
           coalesce(p_bao_truoc, public.cau_hinh_so('goi_y_lich_bao_truoc_ngay', 3)) bt,
           coalesce(p_tre_toi_da, public.cau_hinh_so('goi_y_lich_tre_toi_da_ngay', 60)) tt),
  dv as (
    select d.id, d.ten, d.khoang_cach_ngay kc, d.tai_kham_sau_ngay tk
      from public.dich_vu d
     where (d.khoang_cach_ngay is not null or d.tai_kham_sau_ngay is not null)
       and (p_dich_vu is null or d.id = p_dich_vu) and (p_nhom is null or d.nhom_id = p_nhom)),
  moc as (select cfg.hn - (select coalesce(max(greatest(coalesce(dv.kc, 0), coalesce(dv.tk, 0))), 0) from dv) - cfg.tt - 1 tu from cfg),
  -- Tên → dịch vụ (dòng hoá đơn lịch sử không có mã): ưu tiên dịch vụ đã đặt khoảng cách, rồi đang hoạt động.
  ten_dv as (
    select distinct on (lower(btrim(d.ten))) lower(btrim(d.ten)) k, d.id
      from public.dich_vu d
     order by lower(btrim(d.ten)), (d.khoang_cach_ngay is not null or d.tai_kham_sau_ngay is not null) desc, d.hoat_dong desc, d.id),
  ten_goi as (
    select lower(btrim(g.ten)) k, (array_agg(distinct gd.dich_vu_id))[1] id
      from public.goi_the g join public.goi_the_dich_vu gd on gd.goi_id = g.id
     group by 1 having count(distinct gd.dich_vu_id) = 1),
  su as (
    select b.khach_id, b.dich_vu_id, b.ngay, b.chi_nhanh_id, b.ke_tiep_ngay
      from public.buoi_cho_lam b, moc where b.trang_thai = 'xong' and b.ngay >= moc.tu
    union all
    select b.khach_id, b.dich_vu_id, b.ngay_lam, b.chi_nhanh_id, null::date
      from public.buoi_thuc_hien b, moc where b.huy_luc is null and b.ngay_lam >= moc.tu
    union all
    select l.khach_id, x.dich_vu_id, (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date, l.chi_nhanh_id, null::date
      from public.lich_hen l join public.lich_hen_dich_vu x on x.lich_id = l.id, moc
     where l.trang_thai = 'hoan_thanh' and l.bat_dau >= (moc.tu::timestamp at time zone 'Asia/Ho_Chi_Minh')
    union all
    select h.khach_id, coalesce(d.dich_vu_id, td.id, tg.id), h.ngay_hd, h.chi_nhanh_id, null::date
      from public.hoa_don_dong d join public.hoa_don h on h.id = d.hoa_don_id
      cross join moc
      left join ten_dv td on d.dich_vu_id is null and td.k = lower(btrim(d.ten))
      left join ten_goi tg on d.dich_vu_id is null and td.id is null and tg.k = lower(btrim(d.ten))
     where h.trang_thai = 'hoan_thanh' and d.loai = 'dich_vu' and h.ngay_hd >= moc.tu and h.khach_id is not null),
  cuoi as (
    select su.khach_id, su.dich_vu_id, max(su.ngay) lc,
           (array_agg(su.chi_nhanh_id order by su.ngay desc) filter (where su.chi_nhanh_id is not null))[1] cn,
           (array_agg(su.ke_tiep_ngay order by su.ngay desc, su.ke_tiep_ngay desc nulls last))[1] kt
      from su join dv on dv.id = su.dich_vu_id
     where su.khach_id is not null and (p_khach is null or su.khach_id = p_khach)
     group by 1, 2),
  dong as (
    select c.*, dv.ten, 'buoi_ke'::text loai, dv.kc so_ngay, c.lc + dv.kc den from cuoi c join dv on dv.id = c.dich_vu_id where dv.kc is not null
    union all
    select c.*, dv.ten, 'tai_kham'::text, dv.tk, c.lc + dv.tk from cuoi c join dv on dv.id = c.dich_vu_id where dv.tk is not null),
  loc as (
    select d.*, k.ma, k.ho_ten, k.dien_thoai, coalesce(k.chi_nhanh_id, d.cn) cn2, x.trang_thai, x.ghi_chu, x.nhac_id,
           (select min((l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date) from public.lich_hen l
             where l.khach_id = d.khach_id and l.bat_dau >= now() and l.trang_thai in ('chua_xac_nhan', 'da_xac_nhan', 'cho_phuc_vu', 'dang_phuc_vu')) lich_sap_toi
      from dong d cross join cfg
      join public.khach_hang k on k.id = d.khach_id and (p_khach is not null or not k.an_sh_xoa)
      left join public.lich_goi_y_xu_ly x on x.khach_id = d.khach_id and x.dich_vu_id = d.dich_vu_id and x.loai = d.loai and x.lan_cuoi = d.lc
     where d.den <= cfg.hn + cfg.bt and d.den >= cfg.hn - cfg.tt
       and (p_loai is null or d.loai = p_loai)
       -- Tái khám chỉ có ý nghĩa gần ngày: trễ quá max(số ngày tái khám, 7) thì thôi; khách đã quay lại sau lần làm thì coi như đã tái khám.
       and (d.loai <> 'tai_kham' or (d.den >= cfg.hn - greatest(d.so_ngay, 7)
            and coalesce(k.lan_den_cuoi, d.lc) <= d.lc
            and not exists (select 1 from public.lich_hen l where l.khach_id = d.khach_id and l.trang_thai = 'hoan_thanh'
                             and l.bat_dau >= ((d.lc + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh') and l.bat_dau < now())))
       -- Khách đã có BẤT KỲ lịch hẹn sắp tới (dịch vụ nào cũng được) → coi như đã hẹn, không gợi ý nữa (nhân viên đề xuất 02/12/2026).
       and not exists (select 1 from public.lich_hen l
                        where l.khach_id = d.khach_id and l.bat_dau >= now()
                          and l.trang_thai in ('chua_xac_nhan', 'da_xac_nhan', 'cho_phuc_vu', 'dang_phuc_vu'))
       and (case coalesce(p_tt, 'can') when 'tat_ca' then true when 'can' then x.trang_thai is null or x.trang_thai = 'da_goi' else x.trang_thai = p_tt end))
  select count(*) over ()::bigint, l.khach_id, l.ma, l.ho_ten, l.dien_thoai, l.dich_vu_id, l.ten, l.loai, l.so_ngay, l.lc, l.den, (l.den - cfg.hn)::int,
         l.kt, l.lich_sap_toi, l.trang_thai, l.ghi_chu, l.nhac_id, l.cn2
    from loc l cross join cfg
   where (p_cn is null or l.cn2 = p_cn)
   -- Gọi trước: đến hạn hôm nay / sắp đến (gần nhất trước), rồi tới quá hạn (mới quá trước, quá lâu xuống cuối).
   order by (l.den < cfg.hn), abs(l.den - cfg.hn), l.ho_ten, l.khach_id, l.loai
   limit least(greatest(coalesce(p_gioi_han, 500), 1), 2000);
$$;


revoke all on function public.ds_goi_y_lich(uuid, uuid, text, int, int, text, uuid, int, uuid) from public, anon, authenticated;

create or replace function public.ds_khach_the_con_buoi(p_cn uuid default null, p_ngay int default 7, p_tre int default 60, p_tt text default 'can',
  p_khach uuid default null, p_gioi_han int default 2000)
returns table (tong bigint, khach_id uuid, ma text, ho_ten text, dien_thoai text, chi_nhanh_id uuid, so_the int, ma_the text, ten_goi text, so_buoi_con int,
               han_dung date, lan_cuoi date, so_ngay_chua_qua int, trang_thai text, ghi_chu text, nhac_id uuid)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with cfg as (select public.hom_nay() hn),
  the as (
    select t.khach_id, t.ma, t.chi_nhanh_id, t.ngay_cap, t.han_dung, g.ten ten_goi, s.con
      from public.the_khach t join public.goi_the g on g.id = t.goi_id cross join cfg
      cross join lateral (select coalesce(sum(c.so_buoi), 0)::int con from public.the_so_cai c where c.the_id = t.id) s
     where t.loai = 'lan' and t.trang_thai = 'hoat_dong' and s.con > 0 and (t.han_dung is null or t.han_dung >= cfg.hn)
       and (p_khach is null or t.khach_id = p_khach)),
  kh as (
    select x.khach_id, count(*)::int so_the, sum(x.con)::int con, min(x.han_dung) han_dung, max(x.ngay_cap) cap_cuoi,
           (array_agg(x.ma order by x.ngay_cap desc, x.ma))[1] ma_the, (array_agg(x.ten_goi order by x.ngay_cap desc, x.ma))[1] ten_goi,
           (array_agg(x.chi_nhanh_id order by x.ngay_cap desc, x.ma))[1] cn
      from the x group by x.khach_id),
  tinh as materialized (
    select kh.*, k.ma kma, k.ho_ten, k.dien_thoai, coalesce(k.chi_nhanh_id, kh.cn) cn2,
           greatest(k.lan_den_cuoi, kh.cap_cuoi,
             ((select max(l.bat_dau) from public.lich_hen l where l.khach_id = kh.khach_id and l.trang_thai = 'hoan_thanh') at time zone 'Asia/Ho_Chi_Minh')::date,
             (select max(b.ngay_lam) from public.buoi_thuc_hien b where b.khach_id = kh.khach_id and b.huy_luc is null)) lc
      from kh join public.khach_hang k on k.id = kh.khach_id and (p_khach is not null or not k.an_sh_xoa))
  select count(*) over ()::bigint, d.khach_id, d.kma, d.ho_ten, d.dien_thoai, d.cn2, d.so_the, d.ma_the, d.ten_goi, d.con, d.han_dung, d.lc, (cfg.hn - d.lc)::int,
         x.trang_thai, x.ghi_chu, x.nhac_id
    from tinh d cross join cfg
    left join public.tai_kham_xu_ly x on x.khach_id = d.khach_id and x.lan_cuoi = d.lc
   where d.lc <= cfg.hn - greatest(coalesce(p_ngay, 7), 0) and d.lc >= cfg.hn - greatest(coalesce(p_tre, 60), 1)
     and (p_cn is null or d.cn2 = p_cn)
     and not exists (select 1 from public.lich_hen l where l.khach_id = d.khach_id and l.bat_dau >= now() and l.trang_thai in ('chua_xac_nhan', 'da_xac_nhan', 'cho_phuc_vu', 'dang_phuc_vu'))
     and (case coalesce(p_tt, 'can') when 'tat_ca' then true when 'can' then x.trang_thai is null or x.trang_thai = 'da_goi' else x.trang_thai = p_tt end)
   order by d.lc desc, d.ho_ten, d.khach_id
   limit least(greatest(coalesce(p_gioi_han, 2000), 1), 2000);
$$;
revoke all on function public.ds_khach_the_con_buoi(uuid, int, int, text, uuid, int) from public, anon, authenticated;
notify pgrst, 'reload schema';
reset lock_timeout;

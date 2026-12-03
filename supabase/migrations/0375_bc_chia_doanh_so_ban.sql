-- 0375 — Báo cáo "Theo nhân viên" phải dùng được để tính hoa hồng (chị Lâm / chị Dung kế toán 3/12/2026):
-- 1) bc_ban_chia: từng dòng bán (thẻ, dịch vụ lẻ, sản phẩm) kèm người bán / tư vấn và tỉ lệ chia, doanh số và thực thu trong kỳ.
-- 2) bc_chi_tiet_ca: tên người kèm luôn tỉ lệ và số tiền được chia.
-- Thực thu lấy đúng bc_cs_hh_dong (nguồn của Bảng tính hoa hồng tháng) để hai nơi không lệch nhau.

create or replace function public.bc_ban_chia(p_tu date default null, p_den date default null, p_cn uuid default null)
returns table (dong_id uuid, hoa_don_id uuid, ma_hd text, ngay date, khach text, ten text, loai text, so_luong numeric, doanh_so numeric, thuc_thu numeric, tru_the_hd bigint, nguoi jsonb)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with s as (
    select v.dong_id, v.doanh_so from public.v_doanh_so_dong v join public.hoa_don h on h.id = v.hoa_don_id
     where v.ngay_hd between p_tu and p_den and (p_cn is null or v.chi_nhanh_id = p_cn) and v.doanh_so <> 0 and not h.la_so_du_dau),
  t as (select c.dong_id, c.tt from public.bc_cs_hh_dong(p_tu, p_den, p_cn) c),
  x as (select coalesce(s.dong_id, t.dong_id) dong_id, coalesce(s.doanh_so, 0) ds, coalesce(t.tt, 0) tt from s full join t on t.dong_id = s.dong_id)
  select d.id, h.id, h.ma, h.ngay_hd, k.ho_ten, d.ten, d.loai, d.so_luong::numeric, x.ds::numeric, x.tt::numeric,
         case when h.ngay_hd between p_tu and p_den then coalesce(r.tru_the, 0)::bigint else 0 end,
         coalesce((select jsonb_agg(jsonb_build_object('nv', c.nhan_vien_id, 'ten', n.ho_ten, 'vai', c.vai, 'tl', c.ti_le) order by c.vai, c.ti_le desc, n.ho_ten)
                     from public.dong_nhan_vien c join public.nhan_vien n on n.id = c.nhan_vien_id where c.dong_id = d.id and c.vai in ('ban', 'tu_van')), '[]'::jsonb)
    from x
    join public.hoa_don_dong d on d.id = x.dong_id
    join public.hoa_don h on h.id = d.hoa_don_id
    left join public.khach_hang k on k.id = h.khach_id
    left join public.v_hd_doanh_thu r on r.hoa_don_id = h.id
   order by h.ngay_hd desc, h.ma, d.id
$$;

create or replace function public.bc_chi_tiet_ca(p_tu date default null, p_den date default null, p_cn uuid default null, p_nv uuid default null,
                                                 p_loai text default null, p_tim text default null, p_so int default 50, p_tu_dong int default 0)
returns table (tong bigint, tong_ghi_cong bigint, nguon text, dong_id uuid, hoa_don_id uuid, ma_hd text, ngay date, khach_id uuid, khach text, ten text, loai text, ma_the text,
               so_luong numeric, tien_hd bigint, gia_tri_ca bigint, nguoi_ban text, nguoi_ban_the text, tu_van text, tri_lieu text, bac_si text, vai_nv text, ghi_cong bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with cc as materialized (select * from public.bc_ghi_cong(p_tu, p_den, p_cn)),
  ten as materialized (
    -- Mỗi người kèm tỉ lệ và số tiền được chia: "Tên 50%: 5.000.000; Tên 50%: 5.000.000".
    select c.dong_id, c.vai, string_agg(n.ho_ten || ' ' || trim_scale(round(c.ti_le, 2))::text || '%' || case when round(c.ds) <> 0 then ': ' || replace(to_char(round(c.ds), 'FM999,999,999,999,990'), ',', '.') else '' end, '; ' order by c.ti_le desc, n.ho_ten) ds_ten
      from cc c join public.nhan_vien n on n.id = c.nhan_vien_id group by c.dong_id, c.vai),
  cua_nv as materialized (
    select c.dong_id,
           string_agg(distinct case c.vai when 'phuc_vu' then 'Trị liệu' when 'tu_van' then 'Tư vấn' else 'Bán' end, ', ') vai_nv,
           coalesce(sum(c.ds) filter (where (c.loai = 'dich_vu' and c.vai = 'phuc_vu') or (c.loai in ('san_pham', 'goi_the') and c.vai = 'ban') or c.vai = 'tu_van'), 0) ghi_cong
      from cc c where c.nhan_vien_id = p_nv group by c.dong_id),
  x as (
    select 'hoa_don'::text nguon, d.id dong_id, h.id hoa_don_id, h.ma ma_hd, h.ngay_hd ngay, h.khach_id, d.ten,
           case when v.loai = 'dich_vu' and d.the_khach_sh_id is not null then 'dung_the' else v.loai end loai,
           t.ma ma_the, d.so_luong::numeric so_luong, round(v.doanh_so)::bigint tien_hd,
           case when v.loai = 'dich_vu' and d.the_khach_sh_id is not null and coalesce(t.so_buoi_tong, 0) > 0 then round(v.so_luong * t.tong_tien::numeric / t.so_buoi_tong)::bigint end gia_tri_ca,
           case when d.the_khach_sh_id is not null then t.hoa_don_dong_id end dong_ban_the, null::uuid bac_si_id, d.tao_luc
      from public.v_doanh_so_dong v
      join public.hoa_don_dong d on d.id = v.dong_id
      join public.hoa_don h on h.id = d.hoa_don_id
      left join public.the_khach t on t.sh_id = d.the_khach_sh_id
     where v.ngay_hd between p_tu and p_den and (p_cn is null or v.chi_nhanh_id = p_cn)
    union all
    select 'buoi'::text, b.id, null::uuid, null::text, b.ngay_lam, b.khach_id, dv.ten,
           case when b.the_id is null then 'dich_vu' else 'dung_the' end,
           t.ma, 1::numeric, null::bigint, b.doanh_thu_buoi::bigint,
           t.hoa_don_dong_id, b.bac_si_id, b.tao_luc
      from public.buoi_thuc_hien b
      join public.dich_vu dv on dv.id = b.dich_vu_id
      left join public.the_khach t on t.id = b.the_id
     where b.trang_thai = 'da_lam' and b.ngay_lam between p_tu and p_den and (p_cn is null or b.chi_nhanh_id = p_cn)
  ),
  loc as (
    select x.*, k.ho_ten khach, nv.vai_nv, coalesce(nv.ghi_cong, 0) ghi_cong
      from x
      left join public.khach_hang k on k.id = x.khach_id
      left join cua_nv nv on nv.dong_id = x.dong_id
     where (p_nv is null or nv.dong_id is not null or x.bac_si_id = p_nv)
       and (p_loai is null or x.loai = p_loai)
       and (p_tim is null or strpos(public.bo_dau(concat_ws(' ', k.ho_ten, x.ten, x.ma_hd, x.ma_the)), public.bo_dau(p_tim)) > 0)
  ),
  trang as (
    select loc.*, count(*) over () tong, case when p_nv is null then null else sum(loc.ghi_cong) over () end tong_ghi_cong
      from loc
     order by loc.ngay desc, loc.tao_luc desc, loc.dong_id
     limit greatest(p_so, 0) offset greatest(p_tu_dong, 0)
  )
  select r.tong, round(r.tong_ghi_cong)::bigint, r.nguon, r.dong_id, r.hoa_don_id, r.ma_hd, r.ngay, r.khach_id, r.khach, r.ten, r.loai, r.ma_the, r.so_luong, r.tien_hd, r.gia_tri_ca,
         (select ds_ten from ten where ten.dong_id = r.dong_id and ten.vai = 'ban'),
         (select string_agg(n.ho_ten, ', ' order by c.ti_le desc, n.ho_ten) from public.dong_nhan_vien c join public.nhan_vien n on n.id = c.nhan_vien_id where c.dong_id = r.dong_ban_the and c.vai = 'ban'),
         (select ds_ten from ten where ten.dong_id = r.dong_id and ten.vai = 'tu_van'),
         (select ds_ten from ten where ten.dong_id = r.dong_id and ten.vai = 'phuc_vu'),
         (select ho_ten from public.nhan_vien where id = r.bac_si_id),
         r.vai_nv, case when p_nv is null then null else round(r.ghi_cong)::bigint end
    from trang r
   order by r.ngay desc, r.tao_luc desc, r.dong_id
$$;

revoke all on function public.bc_ban_chia(date, date, uuid) from public, anon, authenticated;
revoke all on function public.bc_chi_tiet_ca(date, date, uuid, uuid, text, text, int, int) from public, anon, authenticated;
notify pgrst, 'reload schema';

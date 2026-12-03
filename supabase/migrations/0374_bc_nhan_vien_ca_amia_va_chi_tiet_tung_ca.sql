-- 0374 — Báo cáo "Theo nhân viên" thiếu ca làm trên AMIA OS + bảng "Chi tiết từng ca" (chị Lâm / chị Dung 3/12/2026).
-- Từ 17/11 ca dùng thẻ ghi ở buoi_thuc_hien (không còn là dòng hoá đơn như SalonHero) nên bc_nhan_vien_sh không đếm.
-- CHỈ THÊM hàm: bc_nhan_vien_sh cũ giữ nguyên cho bản đang chạy; app mới gọi bc_nhan_vien_ghi_cong.
-- Cách chia vai và các cột giữ y bản 0117; chỉ cộng thêm nguồn buổi: người làm -> phục vụ, người tư vấn -> tư vấn, giá trị = doanh_thu_buoi x tỉ lệ.
-- Bác sĩ của buổi KHÔNG được ghi công (đó là luật phí trị liệu, không phải doanh số).

create or replace function public.bc_ghi_cong(p_tu date default null, p_den date default null, p_cn uuid default null)
returns table (nguon text, dong_id uuid, loai text, nhan_vien_id uuid, vai text, ti_le numeric, ds numeric)
language sql stable set search_path to 'public', 'pg_temp' as $$
  select 'hoa_don'::text, d.id, v.loai, c.nhan_vien_id, c.vai, c.ti_le::numeric,
         c.ti_le / 100 * (case when d.the_khach_sh_id is not null and coalesce(t.so_buoi_tong, 0) > 0 and v.loai = 'dich_vu'
                               then v.so_luong * t.tong_tien::numeric / t.so_buoi_tong else v.doanh_so end)
    from public.v_doanh_so_dong v
    join public.hoa_don_dong d on d.id = v.dong_id
    join public.dong_nhan_vien c on c.dong_id = d.id
    left join public.the_khach t on t.sh_id = d.the_khach_sh_id
   where v.ngay_hd between p_tu and p_den and (p_cn is null or v.chi_nhanh_id = p_cn)
  union all
  select 'buoi'::text, b.id, 'dich_vu'::text, n.nhan_vien_id, case n.vai when 'thuc_hien' then 'phuc_vu' else 'tu_van' end, n.ti_le::numeric,
         n.ti_le / 100 * b.doanh_thu_buoi
    from public.buoi_thuc_hien b
    join public.buoi_nhan_vien n on n.buoi_id = b.id
   where b.trang_thai = 'da_lam' and b.ngay_lam between p_tu and p_den and (p_cn is null or b.chi_nhanh_id = p_cn)
  union all
  -- Buổi chưa có danh sách người làm: ghi cho người thực hiện chính.
  select 'buoi'::text, b.id, 'dich_vu'::text, b.nv_thuc_hien_id, 'phuc_vu'::text, 100::numeric, b.doanh_thu_buoi::numeric
    from public.buoi_thuc_hien b
   where b.trang_thai = 'da_lam' and b.ngay_lam between p_tu and p_den and (p_cn is null or b.chi_nhanh_id = p_cn)
     and not exists (select 1 from public.buoi_nhan_vien n where n.buoi_id = b.id and n.vai = 'thuc_hien')
$$;

create or replace function public.bc_nhan_vien_ghi_cong(p_tu date default null, p_den date default null, p_cn uuid default null)
returns table (nhan_vien_id uuid, ho_ten text, so_phuc_vu int, ds_dich_vu bigint, so_san_pham int, ds_san_pham bigint, so_the int, ds_the bigint, so_tu_van int, ds_tu_van bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  select l.nhan_vien_id, n.ho_ten,
         (count(*) filter (where l.loai = 'dich_vu' and l.vai = 'phuc_vu'))::int, round(coalesce(sum(l.ds) filter (where l.loai = 'dich_vu' and l.vai = 'phuc_vu'), 0))::bigint,
         (count(*) filter (where l.loai = 'san_pham' and l.vai = 'ban'))::int, round(coalesce(sum(l.ds) filter (where l.loai = 'san_pham' and l.vai = 'ban'), 0))::bigint,
         (count(*) filter (where l.loai = 'goi_the' and l.vai = 'ban'))::int, round(coalesce(sum(l.ds) filter (where l.loai = 'goi_the' and l.vai = 'ban'), 0))::bigint,
         (count(*) filter (where l.vai = 'tu_van'))::int, round(coalesce(sum(l.ds) filter (where l.vai = 'tu_van'), 0))::bigint
    from public.bc_ghi_cong(p_tu, p_den, p_cn) l
    join public.nhan_vien n on n.id = l.nhan_vien_id
   group by l.nhan_vien_id, n.ho_ten
$$;

-- Một dòng = một dòng hoá đơn hoàn thành hoặc một buổi đã làm. Lọc theo nhân viên thì ghi_cong cộng lại đúng bằng "Tổng ghi công" của người đó.
create or replace function public.bc_chi_tiet_ca(p_tu date default null, p_den date default null, p_cn uuid default null, p_nv uuid default null,
                                                 p_loai text default null, p_tim text default null, p_so int default 50, p_tu_dong int default 0)
returns table (tong bigint, tong_ghi_cong bigint, nguon text, dong_id uuid, hoa_don_id uuid, ma_hd text, ngay date, khach_id uuid, khach text, ten text, loai text, ma_the text,
               so_luong numeric, tien_hd bigint, gia_tri_ca bigint, nguoi_ban text, nguoi_ban_the text, tu_van text, tri_lieu text, bac_si text, vai_nv text, ghi_cong bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with cc as materialized (select * from public.bc_ghi_cong(p_tu, p_den, p_cn)),
  ten as materialized (
    select c.dong_id, c.vai, string_agg(n.ho_ten || case when c.ti_le < 99.995 then ' ' || trim_scale(c.ti_le)::text || '%' else '' end, ', ' order by c.ti_le desc, n.ho_ten) ds_ten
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

revoke all on function public.bc_ghi_cong(date, date, uuid) from public, anon, authenticated;
revoke all on function public.bc_nhan_vien_ghi_cong(date, date, uuid) from public, anon, authenticated;
revoke all on function public.bc_chi_tiet_ca(date, date, uuid, uuid, text, text, int, int) from public, anon, authenticated;
notify pgrst, 'reload schema';

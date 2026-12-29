-- 0476 — Nhắc tư vấn gọi khách nợ đến hạn (Kế toán đã duyệt 29/12/2026). Chỉ THÊM: 2 bảng, 2 hàm, 1 lịch pg_cron,
-- và nới ràng buộc mã chuông (thêm 'nhacno', giữ nguyên mọi mã cũ). Không sửa / xoá dữ liệu nào.
--  · Nợ từng hoá đơn lấy ĐÚNG hàm cong_no_dong (phải thu − đã thu − đã xoá nợ), như Công nợ tổng hợp; không có công thức nợ mới.
--  · Đến hạn: có hẹn trả và hẹn trả ≤ hôm nay; hoặc chưa hẹn và đã quá p_moc ngày (mặc định 30) kể từ ngày mua.
--  · Người phụ trách: người được giao ở cong_no_khach_xu_ly → tư vấn trên dòng hoá đơn → người phụ trách khách. Người đã nghỉ thì bỏ qua, xét bước sau.
--  · Thứ 2 08:00 giờ VN (01:00 UTC) pg_cron ghi mỗi người một dòng nhac_no_tuan cho tuần đó; khoá (người, tuần) nên chạy lại không trùng.
set local lock_timeout = '4s';

-- Lịch sử từng lần gọi khách (chỉ thêm dòng, không sửa / xoá).
create table public.cong_no_goi_nhac (
  id uuid primary key default gen_random_uuid(),
  hoa_don_id uuid not null references public.hoa_don (id),
  nhan_vien_id uuid not null references public.nhan_vien (id),
  ket_qua text not null check (ket_qua in ('khong_nghe', 'hen_tra', 'da_tra', 'tu_choi', 'khac')),
  hen_tra_moi date,
  ghi_chu text,
  luc timestamptz not null default now()
);
create index cong_no_goi_nhac_hd on public.cong_no_goi_nhac (hoa_don_id, luc desc);
create index cong_no_goi_nhac_luc on public.cong_no_goi_nhac (luc);
create trigger cong_no_goi_nhac_chi_them before update or delete on public.cong_no_goi_nhac for each row execute function public.chi_them_dong();

-- Nhắc hằng tuần đã tạo: mỗi người một dòng mỗi tuần (tuan = ngày thứ 2). Chuông đọc bảng này, không tính lại nợ.
create table public.nhac_no_tuan (
  nhan_vien_id uuid not null references public.nhan_vien (id),
  tuan date not null,
  so_khach int not null,
  so_hd int not null,
  tong numeric not null,
  tao_luc timestamptz not null default now(),
  primary key (nhan_vien_id, tuan)
);

-- Mọi hoá đơn còn nợ dương, kèm hẹn trả, cờ đến hạn, số ngày quá hạn và người phụ trách. Dùng chung cho 2 màn, Excel và lịch thứ 2.
create function public.no_den_han(p_cn uuid default null, p_moc int default 30)
returns table (hoa_don_id uuid, ma text, khach_id uuid, chi_nhanh_id uuid, ngay_hd date, con_no numeric, hen_tra date,
               moc date, den_han boolean, qua_ngay int, phu_trach_id uuid, nguon text)
language sql stable set search_path = public, pg_temp as $$
  with hom as (select public.hom_nay() as ngay),
  no as (
    select d.hoa_don_id, round(sum(d.e)) as e from public.cong_no_dong(p_cn, null, null) d group by 1 having sum(d.e) > 0.5),
  tv as (
    select distinct on (dd.hoa_don_id) dd.hoa_don_id, n.nhan_vien_id
      from public.hoa_don_dong dd
      join no on no.hoa_don_id = dd.hoa_don_id
      join public.dong_nhan_vien n on n.dong_id = dd.id and n.vai = 'tu_van'
      join public.nhan_vien nv on nv.id = n.nhan_vien_id and nv.hoat_dong
     order by dd.hoa_don_id, n.ti_le desc nulls last, dd.thanh_tien desc nulls last, n.nhan_vien_id),
  x as (
    select h.id, h.ma, h.khach_id, h.chi_nhanh_id, h.ngay_hd, no.e, xl.hen_tra,
           coalesce(xl.hen_tra, h.ngay_hd + greatest(p_moc, 0)) as moc,
           case when nx.hoat_dong then xl.nguoi_phu_trach_id end as giao,
           tv.nhan_vien_id as tu_van,
           case when nk.hoat_dong then kh.nguoi_phu_trach_id end as cua_khach
      from no
      join public.hoa_don h on h.id = no.hoa_don_id
      left join public.cong_no_khach_xu_ly xl on xl.hoa_don_id = h.id
      left join public.nhan_vien nx on nx.id = xl.nguoi_phu_trach_id
      left join tv on tv.hoa_don_id = h.id
      left join public.khach_hang kh on kh.id = h.khach_id
      left join public.nhan_vien nk on nk.id = kh.nguoi_phu_trach_id)
  select x.id, x.ma, x.khach_id, x.chi_nhanh_id, x.ngay_hd, x.e, x.hen_tra, x.moc,
         -- Chưa hẹn: quá p_moc ngày kể từ ngày mua (ngày mua + p_moc < hôm nay). Đã hẹn: tới đúng ngày hẹn là đến hạn.
         case when x.hen_tra is not null then x.hen_tra <= hom.ngay else x.moc < hom.ngay end,
         greatest(hom.ngay - x.moc, 0)::int,
         coalesce(x.giao, x.tu_van, x.cua_khach),
         case when x.giao is not null then 'giao' when x.tu_van is not null then 'tu_van' when x.cua_khach is not null then 'khach' end
    from x, hom
$$;
revoke all on function public.no_den_han(uuid, int) from public, anon, authenticated;
grant execute on function public.no_den_han(uuid, int) to service_role;

-- Tạo nhắc tuần này cho từng người có khoản đến hạn. p_chay_kho = true: chỉ trả danh sách sẽ gửi, không ghi gì.
create or replace function public.tao_nhac_no_tuan(p_chay_kho boolean default false, p_moc int default 30)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
  v_tuan date := public.hom_nay() - (extract(isodow from public.hom_nay())::int - 1);
  v_ds jsonb;
  v_moi int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('tao_nhac_no_tuan'));
  -- Gom theo người phụ trách: số khách (không trùng), số hoá đơn, tổng tiền đến hạn. Người null = "Chưa có người phụ trách" (chỉ báo, không ghi).
  -- Chạy khô: chỉ một câu SELECT (chạy được cả trong giao dịch chỉ đọc).
  with n as (
    select d.phu_trach_id as nv, count(distinct d.khach_id)::int as so_khach, count(*)::int as so_hd, sum(d.con_no) as tong
      from public.no_den_han(null, p_moc) d where d.den_han group by 1)
  select coalesce(jsonb_agg(jsonb_build_object('nhan_vien_id', n.nv, 'ho_ten', nv.ho_ten, 'vai_tro', nv.vai_tro, 'so_khach', n.so_khach, 'so_hd', n.so_hd, 'tong', n.tong)
                            order by n.tong desc), '[]'::jsonb)
    into v_ds from n left join public.nhan_vien nv on nv.id = n.nv;
  if not p_chay_kho then
    with moi as (
      insert into public.nhac_no_tuan (nhan_vien_id, tuan, so_khach, so_hd, tong)
      select (x->>'nhan_vien_id')::uuid, v_tuan, (x->>'so_khach')::int, (x->>'so_hd')::int, (x->>'tong')::numeric
        from jsonb_array_elements(v_ds) x where x->>'nhan_vien_id' is not null
      on conflict (nhan_vien_id, tuan) do nothing returning 1)
    select count(*) into v_moi from moi;
  end if;
  return jsonb_build_object('tuan', v_tuan, 'chay_kho', p_chay_kho, 'da_ghi', v_moi, 'ds', v_ds);
end $$;
revoke all on function public.tao_nhac_no_tuan(boolean, int) from public, anon, authenticated;
grant execute on function public.tao_nhac_no_tuan(boolean, int) to service_role;

-- Chuông: thêm mã 'nhacno' (giữ nguyên các mã đã có, như 0431).
alter table public.thong_bao_trang_thai drop constraint if exists thong_bao_trang_thai_ma_check;
alter table public.thong_bao_trang_thai add constraint thong_bao_trang_thai_ma_check
  check (ma in ('lich', 'phieu', 'the', 'no', 'kho', 'han', 'chuyen', 'xuatkhan', 'hdv', 'vb', 'hdld', 'ccvao', 'ccra', 'ccquen', 'luong', 'ccnguoi', 'cckhoa', 'ccnghi', 'klduyet', 'klhan', 'tomtat_tuan', 'tomtat_thang', 'tomtat_nam', 'tonam', 'tdyc', 'tduv', 'tdtin', 'knai', 'bchung', 'lead', 'leadnhac', 'buoicho', 'lichonl', 'phieu-buoi', 'buoidl', 'buoithieu', 'goiy',
                'qdno', 'qdtra', 'qdgia', 'qdsk', 'coc', 'cocqua', 'coclich', 'bluu', 'qdmuon', 'leadsla', 'canhbao', 'nhacno'));

-- Thứ 2 08:00 giờ VN = 01:00 UTC thứ 2. PGlite khi kiểm thử không có pg_cron thì bỏ qua.
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'nhac-no-tu-van';
    perform cron.schedule('nhac-no-tu-van', '0 1 * * 1', 'select public.tao_nhac_no_tuan()');
  end if;
end $$;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

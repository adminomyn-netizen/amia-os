-- 0423 — Chốt ca thu ngân (rà soát 10.2, 24/12/2026) + số "COD chờ về" cho báo cáo Thực thu (rà soát 10.3).
--
-- 1) Bảng ca_thu_ngan: mỗi ca = một thu ngân ở một chi nhánh, mở ca (tiền mặt đầu két) → chốt ca (tiền mặt đếm thực, chênh lệch).
--    - CHỈ THÊM / ĐÓNG: không xoá; ca đã chốt không sửa được nữa; ca đang mở chỉ được chuyển sang "đã chốt" một lần.
--    - Số hệ thống KHÔNG lấy từ trình duyệt: trigger tự tính lúc chốt từ thanh_toan của đúng chi nhánh (hoa_don.chi_nhanh_id),
--      khung giờ [mo_luc, dong_luc) theo giờ ghi sổ (thanh_toan.tao_luc), CHỈ khoản do chính thu ngân của ca ghi (thanh_toan.nguoi_id)
--      để hai ca trùng giờ ở cùng chi nhánh không cộng trùng. Không tính trừ thẻ tiền (không phải tiền thật) và dòng nhập lịch sử SalonHero.
--      Hoàn tiền (loai 'hoan', gồm cả dòng đảo) tách riêng: tiền mặt / hình thức khác.
--    - Tiền mặt lý thuyết = tiền đầu ca + thu tiền mặt − hoàn tiền mặt; chênh lệch = đếm thực − lý thuyết; lệch ≠ 0 bắt buộc ghi chú.
--    - Mỗi thu ngân chỉ một ca đang mở ở mỗi chi nhánh (chỉ mục duy nhất có điều kiện).
--    - Ca bị quên: Chủ / người có kho.duyet chốt hộ (chot_ho_ca_thu_ngan, quyền kiểm ở máy chủ ứng dụng), ghi người chốt hộ, bắt buộc ghi chú.
-- 2) Cấu hình ban.bat_buoc_mo_ca = '0' (TẮT): chưa bắt buộc mở ca mới bán được. Bật '1' thì máy chủ chặn chốt đơn khi chưa mở ca.
-- 4) Báo cáo Doanh thu không có hai số Thực thu mâu thuẫn: bc_doanh_thu_chi_so (0116, thẻ "Tổng tiền đã thu") và bc_doanh_thu_co_cau
--    (0386, "Cơ cấu thực thu") viết lại cùng chữ ký, chỉ thêm điều kiện bỏ Ship COD. Hai hàm này chỉ trang Báo cáo › Doanh thu dùng.
-- 3) bc_cod_ngay: Ship COD theo ngày, tách phần đơn mới / nợ cũ để báo cáo Doanh thu trừ khỏi Thực thu (tiền COD còn ở bên giao hàng,
--    chưa về quỹ — cùng luật quyCuaPhuongThuc / v_so_quy). KHÔNG đổi bc_doanh_thu_ngay (trang chủ, tổng quan, số tính sẵn dùng chung).
-- Không đụng thanh_toan, buoi_nhan_vien, cấu hình kho.

create table public.ca_thu_ngan (
  id uuid primary key default gen_random_uuid(),
  chi_nhanh_id uuid not null references public.chi_nhanh (id),
  thu_ngan_id uuid not null references public.nhan_vien (id),
  mo_luc timestamptz not null default now(),
  dong_luc timestamptz,
  tien_dau_ca bigint not null check (tien_dau_ca >= 0),
  ghi_chu_mo text,
  -- Số hệ thống tính lúc chốt (trigger ghi, không nhận từ ngoài).
  ht_tien_mat bigint, ht_chuyen_khoan bigint, ht_quet_the bigint, ht_vi_dien_tu bigint, ht_ship_cod bigint,
  ht_hoan_tien_mat bigint, ht_hoan_khac bigint, ht_so_giao_dich int,
  tien_mat_ly_thuyet bigint,
  tien_mat_dem bigint check (tien_mat_dem is null or tien_mat_dem >= 0),
  chenh_lech bigint,
  ghi_chu text,
  nguoi_nhan_ca_id uuid references public.nhan_vien (id),
  nguoi_chot_ho_id uuid references public.nhan_vien (id),
  trang_thai text not null default 'mo' check (trang_thai in ('mo', 'dong')),
  check ((trang_thai = 'dong') = (dong_luc is not null))
);
comment on table public.ca_thu_ngan is 'Ca thu ngân (0423): mở ca → chốt ca. Chỉ thêm / đóng; số hệ thống do trigger tính lúc chốt từ thanh_toan của chi nhánh trong [mo_luc, dong_luc).';
create unique index ca_thu_ngan_mot_ca_mo on public.ca_thu_ngan (thu_ngan_id, chi_nhanh_id) where trang_thai = 'mo';
create index ca_thu_ngan_cn_mo_idx on public.ca_thu_ngan (chi_nhanh_id, mo_luc desc);
create index if not exists thanh_toan_tao_luc_idx on public.thanh_toan (tao_luc);

-- Số hệ thống của một khung giờ ở một chi nhánh, chỉ khoản do thu ngân p_nv ghi.
create or replace function public.so_he_thong_ca(p_cn uuid, p_nv uuid, p_tu timestamptz, p_den timestamptz)
returns table (tien_mat bigint, chuyen_khoan bigint, quet_the bigint, vi_dien_tu bigint, ship_cod bigint, hoan_tien_mat bigint, hoan_khac bigint, so_giao_dich int)
language sql stable set search_path to 'public', 'pg_temp' as $$
  select coalesce(sum(t.so_tien) filter (where t.loai = 'thu' and t.phuong_thuc = 'tien_mat'), 0)::bigint,
         coalesce(sum(t.so_tien) filter (where t.loai = 'thu' and t.phuong_thuc = 'chuyen_khoan'), 0)::bigint,
         coalesce(sum(t.so_tien) filter (where t.loai = 'thu' and t.phuong_thuc = 'quet_the'), 0)::bigint,
         coalesce(sum(t.so_tien) filter (where t.loai = 'thu' and t.phuong_thuc = 'vi_dien_tu'), 0)::bigint,
         coalesce(sum(t.so_tien) filter (where t.loai = 'thu' and t.phuong_thuc = 'ship_cod'), 0)::bigint,
         coalesce(sum(t.so_tien) filter (where t.loai = 'hoan' and t.phuong_thuc = 'tien_mat'), 0)::bigint,
         coalesce(sum(t.so_tien) filter (where t.loai = 'hoan' and t.phuong_thuc <> 'tien_mat'), 0)::bigint,
         count(*)::int
    from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
   where h.chi_nhanh_id = p_cn and t.nguoi_id = p_nv and t.tao_luc >= p_tu and t.tao_luc < p_den
     and t.phuong_thuc <> 'the_tien' and not t.la_lich_su
$$;

create or replace function public.trg_ca_thu_ngan()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
declare s record;
begin
  if tg_op = 'DELETE' then raise exception 'Ca thu ngân chỉ thêm / chốt, không xoá được' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' then
    -- Mở ca: giờ mở là giờ máy chủ, chưa có số chốt.
    new.trang_thai := 'mo'; new.mo_luc := now(); new.dong_luc := null;
    new.ht_tien_mat := null; new.ht_chuyen_khoan := null; new.ht_quet_the := null; new.ht_vi_dien_tu := null; new.ht_ship_cod := null;
    new.ht_hoan_tien_mat := null; new.ht_hoan_khac := null; new.ht_so_giao_dich := null; new.tien_mat_ly_thuyet := null;
    new.tien_mat_dem := null; new.chenh_lech := null; new.ghi_chu := null; new.nguoi_nhan_ca_id := null; new.nguoi_chot_ho_id := null;
    return new;
  end if;
  if old.trang_thai = 'dong' then raise exception 'Ca đã chốt, không sửa được' using errcode = 'P0001'; end if;
  if new.trang_thai <> 'dong' then raise exception 'Ca đang mở chỉ được chốt' using errcode = 'P0001'; end if;
  if new.id <> old.id or new.chi_nhanh_id <> old.chi_nhanh_id or new.thu_ngan_id <> old.thu_ngan_id or new.mo_luc <> old.mo_luc
     or new.tien_dau_ca <> old.tien_dau_ca or new.ghi_chu_mo is distinct from old.ghi_chu_mo then
    raise exception 'Không đổi được thông tin mở ca' using errcode = 'P0001';
  end if;
  if new.tien_mat_dem is null then raise exception 'Nhập số tiền mặt đếm được' using errcode = 'P0001'; end if;
  new.dong_luc := greatest(now(), old.mo_luc);
  select * into s from public.so_he_thong_ca(old.chi_nhanh_id, old.thu_ngan_id, old.mo_luc, new.dong_luc);
  new.ht_tien_mat := s.tien_mat; new.ht_chuyen_khoan := s.chuyen_khoan; new.ht_quet_the := s.quet_the; new.ht_vi_dien_tu := s.vi_dien_tu;
  new.ht_ship_cod := s.ship_cod; new.ht_hoan_tien_mat := s.hoan_tien_mat; new.ht_hoan_khac := s.hoan_khac; new.ht_so_giao_dich := s.so_giao_dich;
  new.tien_mat_ly_thuyet := old.tien_dau_ca + s.tien_mat - s.hoan_tien_mat;
  new.chenh_lech := new.tien_mat_dem - new.tien_mat_ly_thuyet;
  new.ghi_chu := nullif(btrim(coalesce(new.ghi_chu, '')), '');
  if new.nguoi_chot_ho_id is not null and new.ghi_chu is null then
    raise exception 'Chốt hộ ca phải ghi chú lý do' using errcode = 'P0001';
  end if;
  if new.chenh_lech <> 0 and new.ghi_chu is null then
    raise exception 'Tiền đếm lệch % đ so với hệ thống, phải ghi chú lý do', new.chenh_lech using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger ca_thu_ngan_khoa before insert or update or delete on public.ca_thu_ngan
  for each row execute function public.trg_ca_thu_ngan();

-- Mở ca. Trùng ca đang mở → báo dễ hiểu.
create or replace function public.mo_ca_thu_ngan(p_cn uuid, p_nv uuid, p_tien_dau_ca bigint, p_ghi_chu text default null)
returns uuid language plpgsql set search_path to 'public', 'pg_temp' as $$
declare v_id uuid;
begin
  if p_tien_dau_ca is null or p_tien_dau_ca < 0 then raise exception 'Tiền mặt đầu ca không hợp lệ' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.chi_nhanh where id = p_cn) then raise exception 'Không có chi nhánh này' using errcode = 'P0001'; end if;
  insert into public.ca_thu_ngan (chi_nhanh_id, thu_ngan_id, tien_dau_ca, ghi_chu_mo) values (p_cn, p_nv, p_tien_dau_ca, nullif(btrim(coalesce(p_ghi_chu, '')), ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'Bạn đang có một ca mở ở chi nhánh này, chốt ca đó trước' using errcode = 'P0001';
end $$;

-- Chốt ca: chỉ chính thu ngân của ca. Số hệ thống do trigger tính.
create or replace function public.chot_ca_thu_ngan(p_ca uuid, p_nv uuid, p_tien_dem bigint, p_ghi_chu text default null, p_nguoi_nhan uuid default null)
returns public.ca_thu_ngan language plpgsql set search_path to 'public', 'pg_temp' as $$
declare c public.ca_thu_ngan;
begin
  select * into c from public.ca_thu_ngan where id = p_ca for update;
  if not found then raise exception 'Không có ca này' using errcode = 'P0001'; end if;
  if c.thu_ngan_id <> p_nv then raise exception 'Chỉ thu ngân của ca mới chốt được ca' using errcode = 'P0001'; end if;
  if c.trang_thai <> 'mo' then raise exception 'Ca đã chốt rồi' using errcode = 'P0001'; end if;
  if p_tien_dem is null or p_tien_dem < 0 then raise exception 'Nhập số tiền mặt đếm được' using errcode = 'P0001'; end if;
  if p_nguoi_nhan = p_nv then p_nguoi_nhan := null; end if;
  update public.ca_thu_ngan set trang_thai = 'dong', tien_mat_dem = p_tien_dem, ghi_chu = p_ghi_chu, nguoi_nhan_ca_id = p_nguoi_nhan
   where id = p_ca returning * into c;
  return c;
end $$;

-- Chốt hộ ca bị quên (Chủ / kho.duyet; quyền kiểm ở ứng dụng). Số vẫn tính theo thu ngân của ca; ghi người chốt hộ; bắt buộc ghi chú.
create or replace function public.chot_ho_ca_thu_ngan(p_ca uuid, p_nguoi uuid, p_tien_dem bigint, p_ghi_chu text)
returns public.ca_thu_ngan language plpgsql set search_path to 'public', 'pg_temp' as $$
declare c public.ca_thu_ngan;
begin
  select * into c from public.ca_thu_ngan where id = p_ca for update;
  if not found then raise exception 'Không có ca này' using errcode = 'P0001'; end if;
  if c.trang_thai <> 'mo' then raise exception 'Ca đã chốt rồi' using errcode = 'P0001'; end if;
  if p_nguoi is null or p_nguoi = c.thu_ngan_id then raise exception 'Thu ngân của ca thì chốt ca bình thường' using errcode = 'P0001'; end if;
  if nullif(btrim(coalesce(p_ghi_chu, '')), '') is null then raise exception 'Chốt hộ ca phải ghi chú lý do' using errcode = 'P0001'; end if;
  if p_tien_dem is null or p_tien_dem < 0 then raise exception 'Nhập số tiền mặt đếm được' using errcode = 'P0001'; end if;
  update public.ca_thu_ngan set trang_thai = 'dong', tien_mat_dem = p_tien_dem, ghi_chu = p_ghi_chu, nguoi_chot_ho_id = p_nguoi
   where id = p_ca returning * into c;
  return c;
end $$;

insert into public.cau_hinh (khoa, gia_tri, ghi_chu) values
  ('ban.bat_buoc_mo_ca', '0', 'Bật (1): thu ngân phải mở ca (Bán hàng › Chốt ca) mới chốt đơn được. Tắt (0, mặc định): không bắt buộc.')
on conflict (khoa) do nothing;

-- Ship COD theo ngày ghi sổ, tách đơn mới (ngày thu = ngày hoá đơn) / nợ cũ, như cột Thu đơn mới / Thu nợ cũ của bc_doanh_thu_ngay.
create or replace function public.bc_cod_ngay(p_tu date, p_den date, p_cn uuid default null)
returns table (ngay date, cod_moi bigint, cod_no_cu bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  select t.ngay,
    coalesce(sum(case when h.ngay_hd = t.ngay then (case t.loai when 'thu' then t.so_tien else -t.so_tien end) else 0 end), 0)::bigint,
    coalesce(sum(case when h.ngay_hd < t.ngay then (case t.loai when 'thu' then t.so_tien else -t.so_tien end) else 0 end), 0)::bigint
    from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
   where t.ngay between p_tu and p_den and t.phuong_thuc = 'ship_cod' and (p_cn is null or h.chi_nhanh_id = p_cn)
   group by t.ngay
$$;

revoke all on function public.so_he_thong_ca(uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.so_he_thong_ca(uuid, uuid, timestamptz, timestamptz) to service_role;
revoke all on function public.chot_ho_ca_thu_ngan(uuid, uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.chot_ho_ca_thu_ngan(uuid, uuid, bigint, text) to service_role;
revoke all on function public.mo_ca_thu_ngan(uuid, uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.mo_ca_thu_ngan(uuid, uuid, bigint, text) to service_role;
revoke all on function public.chot_ca_thu_ngan(uuid, uuid, bigint, text, uuid) from public, anon, authenticated;
grant execute on function public.chot_ca_thu_ngan(uuid, uuid, bigint, text, uuid) to service_role;
revoke all on function public.bc_cod_ngay(date, date, uuid) from public, anon, authenticated;
grant execute on function public.bc_cod_ngay(date, date, uuid) to service_role;
-- Thẻ "Tổng tiền đã thu" (0116) và "Cơ cấu thực thu" (0386): như cũ, chỉ thêm điều kiện bỏ Ship COD để khớp cột Thực thu của bảng.
create or replace function public.bc_doanh_thu_chi_so(p_tu date, p_den date, p_cn uuid default null)
returns table (so_don int, ban_moi bigint, thu_no bigint, tm_ban bigint, tm_no bigint, qt_ban bigint, qt_no bigint, ck_ban bigint, ck_no bigint,
               no_moi_chua_thu bigint, thu_no_trong_ky bigint, thu_no_ngoai_ky bigint, tru_the_tien bigint, so_voucher int, tru_voucher bigint, tip bigint, vat bigint)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with t as (
    select t.phuong_thuc, h.ngay_hd, t.ngay, (case t.loai when 'thu' then t.so_tien else -t.so_tien end) as v
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and t.phuong_thuc <> 'ship_cod' and (p_cn is null or h.chi_nhanh_id = p_cn)),  -- 0423: bỏ Ship COD (chưa về quỹ)
  p as (
    select coalesce(sum(v) filter (where phuong_thuc <> 'the_tien' and ngay_hd = ngay), 0) as ban_moi,
           coalesce(sum(v) filter (where phuong_thuc <> 'the_tien' and ngay_hd < ngay), 0) as thu_no,
           coalesce(sum(v) filter (where phuong_thuc = 'tien_mat' and ngay_hd = ngay), 0) as tm_ban, coalesce(sum(v) filter (where phuong_thuc = 'tien_mat' and ngay_hd < ngay), 0) as tm_no,
           coalesce(sum(v) filter (where phuong_thuc = 'quet_the' and ngay_hd = ngay), 0) as qt_ban, coalesce(sum(v) filter (where phuong_thuc = 'quet_the' and ngay_hd < ngay), 0) as qt_no,
           coalesce(sum(v) filter (where phuong_thuc = 'chuyen_khoan' and ngay_hd = ngay), 0) as ck_ban, coalesce(sum(v) filter (where phuong_thuc = 'chuyen_khoan' and ngay_hd < ngay), 0) as ck_no,
           coalesce(sum(v) filter (where phuong_thuc <> 'the_tien' and ngay_hd < ngay and ngay_hd >= p_tu), 0) as thu_no_trong_ky
      from t),
  d as (
    select count(*)::int as so_don, coalesce(sum(h.con_no), 0) as no_chua_thu, coalesce(sum(v.tru_the), 0) as tru_the,
           count(*) filter (where h.giam_voucher > 0)::int as so_vc, coalesce(sum(h.giam_voucher), 0) as vc, coalesce(sum(h.tip), 0) as tip, coalesce(sum(h.vat_tien), 0) as vat
      from public.v_hd_doanh_thu v join public.hoa_don h on h.id = v.hoa_don_id
     where v.ngay_hd between p_tu and p_den and (p_cn is null or v.chi_nhanh_id = p_cn))
  select d.so_don, p.ban_moi::bigint, p.thu_no::bigint, p.tm_ban::bigint, p.tm_no::bigint, p.qt_ban::bigint, p.qt_no::bigint, p.ck_ban::bigint, p.ck_no::bigint,
         d.no_chua_thu::bigint, p.thu_no_trong_ky::bigint, (p.thu_no - p.thu_no_trong_ky)::bigint, d.tru_the::bigint, d.so_vc, d.vc::bigint, d.tip::bigint, d.vat::bigint
    from p, d
$$;
create or replace function public.bc_doanh_thu_co_cau(p_tu date, p_den date, p_cn uuid default null)
returns table (thuc_thu bigint, thu_no bigint, thu_no_trong_ky bigint, ban_moi bigint, dat_coc bigint, my_pham bigint,
               dich_vu bigint, dv_le bigint, the_lieu_trinh bigint, the_tien bigint, khac bigint)
language sql stable set search_path = public, pg_temp as $$
  with t as (
    select t.id, t.hoa_don_id, t.ngay, h.ngay_hd,
           (h.trang_thai = 'hoan_thanh' and h.tong_phai_thu > 0 and not h.la_so_du_dau) as chia_duoc,
           (case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as v
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and t.phuong_thuc not in ('the_tien', 'ship_cod') and (p_cn is null or h.chi_nhanh_id = p_cn)),  -- 0423: bỏ Ship COD
  tong as (
    select coalesce(sum(v) filter (where ngay_hd <= ngay), 0) as thuc_thu,
           coalesce(sum(v) filter (where ngay_hd < ngay), 0) as thu_no,
           coalesce(sum(v) filter (where ngay_hd < ngay and ngay_hd >= p_tu), 0) as thu_no_trong_ky,
           coalesce(sum(v) filter (where ngay_hd = ngay), 0) as ban_moi,
           coalesce(sum(v) filter (where ngay_hd = ngay and not chia_duoc), 0) as khac
      from t),
  -- Chia vào dòng: chép nguyên phan_bo_thu_dong(…, false) (0380), chỉ giữ thêm cờ "thu cùng ngày đơn" cho từng lần thu.
  hd as (
    select distinct h.id, h.tong_phai_thu
      from public.thanh_toan t join public.hoa_don h on h.id = t.hoa_don_id
     where t.ngay between p_tu and p_den and h.trang_thai = 'hoan_thanh' and h.tong_phai_thu > 0 and not h.la_so_du_dau
       and (p_cn is null or h.chi_nhanh_id = p_cn)),
  tra as (
    select t.hoa_don_id,
           (case t.loai when 'thu' then t.so_tien else -t.so_tien end)::numeric as tien,
           (t.ngay between p_tu and p_den and t.phuong_thuc not in ('the_tien', 'ship_cod') and t.ngay = h.ngay_hd) as tinh,  -- 0423: COD vẫn nằm trong số luỹ kế (thứ tự trả), chỉ không tính vào cơ cấu
           sum(case t.loai when 'thu' then t.so_tien else -t.so_tien end)
             over (partition by t.hoa_don_id order by t.ngay, (t.loai <> 'thu'), t.id rows between unbounded preceding and current row)::numeric as c1
      from public.thanh_toan t join hd on hd.id = t.hoa_don_id join public.hoa_don h on h.id = t.hoa_don_id),
  lan as (select hoa_don_id, tien, c1 - tien as c0, c1 from tra where tinh and tien <> 0),
  dong as (
    select d.id, d.hoa_don_id, v.doanh_so::numeric as a,
           case when d.loai = 'san_pham' then 'my_pham'
                when d.loai = 'goi_the' and g.la_coc then 'coc'
                when d.loai = 'goi_the' and g.loai = 'tien' then 'the_tien'
                when d.loai = 'goi_the' then 'the_lt'
                else 'dv_le' end as nhom,
           case when bool_or(d.no_dong is not null) over (partition by d.hoa_don_id)
                then greatest(least(v.doanh_so - coalesce(d.no_dong, 0), v.doanh_so), 0)
                when d.loai = 'san_pham' then v.doanh_so else 0 end::numeric as t1
      from public.hoa_don_dong d join hd on hd.id = d.hoa_don_id
      join public.v_doanh_so_dong v on v.dong_id = d.id
      left join public.goi_the g on g.id = d.goi_id
     where v.doanh_so <> 0),
  tg as (
    select hoa_don_id, sum(t1) as s1, sum(a - t1) as s2, sum(a) as s, bool_or(a < 0) as am
      from dong group by hoa_don_id),
  pb as (
    select d.nhom,
           sum(case when g.am then d.a * l.tien / g.s
                    else (  coalesce(d.t1 / nullif(g.s1, 0), 0) * (greatest(least(l.c1, g.s1), 0) - greatest(least(l.c0, g.s1), 0))
                          + coalesce((d.a - d.t1) / nullif(g.s2, 0), 0) * (greatest(least(l.c1 - g.s1, g.s2), 0) - greatest(least(l.c0 - g.s1, g.s2), 0))
                          + d.a / g.s * (greatest(l.c1 - g.s, 0) - greatest(l.c0 - g.s, 0) + least(l.c1, 0) - least(l.c0, 0)))
               end * g.s / h.tong_phai_thu) as tt
      from lan l join tg g on g.hoa_don_id = l.hoa_don_id
      join dong d on d.hoa_don_id = l.hoa_don_id
      join hd h on h.id = l.hoa_don_id
     group by d.nhom),
  n as (
    select round(coalesce(sum(tt) filter (where nhom = 'coc'), 0)) as coc,
           round(coalesce(sum(tt) filter (where nhom = 'my_pham'), 0)) as mp,
           round(coalesce(sum(tt) filter (where nhom = 'dv_le'), 0)) as le,
           round(coalesce(sum(tt) filter (where nhom = 'the_tien'), 0)) as tien
      from pb)
  select tong.thuc_thu::bigint, tong.thu_no::bigint, tong.thu_no_trong_ky::bigint, tong.ban_moi::bigint, n.coc::bigint, n.mp::bigint,
         (tong.ban_moi - n.coc - n.mp - tong.khac)::bigint,
         n.le::bigint, (tong.ban_moi - n.coc - n.mp - tong.khac - n.le - n.tien)::bigint, n.tien::bigint, tong.khac::bigint
    from tong, n
$$;
revoke all on function public.bc_doanh_thu_chi_so(date, date, uuid) from public, anon, authenticated;
grant execute on function public.bc_doanh_thu_chi_so(date, date, uuid) to service_role;
revoke all on function public.bc_doanh_thu_co_cau(date, date, uuid) from public, anon, authenticated;
grant execute on function public.bc_doanh_thu_co_cau(date, date, uuid) to service_role;
revoke all on function public.trg_ca_thu_ngan() from public, anon, authenticated;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

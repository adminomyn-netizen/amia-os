-- 0423 — Chốt ca thu ngân (rà soát 10.2, 24/12/2026) + số "COD chờ về" cho báo cáo Thực thu (rà soát 10.3).
--
-- 1) Bảng ca_thu_ngan: mỗi ca = một thu ngân ở một chi nhánh, mở ca (tiền mặt đầu két) → chốt ca (tiền mặt đếm thực, chênh lệch).
--    - CHỈ THÊM / ĐÓNG: không xoá; ca đã chốt không sửa được nữa; ca đang mở chỉ được chuyển sang "đã chốt" một lần.
--    - Số hệ thống KHÔNG lấy từ trình duyệt: trigger tự tính lúc chốt từ thanh_toan của đúng chi nhánh (hoa_don.chi_nhanh_id),
--      khung giờ [mo_luc, dong_luc) theo giờ ghi sổ (thanh_toan.tao_luc). Không tính trừ thẻ tiền (không phải tiền thật) và dòng nhập lịch sử SalonHero.
--      Hoàn tiền (loai 'hoan', gồm cả dòng đảo) tách riêng: tiền mặt / hình thức khác.
--    - Tiền mặt lý thuyết = tiền đầu ca + thu tiền mặt − hoàn tiền mặt; chênh lệch = đếm thực − lý thuyết; lệch ≠ 0 bắt buộc ghi chú.
--    - Mỗi thu ngân chỉ một ca đang mở ở mỗi chi nhánh (chỉ mục duy nhất có điều kiện).
-- 2) Cấu hình ban.bat_buoc_mo_ca = '0' (TẮT): chưa bắt buộc mở ca mới bán được. Bật '1' thì máy chủ chặn chốt đơn khi chưa mở ca.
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
  trang_thai text not null default 'mo' check (trang_thai in ('mo', 'dong')),
  check ((trang_thai = 'dong') = (dong_luc is not null))
);
comment on table public.ca_thu_ngan is 'Ca thu ngân (0423): mở ca → chốt ca. Chỉ thêm / đóng; số hệ thống do trigger tính lúc chốt từ thanh_toan của chi nhánh trong [mo_luc, dong_luc).';
create unique index ca_thu_ngan_mot_ca_mo on public.ca_thu_ngan (thu_ngan_id, chi_nhanh_id) where trang_thai = 'mo';
create index ca_thu_ngan_cn_mo_idx on public.ca_thu_ngan (chi_nhanh_id, mo_luc desc);
create index if not exists thanh_toan_tao_luc_idx on public.thanh_toan (tao_luc);

-- Số hệ thống của một khung giờ ở một chi nhánh.
create or replace function public.so_he_thong_ca(p_cn uuid, p_tu timestamptz, p_den timestamptz)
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
   where h.chi_nhanh_id = p_cn and t.tao_luc >= p_tu and t.tao_luc < p_den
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
    new.tien_mat_dem := null; new.chenh_lech := null; new.ghi_chu := null; new.nguoi_nhan_ca_id := null;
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
  select * into s from public.so_he_thong_ca(old.chi_nhanh_id, old.mo_luc, new.dong_luc);
  new.ht_tien_mat := s.tien_mat; new.ht_chuyen_khoan := s.chuyen_khoan; new.ht_quet_the := s.quet_the; new.ht_vi_dien_tu := s.vi_dien_tu;
  new.ht_ship_cod := s.ship_cod; new.ht_hoan_tien_mat := s.hoan_tien_mat; new.ht_hoan_khac := s.hoan_khac; new.ht_so_giao_dich := s.so_giao_dich;
  new.tien_mat_ly_thuyet := old.tien_dau_ca + s.tien_mat - s.hoan_tien_mat;
  new.chenh_lech := new.tien_mat_dem - new.tien_mat_ly_thuyet;
  new.ghi_chu := nullif(btrim(coalesce(new.ghi_chu, '')), '');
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

revoke all on function public.so_he_thong_ca(uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.so_he_thong_ca(uuid, timestamptz, timestamptz) to service_role;
revoke all on function public.mo_ca_thu_ngan(uuid, uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.mo_ca_thu_ngan(uuid, uuid, bigint, text) to service_role;
revoke all on function public.chot_ca_thu_ngan(uuid, uuid, bigint, text, uuid) from public, anon, authenticated;
grant execute on function public.chot_ca_thu_ngan(uuid, uuid, bigint, text, uuid) to service_role;
revoke all on function public.bc_cod_ngay(date, date, uuid) from public, anon, authenticated;
grant execute on function public.bc_cod_ngay(date, date, uuid) to service_role;
revoke all on function public.trg_ca_thu_ngan() from public, anon, authenticated;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

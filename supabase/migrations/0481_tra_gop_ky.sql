-- 0481 — Trả góp theo kỳ cho hoá đơn còn nợ + phần gói / giá của phiếu cọc BM08. Chỉ THÊM: 4 bảng, 5 hàm (1 hàm trigger). Không sửa / xoá dữ liệu nào,
-- không tạo dòng thanh_toan nào.
--  · Lịch gắn với MỘT hoá đơn còn nợ (đơn vị nợ của cong_no_dong / no_den_han). Mỗi hoá đơn chỉ một lịch đang hiệu lực; lập lại = huỷ lịch cũ + lịch mới.
--  · Lúc lập, máy chủ chụp lại nợ của hoá đơn theo ĐÚNG hàm cong_no_dong (đã thu d, đã xoá nợ xoa, còn nợ e). Tổng các kỳ phải bằng đúng còn nợ lúc lập.
--  · Đã trả từng kỳ KHÔNG nhập tay: tính lúc đọc = (còn nợ lúc lập − còn nợ hiện tại), dồn vào kỳ sớm nhất trước (FIFO). Nên Σ còn lại các kỳ = còn nợ
--    hiện tại ở Công nợ tổng hợp. Nợ hiện tại lệch (đơn mở lại, sửa, hoàn tiền) thì cờ "lech", không tự sửa lịch.
--  · Không lãi, không phạt (phương án an toàn, chờ Kế toán chốt).
set local lock_timeout = '4s';

-- BM08 (Phiếu chốt đơn / đặt cọc): gói dự kiến + giá gói để tính % cọc. Chỉ thêm dòng; ghi lại = thêm dòng mới, dòng mới nhất là bản dùng.
create table public.phieu_coc_bm08 (
  id uuid primary key default gen_random_uuid(),
  phieu_coc_id uuid not null references public.phieu_coc (id),
  ten_goi text not null check (length(btrim(ten_goi)) between 1 and 300),
  gia_goi numeric not null check (gia_goi > 0 and gia_goi = round(gia_goi)),
  ghi_chu text check (ghi_chu is null or length(ghi_chu) <= 1000),
  nguoi_id uuid not null references public.nhan_vien (id),
  luc timestamptz not null default now()
);
create index phieu_coc_bm08_phieu on public.phieu_coc_bm08 (phieu_coc_id, luc desc);
create trigger phieu_coc_bm08_chi_them before update or delete on public.phieu_coc_bm08 for each row execute function public.chi_them_dong();
alter table public.phieu_coc_bm08 enable row level security;

-- Đầu lịch trả góp. Chỉ được HUỶ (điền huy_*) một lần, không sửa cột khác, không xoá.
create table public.tra_gop_lich (
  id uuid primary key default gen_random_uuid(),
  hoa_don_id uuid not null references public.hoa_don (id),
  khach_id uuid not null references public.khach_hang (id),
  chi_nhanh_id uuid not null references public.chi_nhanh (id),
  so_ky int not null check (so_ky between 1 and 36),
  no_lap numeric not null check (no_lap > 0),   -- còn nợ lúc lập (Σ e của cong_no_dong, làm tròn đồng)
  thu_lap numeric not null,                     -- đã thu lúc lập (Σ d)
  xoa_lap numeric not null,                     -- đã xoá nợ lúc lập (Σ xoa)
  ghi_chu text check (ghi_chu is null or length(ghi_chu) <= 1000),
  tao_boi uuid not null references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  huy_luc timestamptz,
  huy_boi uuid references public.nhan_vien (id),
  ly_do_huy text,
  check ((huy_luc is null) = (huy_boi is null))
);
create unique index tra_gop_lich_mo on public.tra_gop_lich (hoa_don_id) where huy_luc is null;
create index tra_gop_lich_khach on public.tra_gop_lich (khach_id);
create index tra_gop_lich_cn on public.tra_gop_lich (chi_nhanh_id) where huy_luc is null;
alter table public.tra_gop_lich enable row level security;

create function public.tra_gop_lich_chi_huy() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then raise exception 'Lịch trả góp không xoá được, chỉ huỷ.' using errcode = 'P0001'; end if;
  if old.huy_luc is not null then raise exception 'Lịch trả góp này đã huỷ.' using errcode = 'P0001'; end if;
  if new.huy_luc is null
     or (new.id, new.hoa_don_id, new.khach_id, new.chi_nhanh_id, new.so_ky, new.no_lap, new.thu_lap, new.xoa_lap, new.ghi_chu, new.tao_boi, new.tao_luc)
        is distinct from (old.id, old.hoa_don_id, old.khach_id, old.chi_nhanh_id, old.so_ky, old.no_lap, old.thu_lap, old.xoa_lap, old.ghi_chu, old.tao_boi, old.tao_luc) then
    raise exception 'Lịch trả góp chỉ được huỷ, không sửa. Cần đổi thì lập lịch mới.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger tra_gop_lich_chi_huy before update or delete on public.tra_gop_lich for each row execute function public.tra_gop_lich_chi_huy();

-- Các kỳ của một lịch: số kỳ, ngày đến hạn, số tiền phải trả. Chỉ thêm dòng.
create table public.tra_gop_ky (
  lich_id uuid not null references public.tra_gop_lich (id),
  ky int not null check (ky between 1 and 36),
  den_han date not null,
  so_tien numeric not null check (so_tien > 0 and so_tien = round(so_tien)),
  primary key (lich_id, ky)
);
create index tra_gop_ky_han on public.tra_gop_ky (den_han);
create trigger tra_gop_ky_chi_them before update or delete on public.tra_gop_ky for each row execute function public.chi_them_dong();
alter table public.tra_gop_ky enable row level security;

-- Lập lịch cho một hoá đơn. p_ky = [{"den_han":"YYYY-MM-DD","so_tien":123000}, ...] theo thứ tự kỳ. Quyền kiểm ở máy chủ web trước khi gọi.
create function public.lap_tra_gop(p_hoa_don uuid, p_ky jsonb, p_nguoi uuid, p_ghi_chu text default null)
returns uuid language plpgsql set search_path = public, pg_temp as $$
declare
  h record;
  v_no numeric; v_thu numeric; v_xoa numeric;
  v_n int; v_tong numeric; v_sai int; v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('tra_gop:' || p_hoa_don::text));
  select id, khach_id, chi_nhanh_id, ngay_hd, trang_thai, huy_luc into h from public.hoa_don where id = p_hoa_don;
  if not found or h.trang_thai <> 'hoan_thanh' or h.huy_luc is not null then raise exception 'Hoá đơn chưa chốt hoặc đã huỷ.' using errcode = 'P0001'; end if;
  if h.khach_id is null then raise exception 'Hoá đơn khách lẻ không lập trả góp được.' using errcode = 'P0001'; end if;
  select round(coalesce(sum(d.e), 0)), round(coalesce(sum(d.d), 0)), round(coalesce(sum(d.xoa), 0)) into v_no, v_thu, v_xoa
    from public.cong_no_dong(h.chi_nhanh_id, h.khach_id, null) d where d.hoa_don_id = h.id;
  if v_no <= 0 then raise exception 'Hoá đơn không còn nợ.' using errcode = 'P0001'; end if;
  if p_ky is null or jsonb_typeof(p_ky) <> 'array' then raise exception 'Thiếu danh sách kỳ.' using errcode = 'P0001'; end if;
  v_n := jsonb_array_length(p_ky);
  if v_n < 1 or v_n > 36 then raise exception 'Số kỳ từ 1 đến 36.' using errcode = 'P0001'; end if;
  with k as (
    select t.n::int as ky, (t.x->>'den_han')::date as den_han, (t.x->>'so_tien')::numeric as so_tien
      from jsonb_array_elements(p_ky) with ordinality as t(x, n)),
  k2 as (select k.*, lag(k.den_han) over (order by k.ky) as truoc from k)
  select sum(so_tien),
         count(*) filter (where so_tien is null or so_tien <= 0 or so_tien <> round(so_tien) or den_han is null or den_han < public.hom_nay()
                           or (truoc is not null and den_han <= truoc))
    into v_tong, v_sai from k2;
  if v_sai > 0 then raise exception 'Mỗi kỳ cần số tiền nguyên dương và ngày đến hạn từ hôm nay trở đi, kỳ sau muộn hơn kỳ trước.' using errcode = 'P0001'; end if;
  if v_tong <> v_no then raise exception 'Tổng các kỳ (%) phải bằng đúng số còn nợ của hoá đơn (%).', v_tong, v_no using errcode = 'P0001'; end if;
  update public.tra_gop_lich set huy_luc = now(), huy_boi = p_nguoi, ly_do_huy = 'Lập lại lịch mới'
   where hoa_don_id = h.id and huy_luc is null;
  insert into public.tra_gop_lich (hoa_don_id, khach_id, chi_nhanh_id, so_ky, no_lap, thu_lap, xoa_lap, ghi_chu, tao_boi)
  values (h.id, h.khach_id, h.chi_nhanh_id, v_n, v_no, v_thu, v_xoa, nullif(btrim(coalesce(p_ghi_chu, '')), ''), p_nguoi)
  returning id into v_id;
  insert into public.tra_gop_ky (lich_id, ky, den_han, so_tien)
  select v_id, t.n::int, (t.x->>'den_han')::date, (t.x->>'so_tien')::numeric from jsonb_array_elements(p_ky) with ordinality as t(x, n);
  return v_id;
end $$;
revoke all on function public.lap_tra_gop(uuid, jsonb, uuid, text) from public, anon, authenticated;
grant execute on function public.lap_tra_gop(uuid, jsonb, uuid, text) to service_role;

create function public.huy_tra_gop(p_lich uuid, p_nguoi uuid, p_ly_do text)
returns void language plpgsql set search_path = public, pg_temp as $$
begin
  if nullif(btrim(coalesce(p_ly_do, '')), '') is null then raise exception 'Ghi lý do huỷ lịch.' using errcode = 'P0001'; end if;
  update public.tra_gop_lich set huy_luc = now(), huy_boi = p_nguoi, ly_do_huy = btrim(p_ly_do) where id = p_lich and huy_luc is null;
  if not found then raise exception 'Không thấy lịch đang hiệu lực.' using errcode = 'P0001'; end if;
end $$;
revoke all on function public.huy_tra_gop(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.huy_tra_gop(uuid, uuid, text) to service_role;

-- Tiến độ từng kỳ của các lịch đang hiệu lực. p_khach có thì chỉ tính nợ khách đó (nhẹ); không có thì tính cả chi nhánh như no_den_han.
--  · giam = còn nợ lúc lập − còn nợ hiện tại (gồm tiền khách trả + xoá nợ), dồn vào kỳ sớm nhất trước.
--  · thu_them / xoa_them = tiền thu thêm / xoá nợ thêm kể từ lúc lập (để hiển thị tách riêng).
--  · lech = hoá đơn không còn chốt, hoặc còn nợ hiện tại ≠ còn nợ lúc lập − thu thêm − xoá thêm (đơn bị mở lại / sửa / huỷ): cần lập lại lịch.
--  · trang_thai: da_tra | qua_han (đến hạn < hôm nay) | den_han (= hôm nay) | sap_den (≤ 3 ngày tới) | chua_den.
create function public.tra_gop_tinh(p_cn uuid default null, p_khach uuid default null)
returns table (lich_id uuid, hoa_don_id uuid, ma text, khach_id uuid, chi_nhanh_id uuid, ngay_hd date, so_ky int, tao_luc timestamptz,
               no_lap numeric, thu_them numeric, xoa_them numeric, no_nay numeric, lech boolean,
               ky int, den_han date, so_tien numeric, da_tra numeric, con_lai numeric, trang_thai text)
language sql stable set search_path = public, pg_temp as $$
  with hom as (select public.hom_nay() as ngay),
  l as (
    select * from public.tra_gop_lich x
     where x.huy_luc is null and (p_cn is null or x.chi_nhanh_id = p_cn) and (p_khach is null or x.khach_id = p_khach)),
  n as (
    select d.hoa_don_id, round(sum(d.d)) as d, round(sum(d.xoa)) as xoa, round(sum(d.e)) as e
      from public.cong_no_dong(p_cn, p_khach, null) d
     where exists (select 1 from l) and d.hoa_don_id in (select l.hoa_don_id from l)
     group by 1),
  t as (
    select l.id, l.hoa_don_id, l.khach_id, l.chi_nhanh_id, l.so_ky, l.tao_luc, l.no_lap,
           coalesce(n.d, 0) - l.thu_lap as thu_them, coalesce(n.xoa, 0) - l.xoa_lap as xoa_them, greatest(coalesce(n.e, 0), 0) as no_nay,
           n.hoa_don_id is not null as con_hd   -- hoá đơn đã huỷ / mở lại về nháp thì cong_no_dong không còn dòng: không coi là đã trả
      from l left join n on n.hoa_don_id = l.hoa_don_id),
  k as (
    select t.*, k.ky, k.den_han, k.so_tien,
           coalesce(sum(k.so_tien) over (partition by k.lich_id order by k.ky rows between unbounded preceding and 1 preceding), 0) as truoc
      from t join public.tra_gop_ky k on k.lich_id = t.id),
  p as (
    select k.*, case when k.con_hd then least(k.so_tien, greatest(greatest(k.no_lap - k.no_nay, 0) - k.truoc, 0)) else 0 end as da from k)
  select p.id, p.hoa_don_id, h.ma, p.khach_id, p.chi_nhanh_id, h.ngay_hd, p.so_ky, p.tao_luc,
         p.no_lap, p.thu_them, p.xoa_them, p.no_nay, not p.con_hd or abs(p.no_lap - p.thu_them - p.xoa_them - p.no_nay) > 1,
         p.ky, p.den_han, p.so_tien, p.da, p.so_tien - p.da,
         case when p.so_tien - p.da <= 0 then 'da_tra'
              when p.den_han < hom.ngay then 'qua_han'
              when p.den_han = hom.ngay then 'den_han'
              when p.den_han <= hom.ngay + 3 then 'sap_den'
              else 'chua_den' end
    from p join public.hoa_don h on h.id = p.hoa_don_id, hom
$$;
revoke all on function public.tra_gop_tinh(uuid, uuid) from public, anon, authenticated;
grant execute on function public.tra_gop_tinh(uuid, uuid) to service_role;

-- Nợ hiện tại của MỘT hoá đơn theo đúng cong_no_dong (để màn lập lịch xem trước, chia kỳ). Không ghi gì.
create function public.tra_gop_no_hd(p_hoa_don uuid)
returns table (con_no numeric, da_thu numeric, da_xoa numeric)
language sql stable set search_path = public, pg_temp as $$
  select round(coalesce(sum(d.e), 0)), round(coalesce(sum(d.d), 0)), round(coalesce(sum(d.xoa), 0))
    from public.hoa_don h cross join lateral public.cong_no_dong(h.chi_nhanh_id, h.khach_id, null) d
   where h.id = p_hoa_don and h.khach_id is not null and d.hoa_don_id = h.id
$$;
revoke all on function public.tra_gop_no_hd(uuid) from public, anon, authenticated;
grant execute on function public.tra_gop_no_hd(uuid) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

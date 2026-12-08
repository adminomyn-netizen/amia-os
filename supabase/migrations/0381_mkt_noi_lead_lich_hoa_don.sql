-- 0381 — Marketing nối chặt với kinh doanh (chị Lâm 08/12/2026: "đấu nối đến tận cuối cùng").
-- Trước: lead ↔ lịch hẹn ↔ hoá đơn không có khoá nối, chỉ đoán qua SĐT + mốc thời gian; 77% lịch không nguồn; 4 bộ nguồn khác nhau.
-- Nay (xương sống Lead → Lịch → Hoá đơn, mô hình HubSpot/Salesforce):
--   1. lich_hen / hoa_don / khach_hang / hop_thu_hoi_thoai mang lead_id (+ nguồn, chiến dịch). Gắn TỰ ĐỘNG bằng trigger nên mọi đường
--      tạo (form, đặt online, POS, đồng bộ Pancake) đều được phủ, app không phải sửa từng chỗ.
--   2. Quy tắc gắn: lead mở (hoặc lead phát sinh trong 30 ngày) cùng khách/SĐT; nhiều lead thì lấy lead SỚM NHẤT (kênh đầu tiên).
--   3. Lịch → đẩy lead sang "Đã đặt lịch"; khách đến (check-in) → "Đã đến"; hoá đơn hoàn thành → "Thắng". Không lùi giai đoạn.
--   4. Khách MỚI đặt lịch mà chưa có lead → tự tạo lead theo nguồn của lịch (để phễu không sót khách nào). Khách cũ không tạo (SOP).
--   5. Một bộ nguồn chuẩn: nguon_lead.ma_lich quy đổi mã nguồn lịch cũ (PHONE, MESSENGER, ZALO…) về nguon_lead.
--   6. Đo tốc độ phản hồi: lead.lien_he_dau_luc, so_lan_lien_he (từ lead_lien_he).
--   7. Báo cáo phễu theo lead (bc_pheu_lead) + danh sách ngoại lệ để quản lý dọn dữ liệu (ds_ngoai_le_mkt).
-- Không đụng hoa hồng CTV/telesale. Mọi lỗi phần gắn lead KHÔNG được làm hỏng lịch/hoá đơn (bọc exception).

-- ── 1. Cột mới ─────────────────────────────────────────────────────────────────────────────
alter table public.nguon_lead add column if not exists ma_lich text[] not null default '{}';
alter table public.lead add column if not exists lien_he_dau_luc timestamptz,
  add column if not exists so_lan_lien_he int not null default 0,
  add column if not exists ma_ngoai text,          -- id hội thoại Pancake / Zalo user / leadgen id
  add column if not exists the_nguon text[] not null default '{}',  -- thẻ Pancake
  add column if not exists ad_id text,
  add column if not exists utm_source text, add column if not exists utm_medium text,
  add column if not exists utm_campaign text, add column if not exists utm_content text;
alter table public.lich_hen add column if not exists lead_id uuid references public.lead(id) on delete set null,
  add column if not exists nguon_lead_id uuid references public.nguon_lead(id),
  add column if not exists chien_dich_id uuid references public.chien_dich(id) on delete set null;
alter table public.hoa_don add column if not exists lead_id uuid references public.lead(id) on delete set null,
  add column if not exists chien_dich_id uuid references public.chien_dich(id) on delete set null;
alter table public.khach_hang add column if not exists nguon_lead_id uuid references public.nguon_lead(id),
  add column if not exists lead_dau_id uuid references public.lead(id) on delete set null,
  add column if not exists chien_dich_dau_id uuid references public.chien_dich(id) on delete set null;
alter table public.hop_thu_hoi_thoai add column if not exists lead_id uuid references public.lead(id) on delete set null;
create index if not exists lich_hen_lead_idx on public.lich_hen (lead_id) where lead_id is not null;
create index if not exists hoa_don_lead_idx on public.hoa_don (lead_id) where lead_id is not null;
create index if not exists hop_thu_hoi_thoai_sdt_idx on public.hop_thu_hoi_thoai (sdt) where sdt is not null;
create index if not exists lead_khach_idx on public.lead (khach_id) where khach_id is not null;

-- ── 2. Một bộ nguồn chuẩn ──────────────────────────────────────────────────────────────────
insert into public.nguon_lead (ma, ten, nhom, thu_tu, hoat_dong, loai) values
  ('hotline', 'Gọi điện / Hotline', 'offline', 6, true, 'nguon_ngoai'),
  ('telesale', 'Telesale gọi ra', 'khach_cu', 9, true, 'nguon_ngoai')
on conflict (ma) do nothing;
update public.nguon_lead set ma_lich = case ma
  when 'fanpage' then array['MESSENGER','INSTAGRAM','AD1','AD2','AD3','AD4','AD5']
  when 'zalo' then array['ZALO']
  when 'website' then array['WEB','ONLINE','IOS','ANDROID','HANA']
  when 'google' then array['GOOGLE']
  when 'tiktok' then array['TIKTOK']
  when 'truc_tiep' then array['WALKIN']
  when 'hotline' then array['PHONE','HOTLINE']
  when 'telesale' then array['TELESALE']
  when 'tai_kich_hoat' then array['REPEAT']
  when 'gioi_thieu' then array['REFERRAL']
  when 'khac' then array['VOUCHER','EVENT','WHATSAPP','SHOPEE','JAMJA','LOOKME','CAROUSELL','WEFIT','ADAYROI','HOTDEAL','SENDO','MUACHUNG']
  else ma_lich end;

create or replace function public.nguon_lead_theo_ma_lich(p text) returns uuid language sql stable set search_path = '' as $$
  select id from public.nguon_lead where p is not null and upper(btrim(p)) = any (ma_lich) order by thu_tu limit 1
$$;

-- Giai đoạn "Đã đến" (giữa Đã đặt lịch và Thắng).
insert into public.lead_giai_doan (ma, ten, mau, thu_tu, sla_phut, la_thang, la_thua, dang_dung, phien_ban)
values ('da_den', 'Đã đến', '#0ea5e9', 5, null, false, false, true, 1)
on conflict (ma) do nothing;

-- ── 3. Tìm lead để gắn: lead mở, hoặc phát sinh trong 30 ngày; ưu tiên lead sớm nhất (kênh đầu tiên) ──────────────
create or replace function public.lead_gan_cho_khach(p_khach uuid, p_sdt text default null, p_luc timestamptz default now())
returns uuid language sql stable set search_path = '' as $$
  select l.id from public.lead l
   where (l.khach_id = p_khach or (p_sdt is not null and l.sdt = p_sdt)
          or l.sdt = (select k.dien_thoai from public.khach_hang k where k.id = p_khach))
     and l.trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le')
     and l.thoi_diem_phat_sinh <= p_luc + interval '1 day'
     and (l.ket_qua = 'open' or l.thoi_diem_phat_sinh >= p_luc - interval '30 days')
     and not (l.ket_qua = 'lost' and coalesce(l.dong_luc, l.thoi_diem_phat_sinh) < p_luc - interval '1 day')
   order by l.thoi_diem_phat_sinh asc
   limit 1
$$;

-- Đẩy lead tiến tới giai đoạn p_ma (không lùi; Thắng là đích; lead Thua chỉ được kéo về khi có hoá đơn).
create or replace function public.lead_day_giai_doan(p_lead uuid, p_ma text, p_nguoi uuid, p_ghi text) returns void
language plpgsql set search_path = public, pg_temp as $$
declare ht public.lead_giai_doan; g public.lead_giai_doan;
begin
  select gd.* into ht from public.lead l join public.lead_giai_doan gd on gd.id = l.giai_doan_id where l.id = p_lead;
  select * into g from public.lead_giai_doan where ma = p_ma and dang_dung;
  if g.id is null or ht.id is null then return; end if;
  if ht.la_thang then null;
  elsif ht.la_thua and not g.la_thang then null;
  elsif g.la_thang or g.thu_tu > ht.thu_tu then
    update public.lead set giai_doan_id = g.id, sua_boi = p_nguoi,
           trang_thai_lien_he = case when trang_thai_lien_he in ('lead_moi', 'da_lien_he', 'hen_goi_lai', 'khong_nghe_may', 'da_xac_nhan_nhu_cau') then 'da_dat_lich' else trang_thai_lien_he end
     where id = p_lead;
  end if;
  if p_ghi is not null then
    insert into public.lead_hoat_dong (lead_id, loai, noi_dung, nguoi_id) values (p_lead, 'ghi_chu', p_ghi, p_nguoi);
  end if;
end $$;

-- ── 4. Lịch hẹn ────────────────────────────────────────────────────────────────────────────
-- TRƯỚC khi ghi: gắn nguồn chuẩn, lead, chiến dịch. Tên trigger xếp sau lich_hen_khach_moi để có cờ khach_moi.
create or replace function public.trg_lich_hen_lead_gan() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare l public.lead; v_sdt text; v_ten text; v_ng uuid;
begin
  if coalesce(new.la_lich_su, false) then return new; end if;
  if new.nguon_lead_id is null and (tg_op = 'INSERT' or new.nguon is distinct from old.nguon) then
    new.nguon_lead_id := public.nguon_lead_theo_ma_lich(coalesce(new.nguon, new.nguon_dat));
  end if;
  if tg_op = 'INSERT' and new.lead_id is null and new.khach_id is not null then
    begin
      new.lead_id := public.lead_gan_cho_khach(new.khach_id, null, coalesce(new.tao_luc, now()));
      -- Khách mới chưa có lead: tạo lead theo nguồn của lịch để phễu không sót khách.
      if new.lead_id is null and coalesce(new.khach_moi, false) and new.nguon_lead_id is not null then
        select dien_thoai, ho_ten into v_sdt, v_ten from public.khach_hang where id = new.khach_id;
        if v_sdt ~ '^0[0-9]{9,10}$' and not exists (select 1 from public.lead where sdt = v_sdt and ket_qua = 'open') then
          insert into public.lead (ma, ho_ten, sdt, nguon_id, chi_nhanh_id, khach_id, trang_thai_lien_he, tao_boi, nhu_cau, doi_tac_id)
          values ('LD' || lpad(public.so_tiep_theo('lead')::text, 6, '0'), coalesce(nullif(btrim(v_ten), ''), v_sdt), v_sdt, new.nguon_lead_id,
                  new.chi_nhanh_id, new.khach_id, 'da_dat_lich', new.tao_boi,
                  'Tự tạo khi khách mới đặt lịch ' || to_char(new.bat_dau at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY'), new.doi_tac_id)
          returning id into new.lead_id;
        end if;
      end if;
    exception when others then
      raise warning 'lich_hen: không gắn được lead: %', sqlerrm;
      new.lead_id := null;
    end;
  end if;
  if new.lead_id is not null and (tg_op = 'INSERT' or new.lead_id is distinct from old.lead_id) then
    select * into l from public.lead where id = new.lead_id;
    new.chien_dich_id := coalesce(new.chien_dich_id, l.chien_dich_id);
    new.nguon_lead_id := coalesce(new.nguon_lead_id, l.nguon_id);
  end if;
  return new;
end $$;
drop trigger if exists lich_hen_lead_gan on public.lich_hen;
create trigger lich_hen_lead_gan before insert or update of nguon, nguon_dat, lead_id on public.lich_hen
  for each row execute function public.trg_lich_hen_lead_gan();

-- SAU khi ghi: đẩy giai đoạn lead + ghi dòng thời gian.
create or replace function public.trg_lich_hen_lead_sau() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare v_nguoi uuid := coalesce(new.sua_boi, new.tao_boi); v_gio text := to_char(new.bat_dau at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM'); v_cu text;
begin
  if tg_op = 'UPDATE' then v_cu := old.trang_thai; end if;
  if new.lead_id is null or coalesce(new.la_lich_su, false) then return null; end if;
  begin
    update public.lead set khach_id = new.khach_id, sua_boi = v_nguoi where id = new.lead_id and khach_id is null and new.khach_id is not null;
    if tg_op = 'INSERT' or new.lead_id is distinct from old.lead_id then
      perform public.lead_day_giai_doan(new.lead_id, 'da_dat_lich', v_nguoi, 'Đặt lịch ' || v_gio);
    end if;
    if new.trang_thai is distinct from v_cu then
      if new.trang_thai in ('cho_phuc_vu', 'dang_phuc_vu', 'hoan_thanh') and coalesce(v_cu, '') not in ('cho_phuc_vu', 'dang_phuc_vu', 'hoan_thanh') then
        perform public.lead_day_giai_doan(new.lead_id, 'da_den', v_nguoi, 'Khách đã đến (lịch ' || v_gio || ')');
      elsif new.trang_thai = 'khong_den' then
        perform public.lead_day_giai_doan(new.lead_id, 'da_dat_lich', v_nguoi, 'Khách không đến lịch ' || v_gio || ' — cần gọi hẹn lại');
      elsif new.trang_thai = 'huy' then
        perform public.lead_day_giai_doan(new.lead_id, 'da_dat_lich', v_nguoi, 'Huỷ lịch ' || v_gio || coalesce(': ' || new.ly_do_huy, ''));
      end if;
    end if;
  exception when others then
    raise warning 'lich_hen: không cập nhật được lead: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists lich_hen_lead_sau on public.lich_hen;
create trigger lich_hen_lead_sau after insert or update of trang_thai, lead_id on public.lich_hen
  for each row execute function public.trg_lich_hen_lead_sau();

-- ── 5. Hoá đơn ─────────────────────────────────────────────────────────────────────────────
create or replace function public.trg_hoa_don_lead_gan() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if coalesce(new.la_lich_su, false) or coalesce(new.la_so_du_dau, false) or new.khach_id is null then return new; end if;
  if new.lead_id is null then
    begin
      if new.lich_hen_id is not null then select lead_id into new.lead_id from public.lich_hen where id = new.lich_hen_id; end if;
      if new.lead_id is null then new.lead_id := public.lead_gan_cho_khach(new.khach_id, null, coalesce(new.tao_luc, now())); end if;
    exception when others then new.lead_id := null;
    end;
  end if;
  if new.lead_id is not null and new.chien_dich_id is null then
    select chien_dich_id into new.chien_dich_id from public.lead where id = new.lead_id;
  end if;
  return new;
end $$;
drop trigger if exists hoa_don_lead_gan on public.hoa_don;
create trigger hoa_don_lead_gan before insert or update of trang_thai, lich_hen_id, khach_id on public.hoa_don
  for each row execute function public.trg_hoa_don_lead_gan();

create or replace function public.trg_hoa_don_lead_sau() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.lead_id is null or new.trang_thai <> 'hoan_thanh' then return null; end if;
  if tg_op = 'UPDATE' and old.trang_thai = 'hoan_thanh' and old.lead_id is not distinct from new.lead_id then return null; end if;
  begin
    update public.lead set khach_id = new.khach_id, sua_boi = new.nguoi_lap_id where id = new.lead_id and khach_id is null;
    perform public.lead_day_giai_doan(new.lead_id, 'thang', new.nguoi_lap_id,
      'Có hoá đơn ' || coalesce(new.ma, '') || ' · ' || to_char(coalesce(new.tong_phai_thu, 0), 'FM999G999G999G999') || 'đ');
  exception when others then
    raise warning 'hoa_don: không cập nhật được lead: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists hoa_don_lead_sau on public.hoa_don;
create trigger hoa_don_lead_sau after insert or update of trang_thai, lead_id on public.hoa_don
  for each row execute function public.trg_hoa_don_lead_sau();

-- ── 6. Khách hàng, lead, hộp thư, liên hệ ─────────────────────────────────────────────────
create or replace function public.trg_khach_lead_gan() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare l public.lead;
begin
  if new.lead_dau_id is null and new.dien_thoai is not null then
    select * into l from public.lead where sdt = new.dien_thoai and trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le')
     order by (ket_qua = 'open') desc, thoi_diem_phat_sinh asc limit 1;
    if l.id is not null then
      new.lead_dau_id := l.id; new.nguon_lead_id := coalesce(new.nguon_lead_id, l.nguon_id); new.chien_dich_dau_id := coalesce(new.chien_dich_dau_id, l.chien_dich_id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists khach_lead_gan on public.khach_hang;
create trigger khach_lead_gan before insert on public.khach_hang for each row execute function public.trg_khach_lead_gan();

create or replace function public.trg_khach_lead_sau() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.lead_dau_id is not null then update public.lead set khach_id = new.id where id = new.lead_dau_id and khach_id is null; end if;
  update public.hop_thu_hoi_thoai set khach_id = new.id where sdt = new.dien_thoai and khach_id is null;
  return null;
end $$;
drop trigger if exists khach_lead_sau on public.khach_hang;
create trigger khach_lead_sau after insert on public.khach_hang for each row execute function public.trg_khach_lead_sau();

-- Lead mới: SĐT đã là khách thì gắn luôn (khách cũ quay lại vẫn thấy được lịch sử).
create or replace function public.trg_lead_gan_khach() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.khach_id is null then select id into new.khach_id from public.khach_hang where dien_thoai = new.sdt limit 1; end if;
  return new;
end $$;
drop trigger if exists lead_gan_khach on public.lead;
create trigger lead_gan_khach before insert on public.lead for each row execute function public.trg_lead_gan_khach();

create or replace function public.trg_lead_gan_hop_thu() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  update public.hop_thu_hoi_thoai set lead_id = new.id, khach_id = coalesce(khach_id, new.khach_id)
   where lead_id is null and (sdt = new.sdt or (new.ma_ngoai is not null and ma_ngoai = new.ma_ngoai));
  return null;
end $$;
drop trigger if exists lead_gan_hop_thu on public.lead;
create trigger lead_gan_hop_thu after insert on public.lead for each row execute function public.trg_lead_gan_hop_thu();

create or replace function public.trg_hop_thu_gan() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.sdt is not null then
    new.sdt := regexp_replace(regexp_replace(new.sdt, '[^0-9+]', '', 'g'), '^\+?84', '0');
    if new.khach_id is null then select id into new.khach_id from public.khach_hang where dien_thoai = new.sdt limit 1; end if;
    if new.lead_id is null then
      select id into new.lead_id from public.lead where sdt = new.sdt and ket_qua = 'open' order by thoi_diem_phat_sinh limit 1;
    end if;
  end if;
  if new.lead_id is null then
    select id into new.lead_id from public.lead where ma_ngoai = new.ma_ngoai order by thoi_diem_phat_sinh limit 1;
  end if;
  return new;
end $$;
drop trigger if exists hop_thu_gan on public.hop_thu_hoi_thoai;
create trigger hop_thu_gan before insert or update of sdt on public.hop_thu_hoi_thoai for each row execute function public.trg_hop_thu_gan();

create or replace function public.trg_lead_lien_he_dem() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  update public.lead set lien_he_dau_luc = coalesce(lien_he_dau_luc, new.tao_luc), so_lan_lien_he = so_lan_lien_he + 1, sua_boi = new.nguoi_id
   where id = new.lead_id;
  return null;
end $$;
drop trigger if exists lead_lien_he_dem on public.lead_lien_he;
create trigger lead_lien_he_dem after insert on public.lead_lien_he for each row execute function public.trg_lead_lien_he_dem();

-- ── 7. Dữ liệu cũ ──────────────────────────────────────────────────────────────────────────
update public.lead l set khach_id = k.id from public.khach_hang k where l.khach_id is null and k.dien_thoai = l.sdt;
update public.lead l set lien_he_dau_luc = x.dau, so_lan_lien_he = x.n
  from (select lead_id, min(tao_luc) dau, count(*) n from public.lead_lien_he group by lead_id) x where x.lead_id = l.id;
update public.lead set ma_ngoai = substring(nhu_cau from 'conversations/([0-9_]+)') where ma_ngoai is null and nhu_cau ~ 'conversations/[0-9_]+';
update public.hop_thu_hoi_thoai set sdt = sdt where sdt is not null;
update public.hop_thu_hoi_thoai h set lead_id = l.id from public.lead l where h.lead_id is null and l.ma_ngoai = h.ma_ngoai;
update public.khach_hang k set lead_dau_id = l.id, nguon_lead_id = coalesce(k.nguon_lead_id, l.nguon_id), chien_dich_dau_id = coalesce(k.chien_dich_dau_id, l.chien_dich_id)
  from public.lead l where l.khach_id = k.id and k.lead_dau_id is null;
update public.lich_hen h set lead_id = public.lead_gan_cho_khach(h.khach_id, null, h.tao_luc)
 where h.lead_id is null and not coalesce(h.la_lich_su, false) and h.khach_id in (select khach_id from public.lead where khach_id is not null)
   and h.tao_luc >= date '2026-11-01';
update public.hoa_don h set lead_id = coalesce((select lead_id from public.lich_hen where id = h.lich_hen_id), public.lead_gan_cho_khach(h.khach_id, null, h.tao_luc))
 where h.lead_id is null and not coalesce(h.la_lich_su, false) and h.khach_id in (select khach_id from public.lead where khach_id is not null)
   and h.tao_luc >= date '2026-11-01';

-- ── 8. Báo cáo phễu theo lead ──────────────────────────────────────────────────────────────
-- Mỗi lead phát sinh trong kỳ: đã liên hệ được, đã đặt lịch, đã đến, đã mua, doanh thu thực thu (không tính thẻ tiền để khỏi đếm đôi).
create or replace function public.bc_pheu_lead(p_tu date, p_den date, p_cn uuid default null)
returns table (lead_id uuid, nguon_id uuid, chien_dich_id uuid, owner_id uuid, chi_nhanh_id uuid, ket_qua text, giai_doan text,
               phat_sinh timestamptz, phut_phan_hoi numeric, so_lan_lien_he int, da_lien_he boolean, dat_lich boolean, da_den boolean,
               da_mua boolean, doanh_thu numeric, la_khach_cu boolean)
language sql stable set search_path = public, pg_temp as $$
  select l.id, l.nguon_id, l.chien_dich_id, l.owner_id, l.chi_nhanh_id, l.ket_qua, g.ma,
         l.thoi_diem_phat_sinh,
         round(extract(epoch from (l.lien_he_dau_luc - l.thoi_diem_phat_sinh)) / 60.0, 1),
         l.so_lan_lien_he,
         l.lien_he_dau_luc is not null or g.thu_tu >= 2 or l.ket_qua = 'won',
         exists (select 1 from public.lich_hen h where h.lead_id = l.id) or g.ma in ('da_dat_lich', 'da_den', 'thang'),
         exists (select 1 from public.lich_hen h where h.lead_id = l.id and (h.trang_thai in ('cho_phuc_vu', 'dang_phuc_vu', 'hoan_thanh') or h.checkin_luc is not null)) or g.ma in ('da_den', 'thang'),
         exists (select 1 from public.hoa_don d where d.lead_id = l.id and d.trang_thai = 'hoan_thanh'),
         coalesce((select sum(t.so_tien) from public.thanh_toan t join public.hoa_don d on d.id = t.hoa_don_id
                    where d.lead_id = l.id and d.trang_thai = 'hoan_thanh' and t.phuong_thuc <> 'the_tien'), 0),
         exists (select 1 from public.hoa_don d where d.khach_id = l.khach_id and d.trang_thai = 'hoan_thanh' and d.tao_luc < l.thoi_diem_phat_sinh)
    from public.lead l join public.lead_giai_doan g on g.id = l.giai_doan_id
   where l.thoi_diem_phat_sinh >= p_tu::timestamp at time zone 'Asia/Ho_Chi_Minh'
     and l.thoi_diem_phat_sinh < (p_den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
     and (p_cn is null or l.chi_nhanh_id = p_cn)
     and l.trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le')
$$;
revoke all on function public.bc_pheu_lead(date, date, uuid) from public, anon, authenticated;

-- Danh sách ngoại lệ để quản lý dọn mỗi ngày (xem trên phần mềm, không nhắc qua Lark).
create or replace function public.ds_ngoai_le_mkt(p_cn uuid default null, p_ngay int default 7) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'lich_thieu_nguon', (select coalesce(jsonb_agg(x order by x->>'bat_dau' desc), '[]') from (
        select jsonb_build_object('id', h.id, 'bat_dau', h.bat_dau, 'khach_id', h.khach_id, 'khach', k.ho_ten, 'nguon', h.nguon, 'tao_boi', h.tao_boi, 'khach_moi', h.khach_moi) x
          from public.lich_hen h left join public.khach_hang k on k.id = h.khach_id
         where h.tao_luc >= now() - make_interval(days => p_ngay) and not coalesce(h.la_lich_su, false)
           and h.nguon_lead_id is null and (p_cn is null or h.chi_nhanh_id = p_cn)
         order by h.bat_dau desc limit 100) s),
    'khach_moi_thieu_nguon', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('id', k.id, 'ho_ten', k.ho_ten, 'tao_luc', k.tao_luc, 'nguon', k.nguon, 'nguon_chi_tiet', k.nguon_chi_tiet) x
          from public.khach_hang k
         where k.tao_luc >= now() - make_interval(days => p_ngay) and k.nguon_lead_id is null and k.nguon = 'khac'
           and (p_cn is null or k.chi_nhanh_id = p_cn)
         order by k.tao_luc desc limit 100) s),
    'hoi_thoai_chua_lead', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('id', h.id, 'ten', h.ten_khach, 'sdt', h.sdt, 'tin_cuoi_luc', h.tin_cuoi_luc, 'khach_id', h.khach_id) x
          from public.hop_thu_hoi_thoai h
         where h.sdt is not null and h.lead_id is null and (p_cn is null or h.chi_nhanh_id = p_cn or h.chi_nhanh_id is null)
         order by h.tin_cuoi_luc desc nulls last limit 100) s),
    'lead_qua_han', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('id', l.id, 'ma', l.ma, 'ho_ten', l.ho_ten, 'phat_sinh', l.thoi_diem_phat_sinh, 'owner_id', l.owner_id, 'giai_doan', g.ten,
                                  'qua_phut', round(extract(epoch from (now() - l.giai_doan_luc)) / 60 - g.sla_phut)) x
          from public.lead l join public.lead_giai_doan g on g.id = l.giai_doan_id
         where l.ket_qua = 'open' and g.sla_phut is not null and l.giai_doan_luc < now() - make_interval(mins => g.sla_phut)
           and (p_cn is null or l.chi_nhanh_id = p_cn)
         order by l.giai_doan_luc limit 100) s),
    'lead_chua_nguoi', (select count(*) from public.lead l where l.ket_qua = 'open' and l.owner_id is null and (p_cn is null or l.chi_nhanh_id = p_cn)),
    'hoa_don_khach_moi_khong_lead', (select count(*) from public.hoa_don d
         where d.trang_thai = 'hoan_thanh' and coalesce(d.khach_moi, false) and d.lead_id is null and not coalesce(d.la_lich_su, false)
           and d.tao_luc >= now() - make_interval(days => p_ngay) and (p_cn is null or d.chi_nhanh_id = p_cn))
  )
$$;
revoke all on function public.ds_ngoai_le_mkt(uuid, int) from public, anon, authenticated;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

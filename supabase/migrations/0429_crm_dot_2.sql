-- 0429 — CRM ĐỢT 2 (ra-soat-toan-bo-24-12/amia-crm-marketing-tu-duy.md, phần 3 "Đợt 2"; Sếp duyệt theo đề xuất P4 câu 3, câu 4).
-- Chỉ THÊM bảng / cột / hàm; thay 3 hàm cùng chữ ký (lead_gan_cho_khach, bc_pheu_lead) và dựng lại view v_lead_ds (để có cột mới). Chạy lại nhiều lần không hỏng.
-- Không đụng tiền, thanh_toan, buoi_nhan_vien; không gọi Pancake; không cron, không Lark.
--   2.1  lead.loai_co_hoi: 'lead_moi' | 'khach_cu' (cơ hội khách cũ). Trigger tự đặt khi lead gắn vào khách đã từng mua / đến.
--        Chỉ mục "một SĐT một lead" đổi từ "đang mở HOẶC đã thắng" sang CHỈ "đang mở" — nếu không, khách cũ đã có lead Thắng thì không tạo được cơ hội mới.
--        lead_gan_cho_khach: ưu tiên lead ĐANG MỞ rồi mới tới lead sớm nhất (trước đây một SĐT không thể vừa có lead mở vừa có lead thắng).
--        lead_co_hoi_khach_cu(): MỘT luật chung cho đồng bộ Pancake và lịch hẹn; không tạo trùng (lead đang mở / cùng hội thoại trong 30 ngày).
--        Khách cũ đặt lịch dịch vụ CHƯA từng dùng (không có trong hoá đơn, buổi đã làm, lịch đã xong, thẻ còn hiệu lực) → tự tạo cơ hội gắn lịch.
--        bc_pheu_lead.la_khach_cu tính thêm theo loai_co_hoi (phễu tách lead mới / cơ hội khách cũ).
--   2.5  dong_bo_nhip: mỗi lượt đồng bộ Pancake ghi mốc chạy (ghi DB của mình, không ghi Pancake) để phần mềm cảnh báo khi ngừng quá 30 phút.
--   2.6  danh_thuc_dot / danh_thuc_khach: đợt đánh thức khách ngủ đông (chọn nhóm, giao người gọi); kết quả gọi ghi vào cham_soc_cuoc_goi loại 'danh_thuc'.
--        ds_danh_thuc(): khách của đợt + lần gọi mới nhất + ngày đặt lịch lại / ngày quay lại (đến thật) trong 30 ngày.
--   2.7  cham_soc_cuoc_goi.diem (1–5) + y_kien: điểm hài lòng khi gọi "Sau điều trị" (sổ vẫn chỉ thêm dòng).
set lock_timeout = '4s';

-- ── 2.1 Loại cơ hội ───────────────────────────────────────────────────────────────────────
alter table public.lead add column if not exists loai_co_hoi text not null default 'lead_moi';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'lead_loai_co_hoi_check') then
    alter table public.lead add constraint lead_loai_co_hoi_check check (loai_co_hoi in ('lead_moi', 'khach_cu'));
  end if;
end $$;
create index if not exists lead_khach_cu_idx on public.lead (thoi_diem_phat_sinh desc) where loai_co_hoi = 'khach_cu';
create index if not exists lead_ma_ngoai_idx on public.lead (ma_ngoai, thoi_diem_phat_sinh desc) where ma_ngoai is not null;

-- Một SĐT chỉ một lead ĐANG MỞ (lead thắng / thua / trùng / không hợp lệ không chặn cơ hội mới).
drop index if exists public.lead_sdt_con_mo;
create unique index if not exists lead_sdt_mot_lead_mo on public.lead (sdt) where ket_qua = 'open' and trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le');

-- Khách đã từng mua / đến trước mốc p_truoc (hoá đơn hoàn thành, lịch hoàn thành, buổi đã làm).
create or replace function public.khach_la_khach_cu(p_khach uuid, p_truoc timestamptz default now()) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select p_khach is not null and (
    exists (select 1 from public.hoa_don d where d.khach_id = p_khach and d.trang_thai = 'hoan_thanh' and d.tao_luc < p_truoc)
    or exists (select 1 from public.lich_hen l where l.khach_id = p_khach and l.trang_thai = 'hoan_thanh' and l.bat_dau < p_truoc)
    or exists (select 1 from public.buoi_thuc_hien b where b.khach_id = p_khach and b.trang_thai = 'da_lam' and b.huy_luc is null
                 and b.ngay_lam < (p_truoc at time zone 'Asia/Ho_Chi_Minh')::date))
$$;

-- Khách đã dùng / đang có dịch vụ này: hoá đơn hoàn thành có dòng dịch vụ, buổi đã làm, lịch hoàn thành khác, thẻ còn hiệu lực có dịch vụ.
create or replace function public.khach_da_co_dich_vu(p_khach uuid, p_dv uuid, p_tru_lich uuid default null) returns boolean
language sql stable set search_path = public, pg_temp as $$
  select exists (select 1 from public.hoa_don_dong x join public.hoa_don d on d.id = x.hoa_don_id
                  where d.khach_id = p_khach and d.trang_thai = 'hoan_thanh' and x.dich_vu_id = p_dv)
      or exists (select 1 from public.buoi_thuc_hien b where b.khach_id = p_khach and b.dich_vu_id = p_dv and b.trang_thai = 'da_lam' and b.huy_luc is null)
      or exists (select 1 from public.lich_hen_dich_vu x join public.lich_hen l on l.id = x.lich_id
                  where l.khach_id = p_khach and l.trang_thai = 'hoan_thanh' and x.dich_vu_id = p_dv and l.id is distinct from p_tru_lich)
      or exists (select 1 from public.the_khach t join public.goi_the_dich_vu g on g.goi_id = t.goi_id
                  where t.khach_id = p_khach and t.trang_thai = 'hoat_dong' and g.dich_vu_id = p_dv and (t.han_dung is null or t.han_dung >= public.hom_nay()))
$$;

-- Lead mới gắn vào khách đã từng mua / đến → cơ hội khách cũ. Tên trigger xếp sau lead_gan_khach (đã gắn khach_id) và trước lead_truoc_ghi.
create or replace function public.trg_lead_loai_co_hoi() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.loai_co_hoi = 'lead_moi' and new.khach_id is not null then
    begin
      if public.khach_la_khach_cu(new.khach_id, coalesce(new.thoi_diem_phat_sinh, now())) then new.loai_co_hoi := 'khach_cu'; end if;
    exception when others then null;  -- không làm hỏng việc tạo lead
    end;
  end if;
  return new;
end $$;
drop trigger if exists lead_loai_co_hoi on public.lead;
create trigger lead_loai_co_hoi before insert on public.lead for each row execute function public.trg_lead_loai_co_hoi();

-- Tìm lead để gắn (0381) — nay ƯU TIÊN lead đang mở, rồi mới tới lead sớm nhất (kênh đầu). Điều kiện giữ nguyên.
create or replace function public.lead_gan_cho_khach(p_khach uuid, p_sdt text default null, p_luc timestamptz default now())
returns uuid language sql stable set search_path = '' as $$
  select l.id from public.lead l
   where (l.khach_id = p_khach or (p_sdt is not null and l.sdt = p_sdt)
          or l.sdt = (select k.dien_thoai from public.khach_hang k where k.id = p_khach))
     and l.trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le')
     and l.thoi_diem_phat_sinh <= p_luc + interval '1 day'
     and (l.ket_qua = 'open' or l.thoi_diem_phat_sinh >= p_luc - interval '30 days')
     and not (l.ket_qua = 'lost' and coalesce(l.dong_luc, l.thoi_diem_phat_sinh) < p_luc - interval '1 day')
   order by (l.ket_qua = 'open') desc, l.thoi_diem_phat_sinh asc
   limit 1
$$;

-- MỘT luật tạo cơ hội khách cũ (Pancake + lịch hẹn). Trả {lead_id, tao, ly_do}:
--   khong_co_khach / sdt_loi       — không tạo
--   dang_mo                        — khách / SĐT đang có lead mở: dùng lead đó, không tạo việc thứ hai
--   cung_hoi_thoai                 — cùng hội thoại (ma_ngoai) đã sinh lead trong 30 ngày (đồng bộ lại cùng tin): không tạo
--   dang_phuc_vu                   — (chỉ khi p_bo_qua_khi_co_lich) khách có lịch sắp tới hoặc vừa đến trong 2 ngày: tin nhắn thường là về lịch đó
--   tao = true                     — đã tạo lead loai_co_hoi = 'khach_cu' gắn hồ sơ cũ
-- Chi nhánh: p_cn nếu đang hoạt động, không thì chi nhánh của khách nếu đang hoạt động, không thì chi nhánh hoạt động đầu tiên (Đà Lạt đã dừng: không gắn mới).
create or replace function public.lead_co_hoi_khach_cu(
  p_khach uuid, p_nguon uuid, p_cn uuid, p_nhu_cau text, p_ma_ngoai text default null, p_luc timestamptz default now(),
  p_tao_boi uuid default null, p_bo_qua_khi_co_lich boolean default false, p_tt text default 'lead_moi'
) returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare k public.khach_hang; v uuid; v_cn uuid; v_ng uuid; v_luc timestamptz := coalesce(p_luc, now());
begin
  select * into k from public.khach_hang where id = p_khach;
  if k.id is null or coalesce(k.an_sh_xoa, false) then return jsonb_build_object('tao', false, 'ly_do', 'khong_co_khach'); end if;
  if coalesce(k.dien_thoai, '') !~ '^0[0-9]{9,10}$' then return jsonb_build_object('tao', false, 'ly_do', 'sdt_loi'); end if;
  select id into v from public.lead where (sdt = k.dien_thoai or khach_id = k.id) and ket_qua = 'open'
     and trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le') order by thoi_diem_phat_sinh limit 1;
  if v is not null then return jsonb_build_object('lead_id', v, 'tao', false, 'ly_do', 'dang_mo'); end if;
  if p_ma_ngoai is not null then
    select id into v from public.lead where ma_ngoai = p_ma_ngoai and thoi_diem_phat_sinh >= v_luc - interval '30 days' order by thoi_diem_phat_sinh desc limit 1;
    if v is not null then return jsonb_build_object('lead_id', v, 'tao', false, 'ly_do', 'cung_hoi_thoai'); end if;
  end if;
  if p_bo_qua_khi_co_lich and exists (select 1 from public.lich_hen l where l.khach_id = k.id and l.huy_luc is null and not coalesce(l.la_lich_su, false)
       and l.trang_thai not in ('huy', 'khong_den') and l.bat_dau >= v_luc - interval '2 days') then
    return jsonb_build_object('tao', false, 'ly_do', 'dang_phuc_vu');
  end if;
  select id into v_cn from public.chi_nhanh where id = p_cn and hoat_dong;
  if v_cn is null then select id into v_cn from public.chi_nhanh where id = k.chi_nhanh_id and hoat_dong; end if;
  if v_cn is null then select id into v_cn from public.chi_nhanh where hoat_dong order by thu_tu nulls last, ma limit 1; end if;
  v_ng := coalesce((select id from public.nguon_lead where id = p_nguon), (select id from public.nguon_lead where ma = 'tai_kich_hoat'));
  begin
    insert into public.lead (ma, ho_ten, sdt, nguon_id, chi_nhanh_id, khach_id, nhu_cau, thoi_diem_phat_sinh, ma_ngoai, tao_boi, loai_co_hoi, trang_thai_lien_he)
    values ('LD' || lpad(public.so_tiep_theo('lead')::text, 6, '0'), coalesce(nullif(btrim(k.ho_ten), ''), k.dien_thoai), k.dien_thoai, v_ng, v_cn, k.id,
            left(p_nhu_cau, 1000), v_luc, p_ma_ngoai, p_tao_boi, 'khach_cu', coalesce(p_tt, 'lead_moi'))
    returning id into v;
  exception when unique_violation then
    select id into v from public.lead where sdt = k.dien_thoai and ket_qua = 'open' order by thoi_diem_phat_sinh limit 1;
    return jsonb_build_object('lead_id', v, 'tao', false, 'ly_do', 'dang_mo');
  end;
  return jsonb_build_object('lead_id', v, 'tao', true, 'ly_do', 'tao_moi');
end $$;
revoke all on function public.lead_co_hoi_khach_cu(uuid, uuid, uuid, text, text, timestamptz, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.lead_co_hoi_khach_cu(uuid, uuid, uuid, text, text, timestamptz, uuid, boolean, text) to service_role;
revoke all on function public.khach_la_khach_cu(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.khach_da_co_dich_vu(uuid, uuid, uuid) from public, anon, authenticated;

-- Khách cũ đặt lịch dịch vụ chưa từng dùng → cơ hội khách cũ gắn lịch. Trên lich_hen_dich_vu vì dịch vụ được ghi SAU dòng lịch (dat_lich_online, form lịch).
-- Lịch đã gắn lead ĐANG MỞ thì thôi; lịch gắn lead đã đóng (thắng/thua gần đây) thì chuyển sang cơ hội mới. Mọi lỗi không làm hỏng lịch.
create or replace function public.trg_lich_dv_co_hoi() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare l public.lich_hen; v_ten text; r jsonb;
begin
  select * into l from public.lich_hen where id = new.lich_id;
  if l.id is null or l.khach_id is null or coalesce(l.la_lich_su, false) or coalesce(l.khach_moi, false) or l.huy_luc is not null
     or l.trang_thai in ('huy', 'khong_den') or coalesce(l.tao_luc, now()) < now() - interval '1 day' then return null; end if;
  if l.lead_id is not null and exists (select 1 from public.lead where id = l.lead_id and ket_qua = 'open') then return null; end if;
  begin
    if not public.khach_la_khach_cu(l.khach_id, coalesce(l.tao_luc, now())) or public.khach_da_co_dich_vu(l.khach_id, new.dich_vu_id, l.id) then return null; end if;
    select ten into v_ten from public.dich_vu where id = new.dich_vu_id;
    r := public.lead_co_hoi_khach_cu(l.khach_id, l.nguon_lead_id, l.chi_nhanh_id,
           'Khách cũ đặt lịch dịch vụ mới: ' || coalesce(v_ten, '') || ' · ' || to_char(l.bat_dau at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY'),
           null, coalesce(l.tao_luc, now()), l.tao_boi, false, 'da_dat_lich');
    if coalesce((r ->> 'tao')::boolean, false) then
      update public.lich_hen set lead_id = (r ->> 'lead_id')::uuid where id = l.id;
    end if;
  exception when others then
    raise warning 'lich_hen_dich_vu: không tạo được cơ hội khách cũ: %', sqlerrm;
  end;
  return null;
end $$;
drop trigger if exists lich_dv_co_hoi on public.lich_hen_dich_vu;
create trigger lich_dv_co_hoi after insert on public.lich_hen_dich_vu for each row execute function public.trg_lich_dv_co_hoi();

-- Phễu: la_khach_cu = cơ hội khách cũ (loai_co_hoi) hoặc khách đã có hoá đơn trước lead (như 0381, cho lead cũ trước 0429).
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
         l.loai_co_hoi = 'khach_cu'
           or exists (select 1 from public.hoa_don d where d.khach_id = l.khach_id and d.trang_thai = 'hoan_thanh' and d.tao_luc < l.thoi_diem_phat_sinh)
    from public.lead l join public.lead_giai_doan g on g.id = l.giai_doan_id
   where l.thoi_diem_phat_sinh >= p_tu::timestamp at time zone 'Asia/Ho_Chi_Minh'
     and l.thoi_diem_phat_sinh < (p_den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
     and (p_cn is null or l.chi_nhanh_id = p_cn)
     and l.trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le')
$$;
revoke all on function public.bc_pheu_lead(date, date, uuid) from public, anon, authenticated;

-- v_lead_ds (0313) là "select l.*" đóng băng lúc tạo: dựng lại để có các cột thêm sau (0381, loai_co_hoi). Giữ nguyên quyền.
drop view if exists public.v_lead_ds;
create view public.v_lead_ds with (security_invoker = true) as
select l.*,
  (select count(*) from public.lead_tac_vu t where t.lead_id = l.id and t.trang_thai = 'mo')::int as so_tac_vu_mo,
  (select count(*) from public.lead_nhac n where n.lead_id = l.id and n.trang_thai = 'cho')::int as so_nhac_cho,
  (select min(n.nhac_luc) from public.lead_nhac n where n.lead_id = l.id and n.trang_thai = 'cho') as nhac_som_nhat,
  (select count(*) from public.lead_tep f where f.lead_id = l.id)::int as so_tep,
  coalesce((select array_agg(h.nhan_vien_id) from public.lead_nguoi_ho_tro h where h.lead_id = l.id), '{}'::uuid[]) as ho_tro_ids
from public.lead l;
revoke all on public.v_lead_ds from anon, authenticated;
grant select on public.v_lead_ds to service_role;

-- ── 2.5 Mốc đồng bộ Pancake ───────────────────────────────────────────────────────────────
create table if not exists public.dong_bo_nhip (
  ten text primary key check (ten ~ '^[a-z0-9_-]{2,40}$'),
  lan_chay timestamptz not null default now(),
  lan_ok timestamptz,
  loi text check (loi is null or char_length(loi) <= 300),
  chi_tiet jsonb
);
create or replace function public.ghi_nhip_dong_bo(p_ten text, p_ok boolean, p_loi text default null, p_chi_tiet jsonb default null) returns void
language sql set search_path = public, pg_temp as $$
  insert into public.dong_bo_nhip (ten, lan_chay, lan_ok, loi, chi_tiet)
  values (p_ten, now(), case when p_ok then now() end, case when p_ok then null else left(p_loi, 300) end, p_chi_tiet)
  on conflict (ten) do update set lan_chay = now(),
    lan_ok = case when p_ok then now() else public.dong_bo_nhip.lan_ok end,
    loi = case when p_ok then null else left(p_loi, 300) end,
    chi_tiet = coalesce(excluded.chi_tiet, public.dong_bo_nhip.chi_tiet)
$$;
revoke all on function public.ghi_nhip_dong_bo(text, boolean, text, jsonb) from public, anon, authenticated;
grant execute on function public.ghi_nhip_dong_bo(text, boolean, text, jsonb) to service_role;

-- ── 2.6 + 2.7 Sổ gọi: loại 'danh_thuc', điểm hài lòng ─────────────────────────────────────
alter table public.cham_soc_cuoc_goi drop constraint if exists cham_soc_cuoc_goi_loai_check;
alter table public.cham_soc_cuoc_goi add constraint cham_soc_cuoc_goi_loai_check
  check (loai in ('nhac_lich', 'khong_den', 'huy_lich', 'sau_dieu_tri', 'dinh_ky', 'sinh_nhat', 'den_khong_mua', 'the_sap_het', 'coc_den_han', 'danh_thuc'));
alter table public.cham_soc_cuoc_goi add column if not exists diem smallint, add column if not exists y_kien text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cuoc_goi_diem_hop_le') then
    alter table public.cham_soc_cuoc_goi add constraint cuoc_goi_diem_hop_le check (diem is null or (diem between 1 and 5 and loai = 'sau_dieu_tri'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cuoc_goi_y_kien_dai') then
    alter table public.cham_soc_cuoc_goi add constraint cuoc_goi_y_kien_dai check (y_kien is null or char_length(y_kien) <= 1000);
  end if;
end $$;
create index if not exists cham_soc_cuoc_goi_diem_idx on public.cham_soc_cuoc_goi (tao_luc desc) where diem is not null;

-- ── 2.6 Đợt đánh thức khách ngủ đông ──────────────────────────────────────────────────────
create table if not exists public.danh_thuc_dot (
  id uuid primary key default gen_random_uuid(),
  ma text not null unique,
  ten text not null check (char_length(btrim(ten)) between 2 and 120),
  chi_nhanh_id uuid references public.chi_nhanh (id),
  tu_ngay int not null check (tu_ngay between 30 and 720),
  den_ngay int check (den_ngay is null or (den_ngay between 30 and 3650)),
  nhom_id uuid references public.nhom_khach (id),
  so_khach int not null default 0,
  ngay_bat_dau date not null default public.hom_nay(),
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  dong_luc timestamptz,
  dong_boi uuid references public.nhan_vien (id),
  constraint danh_thuc_dot_khoang check (den_ngay is null or den_ngay >= tu_ngay)
);
create table if not exists public.danh_thuc_khach (
  dot_id uuid not null references public.danh_thuc_dot (id) on delete cascade,
  khach_id uuid not null references public.khach_hang (id),
  nguoi_goi_id uuid references public.nhan_vien (id),
  so_ngay_ngu int,
  cuoi date,
  primary key (dot_id, khach_id)
);
create index if not exists danh_thuc_khach_khach_idx on public.danh_thuc_khach (khach_id);
create index if not exists danh_thuc_khach_nguoi_idx on public.danh_thuc_khach (nguoi_goi_id);

-- Tạo đợt: khách ngủ đông (ds_khach_ngu_dong) trong khoảng ngày, theo nhóm (tuỳ chọn), thuộc chi nhánh đang hoạt động, chưa nằm trong đợt khác còn mở trong 30 ngày; chia đều xoay vòng cho người gọi.
create or replace function public.danh_thuc_tao_dot(p_ten text, p_cn uuid, p_tu int, p_den int, p_nhom uuid, p_so int, p_nguoi uuid[], p_tao_boi uuid)
returns uuid language plpgsql set search_path = public, pg_temp as $$
declare v_id uuid; v_n int; v_nguoi uuid[];
begin
  select array_agg(x order by o) into v_nguoi from unnest(p_nguoi) with ordinality u(x, o) where exists (select 1 from public.nhan_vien n where n.id = u.x and n.hoat_dong);
  if coalesce(cardinality(v_nguoi), 0) = 0 then raise exception 'Chọn ít nhất một người gọi đang làm việc.' using errcode = 'P0001'; end if;
  if p_so is null or p_so < 1 or p_so > 500 then raise exception 'Số khách mỗi đợt từ 1 đến 500.' using errcode = 'P0001'; end if;
  insert into public.danh_thuc_dot (ma, ten, chi_nhanh_id, tu_ngay, den_ngay, nhom_id, tao_boi)
  values ('DT' || lpad(public.so_tiep_theo('danh_thuc_dot')::text, 4, '0'), btrim(p_ten), p_cn, p_tu, p_den, p_nhom, p_tao_boi)
  returning id into v_id;
  insert into public.danh_thuc_khach (dot_id, khach_id, nguoi_goi_id, so_ngay_ngu, cuoi)
  select v_id, c.khach_id, v_nguoi[((row_number() over (order by c.cuoi desc, c.khach_id) - 1) % cardinality(v_nguoi)) + 1], c.so_ngay, c.cuoi
    from (select x.* from public.ds_khach_ngu_dong(p_cn, p_tu, 5000) x
           where (p_den is null or x.so_ngay <= p_den)
             and (p_nhom is null or exists (select 1 from public.khach_nhom kn where kn.khach_id = x.khach_id and kn.nhom_id = p_nhom))
             -- Chỉ khách thuộc chi nhánh đang hoạt động (Đà Lạt dừng 15/11: không giao nhân viên Vinh gọi khách Đà Lạt).
             and exists (select 1 from public.khach_hang k join public.chi_nhanh c on c.id = k.chi_nhanh_id where k.id = x.khach_id and c.hoat_dong)
             and not exists (select 1 from public.danh_thuc_khach o join public.danh_thuc_dot d on d.id = o.dot_id
                              where o.khach_id = x.khach_id and d.dong_luc is null and d.ngay_bat_dau > public.hom_nay() - 30)
           order by x.cuoi desc, x.khach_id limit p_so) c;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'Không có khách ngủ đông nào hợp điều kiện (hoặc đã nằm trong đợt khác còn mở).' using errcode = 'P0001'; end if;
  update public.danh_thuc_dot set so_khach = v_n where id = v_id;
  return v_id;
end $$;
revoke all on function public.danh_thuc_tao_dot(text, uuid, int, int, uuid, int, uuid[], uuid) from public, anon, authenticated;
grant execute on function public.danh_thuc_tao_dot(text, uuid, int, int, uuid, int, uuid[], uuid) to service_role;

-- Khách của đợt (p_dot) hoặc của mọi đợt còn mở 60 ngày gần đây (p_dot null — cho màn Việc gọi hôm nay), lọc người gọi / chi nhánh.
-- Lần gọi = cham_soc_cuoc_goi loại 'danh_thuc', ngày gốc = ngày bắt đầu đợt. Đặt lịch lại = lịch tạo từ lúc tạo đợt (không huỷ, không lịch sử);
-- quay lại = đến thật (lịch hoàn thành / check-in, hoá đơn hoàn thành, buổi đã làm) từ ngày bắt đầu đến hết 30 ngày.
create or replace function public.ds_danh_thuc(p_dot uuid default null, p_nguoi uuid default null, p_cn uuid default null)
returns table (dot_id uuid, ngay_bat_dau date, khach_id uuid, ma text, ho_ten text, dien_thoai text, chi_nhanh_id uuid, nguoi_goi_id uuid,
               so_ngay_ngu int, cuoi date, goi_tt text, goi_luc timestamptz, goi_nguoi_id uuid, so_lan_goi int, ngay_goi_lai date, khong_can_goi_lai boolean,
               dat_lich_ngay date, quay_lai_ngay date)
language sql stable set search_path = public, pg_temp as $$
  select d.id, d.ngay_bat_dau, x.khach_id, k.ma, k.ho_ten, k.dien_thoai, k.chi_nhanh_id, x.nguoi_goi_id, x.so_ngay_ngu, x.cuoi,
         g.trang_thai, g.tao_luc, g.nguoi_id, coalesce(g.n, 0)::int, g.ngay_goi_lai, coalesce(g.khong_can_goi_lai, false),
         (select min((l.tao_luc at time zone 'Asia/Ho_Chi_Minh')::date) from public.lich_hen l
           where l.khach_id = x.khach_id and l.tao_luc >= d.tao_luc and l.huy_luc is null and not coalesce(l.la_lich_su, false) and l.trang_thai <> 'huy'),
         (select min(n) from (
            select (l.bat_dau at time zone 'Asia/Ho_Chi_Minh')::date n from public.lich_hen l
             where l.khach_id = x.khach_id and (l.trang_thai in ('cho_phuc_vu', 'dang_phuc_vu', 'hoan_thanh') or l.checkin_luc is not null)
               and l.bat_dau >= d.ngay_bat_dau::timestamp at time zone 'Asia/Ho_Chi_Minh' and l.bat_dau < (d.ngay_bat_dau + 31)::timestamp at time zone 'Asia/Ho_Chi_Minh'
            union all
            select h.ngay_hd from public.hoa_don h where h.khach_id = x.khach_id and h.trang_thai = 'hoan_thanh' and h.ngay_hd between d.ngay_bat_dau and d.ngay_bat_dau + 30
            union all
            select b.ngay_lam from public.buoi_thuc_hien b where b.khach_id = x.khach_id and b.trang_thai = 'da_lam' and b.huy_luc is null and b.ngay_lam between d.ngay_bat_dau and d.ngay_bat_dau + 30) q)
    from public.danh_thuc_dot d
    join public.danh_thuc_khach x on x.dot_id = d.id
    join public.khach_hang k on k.id = x.khach_id
    left join lateral (
      select c.trang_thai, c.tao_luc, c.nguoi_id, c.ngay_goi_lai, c.khong_can_goi_lai, count(*) over () n
        from public.cham_soc_cuoc_goi c where c.khach_id = x.khach_id and c.loai = 'danh_thuc' and c.ngay_goc = d.ngay_bat_dau
       order by c.tao_luc desc limit 1) g on true
   where (case when p_dot is not null then d.id = p_dot else d.dong_luc is null and d.ngay_bat_dau >= public.hom_nay() - 60 end)
     and (p_nguoi is null or x.nguoi_goi_id = p_nguoi)
     and (p_cn is null or coalesce(d.chi_nhanh_id, k.chi_nhanh_id) = p_cn)
     and not coalesce(k.an_sh_xoa, false)
   order by d.ngay_bat_dau desc, x.cuoi desc, x.khach_id
$$;
revoke all on function public.ds_danh_thuc(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.ds_danh_thuc(uuid, uuid, uuid) to service_role;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

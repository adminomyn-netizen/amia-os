-- 0430 — NGƯỜI NHẬN LEAD THEO CHI NHÁNH (Sếp chốt 24/12/2026: lead mới quy về telesale/sale đang trực, quản lý chi nhánh và giám đốc theo dõi).
--   1. lead_nguoi_nhan: nhiều người nhận lead mỗi chi nhánh, bật/tắt "đang trực". Lead mới chưa có người phụ trách → giao XOAY VÒNG
--      cho người đang trực + nhân viên đang làm, ai lâu chưa được giao nhất trước (lan_giao_cuoi tăng ngặt trong chi nhánh: clock_timestamp,
--      và luôn lớn hơn lần giao trước, để nhiều lead trong cùng một giao dịch / cùng tích tắc vẫn xoay). Không ai đủ điều kiện → rơi về chi_nhanh.phu_trach_lead_id (0313, giữ tương thích); vẫn trống → chưa nhận như cũ.
--      Lead trùng / không hợp lệ KHÔNG tự giao (0313 trước đây vẫn giao cho phụ trách cũ).
--   2. lead_nguoi_theo_doi: người theo dõi của chi nhánh (quản lý chi nhánh, trưởng nhóm, giám đốc) nhận cảnh báo chuông "lead Mới quá SLA" (lib/canh-bao.ts).
--   3. Chuông: mã "leadsla" + các mã đã có trong lib/canh-bao.ts mà ràng buộc 0342 còn thiếu (qd*, coc*, bluu) → bấm "đã đọc"/"đọc hết" không bị từ chối.
-- Chỉ thêm, chạy lại được. Không gửi Lark/Zalo/cron.
set lock_timeout = '4s';

-- 1. Bảng cấu hình ─────────────────────────────────────────────────────────────
create table if not exists public.lead_nguoi_nhan (
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  dang_truc boolean not null default true,
  lan_giao_cuoi timestamptz,
  so_lan_giao int not null default 0,
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  primary key (chi_nhanh_id, nhan_vien_id)
);
create index if not exists lead_nguoi_nhan_nv_idx on public.lead_nguoi_nhan (nhan_vien_id);

create table if not exists public.lead_nguoi_theo_doi (
  chi_nhanh_id uuid not null references public.chi_nhanh (id) on delete cascade,
  nhan_vien_id uuid not null references public.nhan_vien (id) on delete cascade,
  tao_boi uuid references public.nhan_vien (id),
  tao_luc timestamptz not null default now(),
  primary key (chi_nhanh_id, nhan_vien_id)
);
create index if not exists lead_nguoi_theo_doi_nv_idx on public.lead_nguoi_theo_doi (nhan_vien_id);

-- 2. Trigger TRƯỚC khi ghi lead (bản 0313, chỉ đổi khối giao người phụ trách lúc INSERT) ───
create or replace function public.trg_lead_truoc_ghi() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare g public.lead_giai_doan; ht public.lead_giai_doan; v_pt uuid; v_ma text;
begin
  if tg_op = 'INSERT' then
    if new.giai_doan_id is null then
      v_ma := case when new.trang_thai_phan_bo in ('lead_trung', 'khong_hop_le') then 'thua' else public.lead_gd_theo_lien_he(new.trang_thai_lien_he) end;
      select id into new.giai_doan_id from public.lead_giai_doan where ma = v_ma and dang_dung;
      if new.giai_doan_id is null then
        select id into new.giai_doan_id from public.lead_giai_doan where dang_dung and not la_thang and not la_thua order by thu_tu limit 1;
      end if;
    end if;
    -- 0430: lead chưa có người phụ trách (và không trùng / không hợp lệ) → xoay vòng người nhận ĐANG TRỰC, nhân viên đang làm, của chi nhánh
    -- (người lâu chưa được giao nhất trước). Không có ai đủ điều kiện thì rơi về "Phụ trách lead" cũ (chi_nhanh.phu_trach_lead_id); vẫn trống thì để chưa nhận.
    if new.owner_id is null and new.trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le') then
      perform 1 from public.lead_nguoi_nhan r where r.chi_nhanh_id = new.chi_nhanh_id for update;  -- hai lead vào cùng lúc không giao trùng một người
      select r.nhan_vien_id into v_pt from public.lead_nguoi_nhan r join public.nhan_vien n on n.id = r.nhan_vien_id and n.hoat_dong
       where r.chi_nhanh_id = new.chi_nhanh_id and r.dang_truc
       order by r.lan_giao_cuoi nulls first, r.tao_luc, r.nhan_vien_id limit 1;
      if v_pt is not null then
        update public.lead_nguoi_nhan
           set lan_giao_cuoi = greatest(clock_timestamp(), (select max(x.lan_giao_cuoi) + interval '1 microsecond' from public.lead_nguoi_nhan x where x.chi_nhanh_id = new.chi_nhanh_id)),
               so_lan_giao = so_lan_giao + 1 where chi_nhanh_id = new.chi_nhanh_id and nhan_vien_id = v_pt;
      else
        select c.phu_trach_lead_id into v_pt from public.chi_nhanh c join public.nhan_vien n on n.id = c.phu_trach_lead_id and n.hoat_dong where c.id = new.chi_nhanh_id;
      end if;
      if v_pt is not null then
        new.owner_id := v_pt;
        if new.trang_thai_phan_bo in ('cho_tiep_nhan', 'cho_phan_bo') then new.trang_thai_phan_bo := 'da_phan_bo'; end if;
      end if;
    end if;
    new.giai_doan_luc := now();
  else
    -- Ghi liên hệ (đổi kết quả) mà không tự chọn giai đoạn: đẩy lead tiến lên cột tương ứng, không lùi, không tự ra khỏi Thắng/Thua.
    if new.giai_doan_id is not distinct from old.giai_doan_id and (new.trang_thai_lien_he is distinct from old.trang_thai_lien_he or new.trang_thai_phan_bo is distinct from old.trang_thai_phan_bo) then
      select * into ht from public.lead_giai_doan where id = old.giai_doan_id;
      v_ma := case when new.trang_thai_phan_bo in ('lead_trung', 'khong_hop_le') and old.trang_thai_phan_bo is distinct from new.trang_thai_phan_bo then 'thua'
                   when new.trang_thai_lien_he is distinct from old.trang_thai_lien_he then public.lead_gd_theo_lien_he(new.trang_thai_lien_he) end;
      if v_ma is not null and not (ht.la_thang or ht.la_thua) then
        select * into g from public.lead_giai_doan where ma = v_ma and dang_dung;
        if g.id is not null and (g.la_thua or g.thu_tu > ht.thu_tu) then
          new.giai_doan_id := g.id;
          if g.la_thua and new.ly_do_thua_id is null then
            select id into new.ly_do_thua_id from public.lead_ly_do_thua
              where ma = case when new.trang_thai_phan_bo = 'lead_trung' then 'trung_lead' else public.lead_ly_do_theo_lien_he(new.trang_thai_lien_he) end;
          end if;
        end if;
      end if;
    end if;
    if new.giai_doan_id is distinct from old.giai_doan_id then new.giai_doan_luc := now(); end if;
    new.cap_nhat_luc := now();
  end if;

  select * into g from public.lead_giai_doan where id = new.giai_doan_id;
  if g.id is null then raise exception 'Không tìm thấy giai đoạn của lead.' using errcode = 'P0001'; end if;
  if (tg_op = 'INSERT' or new.giai_doan_id is distinct from old.giai_doan_id) and not g.dang_dung then
    raise exception 'Cột "%" đã ngừng dùng.', g.ten using errcode = 'P0001';
  end if;
  new.ket_qua := case when g.la_thang then 'won' when g.la_thua then 'lost' else 'open' end;
  if new.ket_qua = 'open' then new.dong_luc := null; new.ly_do_thua_id := null;
  elsif tg_op = 'INSERT' or new.giai_doan_id is distinct from old.giai_doan_id then new.dong_luc := now();
  end if;
  if new.ket_qua = 'lost' and new.ly_do_thua_id is null and coalesce(trim(new.ly_do), '') = '' then
    raise exception 'Chọn lý do thua trước khi chuyển lead sang cột Thua.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists lead_truoc_ghi on public.lead;
drop trigger if exists lead_truoc_ghi on public.lead;
create trigger lead_truoc_ghi before insert or update on public.lead for each row execute function public.trg_lead_truoc_ghi();
revoke all on function public.trg_lead_truoc_ghi() from public, anon, authenticated;

-- 3. Mã chuông ─────────────────────────────────────────────────────────────────
alter table public.thong_bao_trang_thai drop constraint if exists thong_bao_trang_thai_ma_check;
alter table public.thong_bao_trang_thai add constraint thong_bao_trang_thai_ma_check
  check (ma in ('lich', 'phieu', 'the', 'no', 'kho', 'han', 'chuyen', 'xuatkhan', 'hdv', 'vb', 'hdld', 'ccvao', 'ccra', 'ccquen', 'luong', 'ccnguoi', 'cckhoa', 'ccnghi', 'klduyet', 'klhan', 'tomtat_tuan', 'tomtat_thang', 'tomtat_nam', 'tonam', 'tdyc', 'tduv', 'tdtin', 'knai', 'bchung', 'lead', 'leadnhac', 'buoicho', 'lichonl', 'phieu-buoi', 'buoidl', 'buoithieu', 'goiy',
                'qdno', 'qdtra', 'qdgia', 'qdsk', 'coc', 'cocqua', 'coclich', 'bluu', 'qdmuon', 'leadsla'));

reset lock_timeout;
select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';

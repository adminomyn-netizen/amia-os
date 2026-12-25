-- 0440 — THỰC THU PHỄU LEAD TRỪ HOÀN, BỎ SHIP COD (P0-B từ điển tiền, Sếp 25/12/2026).
--   bc_pheu_lead.doanh_thu trước đây cộng mọi dòng thanh_toan (kể cả phiếu hoàn / phiếu đảo, vốn ghi số dương loai = 'hoan')
--   nên thực thu và ROAS của Phễu cao hơn thật khi có hoàn. Nay dùng đúng định nghĩa Thực thu chị Dung chốt (như lib/bc-mkt-kenh.ts
--   và các hàm sổ quỹ 0387/0423): phiếu thu trừ phiếu hoàn, bỏ thẻ tiền và Ship COD (chưa về quỹ).
-- Chỉ thay thân hàm, cùng chữ ký và cùng cột trả về; không ghi sổ, không đổi bảng. Chạy lại nhiều lần không hỏng.
set lock_timeout = '4s';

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
         coalesce((select sum(case when t.loai = 'thu' then t.so_tien else -t.so_tien end) from public.thanh_toan t join public.hoa_don d on d.id = t.hoa_don_id
                    where d.lead_id = l.id and d.trang_thai = 'hoan_thanh' and t.phuong_thuc not in ('the_tien', 'ship_cod')), 0),
         l.loai_co_hoi = 'khach_cu'
           or exists (select 1 from public.hoa_don d where d.khach_id = l.khach_id and d.trang_thai = 'hoan_thanh' and d.tao_luc < l.thoi_diem_phat_sinh)
    from public.lead l join public.lead_giai_doan g on g.id = l.giai_doan_id
   where l.thoi_diem_phat_sinh >= p_tu::timestamp at time zone 'Asia/Ho_Chi_Minh'
     and l.thoi_diem_phat_sinh < (p_den + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
     and (p_cn is null or l.chi_nhanh_id = p_cn)
     and l.trang_thai_phan_bo not in ('lead_trung', 'khong_hop_le')
$$;
revoke all on function public.bc_pheu_lead(date, date, uuid) from public, anon, authenticated;

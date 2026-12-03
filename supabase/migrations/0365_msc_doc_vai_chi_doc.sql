-- 0365 — CẦU NỐI CHỈ-ĐỌC CHO MSC GROUP OS (chị Lâm chốt 2/12/2026: "MSC đọc từ AMIA", không chép dữ liệu khách/lead/tin nhắn sang MSC).
-- Ứng dụng MSC KHÔNG được cầm khoá service-role của AMIA (qua mặt RLS, đọc cả bệnh án). Thay vào đó:
--   * một vai Postgres riêng `msc_doc`: chỉ-đọc, tối đa 3 kết nối, KHÔNG có quyền nào trên schema public (không đọc được lead, khach_hang, hoa_don, thanh_toan, ...);
--   * schema `msc_doc` chứa các VIEW chỉ lộ đúng cột marketing cần; SĐT và email luôn bị che, SĐT đầy đủ nằm ở view riêng chỉ có (id, sdt);
--   * nội dung tin nhắn nằm ở view riêng (tin_nhan, hoi_thoai_tin_cuoi) để bên MSC chặn theo quyền + ghi nhật ký người đọc;
--   * không có view nào trỏ tới bảng thanh toán/hoá đơn/lịch hẹn; phễu "khách đến / thực thu" chỉ ra SỐ TỔNG HỢP qua hàm msc_doc.phieu_marketing.
-- Chỉ THÊM (vai, schema, view, hàm); không đổi bảng/dữ liệu nào của AMIA. Chạy lại nhiều lần không hỏng.
-- Vai được tạo ở trạng thái NOLOGIN. Mật khẩu KHÔNG nằm trong tệp này: script scripts/bat-cau-noi-amia.mjs của MSC sinh mật khẩu mới, đặt dưới dạng
-- băm SCRAM (log_statement = ddl nên không để mật khẩu trần trong câu lệnh), lưu Keychain `mscgroup-os-amia-doc` và .env.local của MSC, rồi mới cho đăng nhập.
-- RỦI RO CÒN LẠI (không xử lý được từ đây): Supabase cấp sẵn cho PUBLIC quyền đọc schema `net` (pg_net), gồm net.http_request_queue (tiêu đề + nội dung yêu cầu HTTP đang chờ gửi, vài giây).
-- Job pg_cron `nhac-cham-cong` gọi net.http_post kèm tiêu đề Bearer lấy từ Vault, nên máy chủ MSC bị chiếm có thể canh hàng đợi để bắt khoá đó. Cách xử lý: thu quyền PUBLIC trên schema net (cần hỗ trợ Supabase) hoặc đổi job sang cách không đưa khoá qua pg_net.
-- Cách tắt khẩn cấp: `alter role msc_doc nologin;` (hoặc `drop owned by msc_doc; drop role msc_doc; drop schema msc_doc cascade;`).
-- Kết nối từ MSC: Supavisor chế độ transaction (cổng 6543), tên đăng nhập `msc_doc.<mã dự án>`; AMIA gói Micro (60 kết nối, thường 38 đang dùng) nên MSC dùng pool tối đa 2.
set lock_timeout = '4s';

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'msc_doc') then
    create role msc_doc nologin noinherit nosuperuser nocreatedb nocreaterole nobypassrls connection limit 3;
  end if;
end $$;
alter role msc_doc set default_transaction_read_only = on;
alter role msc_doc set statement_timeout = '8s';
alter role msc_doc set idle_in_transaction_session_timeout = '10s';
alter role msc_doc set search_path = msc_doc;

create schema if not exists msc_doc;
revoke all on schema msc_doc from public;
grant usage on schema msc_doc to msc_doc;

-- Che số điện thoại (0912345678 -> 091****678) và email (an***@gmail.com).
create or replace function msc_doc.che_sdt(t text) returns text language sql immutable set search_path = '' as $$
  select case when t is null then null when length(t) < 7 then '****' else left(t, 3) || '****' || right(t, 3) end
$$;
create or replace function msc_doc.che_email(t text) returns text language sql immutable set search_path = '' as $$
  select case when t is null then null when position('@' in t) < 2 then '****' else left(t, 2) || '***' || substring(t from position('@' in t)) end
$$;

-- 1. Người và danh mục ───────────────────────────────────────────────────────
-- Nhân viên: để MSC ánh xạ nhan_su ↔ nhan_vien theo mã NV / email. KHÔNG có điện thoại, quyền riêng, user_id, mã Lark.
create or replace view msc_doc.nhan_vien with (security_barrier = true) as
  select id, ho_ten, email, ma_nv, vai_tro, chuc_danh, chi_nhanh_id, phong_ban_id, hoat_dong from public.nhan_vien;
create or replace view msc_doc.chi_nhanh with (security_barrier = true) as
  select id, ma, ten, thu_tu, hoat_dong, phu_trach_lead_id from public.chi_nhanh;
create or replace view msc_doc.nguon_lead with (security_barrier = true) as
  select id, ma, ten, nhom, loai, thu_tu, hoat_dong from public.nguon_lead;
create or replace view msc_doc.lead_giai_doan with (security_barrier = true) as
  select id, ma, ten, mau, thu_tu, sla_phut, la_thang, la_thua, dang_dung, phien_ban from public.lead_giai_doan;
create or replace view msc_doc.lead_ly_do_thua with (security_barrier = true) as
  select id, ma, ten, thu_tu, dang_dung from public.lead_ly_do_thua;

-- 2. Chiến dịch, số liệu quảng cáo, đếm hội thoại (không nhạy cảm) ─────────────
create or replace view msc_doc.chien_dich with (security_barrier = true) as
  select id, ma, ten, muc_tieu, kenh, chi_nhanh_id, nguon_id, ngan_sach, bat_dau, ket_thuc, owner_id, trang_thai, nguoi_duyet_id, tao_luc from public.chien_dich;
create or replace view msc_doc.chi_phi_qc_ngay with (security_barrier = true) as
  select id, ngay, chien_dich_id, chi_phi, hien_thi, tiep_can, click, tin_nhan_moi, lead_so from public.chi_phi_qc_ngay;
create or replace view msc_doc.mkt_chat_ngay with (security_barrier = true) as
  select id, ngay, loai, khoa, hoi_thoai, co_sdt, phan_hoi_trung_vi_giay, bo_lo from public.mkt_chat_ngay;
-- Nguồn giới thiệu/CTV: CHỈ số đếm theo loại (tên, điện thoại, email, hoa hồng nằm lại ở AMIA vì thuộc tài chính).
create or replace view msc_doc.doi_tac_gt_tom_tat with (security_barrier = true) as
  select loai, hoat_dong, count(*)::int as so_luong from public.doi_tac_gt group by loai, hoat_dong;

-- 3. Lead: danh sách che SĐT/email; SĐT đầy đủ ở view riêng ─────────────────
create or replace view msc_doc.lead with (security_barrier = true) as
  select l.id, l.ma, l.ho_ten, msc_doc.che_sdt(l.sdt) as sdt_che, msc_doc.che_email(l.email) as email_che,
         l.nguon_id, l.chien_dich_id, l.doi_tac_id, l.link_id, l.chi_nhanh_id, l.dich_vu_quan_tam, l.nhu_cau, l.owner_id,
         l.trang_thai_phan_bo, l.trang_thai_lien_he, l.ly_do, l.thoi_diem_phat_sinh, l.owner_xac_nhan_luc, l.khach_id, l.tao_boi,
         l.tao_luc, l.cap_nhat_luc, l.giai_doan_id, l.gia_tri_du_kien, l.ket_qua, l.ly_do_thua_id, l.giai_doan_luc, l.dong_luc, l.sua_boi,
         coalesce((select array_agg(h.nhan_vien_id) from public.lead_nguoi_ho_tro h where h.lead_id = l.id), '{}'::uuid[]) as ho_tro_ids
    from public.lead l;
create or replace view msc_doc.lead_sdt with (security_barrier = true) as select id, sdt from public.lead;
create or replace view msc_doc.lead_hoat_dong with (security_barrier = true) as
  select id, lead_id, loai, noi_dung, nguoi_id, tao_luc from public.lead_hoat_dong;
create or replace view msc_doc.lead_nguoi_ho_tro with (security_barrier = true) as
  select lead_id, nhan_vien_id, tao_luc from public.lead_nguoi_ho_tro;

-- 4. Hộp thư: danh sách (không có nội dung), SĐT đầy đủ, xem trước tin cuối, và tin nhắn — bốn view tách riêng để MSC chặn từng loại theo quyền ──
create or replace view msc_doc.hoi_thoai with (security_barrier = true) as
  select id, kenh, ma_ngoai, ten_khach, khach_id, chi_nhanh_id, tin_cuoi_luc, chua_doc, tao_luc, nguon, (sdt is not null) as co_sdt, msc_doc.che_sdt(sdt) as sdt_che
    from public.hop_thu_hoi_thoai;
create or replace view msc_doc.hoi_thoai_sdt with (security_barrier = true) as select id, sdt from public.hop_thu_hoi_thoai;
create or replace view msc_doc.hoi_thoai_tin_cuoi with (security_barrier = true) as select id, tin_cuoi from public.hop_thu_hoi_thoai;
create or replace view msc_doc.tin_nhan with (security_barrier = true) as
  select id, hoi_thoai_id, huong, noi_dung, trang_thai, nguoi_id, tao_luc from public.hop_thu_tin;

-- 5. Phễu tổng hợp: lead → hợp lệ → liên hệ → đặt lịch → khách đến → có hoá đơn → thực thu, theo nguồn. Chỉ ra SỐ, không có dòng khách.
-- Hàm chạy bằng quyền chủ sở hữu (bc_phieu_marketing đã bị thu quyền với mọi vai khác) nên giữ search_path rỗng và chỉ nhận ngày + chi nhánh.
create or replace function msc_doc.phieu_marketing(p_tu date, p_den date, p_cn uuid default null)
returns table (nguon_id uuid, so_lead int, hop_le int, da_lien_he int, da_dat_lich int, khach_den int, co_hoa_don int, thuc_thu bigint)
language sql stable security definer set search_path = '' as $$
  select * from public.bc_phieu_marketing(p_tu, p_den, p_cn) where p_den - p_tu <= 366
$$;
revoke all on function msc_doc.phieu_marketing(date, date, uuid) from public;
revoke all on function msc_doc.che_sdt(text), msc_doc.che_email(text) from public;
grant execute on function msc_doc.phieu_marketing(date, date, uuid), msc_doc.che_sdt(text), msc_doc.che_email(text) to msc_doc;

-- 6. Quyền: chỉ ĐỌC các view; không gì khác ────────────────────────────────
revoke all on all tables in schema msc_doc from public;
grant select on all tables in schema msc_doc to msc_doc;

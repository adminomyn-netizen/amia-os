-- 0387 — QUỸ/THU CHI theo đặc tả kế toán (14/12/2026): đầu kỳ có ngày, sửa đảo phiếu khác kỳ, danh mục khoản chi 2 cấp, chi thực tế theo khoản.
-- Không đổi số tiền nào: chỉ thêm cột, thêm danh mục, tắt loại cũ (không xoá), viết lại hàm.
begin;

-- 1) ĐẦU KỲ CÓ NGÀY. quy.ngay_bat_dau = ngày bắt đầu ghi sổ trên phần mềm; so_du_dau = tiền có trong quỹ ĐẦU ngày đó (trước giao dịch của ngày đó).
--    Đã đặt ngày: mọi dòng sổ quỹ và tiền khách trả TRƯỚC ngày đó coi như không có (chỉ để xem lịch sử), tồn quỹ = so_du_dau + các dòng từ ngày đó.
--    Chưa đặt ngày (null): giữ cách cũ — cộng dồn từ dòng đầu tiên.
alter table public.quy add column if not exists ngay_bat_dau date;
comment on column public.quy.ngay_bat_dau is 'Ngày bắt đầu tính quỹ (0387). so_du_dau là số dư đầu ngày này; dòng trước ngày này không tính vào tồn. Null = cộng dồn từ đầu.';
alter table public.quy_so_du_nhat_ky add column if not exists ngay_truoc date, add column if not exists ngay_sau date;

-- 2) DANH MỤC KHOẢN CHI 2 CẤP (Hạng mục > Khoản) — dùng chung cho phiếu đề xuất và phiếu chi.
alter table public.loai_thu_chi
  add column if not exists hang_muc text check (hang_muc is null or hang_muc in ('chi_phi', 'cho_vay', 'thanh_toan_mua_hang', 'trich_loi_nhuan')),
  add column if not exists ma text unique,
  add column if not exists thay_bang_id uuid references public.loai_thu_chi (id);
comment on column public.loai_thu_chi.hang_muc is 'Hạng mục chi (0387): chi_phi | cho_vay | thanh_toan_mua_hang | trich_loi_nhuan. Null = ngoài danh mục (loại cũ, loại hệ thống, loại thu).';
comment on column public.loai_thu_chi.ma is 'Mã cố định để hàm DB tra (không tra theo tên).';
comment on column public.loai_thu_chi.thay_bang_id is 'Loại cũ đã ngừng dùng: phiếu cũ của loại này được cộng vào khoản mới này trên báo cáo dòng tiền và ngân sách.';

update public.loai_thu_chi set ma = case ten
  when 'Bán hàng' then 'ban_hang' when 'Thu khác' then 'thu_khac' when 'Chi phí khác' then 'chi_khac'
  when 'Hoàn tiền khách' then 'hoan_khach' when 'Chi hoa hồng giới thiệu' then 'hh_gioi_thieu' end
 where ma is null and ten in ('Bán hàng', 'Thu khác', 'Chi phí khác', 'Hoàn tiền khách', 'Chi hoa hồng giới thiệu');

insert into public.loai_thu_chi (ten, huong, he_thong, thu_tu, hoat_dong, nhom, hang_muc, ma)
select x.ten, 'chi', false, 100 + x.tt, true, x.nhom, x.hm, x.ma
  from (values
    ('Bảo hiểm', 'chi_phi', 'cp_bao_hiem', 1, 'Chi nội bộ'),
    ('Bảo vệ', 'chi_phi', 'cp_bao_ve', 2, 'Chi nội bộ'),
    ('CP thuê chuyên gia', 'chi_phi', 'cp_chuyen_gia', 3, 'Chi nội bộ'),
    ('Công tác phí', 'chi_phi', 'cp_cong_tac', 4, 'Chi nội bộ'),
    ('DVKH', 'chi_phi', 'cp_dvkh', 5, 'Chi nội bộ'),
    ('Hotline', 'chi_phi', 'cp_hotline', 6, 'Chi nội bộ'),
    ('Hành chính', 'chi_phi', 'cp_hanh_chinh', 7, 'Chi nội bộ'),
    ('Internet', 'chi_phi', 'cp_internet', 8, 'Chi nội bộ'),
    ('Lãi vay', 'chi_phi', 'cp_lai_vay', 9, 'Chi nội bộ'),
    ('Lương', 'chi_phi', 'luong', 10, 'Chi nội bộ'),
    ('Marketing', 'chi_phi', 'cp_marketing', 11, 'Chi đối tác - NCC'),
    ('Nước sinh hoạt', 'chi_phi', 'cp_nuoc', 12, 'Chi nội bộ'),
    ('Phúc lợi', 'chi_phi', 'cp_phuc_loi', 13, 'Chi nội bộ'),
    ('Phần mềm- Ứng dụng công nghệ', 'chi_phi', 'cp_phan_mem', 14, 'Chi nội bộ'),
    ('Sửa chữa máy móc CNC', 'chi_phi', 'cp_sua_may', 15, 'Chi nội bộ'),
    ('Sửa chữa/ thiết kế cơ sở vật chất', 'chi_phi', 'cp_sua_csvc', 16, 'Chi nội bộ'),
    ('Thuế', 'chi_phi', 'cp_thue', 17, 'Chi nội bộ'),
    ('Tuyển dụng', 'chi_phi', 'cp_tuyen_dung', 18, 'Chi nội bộ'),
    ('Văn phòng Hà Nội', 'chi_phi', 'cp_vp_ha_noi', 19, 'Chi nội bộ'),
    ('Vận chuyển', 'chi_phi', 'cp_van_chuyen', 20, 'Chi nội bộ'),
    ('Điện', 'chi_phi', 'cp_dien', 21, 'Chi nội bộ'),
    ('Cho vay', 'cho_vay', 'cho_vay', 30, 'Chi nội bộ'),
    ('Thanh toán mua hàng trong tháng', 'thanh_toan_mua_hang', 'tt_mua_trong_thang', 40, 'Chi đối tác - NCC'),
    ('Thanh toán công nợ mua vật tư', 'thanh_toan_mua_hang', 'tt_cn_vat_tu', 41, 'Chi đối tác - NCC'),
    ('Thanh toán công nợ máy móc CNC', 'thanh_toan_mua_hang', 'tt_cn_may_moc', 42, 'Chi đối tác - NCC'),
    ('Thanh toán công nợ cũ khác', 'thanh_toan_mua_hang', 'tt_cn_cu_khac', 43, 'Chi đối tác - NCC'),
    ('Trích lợi nhuận', 'trich_loi_nhuan', 'trich_loi_nhuan', 50, 'Chi nội bộ')
  ) x(ten, hm, ma, tt, nhom)
 where not exists (select 1 from public.loai_thu_chi l where l.ma = x.ma or l.ten = x.ten);

-- Loại chi cũ (không phải hệ thống): ngừng dùng, KHÔNG xoá, KHÔNG đổi tên ('Chi phí khác' do đồng bộ SalonHero tra theo tên).
-- Loại tương ứng rõ ràng thì ánh xạ sang khoản mới; loại gộp nhiều khoản (mặt bằng, vận hành, chi phí khác) để ngoài danh mục.
update public.loai_thu_chi o set thay_bang_id = n.id
  from public.loai_thu_chi n
 where o.thay_bang_id is null and (o.ten, n.ma) in (
   ('Chi phí nhân sự (lương, thưởng, bảo hiểm)', 'luong'), ('Marketing (quảng cáo, in ấn)', 'cp_marketing'),
   ('Vật tư, nguyên vật liệu, hàng hoá', 'tt_mua_trong_thang'), ('Chi nhà cung cấp', 'tt_cn_vat_tu'));
update public.loai_thu_chi set hoat_dong = false
 where huong = 'chi' and not he_thong and hang_muc is null;

-- 3) ĐỀ XUẤT mang theo khoản chi (phiếu chi theo đề xuất lấy luôn khoản này).
alter table public.de_xuat add column if not exists loai_thu_chi_id uuid references public.loai_thu_chi (id);
comment on column public.de_xuat.loai_thu_chi_id is 'Khoản chi của đề xuất (0387, cùng danh mục loai_thu_chi). khoan_chi giữ tên để hiển thị.';

-- 4) SỔ QUỸ: một quy tắc lọc cho mọi phần. Phiếu đã đảo và dòng đảo bỏ ra ở CẢ đầu kỳ, trong kỳ và hiện tại (cặp gốc + đảo cộng lại = 0 nên
--    tồn hiện tại không đổi), nhờ vậy Đầu kỳ + Thu − Chi + Nạp − Rút = Tồn cuối kỳ cả khi phiếu gốc và dòng đảo khác kỳ.
--    Dòng trước ngày bắt đầu của TỪNG quỹ không tính (cả dòng tiền khách trả).
create or replace function public.so_quy_tong(p_quy uuid[], p_tu date, p_den date)
 returns table(dau bigint, thu bigint, chi bigint, nap bigint, rut bigint, hien_tai bigint)
 language sql stable set search_path to 'public', 'pg_temp'
as $function$
  with q as (select id, chi_nhanh_id, loai, so_du_dau, ngay_bat_dau from public.quy where id = any (p_quy)),
  d as (
    select s.ngay, s.loai, s.so_tien::numeric so_tien
      from public.so_quy s join q on q.id = s.quy_id
     where (q.ngay_bat_dau is null or s.ngay >= q.ngay_bat_dau)
       and s.nguon <> 'dao_phieu' and not exists (select 1 from public.so_quy g where g.phieu_goc_id = s.id)
    union all
    select a.ngay, a.huong, a.so_tien
      from public.quy_tt_ngay a join q on q.chi_nhanh_id = a.chi_nhanh_id and q.loai = a.loai_quy
     where q.ngay_bat_dau is null or a.ngay >= q.ngay_bat_dau
  ),
  g as (select coalesce(sum(so_du_dau), 0)::bigint as v from q)
  select (g.v + coalesce(sum(case when d.loai in ('thu', 'nap') then d.so_tien else -d.so_tien end) filter (where d.ngay < p_tu), 0))::bigint,
         coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'thu'), 0)::bigint,
         coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'chi'), 0)::bigint,
         coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'nap'), 0)::bigint,
         coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'rut'), 0)::bigint,
         (g.v + coalesce(sum(case when d.loai in ('thu', 'nap') then d.so_tien else -d.so_tien end), 0))::bigint
    from g left join d on true
   group by g.v
$function$;

create or replace function public.bao_cao_quy_ngay(p_chi_nhanh uuid, p_tu date, p_den date)
returns table (ngay date, quy_id uuid, nhom text, huong text, tien bigint)
language sql stable set search_path = public, pg_temp as $$
  with q as (select id, loai, ngay_bat_dau from public.quy where chi_nhanh_id = p_chi_nhanh and hoat_dong)
  select s.ngay, s.quy_id, coalesce(lt.nhom, case when s.loai = 'thu' then 'Thu nội bộ' when s.loai = 'chi' then 'Chi nội bộ' else null end), s.loai, sum(s.so_tien)::bigint
    from public.so_quy s join q on q.id = s.quy_id left join public.loai_thu_chi lt on lt.id = s.loai_thu_chi_id
   where s.ngay between p_tu and p_den and (q.ngay_bat_dau is null or s.ngay >= q.ngay_bat_dau)
     and s.nguon <> 'dao_phieu' and not exists (select 1 from public.so_quy g where g.phieu_goc_id = s.id)
   group by 1, 2, 3, 4
  union all
  select t.ngay, q.id, case t.loai when 'thu' then 'Thu từ khách' else 'Chi cho khách' end, case t.loai when 'thu' then 'thu' else 'chi' end, sum(t.so_tien)::bigint
    from public.thanh_toan t
    join public.hoa_don h on h.id = t.hoa_don_id and h.chi_nhanh_id = p_chi_nhanh
    join q on q.loai = case t.phuong_thuc when 'tien_mat' then 'tien_mat' else 'ngan_hang' end
   where t.ngay between p_tu and p_den and (q.ngay_bat_dau is null or t.ngay >= q.ngay_bat_dau) and t.phuong_thuc <> all (array['the_tien', 'ship_cod'])
   group by 1, 2, 3, 4
$$;
revoke all on function public.bao_cao_quy_ngay(uuid, date, date) from public, anon, authenticated;

-- 5) CHI THỰC TẾ theo (chi nhánh, khoản): phiếu chi trong sổ quỹ, bỏ phiếu đã đảo và dòng đảo (cùng quy ước bc_tong_khoan_chi).
--    Loại cũ đã ánh xạ thì tính vào khoản mới (thay_bang_id). Dùng cho Ngân sách và Báo cáo dòng tiền theo tháng.
create or replace function public.chi_thuc_te_theo_khoan(p_tu date, p_den date, p_cn uuid default null)
returns table (chi_nhanh_id uuid, loai_thu_chi_id uuid, tien bigint, so_phieu integer)
language sql stable set search_path = public, pg_temp as $$
  select q.chi_nhanh_id, coalesce(lt.thay_bang_id, s.loai_thu_chi_id), sum(s.so_tien)::bigint, count(*)::integer
    from public.so_quy s
    join public.quy q on q.id = s.quy_id
    left join public.loai_thu_chi lt on lt.id = s.loai_thu_chi_id
   where s.loai = 'chi' and s.ngay between p_tu and p_den
     and (p_cn is null or q.chi_nhanh_id = p_cn)
     and s.nguon <> 'dao_phieu'
     and not exists (select 1 from public.so_quy g where g.phieu_goc_id = s.id)
   group by 1, 2
$$;
revoke all on function public.chi_thuc_te_theo_khoan(date, date, uuid) from public, anon, authenticated;
grant execute on function public.chi_thuc_te_theo_khoan(date, date, uuid) to service_role;

-- 6) Hàm ghi phiếu chi tra khoản theo MÃ của danh mục mới.
create or replace function public.chi_ky_luong(p_ky uuid, p_quy uuid, p_ngay date, p_nguoi uuid, p_bo_qua_kiem boolean default false) returns void language plpgsql as $$
declare k public.ky_luong; v_tong bigint; v_quy uuid; v_lt uuid; v_id uuid; v_ma text;
begin
  select * into k from public.ky_luong where id = p_ky for update;
  if not found then raise exception 'Không tìm thấy kỳ lương.'; end if;
  if k.trang_thai <> 'da_duyet' then raise exception 'Kỳ lương chưa được duyệt hoặc đã chi.'; end if;
  if not p_bo_qua_kiem and k.nguoi_duyet_id = p_nguoi then raise exception 'Người duyệt không tự chi lương cùng kỳ.'; end if;
  select coalesce(sum(thuc_tra), 0) into v_tong from public.bang_luong_dong where ky_id = k.id;
  if v_tong <= 0 then raise exception 'Kỳ lương không có số phải chi.'; end if;
  select id into v_quy from public.quy where id = p_quy and hoat_dong;
  if v_quy is null then raise exception 'Quỹ không hợp lệ.'; end if;
  select id into v_lt from public.loai_thu_chi where ma = 'luong';
  v_ma := 'PC' || lpad(public.so_tiep_theo('so_quy_PC')::text, 6, '0');
  insert into public.so_quy (ma, ngay, quy_id, loai, so_tien, loai_thu_chi_id, noi_dung, doi_tuong, nguoi_id)
    values (v_ma, p_ngay, v_quy, 'chi', v_tong, v_lt, 'Chi lương tháng ' || lpad(k.thang::text, 2, '0') || '/' || k.nam, 'Nhân viên', p_nguoi) returning id into v_id;
  update public.ky_luong set trang_thai = 'da_chi', nguoi_chi_id = p_nguoi, chi_luc = now(), so_quy_id = v_id where id = k.id;
end $$;

-- Thanh toán NCC: chọn 1 trong 3 khoản công nợ NCC (mặc định công nợ mua vật tư). Bỏ bản 6 tham số để PostgREST không có 2 ứng viên.
drop function if exists public.thanh_toan_ncc(uuid, uuid, bigint, date, text, uuid);
create or replace function public.thanh_toan_ncc(p_ncc uuid, p_quy uuid, p_so_tien bigint, p_ngay date, p_ghi_chu text, p_nguoi uuid, p_loai_thu_chi uuid default null) returns void language plpgsql as $$
declare n public.nha_cung_cap; v_no bigint; v_lt uuid; v_quy uuid; v_ma text;
begin
  select * into n from public.nha_cung_cap where id = p_ncc for update;
  if not found then raise exception 'Không tìm thấy nhà cung cấp.'; end if;
  if p_so_tien <= 0 then raise exception 'Số tiền thanh toán phải lớn hơn 0.'; end if;
  select coalesce(sum(so_tien), 0) into v_no from public.ncc_so_cai where ncc_id = p_ncc;
  if p_so_tien > v_no then raise exception 'Số thanh toán lớn hơn công nợ hiện có (%).', v_no; end if;
  select id into v_quy from public.quy where id = p_quy and hoat_dong;
  if v_quy is null then raise exception 'Quỹ không hợp lệ.'; end if;
  if p_loai_thu_chi is null then select id into v_lt from public.loai_thu_chi where ma = 'tt_cn_vat_tu';
  else select id into v_lt from public.loai_thu_chi where id = p_loai_thu_chi and ma in ('tt_cn_vat_tu', 'tt_cn_may_moc', 'tt_cn_cu_khac');
  end if;
  if v_lt is null then raise exception 'Chọn khoản công nợ nhà cung cấp hợp lệ.'; end if;
  v_ma := 'PC' || lpad(public.so_tiep_theo('so_quy_PC')::text, 6, '0');
  insert into public.so_quy (ma, ngay, quy_id, loai, so_tien, loai_thu_chi_id, noi_dung, doi_tuong, nguoi_id)
    values (v_ma, p_ngay, v_quy, 'chi', p_so_tien, v_lt, 'Thanh toán nhà cung cấp' || coalesce(': ' || nullif(p_ghi_chu, ''), ''), n.ten, p_nguoi);
  insert into public.ncc_so_cai (ncc_id, ngay, loai, so_tien, so_quy_id, ghi_chu, nguoi_id)
    values (p_ncc, p_ngay, 'thanh_toan', -p_so_tien, (select id from public.so_quy where ma = v_ma), nullif(p_ghi_chu, ''), p_nguoi);
end $$;
revoke all on function public.thanh_toan_ncc(uuid, uuid, bigint, date, text, uuid, uuid) from public, anon, authenticated;

-- Chi theo đề xuất: phiếu chi lấy khoản của đề xuất (hoàn ứng lấy khoản của tạm ứng gốc); đề xuất cũ chưa có khoản thì dùng khoản người chi chọn.
create or replace function public.chi_theo_de_xuat(p_de_xuat uuid, p_quy uuid, p_loai_thu_chi uuid, p_ngay date, p_nguoi uuid, p_bo_qua_kiem boolean default false) returns void language plpgsql as $$
declare d public.de_xuat; g public.de_xuat; v_quy uuid; v_lt uuid; v_ma text; v_id uuid; v_ten text; v_chenh bigint; v_tien bigint; v_huong text;
begin
  select * into d from public.de_xuat where id = p_de_xuat for update;
  if not found then raise exception 'Không tìm thấy đề xuất.'; end if;
  if d.loai = 'mua_sam' then raise exception 'Đề xuất mua sắm không chi trực tiếp — hãy lập đơn mua.'; end if;
  if d.trang_thai <> 'da_duyet' then raise exception 'Đề xuất chưa được duyệt hoặc đã thực hiện.'; end if;
  if not p_bo_qua_kiem and (d.nguoi_duyet_id = p_nguoi or exists (select 1 from public.de_xuat_buoc_duyet where de_xuat_id = d.id and nguoi_id = p_nguoi and trang_thai = 'da_duyet')) then
    raise exception 'Người duyệt không tự thực hiện chi cùng đề xuất.';
  end if;
  select id into v_quy from public.quy where id = p_quy and hoat_dong and chi_nhanh_id = d.chi_nhanh_id;
  if v_quy is null then raise exception 'Quỹ không hợp lệ cho chi nhánh của đề xuất.'; end if;
  select ho_ten into v_ten from public.nhan_vien where id = d.nguoi_gui_id;
  v_tien := d.so_tien; v_huong := 'chi';
  if d.loai = 'hoan_ung' then
    select * into g from public.de_xuat where id = d.de_xuat_goc_id;
    if g.trang_thai <> 'da_thuc_hien' or g.loai <> 'tam_ung' or g.loai_tam_ung <> 'chi_phi' then raise exception 'Chỉ hoàn ứng cho tạm ứng chi phí đã chi.'; end if;
    v_chenh := d.so_tien - g.so_tien;
    v_tien := abs(v_chenh);
    v_huong := case when v_chenh > 0 then 'chi' else 'thu' end;
  end if;
  if v_tien > 0 then
    if v_huong = 'chi' then
      if d.loai = 'hoan_khach' then select id into v_lt from public.loai_thu_chi where ma = 'hoan_khach';
      elsif d.loai = 'tam_ung' and d.loai_tam_ung = 'luong' then select id into v_lt from public.loai_thu_chi where ma = 'luong';
      else
        select id into v_lt from public.loai_thu_chi
         where id = coalesce(d.loai_thu_chi_id, case when d.loai = 'hoan_ung' then g.loai_thu_chi_id end) and huong = 'chi' and not he_thong;
        if v_lt is null then select id into v_lt from public.loai_thu_chi where id = p_loai_thu_chi and huong = 'chi' and hoat_dong and not he_thong; end if;
      end if;
    else
      select id into v_lt from public.loai_thu_chi where ma = 'thu_khac';
    end if;
    if v_lt is null then raise exception 'Phân loại không hợp lệ.'; end if;
    v_ma := (case v_huong when 'chi' then 'PC' else 'PT' end) || lpad(public.so_tiep_theo('so_quy_' || (case v_huong when 'chi' then 'PC' else 'PT' end))::text, 6, '0');
    insert into public.so_quy (ma, ngay, quy_id, loai, so_tien, loai_thu_chi_id, noi_dung, doi_tuong, nguoi_id)
      values (v_ma, p_ngay, v_quy, v_huong, v_tien, v_lt,
        (case d.loai when 'tam_ung' then (case d.loai_tam_ung when 'luong' then 'Tạm ứng lương: ' else 'Tạm ứng chi phí: ' end) when 'hoan_ung' then 'Hoàn ứng ' || d.ma || ': ' when 'hoan_khach' then 'Hoàn trả khách: ' else 'Thanh toán: ' end) || d.tieu_de,
        coalesce(d.doi_tuong, v_ten), p_nguoi)
      returning id into v_id;
  end if;
  update public.de_xuat set trang_thai = 'da_thuc_hien', so_quy_id = v_id where id = d.id;
end $$;

select public.khoa_tat_ca_bang();

-- Tự kiểm: đủ 27 khoản có hạng mục và đang dùng; các mã hàm cần tra đều có.
do $$ begin
  if (select count(*) from public.loai_thu_chi where hang_muc is not null and hoat_dong) <> 27 then raise exception '0387: danh mục khoản chi không đủ 27'; end if;
  if (select count(*) from public.loai_thu_chi where ma in ('luong', 'tt_cn_vat_tu', 'tt_cn_may_moc', 'tt_cn_cu_khac', 'hoan_khach', 'thu_khac', 'chi_khac')) <> 7 then raise exception '0387: thiếu mã loại thu chi'; end if;
end $$;

commit;
notify pgrst, 'reload schema';

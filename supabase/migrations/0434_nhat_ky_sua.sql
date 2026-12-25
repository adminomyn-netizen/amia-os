-- 0434 — Kế toán đợt 2 (thiết kế mục 10.2): nhật ký sửa/xoá chứng từ. Chỉ thêm dòng, không ai sửa hay xoá được.
-- Người làm / lý do / IP: app gửi header "x-amia-nhat-ky" = base64(JSON {nguoi, ly_do, ip}); PostgREST đưa header vào
-- setting request.headers. Không có header (cron, SQL tay, luồng chưa gắn) thì để null.
-- Không ghi INSERT, trừ DÒNG ĐẢO của thanh_toan / so_quy (sổ cái: huỷ phiếu = thêm dòng ngược), ghi là 'huy'.
begin;
set local lock_timeout = '4s';

create table public.nhat_ky_sua (
  id bigint generated always as identity primary key,
  bang text not null,
  ban_ghi_id text not null,
  hanh_dong text not null check (hanh_dong in ('sua','huy','xoa')),
  truoc jsonb,
  sau jsonb,
  nguoi_id uuid,          -- cố ý không khoá ngoại: nhật ký không được làm hỏng nghiệp vụ, không bị xoá theo
  luc timestamptz not null default now(),
  ip text,
  ly_do text
);
create index nhat_ky_sua_luc_idx on public.nhat_ky_sua (luc desc);
create index nhat_ky_sua_bang_idx on public.nhat_ky_sua (bang, luc desc);
create index nhat_ky_sua_nguoi_idx on public.nhat_ky_sua (nguoi_id, luc desc);
create index nhat_ky_sua_ban_ghi_idx on public.nhat_ky_sua (ban_ghi_id);

create function public.nhat_ky_sua_chi_doc() returns trigger language plpgsql as $$
begin
  raise exception 'Nhật ký sửa/xoá chỉ được đọc, không sửa hay xoá được' using errcode = 'P0001';
end $$;
create trigger nhat_ky_sua_chi_them before update or delete on public.nhat_ky_sua for each row execute function public.nhat_ky_sua_chi_doc();
create trigger nhat_ky_sua_chan_truncate before truncate on public.nhat_ky_sua for each statement execute function public.nhat_ky_sua_chi_doc();

create function public.ghi_nhat_ky_sua() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  o jsonb;
  n jsonb;
  v_truoc jsonb;
  v_sau jsonb;
  v_bo text[] := array['cap_nhat_luc'];
  v_hd text;
  v_h text;
  v_dau jsonb;
  v_nguoi uuid;
  v_ly_do text;
  v_ip text;
begin
  -- Gỡ đợt nhập / đồng bộ SalonHero (amia.go_dot): xoá hàng loạt dữ liệu chép về, không phải người sửa chứng từ.
  if current_setting('amia.go_dot', true) = 'on' then return null; end if;

  if tg_op = 'INSERT' then
    -- Chỉ có WHEN cho dòng đảo mới tới đây: "trước" = phiếu gốc, "sau" = dòng đảo.
    n := to_jsonb(new);
    if tg_table_name = 'thanh_toan' then
      select to_jsonb(t) into o from public.thanh_toan t where t.id = (n ->> 'dao_cua_id')::uuid;
    else
      select to_jsonb(s) into o from public.so_quy s where s.id = (n ->> 'phieu_goc_id')::uuid;
    end if;
    v_truoc := jsonb_strip_nulls(o);
    v_sau := jsonb_strip_nulls(n);
    v_hd := 'huy';
  else
    o := to_jsonb(old);
    -- Bảng con: chỉ ghi khi chứng từ cha đã qua giai đoạn nháp.
    if tg_table_name = 'hoa_don_dong' then
      -- Trigger có sẵn chỉ cho sửa dòng khi hoá đơn đang nháp; chỉ hoá đơn ĐÃ CHỐT rồi mở lại mới đáng ghi.
      if not exists (select 1 from public.hoa_don h where h.id = (o ->> 'hoa_don_id')::uuid and (h.mo_lai_luc is not null or h.trang_thai <> 'nhap')) then return null; end if;
    elsif tg_table_name = 'bang_luong_dong' then
      -- Tính lại kỳ lương nháp xoá và thêm lại toàn bộ dòng: bỏ qua.
      if exists (select 1 from public.ky_luong k where k.id = (o ->> 'ky_id')::uuid and k.trang_thai = 'nhap') then return null; end if;
    elsif tg_table_name = 'phieu_kiem_ke_dong' then
      -- Đang đếm lần đầu thì bỏ qua; đã gửi duyệt, hoặc bị trả về đếm lại (có lý do) thì ghi.
      if exists (select 1 from public.phieu_kiem_ke k where k.id = (o ->> 'phieu_id')::uuid and k.trang_thai = 'dang_dem' and k.ly_do is null) then return null; end if;
    end if;

    if tg_op = 'DELETE' then
      v_truoc := jsonb_strip_nulls(o);
      v_hd := 'xoa';
    else
      n := to_jsonb(new);
      if tg_table_name = 'hoa_don' then
        -- Các cột tính ra từ dòng hàng / thanh toán: không phải người sửa.
        v_bo := v_bo || array['tong_hang','vat_tien','tong_phai_thu','da_thu','con_no','no_da_xoa',
          -- Kế toán xác nhận / bỏ xác nhận không phải sửa chứng từ (đã có nhat_ky_truy_cap).
          'ke_toan_xac_nhan_luc','ke_toan_xac_nhan_nguoi_id'];
      end if;
      select jsonb_object_agg(e.key, o -> e.key), jsonb_object_agg(e.key, e.value) into v_truoc, v_sau
        from jsonb_each(n) e
       where (o -> e.key) is distinct from e.value and e.key <> all (v_bo)
         and (tg_table_name <> 'san_pham' or e.key in ('gia_ban','gia_nhap_don_vi'));
      if v_sau is null then return null; end if;
      -- Thu ngân ghi chú thẻ ngay sau khi bán: thêm vào chỗ trống, không phải sửa.
      if tg_table_name = 'the_khach' and o ->> 'ghi_chu' is null and v_sau - 'ghi_chu' = '{}'::jsonb then return null; end if;
      -- Kèm cột nhận dạng chứng từ vào "trước" (không nằm trong "sau" nên không tính là thay đổi).
      v_truoc := v_truoc || jsonb_strip_nulls(jsonb_build_object('ma', o -> 'ma', 'so_phieu', o -> 'so_phieu', 'ten', o -> 'ten', 'hoa_don_id', o -> 'hoa_don_id'));
      v_hd := case when v_sau ->> 'trang_thai' in ('huy','thu_hoi') then 'huy' else 'sua' end;
    end if;
  end if;

  -- Header hỏng không được làm hỏng giao dịch chính.
  v_h := current_setting('request.headers', true);
  if v_h is not null and v_h like '%x-amia-nhat-ky%' then
    begin
      v_dau := convert_from(decode(v_h::jsonb ->> 'x-amia-nhat-ky', 'base64'), 'UTF8')::jsonb;
      v_ly_do := nullif(btrim(v_dau ->> 'ly_do'), '');
      v_ip := left(nullif(v_dau ->> 'ip', ''), 60);
      v_nguoi := nullif(v_dau ->> 'nguoi', '')::uuid;
    exception when others then
      v_nguoi := null;
    end;
  end if;
  if v_ly_do is null and v_sau ? 'ly_do_huy' then v_ly_do := v_sau ->> 'ly_do_huy'; end if;

  insert into public.nhat_ky_sua (bang, ban_ghi_id, hanh_dong, truoc, sau, nguoi_id, ip, ly_do)
  values (tg_table_name, coalesce(o ->> 'id', n ->> 'id'), v_hd, v_truoc, v_sau, v_nguoi, v_ip, v_ly_do);
  return null;
end $$;

-- hoa_don: bỏ qua hoá đơn nháp chưa từng chốt (lưu nháp, chốt lần đầu, bỏ nháp).
create trigger hoa_don_nhat_ky_sua after update on public.hoa_don for each row
  when (old.trang_thai <> 'nhap' or old.mo_lai_luc is not null) execute function public.ghi_nhat_ky_sua();
create trigger hoa_don_nhat_ky_xoa after delete on public.hoa_don for each row
  when (old.trang_thai <> 'nhap' or old.mo_lai_luc is not null) execute function public.ghi_nhat_ky_sua();
create trigger hoa_don_dong_nhat_ky after update or delete on public.hoa_don_dong for each row execute function public.ghi_nhat_ky_sua();
create trigger thanh_toan_nhat_ky after update or delete on public.thanh_toan for each row execute function public.ghi_nhat_ky_sua();
create trigger thanh_toan_nhat_ky_dao after insert on public.thanh_toan for each row
  when (new.dao_cua_id is not null) execute function public.ghi_nhat_ky_sua();
create trigger so_quy_nhat_ky after update or delete on public.so_quy for each row execute function public.ghi_nhat_ky_sua();
create trigger so_quy_nhat_ky_dao after insert on public.so_quy for each row
  when (new.nguon = 'dao_phieu') execute function public.ghi_nhat_ky_sua();
create trigger kho_so_cai_nhat_ky after update or delete on public.kho_so_cai for each row execute function public.ghi_nhat_ky_sua();
create trigger ncc_so_cai_nhat_ky after update or delete on public.ncc_so_cai for each row execute function public.ghi_nhat_ky_sua();
create trigger phieu_kiem_ke_dong_nhat_ky after update or delete on public.phieu_kiem_ke_dong for each row execute function public.ghi_nhat_ky_sua();
create trigger san_pham_nhat_ky_gia after update of gia_ban, gia_nhap_don_vi on public.san_pham for each row
  when (old.gia_ban is distinct from new.gia_ban or old.gia_nhap_don_vi is distinct from new.gia_nhap_don_vi) execute function public.ghi_nhat_ky_sua();
create trigger san_pham_nhat_ky_xoa after delete on public.san_pham for each row execute function public.ghi_nhat_ky_sua();
create trigger the_khach_nhat_ky after update or delete on public.the_khach for each row execute function public.ghi_nhat_ky_sua();
create trigger bang_luong_dong_nhat_ky after update or delete on public.bang_luong_dong for each row execute function public.ghi_nhat_ky_sua();

select public.khoa_tat_ca_bang();
-- Chỉ trigger (security definer) được ghi; máy chủ app (service_role) chỉ đọc.
revoke all on public.nhat_ky_sua from service_role;
grant select on public.nhat_ky_sua to service_role;
revoke all on function public.ghi_nhat_ky_sua() from public, anon, authenticated;
revoke all on function public.nhat_ky_sua_chi_doc() from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';

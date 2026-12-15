-- 0394 — SỔ QUỸ THEO TỪNG TÀI KHOẢN NGÂN HÀNG (15/12/2026, chị Dung tài chính).
-- Tiền khách trả đã mang tài khoản nhận (thanh_toan.tai_khoan_id, 0323). Thêm phía còn lại: phiếu thu/chi/nạp/rút/chuyển quỹ vào quỹ ngân hàng
-- mang tài khoản (so_quy.tai_khoan_id), số dư đầu + ngày bắt đầu riêng từng tài khoản, và báo cáo theo tài khoản.
-- Không đổi số tiền nào: dòng cũ để trống tài khoản (sổ cái không sửa được), hiện ở dòng "chưa gán" của báo cáo.
begin;

-- 1) so_quy mang tài khoản. Null = dòng cũ hoặc quỹ tiền mặt.
alter table public.so_quy add column if not exists tai_khoan_id uuid references public.tai_khoan_ngan_hang (id) on delete restrict;
create index if not exists so_quy_tai_khoan_idx on public.so_quy (tai_khoan_id, ngay) where tai_khoan_id is not null;
comment on column public.so_quy.tai_khoan_id is 'Tài khoản ngân hàng của dòng (0394). Chỉ dòng của quỹ ngân hàng. Ghi tay bắt buộc chọn (kiểm ở server action); dòng cũ / do hàm DB ghi có thể null.';

-- Chỉ kiểm khi có tài khoản: đúng quỹ ngân hàng, đúng chi nhánh (tài khoản không gắn chi nhánh = dùng chung), còn dùng (trừ dòng đảo của phiếu cũ).
create or replace function public.so_quy_kiem_tai_khoan() returns trigger language plpgsql set search_path = public, pg_temp as $$
declare q record; t record;
begin
  if new.tai_khoan_id is null then return new; end if;
  select loai, chi_nhanh_id into q from public.quy where id = new.quy_id;
  if q.loai is distinct from 'ngan_hang' then raise exception 'Chỉ dòng của quỹ ngân hàng mới gắn tài khoản ngân hàng.'; end if;
  select chi_nhanh_id, hoat_dong into t from public.tai_khoan_ngan_hang where id = new.tai_khoan_id;
  if t.chi_nhanh_id is not null and t.chi_nhanh_id is distinct from q.chi_nhanh_id then raise exception 'Tài khoản này thuộc chi nhánh khác với quỹ.'; end if;
  if new.nguon <> 'dao_phieu' and not t.hoat_dong then raise exception 'Tài khoản đã ngừng dùng, chọn tài khoản khác.'; end if;
  return new;
end $$;
drop trigger if exists so_quy_kiem_tai_khoan on public.so_quy;
create trigger so_quy_kiem_tai_khoan before insert on public.so_quy for each row execute function public.so_quy_kiem_tai_khoan();

-- 2) Số dư đầu + ngày bắt đầu từng tài khoản (kế toán tự nhập, có nhật ký như số dư đầu của quỹ).
alter table public.tai_khoan_ngan_hang
  add column if not exists so_du_dau bigint not null default 0,
  add column if not exists ngay_bat_dau date,
  add column if not exists da_nhap_so_du boolean not null default false;
comment on column public.tai_khoan_ngan_hang.so_du_dau is 'Tiền có trong tài khoản ĐẦU ngày ngay_bat_dau (0394). Dòng trước ngày này không tính vào số dư tài khoản.';

create table if not exists public.tai_khoan_so_du_nhat_ky (
  id uuid primary key default gen_random_uuid(),
  luc timestamptz not null default now(),
  tai_khoan_id uuid not null references public.tai_khoan_ngan_hang (id),
  nguoi_id uuid not null references public.nhan_vien (id),
  truoc bigint not null, sau bigint not null,
  ngay_truoc date, ngay_sau date,
  ly_do text not null
);

-- 3) v_so_quy thêm tai_khoan_id (cột cuối) và cột ngan_hang cho cả dòng ghi tay có tài khoản.
create or replace view public.v_so_quy with (security_invoker=true) as
 SELECT (s.id)::text AS id,
    s.ma,
    s.ngay,
    s.quy_id,
    q.chi_nhanh_id,
    q.loai AS loai_quy,
    s.loai,
    s.so_tien,
        CASE
            WHEN (s.loai = ANY (ARRAY['thu'::text, 'nap'::text])) THEN s.so_tien
            ELSE (- s.so_tien)
        END AS bien_dong,
    lt.ten AS loai_thu_chi,
    s.noi_dung,
    s.doi_tuong,
    s.nguon,
    s.nguoi_id,
    s.tao_luc,
    s.phieu_goc_id,
    (EXISTS ( SELECT 1
           FROM so_quy d
          WHERE (d.phieu_goc_id = s.id))) AS da_dao,
    true AS sua_duoc,
    s.sh_id,
    s.sh_nguoi_tao AS nguoi_ten,
    NULL::uuid AS khach_id,
    NULL::text AS khach_ten,
    COALESCE(NULLIF(btrim(s.nguoi_nhan), ''::text), nn.ten,
        CASE
            WHEN ((s.sh_id IS NULL) AND (s.loai = ANY (ARRAY['chi'::text, 'rut'::text]))) THEN NULLIF(btrim(s.doi_tuong), ''::text)
            ELSE NULL::text
        END) AS nguoi_nhan,
    NULLIF(btrim(regexp_replace(COALESCE(tks.ngan_hang, ''), '^Ng[âa]n h[àa]ng\s+', '', 'i')), '') AS ngan_hang,
    s.tai_khoan_id
   FROM ((((so_quy s
     JOIN quy q ON ((q.id = s.quy_id)))
     LEFT JOIN loai_thu_chi lt ON ((lt.id = s.loai_thu_chi_id)))
     LEFT JOIN so_quy_nguoi_nhan_sh nn ON ((nn.sh_id = s.sh_id)))
     LEFT JOIN tai_khoan_ngan_hang tks ON ((tks.id = s.tai_khoan_id)))
UNION ALL
 SELECT (t.id)::text AS id,
    h.ma,
    t.ngay,
    q.id AS quy_id,
    h.chi_nhanh_id,
    q.loai AS loai_quy,
        CASE t.loai
            WHEN 'thu'::text THEN 'thu'::text
            ELSE 'chi'::text
        END AS loai,
    t.so_tien,
        CASE t.loai
            WHEN 'thu'::text THEN t.so_tien
            ELSE (- t.so_tien)
        END AS bien_dong,
        CASE t.loai
            WHEN 'thu'::text THEN 'Bán hàng'::text
            ELSE 'Hoàn tiền khách'::text
        END AS loai_thu_chi,
    (
        CASE t.loai
            WHEN 'thu'::text THEN 'Thu tiền hoá đơn '::text
            ELSE 'Hoàn tiền hoá đơn '::text
        END || h.ma) AS noi_dung,
    NULL::text AS doi_tuong,
    'ban_hang'::text AS nguon,
    t.nguoi_id,
    t.tao_luc,
    NULL::uuid AS phieu_goc_id,
    false AS da_dao,
    false AS sua_duoc,
    NULL::bigint AS sh_id,
    COALESCE(NULLIF(btrim("substring"(t.ghi_chu, 'SalonHero PAYMENT(?:_DEBT)? · (.*)$'::text)), ''::text),
        CASE
            WHEN (t.nhap_dot ~~ 'SH-%'::text) THEN ''::text
            ELSE NULL::text
        END) AS nguoi_ten,
    h.khach_id,
    k.ho_ten AS khach_ten,
    NULL::text AS nguoi_nhan,
    (CASE WHEN t.phuong_thuc = 'tien_mat' THEN NULL ELSE NULLIF(btrim(regexp_replace(COALESCE(tk.ngan_hang, t.ngan_hang, ''), '^Ng[âa]n h[àa]ng\s+', '', 'i')), '') END) AS ngan_hang,
    t.tai_khoan_id
   FROM ((((thanh_toan t
     JOIN hoa_don h ON ((h.id = t.hoa_don_id)))
     JOIN quy q ON (((q.chi_nhanh_id = h.chi_nhanh_id) AND (q.loai =
        CASE t.phuong_thuc
            WHEN 'tien_mat'::text THEN 'tien_mat'::text
            ELSE 'ngan_hang'::text
        END))))
     LEFT JOIN khach_hang k ON ((k.id = h.khach_id)))
     LEFT JOIN tai_khoan_ngan_hang tk ON ((tk.id = t.tai_khoan_id)))
  WHERE (t.phuong_thuc <> ALL (ARRAY['the_tien'::text, 'ship_cod'::text]));

-- 4) Báo cáo quỹ theo tài khoản. Cùng quy tắc lọc với so_quy_tong (bỏ phiếu đã đảo và dòng đảo; thu khách trừ thẻ tiền và Ship COD),
--    nhưng ngày bắt đầu lấy theo TÀI KHOẢN (dòng chưa gán tài khoản lấy theo quỹ). Đọc thanh_toan trực tiếp (quy_tt_ngay không có chiều tài khoản).
--    Trả jsonb (PostgREST cắt 1.000 dòng với hàm trả tập): { tai_khoan: [...], chua_gan: {...}, ton_quy: {...} }.
--    Bất biến: tồn quỹ ngân hàng − Σ cuối các tài khoản − chua_gan.cuoi_du_kien = 0 khi mọi dòng trong kỳ đều ở một trong hai nhóm; phần lệch (nếu có)
--    do số dư đầu / ngày bắt đầu chưa nhập hoặc lệch nhau được trả ở ton_quy.chenh để màn hình nêu rõ.
create or replace function public.so_quy_theo_tai_khoan(p_tu date, p_den date)
 returns jsonb language plpgsql stable set search_path to 'public', 'pg_temp'
as $function$
declare kq jsonb;
begin
  with qnh as (select id, chi_nhanh_id, ngay_bat_dau from public.quy where loai = 'ngan_hang'),
  f as (
    select s.tai_khoan_id tk, s.ngay, s.loai, s.so_tien::numeric so_tien, q.ngay_bat_dau q_bd
      from public.so_quy s join qnh q on q.id = s.quy_id
     where s.nguon <> 'dao_phieu' and not exists (select 1 from public.so_quy g where g.phieu_goc_id = s.id)
    union all
    select t.tai_khoan_id, t.ngay, case t.loai when 'thu' then 'thu' else 'chi' end, t.so_tien::numeric, q.ngay_bat_dau
      from public.thanh_toan t
      join public.hoa_don h on h.id = t.hoa_don_id
      join qnh q on q.chi_nhanh_id = h.chi_nhanh_id
     where t.phuong_thuc <> all (array['tien_mat', 'the_tien', 'ship_cod'])
  ),
  d as (
    select f.*, tk.ngay_bat_dau tk_bd
      from f left join public.tai_khoan_ngan_hang tk on tk.id = f.tk
     where case when f.tk is null then (f.q_bd is null or f.ngay >= f.q_bd) else (tk.ngay_bat_dau is null or f.ngay >= tk.ngay_bat_dau) end
  ),
  a as (
    select d.tk,
      coalesce(sum(case when d.loai in ('thu', 'nap') then d.so_tien else -d.so_tien end) filter (where d.ngay < p_tu), 0) truoc,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'thu'), 0) thu,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'chi'), 0) chi,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'nap'), 0) nap,
      coalesce(sum(d.so_tien) filter (where d.ngay between p_tu and p_den and d.loai = 'rut'), 0) rut,
      count(*) filter (where d.ngay between p_tu and p_den) n
    from d group by d.tk
  ),
  tkr as (
    select t.id, t.ngan_hang, t.so_tai_khoan, t.chu_tai_khoan, t.chi_nhanh_id, t.hoat_dong, t.so_du_dau, t.ngay_bat_dau, t.da_nhap_so_du,
           (t.so_du_dau + coalesce(a.truoc, 0))::bigint dau, coalesce(a.thu, 0)::bigint thu, coalesce(a.chi, 0)::bigint chi, coalesce(a.nap, 0)::bigint nap, coalesce(a.rut, 0)::bigint rut,
           (t.so_du_dau + coalesce(a.truoc, 0) + coalesce(a.thu, 0) - coalesce(a.chi, 0) + coalesce(a.nap, 0) - coalesce(a.rut, 0))::bigint cuoi, coalesce(a.n, 0)::int n
      from public.tai_khoan_ngan_hang t left join a on a.tk = t.id
     where t.hoat_dong or a.tk is not null or t.so_du_dau <> 0
  ),
  tq as (select * from public.so_quy_tong((select coalesce(array_agg(id), '{}') from qnh), p_tu, p_den))
  select jsonb_build_object(
    'tai_khoan', coalesce((select jsonb_agg(to_jsonb(r) order by r.hoat_dong desc, r.ngan_hang, r.so_tai_khoan) from tkr r), '[]'::jsonb),
    'chua_gan', (select jsonb_build_object('dau_phat_sinh', coalesce(a.truoc, 0)::bigint, 'thu', coalesce(a.thu, 0)::bigint, 'chi', coalesce(a.chi, 0)::bigint, 'nap', coalesce(a.nap, 0)::bigint, 'rut', coalesce(a.rut, 0)::bigint, 'n', coalesce(a.n, 0)::int)
                   from (select 1) x left join a on a.tk is null),
    'ton_quy', (select jsonb_build_object('dau', tq.dau, 'thu', tq.thu, 'chi', tq.chi, 'nap', tq.nap, 'rut', tq.rut, 'cuoi', tq.dau + tq.thu - tq.chi + tq.nap - tq.rut) from tq)
  ) into kq;
  return kq;
end $function$;
revoke all on function public.so_quy_theo_tai_khoan(date, date) from public, anon, authenticated;

select public.khoa_tat_ca_bang();
notify pgrst, 'reload schema';
commit;

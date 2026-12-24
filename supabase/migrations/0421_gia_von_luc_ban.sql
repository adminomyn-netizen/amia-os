-- 0421 — Giá vốn CHỐT lúc bán (rà soát 24/12/2026, R02): trước đây Báo cáo sản phẩm đã bán lấy giá nhập HIỆN TẠI của danh mục (0122),
-- đổi giá nhập hôm nay làm lãi hôm qua đổi theo, và thiếu giá thì coi là 0 (lãi 100 %).
-- Sau bản này:
--   1) hoa_don_dong.gia_von_luc_ban: giá vốn 1 đơn vị của dòng SẢN PHẨM, chụp từ san_pham.gia_nhap_don_vi lúc ghi dòng (null = chưa có giá, KHÁC giá thật bằng 0).
--   2) Dòng cũ KHÔNG điền bù bằng giá hiện tại (không có căn cứ giá lúc bán) → báo cáo tách "doanh thu chưa đủ giá vốn", lãi chỉ tính trên dòng có giá.
--   3) bc_ban_san_pham trả thêm tong_dt_co_von (doanh thu các dòng có giá vốn) để màn hình / Excel không suy lãi toàn kỳ.
-- Không đổi dữ liệu tiền; chỉ thêm cột + trigger + thay thân hàm đọc.

alter table public.hoa_don_dong add column if not exists gia_von_luc_ban numeric;
comment on column public.hoa_don_dong.gia_von_luc_ban is 'Giá vốn 1 đơn vị lúc ghi dòng sản phẩm (từ san_pham.gia_nhap_don_vi). Null = chưa có giá. Không cập nhật khi danh mục đổi giá.';

create or replace function public.chup_gia_von_dong() returns trigger language plpgsql as $$
begin
  if new.loai = 'san_pham' and new.san_pham_id is not null
     and (tg_op = 'INSERT' and new.gia_von_luc_ban is null
          or tg_op = 'UPDATE' and new.san_pham_id is distinct from old.san_pham_id) then
    select p.gia_nhap_don_vi into new.gia_von_luc_ban from public.san_pham p where p.id = new.san_pham_id;
  end if;
  return new;
end $$;

drop trigger if exists trg_chup_gia_von_dong on public.hoa_don_dong;
create trigger trg_chup_gia_von_dong before insert or update of san_pham_id on public.hoa_don_dong
  for each row execute function public.chup_gia_von_dong();

drop function if exists public.bc_ban_san_pham(date, date, uuid, text, boolean, int, int);
create function public.bc_ban_san_pham(p_tu date, p_den date, p_cn uuid default null, p_tim text default null, p_tong boolean default false, p_so int default 10, p_tu_dong int default 0)
returns table (khoa text, san_pham_id uuid, ma text, ten text, ma_hd text, hoa_don_id uuid, thoi_gian timestamptz, gia_1sp numeric, so_luong numeric, gia_sau numeric, doanh_thu numeric, gia_von numeric, loi_nhuan numeric,
               tong_dong bigint, tong_doanh_thu numeric, tong_nhap numeric, tong_dt_co_von numeric)
language sql stable as $$
  with l as (
    select d.id as did, d.san_pham_id, p.ma, btrim(coalesce(p.ten, d.ten)) as ten, coalesce(h.sh_ma, h.ma) as ma_hd, h.id as hd, h.tao_luc as luc,
           d.don_gia::numeric as gia_1sp, d.so_luong::numeric as so_luong, round(v.doanh_so) as doanh_thu, d.gia_von_luc_ban as von_1sp
      from public.hoa_don_dong d join public.hoa_don h on h.id = d.hoa_don_id join public.v_doanh_so_dong v on v.dong_id = d.id
      left join public.san_pham p on p.id = d.san_pham_id
     where d.loai = 'san_pham' and h.ngay_hd between p_tu and p_den and (p_cn is null or h.chi_nhanh_id = p_cn)
       and (nullif(btrim(p_tim), '') is null or p.ma ilike '%' || btrim(p_tim) || '%' or public.bo_dau(coalesce(p.ten, d.ten)) ilike '%' || public.bo_dau(btrim(p_tim)) || '%' or h.sh_ma ilike '%' || btrim(p_tim) || '%' or h.ma ilike '%' || btrim(p_tim) || '%')
  ), r as (
    select l.did::text as khoa, l.san_pham_id, l.ma, l.ten, l.ma_hd, l.hd as hoa_don_id, l.luc as thoi_gian, l.gia_1sp, l.so_luong, round(l.doanh_thu / nullif(l.so_luong, 0)) as gia_sau, l.doanh_thu,
           l.von_1sp as gia_von, l.doanh_thu - l.von_1sp * l.so_luong as loi_nhuan
      from l where not p_tong
    union all
    -- Gộp theo sản phẩm: lãi chỉ cộng các dòng có giá vốn; cả nhóm không dòng nào có giá thì lãi = null.
    select coalesce(l.san_pham_id::text, l.ten), l.san_pham_id, min(l.ma), l.ten, null, null, null, null, sum(l.so_luong), null, sum(l.doanh_thu), null,
           sum(l.doanh_thu - l.von_1sp * l.so_luong) filter (where l.von_1sp is not null)
      from l where p_tong group by l.san_pham_id, l.ten
  ), t as (select r.*, count(*) over () as tong_dong, (select coalesce(sum(l.doanh_thu), 0) from l) as tong_doanh_thu,
                  (select coalesce(sum(l.von_1sp * l.so_luong), 0) from l where l.von_1sp is not null) as tong_nhap,
                  (select coalesce(sum(l.doanh_thu), 0) from l where l.von_1sp is not null) as tong_dt_co_von from r)
  select t.khoa, t.san_pham_id, t.ma, t.ten, t.ma_hd, t.hoa_don_id, t.thoi_gian, t.gia_1sp, t.so_luong, t.gia_sau, t.doanh_thu, t.gia_von, t.loi_nhuan, t.tong_dong, t.tong_doanh_thu, t.tong_nhap, t.tong_dt_co_von
    from t order by t.thoi_gian desc nulls last, t.doanh_thu desc nulls last, t.ten, t.khoa limit least(coalesce(p_so, 10), 20000) offset greatest(coalesce(p_tu_dong, 0), 0)
$$;
revoke all on function public.bc_ban_san_pham(date, date, uuid, text, boolean, int, int) from public, anon, authenticated;
grant execute on function public.bc_ban_san_pham(date, date, uuid, text, boolean, int, int) to service_role;

select public.khoa_tat_ca_bang();

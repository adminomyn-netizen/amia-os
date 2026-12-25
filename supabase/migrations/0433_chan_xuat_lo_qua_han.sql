-- 0433 — Chặn xuất LÔ đã quá hạn (thiết kế mục 1.4), sau cờ cau_hinh kho.chan_xuat_lo_qua_han, MẶC ĐỊNH TẮT.
-- Chỉ xét dòng xuất dùng / bán / chuyển có ghi hạn dùng. Huỷ, hao hụt, trả nhà cung cấp, kiểm kê, điều chỉnh luôn được.
-- Không chặn tồn âm (kho.chan_ban_khi_het_ton giữ nguyên).
set lock_timeout = '4s';

insert into public.cau_hinh (khoa, gia_tri, ghi_chu) values
  ('kho.chan_xuat_lo_qua_han', '0', '1 = chặn xuất (bán, cấp ca, khẩn, nội bộ, chuyển) dòng ghi lô đã quá hạn. 0 = tắt.')
on conflict (khoa) do nothing;

create or replace function public.trg_kho_chan_lo_qua_han() returns trigger language plpgsql as $$
begin
  if new.so_luong < 0 and new.han_dung is not null and new.han_dung < public.hom_nay()
     and new.loai in ('xuat_ban','cap_ca','xuat_khan','xuat_noi_bo','chuyen_di')
     and coalesce((select gia_tri from public.cau_hinh where khoa = 'kho.chan_xuat_lo_qua_han'), '0') = '1' then
    raise exception 'Lô % đã quá hạn (%), không được xuất. Lập phiếu huỷ ở Xử lý vật tư.', coalesce(new.so_lo, '(không số)'), to_char(new.han_dung, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function public.trg_kho_chan_lo_qua_han() from public, anon, authenticated;
create trigger kho_chan_lo_qua_han before insert on public.kho_so_cai for each row execute function public.trg_kho_chan_lo_qua_han();

reset lock_timeout;
select public.khoa_tat_ca_bang();

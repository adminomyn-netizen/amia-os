-- 0379 — BẤM "KẾT THÚC" MUỘN: ngày làm mặc định là NGÀY GỬI KHÁCH cho chuyên viên (quản lý cơ sở duyệt 3/12/2026).
-- Trước đây xong_buoi_cho luôn ghi hom_nay() = ngày bấm nút: gửi hôm trước, sáng hôm sau mới bấm thì buổi (và phí trị liệu) rơi sang hôm sau, có khi sang tháng sau.
-- Thêm p_ngay (tuỳ chọn, cuối danh sách): không truyền = ngày gửi khách (buoi_cho_lam.ngay; bấm trong ngày thì cũng là hôm nay);
-- chuyên viên chọn ngày khác được, chỉ trong khoảng từ ngày gửi đến hôm nay. Phải DROP chữ ký cũ: để hai bản cùng tên thì gọi qua API sẽ không chọn được hàm.
-- Không đụng buổi đã ghi.
begin;
set local lock_timeout = '4s';

drop function if exists public.xong_buoi_cho(uuid, uuid[], uuid, jsonb, text, uuid[], text, text, uuid);

create or replace function public.xong_buoi_cho(p_id uuid, p_nv uuid[], p_bac_si uuid, p_tham_so jsonb, p_ghi_chu text,
  p_tu_van uuid[], p_tinh_trang text, p_de_xuat text, p_nguoi uuid, p_ngay date default null)
returns uuid language plpgsql as $$
declare c public.buoi_cho_lam; v_nv uuid[]; v_buoi uuid; v_dau uuid; v_ds uuid[] := '{}'; i int; v_ngay date;
begin
  select * into c from public.buoi_cho_lam where id = p_id for update;
  if not found then raise exception 'Không có lượt chờ làm này' using errcode = 'P0001'; end if;
  if c.trang_thai not in ('cho_lam', 'dang_lam') then raise exception 'Lượt này đã xử lý rồi (đã xong / trả lại / huỷ)' using errcode = 'P0001'; end if;
  v_nv := case when cardinality(coalesce(p_nv, '{}')) > 0 then p_nv else c.nv_ids end;
  if c.the_id is null then
    -- Lượt từ hoá đơn dịch vụ: chuyên viên xác nhận đã làm. Không thẻ, không sổ cái, không buổi.
    update public.buoi_cho_lam set trang_thai = 'xong', nv_ids = v_nv, bac_si_id = coalesce(p_bac_si, c.bac_si_id), tham_so = coalesce(p_tham_so, c.tham_so),
      ghi_chu = coalesce(nullif(btrim(coalesce(p_ghi_chu, '')), ''), c.ghi_chu), xong_luc = now(), xu_ly_boi = p_nguoi, cap_nhat_luc = now(),
      bat_dau_luc = coalesce(bat_dau_luc, now()) where id = p_id;
    return null;
  end if;
  v_ngay := coalesce(p_ngay, c.ngay);
  if v_ngay < c.ngay or v_ngay > public.hom_nay() then
    raise exception 'Ngày làm phải từ ngày gửi khách (%) đến hôm nay', to_char(c.ngay, 'DD/MM/YYYY') using errcode = 'P0001';
  end if;
  for i in 1..greatest(c.so_luong, 1) loop
    v_buoi := public.thuc_hien_buoi(c.the_id, c.dich_vu_id, v_nv[1], coalesce(p_bac_si, c.bac_si_id), c.lich_hen_id, v_ngay,
      coalesce(p_tham_so, c.tham_so), coalesce(nullif(btrim(coalesce(p_ghi_chu, '')), ''), c.ghi_chu), p_nguoi);
    -- Tư vấn / phiếu tư vấn chỉ ghi vào buổi đầu (một lần tư vấn cho cả lượt); người làm ghi cho mọi buổi.
    if i = 1 then
      v_dau := v_buoi;
      perform public.ghi_nguoi_buoi(v_buoi, v_nv, case when p_tu_van is null then c.tu_van_ids else p_tu_van end,
        coalesce(p_tinh_trang, c.tu_van_tinh_trang), coalesce(p_de_xuat, c.tu_van_de_xuat), p_nguoi);
    else
      perform public.ghi_nguoi_buoi(v_buoi, v_nv, '{}'::uuid[], null, null, p_nguoi);
    end if;
    v_ds := v_ds || v_buoi;
  end loop;
  update public.buoi_cho_lam set trang_thai = 'xong', buoi_id = v_dau, buoi_ids = v_ds, xong_luc = now(), xu_ly_boi = p_nguoi, cap_nhat_luc = now(),
    bat_dau_luc = coalesce(bat_dau_luc, now()) where id = p_id;
  return v_dau;
end $$;

select public.khoa_tat_ca_bang();
grant execute on function public.xong_buoi_cho(uuid, uuid[], uuid, jsonb, text, uuid[], text, text, uuid, date) to service_role;
notify pgrst, 'reload schema';
commit;

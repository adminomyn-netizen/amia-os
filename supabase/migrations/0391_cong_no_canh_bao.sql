-- 0391 — Danh sách thẻ đang làm quá tiền đã trả, đơn cũ lên đầu (để Kế toán soát trước khi bật cảnh báo cho thu ngân).
create or replace function public.cong_no_canh_bao(p_cn uuid default null)
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'khach_ma', k.ma, 'ho_ten', k.ho_ten, 'chi_nhanh', cn.ten, 'tu_salonhero', hd.sh_id is not null, 'the', to_jsonb(t))
      order by t.ngay_cap, k.ho_ten, t.ma), '[]'::jsonb)
    from public.cong_no_the_dong(p_cn, null, null, null) t
    join public.khach_hang k on k.id = t.khach_id
    left join public.chi_nhanh cn on cn.id = t.chi_nhanh_id
    left join public.hoa_don hd on hd.id = t.hoa_don_id
   where t.canh is not null
$$;
revoke all on function public.cong_no_canh_bao(uuid) from public, anon, authenticated;
notify pgrst, 'reload schema';

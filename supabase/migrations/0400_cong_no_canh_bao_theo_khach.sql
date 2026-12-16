-- 0400 — Cảnh báo thu ngân theo khách (mục 1.4 plan công nợ / sổ quỹ): thẻ đang làm quá tiền đã trả của MỘT nhóm khách, một lượt gọi.
-- Chỉ cảnh báo, không chặn. Màn hình chỉ gọi hàm này khi công tắc cau_hinh 'cong_no.canh_bao_thu_ngan' = 1 (mặc định 0 = tắt, chờ Kế toán soát xong danh sách 0391).
-- Mỗi khách trả: các thẻ có cảnh báo (cùng cột với cong_no_the_dong), số thẻ không tách được theo hoá đơn, và nợ không gắn được vào thẻ nào (như cong_no_chi_tiet).
-- Tối đa 60 khách mỗi lượt. Không đổi hàm nào có sẵn.
insert into public.cau_hinh (khoa, gia_tri, ghi_chu) values
  ('cong_no.canh_bao_thu_ngan', '0', 'Bật (1): thu ngân thấy khung vàng "Khách còn nợ ở N thẻ" khi chọn khách ở Bán hàng, lúc cho khách vào làm (Lịch hẹn, Khách chờ làm) và ở hoá đơn. Chỉ cảnh báo, không chặn. Tắt (0): không hiện, không tính. Chỉ vai có quyền thu nợ (no.thu) thấy số tiền.')
on conflict (khoa) do nothing;

create or replace function public.cong_no_canh_bao_khach(p_khach uuid[])
returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'khach_id', u.id, 'the', a.the, 'khong_tach', a.khong_tach,
      -- Nợ không gắn được vào thẻ nào: chỉ tính khi khách có thẻ không tách được (đỡ tốn).
      'no_khac', case when a.khong_tach > 0
        then round((select coalesce(sum(n.e), 0) from public.cong_no_dong(null, u.id, null) n) - a.e_tach) else 0 end)
      order by u.ord), '[]'::jsonb)
    from unnest(p_khach[1:60]) with ordinality as u(id, ord)
    cross join lateral (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.ngay_cap, t.ma) filter (where t.canh is not null), '[]'::jsonb) as the,
             count(*) filter (where not t.tach) as khong_tach,
             coalesce(sum(t.e) filter (where t.tach), 0) as e_tach
        from public.cong_no_the_dong(null, u.id, null, null) t) a
$$;
revoke all on function public.cong_no_canh_bao_khach(uuid[]) from public, anon, authenticated;
notify pgrst, 'reload schema';

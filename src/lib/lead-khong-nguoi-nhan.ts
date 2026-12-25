/** P0-A "lead không rơi" (Sếp 25/12/2026): chi nhánh đang hoạt động mà KHÔNG có người nhận đang trực (nhân viên còn làm)
 *  và cũng chưa chọn Phụ trách dự phòng → lead mới vào sẽ không có ai giữ (trigger 0430 để trống). Hàm thuần để test. */
export type NguoiNhanCn = { chi_nhanh_id: string; dang_truc?: boolean; nhan_vien: { hoat_dong: boolean } | null };

export function chiNhanhKhongNguoiNhan(
  dsCn: { id: string; ten: string; phu_trach_lead_id: string | null }[], dsNhan: NguoiNhanCn[], nvDangLam: Set<string>,
): { id: string; ten: string }[] {
  return dsCn.filter((c) => {
    const coTruc = dsNhan.some((r) => r.chi_nhanh_id === c.id && r.dang_truc && r.nhan_vien?.hoat_dong);
    const coDuPhong = !!c.phu_trach_lead_id && nvDangLam.has(c.phu_trach_lead_id);
    return !coTruc && !coDuPhong;
  }).map((c) => ({ id: c.id, ten: c.ten }));
}

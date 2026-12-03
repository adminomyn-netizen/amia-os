/** Người làm của một buổi (0321): nhiều người nằm ở buoi_nhan_vien (vai 'thuc_hien', người chính thu_tu 1).
 *  Buổi cũ không có dòng nào thì lấy người chính trên buổi. Dùng ở mọi chỗ HIỆN tên người làm, để không mất người phụ. */
export type DongNguoiLam = { buoi_id: string; nhan_vien_id: string; thu_tu: number };

export function idNguoiLam(b: { id: string; nv_thuc_hien_id: string | null }, dong: DongNguoiLam[]): string[] {
  const ds = dong.filter((x) => x.buoi_id === b.id).sort((x, y) => x.thu_tu - y.thu_tu).map((x) => x.nhan_vien_id);
  return ds.length ? ds : b.nv_thuc_hien_id ? [b.nv_thuc_hien_id] : [];
}

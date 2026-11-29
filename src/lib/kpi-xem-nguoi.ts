import type { BangKpi, DongKpi } from "@/lib/kpi-muc-tieu";
import { duocXemNguoi, kieuXemNguoi, trongPhamViKinhDoanh, type KieuXem, type NguoiGiao } from "@/lib/kpi-giao-tinh";

/**
 * Cắt bảng KPI theo (1) phạm vi KINH DOANH và (2) ai được xem TỪNG NGƯỜI (chị Lâm 29/11/2026). Phần thuần, có test.
 * Mọi trang/route hiện số từng người đều dựng từ kết quả ở đây (một cửa duy nhất kiểm ở máy chủ, không chỉ ẩn giao diện).
 * Không đụng toanCn: số chung chi nhánh mọi người vẫn thấy như cũ.
 */
export type NguoiXem = { id: string; pbId: string | null; pb: string; coSo: boolean };
/** Dòng người này có hiện cho người xem không: của chính mình luôn hiện; còn lại phải thuộc phạm vi kinh doanh VÀ người xem được xem người đó. */
export function hienNguoi(v: NguoiGiao, cnId: string | null | undefined, x: NguoiXem): boolean {
  if (x.id === v.nhanVienId) return true;
  return trongPhamViKinhDoanh(x.pb, x.coSo) && duocXemNguoi(v, { nvId: x.id, pbId: x.pbId, cnId });
}
const nguoiCuaKpi = (x: DongKpi): NguoiXem => ({ id: x.id, pbId: x.pbId, pb: x.pb, coSo: x.mucTieu != null || x.tong !== 0 });

export function locBangKpi(b: BangKpi, v: NguoiGiao): { b: BangKpi; kieu: KieuXem; idHien: Set<string> } {
  const kieu = kieuXemNguoi(v, b.cn.id);
  const idHien = new Set<string>();
  const cong = (a: number[], c: number[]) => a.map((x, i) => x + (c[i] ?? 0));
  let phong: BangKpi["phong"] = [];
  for (const p of b.phong) {
    const nguoi = p.nguoi.filter((x) => hienNguoi(v, b.cn.id, nguoiCuaKpi(x)));
    if (!nguoi.length) continue;
    for (const x of nguoi) idHien.add(x.id);
    phong.push(nguoi.length === p.nguoi.length ? p : { ...p, nguoi, mucTieu: nguoi.some((x) => x.mucTieu != null) ? nguoi.reduce((s, x) => s + (x.mucTieu ?? 0), 0) : null, tong: nguoi.reduce((s, x) => s + x.tong, 0), ngay: nguoi.map((x) => x.ngay).reduce(cong, p.ngay.map(() => 0)) });
  }
  // Chỉ phần của mình: không dựng dòng tổng phòng (sẽ trùng đúng số của mình, dễ hiểu nhầm là số phòng).
  if (kieu === "minh") phong = phong.map((p) => ({ ...p, id: null, ten: "Của bạn", nguoi: p.nguoi.filter((x) => x.id === v.nhanVienId) }));
  const giu = <T,>(m: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(m).filter(([id]) => idHien.has(id)));
  return { b: { ...b, phong, chiSoNv: giu(b.chiSoNv), canDatNv: giu(b.canDatNv) }, kieu, idHien };
}

/** Lọc danh sách người của trang Theo dõi (chỉ tiêu năm/quý/tháng/ngày/giờ): mọi người ở đây đều đang có chỉ tiêu hoặc doanh số (coSo = true). */
export function locNguoiTheoDoi<T extends { id: string; pbId: string | null; pb: string }>(ds: readonly T[], v: NguoiGiao, cnId: string | null | undefined): T[] {
  return ds.filter((x) => hienNguoi(v, cnId, { id: x.id, pbId: x.pbId, pb: x.pb, coSo: true }));
}

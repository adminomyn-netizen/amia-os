import { duocSuaNut, duocXemNguoi, type NguoiGiao } from "@/lib/kpi-giao-tinh";

/**
 * Mục tiêu KHÁCH HÀNG MỚI theo kênh và người (mục I email "Mục tiêu và phân bổ chỉ tiêu 11/2026" của P. HCNS). Phần THUẦN, có test.
 * Dữ liệu nguồn khách (khach_hang.nguon) chưa tách theo kênh/người nên thực đạt do người phụ trách nhập tay (null = chưa nhập, không tính 0).
 */
export type DongKm = { id: string; cnId: string; kenh: string; nvId: string | null; ten: string | null; pbId: string | null; chiTieu: number; thucDat: number | null; ghiChu: string | null };

/** Hàng nào người xem được thấy: dòng chung của kênh/nhóm (không gắn người) ai vào trang cũng thấy; dòng của một người theo quyền xem từng người (chính mình luôn thấy). */
export const hienKhachMoi = (v: NguoiGiao, r: Pick<DongKm, "cnId" | "nvId" | "pbId">) => r.nvId == null || duocXemNguoi(v, { nvId: r.nvId, pbId: r.pbId, cnId: r.cnId });

/** Quyền sửa một dòng: giao chỉ tiêu theo cấp trên giao cấp dưới (dòng người = như chỉ tiêu nhân viên; dòng chung của kênh = như chỉ tiêu phòng: Chủ/Kỹ thuật, Giám đốc chi nhánh); nhập thực đạt thêm cho chính người đó. */
export function quyenKhachMoi(v: NguoiGiao, r: Pick<DongKm, "cnId" | "nvId" | "pbId">): { giao: boolean; thuc: boolean } {
  const giao = r.nvId ? duocSuaNut(v, "nhan_vien", { cnId: r.cnId, pbId: r.pbId }) : duocSuaNut(v, "phong", { cnId: r.cnId });
  return { giao, thuc: giao || (!!r.nvId && r.nvId === v.nhanVienId && v.vaiTro !== "nha_dau_tu" && v.vaiTro !== "chi_xem") };
}

export type TomKenh = { kenh: string; chiTieu: number; thucDat: number; chuaNhap: number; pct: number | null };
/** Gom theo kênh (giữ thứ tự xuất hiện): chỉ tiêu cộng, thực đạt cộng các dòng đã nhập, số dòng chưa nhập; % = thực đạt / chỉ tiêu (null khi chưa dòng nào nhập hoặc chỉ tiêu 0). */
export function tomTatKenh(ds: readonly DongKm[]): { kenh: TomKenh[]; tong: Omit<TomKenh, "kenh"> } {
  const m = new Map<string, TomKenh>();
  const cong = (a: Omit<TomKenh, "kenh" | "pct">, r: DongKm) => { a.chiTieu += r.chiTieu; if (r.thucDat == null) a.chuaNhap++; else a.thucDat += r.thucDat; };
  const tong = { chiTieu: 0, thucDat: 0, chuaNhap: 0 };
  for (const r of ds) {
    const k = m.get(r.kenh) ?? { kenh: r.kenh, chiTieu: 0, thucDat: 0, chuaNhap: 0, pct: null };
    cong(k, r); cong(tong, r); m.set(r.kenh, k);
  }
  const pct = (x: { chiTieu: number; thucDat: number; chuaNhap: number }, n: number) => (x.chiTieu > 0 && x.chuaNhap < n ? x.thucDat / x.chiTieu : null);
  const dem = new Map<string, number>(); for (const r of ds) dem.set(r.kenh, (dem.get(r.kenh) ?? 0) + 1);
  return { kenh: [...m.values()].map((k) => ({ ...k, pct: pct(k, dem.get(k.kenh) ?? 0) })), tong: { ...tong, pct: pct(tong, ds.length) } };
}

import { duocSuaNut, duocXemNguoi, trongPhamViKinhDoanh, type NguoiGiao } from "@/lib/kpi-giao-tinh";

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

/* ───────── Thêm / sửa / xoá kênh (chị Lâm 29/11/2026) ───────── */
/** Gợi ý tên kênh (datalist), vẫn cho gõ tự do. */
export const KENH_GOI_Y: readonly string[] = ["Hội nhóm", "TikTok", "Facebook cá nhân & Giới thiệu", "Facebook Phạm Tùng Lâm", "Page riêng"];
export const KENH_TOI_THIEU = 2, KENH_TOI_DA = 60, GHI_CHU_TOI_DA = 300, CHI_TIEU_TOI_DA = 999999;
export const NHAN_CHUNG = "Nhóm / chung (không gắn một người)";

const gon = (s: string) => s.normalize("NFC").replace(/\s+/g, " ").trim();
/** Khoá so sánh tên kênh: bỏ hoa thường, khoảng trắng thừa và dấu tiếng Việt (Pham Tung Lam = Phạm Tùng Lâm là cùng một kênh). */
export const khoaKenh = (s: string) => gon(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

export function kiemTenKenh(tho: string): { ten: string } | { loi: string } {
  const ten = gon(tho);
  if (ten.length < KENH_TOI_THIEU) return { loi: `Tên kênh phải từ ${KENH_TOI_THIEU} ký tự trở lên.` };
  if (ten.length > KENH_TOI_DA) return { loi: `Tên kênh tối đa ${KENH_TOI_DA} ký tự (đang ${ten.length}).` };
  if (/[\u0000-\u001f<>]/.test(ten)) return { loi: "Tên kênh có ký tự không hợp lệ." };
  return { ten };
}
/** Chỉ tiêu: số khách nguyên từ 0 (chấp nhận dấu chấm ngăn cách nghìn). */
export function kiemChiTieuKm(tho: string): { so: number } | { loi: string } {
  const t = tho.trim().replace(/\./g, "");
  if (t === "") return { loi: "Nhập chỉ tiêu (số khách nguyên, từ 0 trở lên)." };
  if (!/^\d+$/.test(t)) return { loi: "Chỉ tiêu phải là số khách nguyên, từ 0 trở lên." };
  if (t.length > 6) return { loi: `Chỉ tiêu quá lớn (tối đa ${CHI_TIEU_TOI_DA.toLocaleString("vi-VN")}).` };
  return { so: Number(t) };
}
export function kiemGhiChuKm(tho: string): { ghiChu: string | null } | { loi: string } {
  const g = tho.normalize("NFC").replace(/\r/g, "").trim();
  if (g.length > GHI_CHU_TOI_DA) return { loi: `Ghi chú tối đa ${GHI_CHU_TOI_DA} ký tự (đang ${g.length}).` };
  return { ghiChu: g === "" ? null : g };
}

/** Trùng (kênh, người) trong cùng chi nhánh và tháng: người null (dòng nhóm/chung) trùng với dòng nhóm/chung cùng kênh. `boQuaId` = dòng đang sửa. */
export function trungDong(ds: readonly Pick<DongKm, "id" | "kenh" | "nvId">[], o: { kenh: string; nvId: string | null; boQuaId?: string }): boolean {
  const k = khoaKenh(o.kenh);
  return ds.some((r) => r.id !== o.boQuaId && khoaKenh(r.kenh) === k && (r.nvId ?? null) === (o.nvId ?? null));
}

/** Người có chọn được làm "người phụ trách" kênh không: đang hoạt động, không phải nhà đầu tư, thuộc chi nhánh (hoặc chưa gán chi nhánh), phòng thuộc phạm vi KINH DOANH (người chưa xếp phòng được tính, vì nhiều bác sĩ/chuyên viên chưa gán phòng). */
export function nhanVienChonDuoc(nv: { hoatDong: boolean; vaiTro: string; cnId: string | null; tenPhong: string | null }, cnId: string): boolean {
  if (!nv.hoatDong || nv.vaiTro === "nha_dau_tu") return false;
  if (nv.cnId != null && nv.cnId !== cnId) return false;
  return trongPhamViKinhDoanh(nv.tenPhong, true);
}

type Dich = { cnId: string; nvId: string | null; pbId: string | null };
/** Thêm / xoá một dòng: người có quyền GIAO chỉ tiêu cho đích đó (người: như chỉ tiêu nhân viên; nhóm/chung: Chủ/Kỹ thuật, Giám đốc chi nhánh). Nhân viên thường (kể cả chính người được gán) không thêm/xoá. */
export const duocThemXoaDong = (v: NguoiGiao, d: Dich): boolean => quyenKhachMoi(v, d).giao;
/** Sửa tên/chỉ tiêu/người/ghi chú: phải có quyền giao ở dòng CŨ và ở đích MỚI (đổi người = chuyển dòng sang người khác). */
export const duocSuaDong = (v: NguoiGiao, cu: Dich, moi: Dich): boolean => quyenKhachMoi(v, cu).giao && quyenKhachMoi(v, moi).giao;

/** Ghi chú dòng sao chép: tiền tố cố định + ghi chú cũ (tên thành viên nhóm...) nếu có, bỏ tiền tố sao chép của tháng trước. */
export const ghiChuSaoChep = (thang: number, nam: number, cu: string | null): string => {
  const giu = boGhiChuCho(cu);
  return `Sao chép từ tháng ${thang}/${nam}, chờ xác nhận${giu ? ` · ${giu}` : ""}`;
};
/** Lưu/sửa dòng = xác nhận: bỏ tiền tố "Sao chép từ tháng M/YYYY, chờ xác nhận" khỏi ghi chú. */
export function boGhiChuCho(g: string | null | undefined): string | null {
  const t = (g ?? "").replace(/^Sao chép từ tháng \d{1,2}\/\d{4}, chờ xác nhận(?:\s*·\s*|\s*$)/, "").trim();
  return t === "" ? null : t;
}

/** Chọn dòng tháng trước để sao chép sang tháng đích: chỉ khi tháng đích CHƯA có dòng nào; bỏ dòng của người không còn hợp lệ (`conHopLe`) hoặc đích không có quyền giao; không chép thực đạt. */
export function chonDongSaoChep<T extends { nhan_vien_id: string | null; chi_nhanh_id: string }>(truoc: readonly T[], soDongThangDich: number, duocChep: (r: T) => boolean): { chep: T[]; boQua: number; loi?: string } {
  if (soDongThangDich > 0) return { chep: [], boQua: 0, loi: "Tháng này đã có dòng khách mới, không sao chép đè." };
  if (!truoc.length) return { chep: [], boQua: 0, loi: "Tháng trước chưa có dòng khách mới để sao chép." };
  const chep = truoc.filter(duocChep);
  return { chep, boQua: truoc.length - chep.length };
}

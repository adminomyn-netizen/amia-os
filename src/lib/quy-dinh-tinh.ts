// Tính thuần cho các quy định trong "AMIA OS CRM – Đặc tả chi tiết" (BẢN CHỐT 02/12/2026, chị Lâm). KHÔNG đọc DB, KHÔNG server-only → test được.
// Mọi ngưỡng (ngày, %) do cau_hinh đưa vào (migration 0369); file này chỉ làm toán.

const NGAY_MS = 86400000;
/** Số ngày giữa hai ngày YYYY-MM-DD (b - a). */
export const soNgayGiua = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / NGAY_MS);
export const congNgayStr = (ngay: string, n: number) => new Date(Date.parse(`${ngay}T00:00:00Z`) + n * NGAY_MS).toISOString().slice(0, 10);

// ───────── Nhóm nợ 1–4 (mục H) ─────────
export type MocNhomNo = { nhom2: number; nhom3: number; nhom4: number };
export const MOC_NHOM_NO_MAC_DINH: MocNhomNo = { nhom2: 1, nhom3: 8, nhom4: 15 };
export type NhomNo = 1 | 2 | 3 | 4;
export const TEN_NHOM_NO: Record<NhomNo, string> = { 1: "Nhóm 1 · còn trong hạn", 2: "Nhóm 2 · quá hạn 1–7 ngày", 3: "Nhóm 3 · quá hạn 8–14 ngày", 4: "Nhóm 4 · quá hạn trên 14 ngày" };
export const VIEC_NHOM_NO: Record<NhomNo, string> = {
  1: "Nhắc trước hạn 2 ngày và đúng ngày hạn (tư vấn viên)",
  2: "Gọi nhắc mỗi ngày, hiện đỏ trên hồ sơ khách (tư vấn viên, trưởng phòng)",
  3: "Khoá đặt buổi mới trừ khi trưởng phòng duyệt (trưởng phòng, kế toán trưởng)",
  4: "Chuyển hồ sơ chờ xử lý theo hợp đồng công nợ (giám đốc chi nhánh, kế toán trưởng)",
};

/** Số ngày quá hạn (0 nếu chưa đến hạn hoặc đúng hạn). Hạn = ngày hoá đơn + hanNgay. */
export function ngayQuaHan(ngayHd: string, hanNgay: number, hom: string): number {
  const qua = soNgayGiua(congNgayStr(ngayHd, hanNgay), hom);
  return qua > 0 ? qua : 0;
}
/** Nhóm theo số ngày quá hạn. Mốc đọc từ cau_hinh; mốc sai thứ tự thì ép tăng dần để không ra nhóm vô lý. */
export function nhomNoTheoQuaHan(qua: number, moc: MocNhomNo = MOC_NHOM_NO_MAC_DINH): NhomNo {
  const m2 = Math.max(1, moc.nhom2), m3 = Math.max(m2 + 1, moc.nhom3), m4 = Math.max(m3 + 1, moc.nhom4);
  if (qua >= m4) return 4;
  if (qua >= m3) return 3;
  if (qua >= m2) return 2;
  return 1;
}
export type NoHoaDon = { ngayHd: string; conNo: number };
/** Nhóm nợ của KHÁCH = nhóm nặng nhất trong các hoá đơn còn nợ; null nếu không còn nợ. */
export function nhomNoKhach(ds: NoHoaDon[], hanNgay: number, hom: string, moc: MocNhomNo = MOC_NHOM_NO_MAC_DINH): { nhom: NhomNo; tongNo: number; quaHanMax: number } | null {
  const co = ds.filter((d) => d.conNo > 0);
  if (!co.length) return null;
  let quaHanMax = 0;
  for (const d of co) quaHanMax = Math.max(quaHanMax, ngayQuaHan(d.ngayHd, hanNgay, hom));
  return { nhom: nhomNoTheoQuaHan(quaHanMax, moc), tongNo: co.reduce((s, d) => s + d.conNo, 0), quaHanMax };
}

// ───────── Trả trước tối thiểu khi có nợ (PL11) ─────────
/** null = đạt. Chuỗi = lý do vi phạm. Đơn không nợ thì luôn đạt. */
export function kiemTraTraTruoc(p: { phai: number; thu: number; khachMuaLanDau: boolean; pctToiThieu: number; pctNoToiDaLanDau: number }): string | null {
  const no = p.phai - p.thu;
  if (no <= 0 || p.phai <= 0) return null;
  if (p.thu * 100 < p.phai * p.pctToiThieu) return `Đơn có nợ phải trả trước tối thiểu ${p.pctToiThieu}% (${Math.ceil((p.phai * p.pctToiThieu) / 100).toLocaleString("vi-VN")} đ), mới thu ${p.thu.toLocaleString("vi-VN")} đ.`;
  if (p.khachMuaLanDau && no * 100 > p.phai * p.pctNoToiDaLanDau) return `Khách mua lần đầu chỉ được nợ tối đa ${p.pctNoToiDaLanDau}% (${Math.floor((p.phai * p.pctNoToiDaLanDau) / 100).toLocaleString("vi-VN")} đ), đơn này nợ ${no.toLocaleString("vi-VN")} đ.`;
  return null;
}

// ───────── Giá tối thiểu (bảng giá, mục C) ─────────
/** Dòng bán dưới giá tối thiểu? `giaToiThieu` null/0 = không kiểm. Thành tiền dòng chia số lượng so với giá tối thiểu 1 đơn vị. */
export function duoiGiaToiThieu(p: { donGia: number; soLuong: number; giam: number; giaToiThieu: number | null | undefined }): boolean {
  const min = Number(p.giaToiThieu ?? 0);
  if (!(min > 0) || p.soLuong <= 0) return false;
  return (p.donGia * p.soLuong - p.giam) / p.soLuong < min;
}

// ───────── Cọc (PL11) ─────────
export type TrangThaiCoc = "dang_giu" | "da_tat_toan" | "cho_xu_ly" | "bao_luu" | "het_hieu_luc";
export const TEN_TT_COC: Record<TrangThaiCoc, string> = { dang_giu: "Đang giữ", da_tat_toan: "Đã tất toán", cho_xu_ly: "Chờ xử lý (quá hạn tất toán)", bao_luu: "Bảo lưu", het_hieu_luc: "Hết hiệu lực" };
/** Hạn tất toán = ngày cọc + N ngày. */
export const hanTatToanCoc = (ngayCoc: string, ngay: number) => congNgayStr(ngayCoc, ngay);
/** Trạng thái hiển thị của phiếu cọc, tính lúc đọc (không cần cron). `daDung` = số dư cọc đã trừ hết vào đơn. */
export function trangThaiCoc(p: { ngayCoc: string; hanTatToan: string; hom: string; daDung: boolean; baoLuuDen?: string | null; huy?: boolean }): TrangThaiCoc {
  if (p.huy) return "het_hieu_luc";
  if (p.daDung) return "da_tat_toan";
  if (p.baoLuuDen) return p.hom > p.baoLuuDen ? "het_hieu_luc" : "bao_luu";
  return p.hom > p.hanTatToan ? "cho_xu_ly" : "dang_giu";
}
/** Hôm nay có phải ngày cần nhắc (thứ N kể từ ngày cọc, ví dụ 7, 12, 14)? Trả ngày mốc trùng hoặc null. */
export function ngayNhacCoc(ngayCoc: string, hom: string, moc: number[]): number | null {
  const d = soNgayGiua(ngayCoc, hom);
  return moc.includes(d) ? d : null;
}
export const docDanhSachSo = (s: string | null | undefined, macDinh: number[]): number[] => {
  const ds = String(s ?? "").split(/[,;\s]+/).map((x) => Number(x)).filter((x) => Number.isFinite(x) && x > 0);
  return ds.length ? ds : macDinh;
};

// ───────── Bảo lưu liệu trình, ngủ đông, giữ lịch ─────────
export const hanBaoLuu = (tuNgay: string, ngay: number) => congNgayStr(tuNgay, ngay);
/** Còn bao nhiêu ngày đến hạn bảo lưu (âm = quá hạn). */
export const ngayConLaiBaoLuu = (hom: string, hetHan: string) => soNgayGiua(hom, hetHan);
/** Khách ngủ đông: đủ N ngày kể từ mốc hoạt động cuối (lịch hẹn, đơn, hoặc buổi cuối của thẻ liệu trình). null mốc = chưa từng có → không xếp ngủ đông. */
export function nguDong(p: { hom: string; moCuoi: string | null; ngay: number }): boolean {
  if (!p.moCuoi) return false;
  return soNgayGiua(p.moCuoi.slice(0, 10), p.hom) >= p.ngay;
}
/** Khách đến muộn quá N phút so với giờ hẹn mà chưa check-in? */
export const denMuonQuaGio = (batDau: string, bayGio: number, phut: number) => bayGio - Date.parse(batDau) > phut * 60000;

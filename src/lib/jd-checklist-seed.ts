// Phần dùng chung giữa phần mềm và script nạp seed (KHÔNG import gì khác để Node chạy thẳng được): vai, tần suất, nguồn đo, dựng hạn giờ/tần suất từ cột "giờ" của tài liệu.
export const VAI_JD = ["quan_ly_chi_nhanh", "tu_van", "telesales", "thu_ngan", "tri_lieu", "truong_bp_tri_lieu", "bac_si", "le_tan_cu"] as const;
export type VaiJd = (typeof VAI_JD)[number];
export const TAN_SUAT = ["hang_ngay", "thu_2", "khi_co", "dinh_ky"] as const;
export type TanSuat = (typeof TAN_SUAT)[number];
/**
 * Hạn mặc định cho mục KHÔNG ghi giờ rõ trong tài liệu (đây là GIÁ TRỊ MẶC ĐỊNH của phần mềm, KHÔNG phải số trong tài liệu; chị chốt thì sửa ở trang quản lý checklist):
 * "đầu ngày" 09:00; "trong ngày / cuối ngày / sau ca…" 17:30 (hết giờ làm JD 2020: 08:00-11:30, 13:00-17:30); Telesales 20:30 (khung gọi JD 2027); Thu ngân 21:00 (hạn báo cáo ngày KPI T11/2026).
 */
export const GIO_HAN_MAC_DINH = { dauNgay: "09:00", cuoiNgay: "17:30" } as const;
export const GIO_CUOI_NGAY_THEO_VAI: Partial<Record<VaiJd, string>> = { telesales: "20:30", thu_ngan: "21:00" };

export const DO_BANG = ["xac_nhan_lich", "lich_ket_qua", "goi_cuoc", "goi_lich", "bao_cao_ngay"] as const;
export type DoBang = (typeof DO_BANG)[number];
/* ───────── Dựng mẫu từ nguồn (dùng cho script nạp seed và để test) ───────── */
const RE_TRUOC = /tr[ưu][ớo]c\s+(\d{1,2}):(\d{2})/gi;
const RE_GIO_H = /(\d{1,2})h(\d{2})/g;
const gio2 = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
/** Tần suất suy từ cột "giờ" của tài liệu: "thứ 2…" = thu_2; "khi có / khi được giao" ở đầu = khi_co; "tháng / hằng tuần / định kỳ" = dinh_ky; còn lại hằng ngày. */
export function tanSuatTuGio(gio: string): TanSuat {
  const g = gio.trim().toLowerCase();
  if (/^khi\s+(c[óo]|được|giao)/.test(g)) return "khi_co";
  if (/th[ứu]\s*2/.test(g)) return "thu_2";
  if (/th[áa]ng|h[ằa]ng\s+tu[ầa]n|[đd][ịi]nh\s+k[ỳy]/.test(g)) return "dinh_ky";
  return "hang_ngay";
}
/** Hạn giờ: "trước HH:MM" hoặc "HHhMM" ghi rõ trong tài liệu (nhiều mốc → lấy mốc muộn nhất); khoảng "08:00 - 20:30" → mốc cuối; "đầu ngày/đầu giờ" → 09:00; còn lại → hạn cuối ngày theo vai. Mục không hằng ngày/thứ 2 → null. */
export function hanGioTuGio(gio: string, tan: TanSuat, vai: VaiJd): string | null {
  if (tan === "khi_co" || tan === "dinh_ky") return null;
  const moc: number[] = [];
  for (const m of gio.matchAll(RE_TRUOC)) moc.push(Number(m[1]) * 60 + Number(m[2]));
  for (const m of gio.matchAll(RE_GIO_H)) moc.push(Number(m[1]) * 60 + Number(m[2]));
  const kg = /(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/.exec(gio);
  if (kg) moc.push(Number(kg[3]) * 60 + Number(kg[4]));
  if (moc.length) { const x = Math.max(...moc); return gio2(Math.floor(x / 60), x % 60); }
  if (/[đd][ầa]u\s+(ng[àa]y|gi[ờo])/i.test(gio)) return GIO_HAN_MAC_DINH.dauNgay;
  return GIO_CUOI_NGAY_THEO_VAI[vai] ?? GIO_HAN_MAC_DINH.cuoiNgay;
}
/**
 * Mục nào đo được tự động: BẢNG CHỈ ĐỊNH RÕ (vai, số thứ tự mục trong tài liệu) → nguồn trong phần mềm, không đoán theo chữ. Tài liệu đánh dấu "tự đo" nhiều mục hơn, nhưng phần mềm CHƯA ghi nhận
 * (đón khách theo tua, ảnh trước/sau, phiếu đồng ý, hoá đơn đúng giá, nhắc lịch, khớp số báo cáo...) nên các mục đó vẫn tick tay.
 */
export const BANG_DO_TU_DONG: Record<string, Record<number, DoBang>> = {
  tu_van: { 2: "xac_nhan_lich", 3: "goi_cuoc", 4: "goi_lich", 12: "lich_ket_qua", 13: "bao_cao_ngay" },
  tri_lieu: { 2: "xac_nhan_lich", 4: "goi_cuoc", 5: "goi_lich", 14: "bao_cao_ngay" },
  thu_ngan: { 6: "bao_cao_ngay" },
  quan_ly_chi_nhanh: { 3: "lich_ket_qua" },
  telesales: { 0: "goi_cuoc", 4: "goi_lich", 5: "bao_cao_ngay" },
};

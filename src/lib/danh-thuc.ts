// 2.6 CRM Đợt 2: đánh thức khách ngủ đông THEO ĐỢT (chọn nhóm, giao người gọi, ghi kết quả, đếm quay lại trong 30 ngày).
// Khách của đợt + kết quả: hàm DB ds_danh_thuc (0429). Ghi kết quả dùng đúng nút Ghi kết quả của màn Chăm sóc (cham_soc_cuoc_goi loại 'danh_thuc',
// ngày gốc = ngày bắt đầu đợt). Phần THUẦN, có test.
import { conHienSauGoi } from "@/lib/viec-goi";

export type DongDanhThuc = {
  khach_id: string; goi_tt: string | null; goi_luc: string | null; ngay_goi_lai: string | null; khong_can_goi_lai: boolean;
  dat_lich_ngay: string | null; quay_lai_ngay: string | null;
};
export type TongDot = { khach: number; daGoi: number; lienLac: number; datLich: number; quayLai: number };

/** Liên lạc được = khách nghe máy (đã liên lạc / hẹn gọi lại / từ chối / đã đặt lịch). */
const NGHE_MAY = new Set(["da_lien_lac", "hen_goi_lai", "tu_choi", "da_dat_lich"]);

export function tongDot(ds: DongDanhThuc[]): TongDot {
  return {
    khach: ds.length,
    daGoi: ds.filter((x) => !!x.goi_tt).length,
    lienLac: ds.filter((x) => !!x.goi_tt && NGHE_MAY.has(x.goi_tt)).length,
    datLich: ds.filter((x) => !!x.dat_lich_ngay || !!x.quay_lai_ngay).length,
    quayLai: ds.filter((x) => !!x.quay_lai_ngay).length,
  };
}

/** Khách còn phải gọi ở màn Việc gọi hôm nay: chưa đặt lịch lại / chưa quay lại, và lần gọi mới nhất chưa khép (cùng luật màn Chăm sóc);
 *  hẹn gọi lại thì hiện từ đúng ngày hẹn. */
export function conPhaiGoi(x: DongDanhThuc, hom: string): boolean {
  if (x.dat_lich_ngay || x.quay_lai_ngay) return false;
  if (x.goi_tt === "hen_goi_lai") return !!x.ngay_goi_lai && x.ngay_goi_lai <= hom;
  const ngayGoi = x.goi_luc ? new Date(Date.parse(x.goi_luc) + 7 * 3600e3).toISOString().slice(0, 10) : "";
  return conHienSauGoi(x.goi_tt ? { trang_thai: x.goi_tt, ngay_goi_lai: x.ngay_goi_lai, khong_can_goi_lai: x.khong_can_goi_lai, ngay_goi: ngayGoi } : null, hom);
}

/** Tỉ lệ phần trăm gọn; mẫu 0 → "–". */
export const ptDot = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "–");

/** Khoảng "ngủ đông" chọn được khi tạo đợt (ngày không có lịch, không đơn). */
export const KHOANG_NGU_DONG = [
  { ma: "90-180", nhan: "90–180 ngày", tu: 90, den: 180 },
  { ma: "60-90", nhan: "60–90 ngày", tu: 60, den: 90 },
  { ma: "180-365", nhan: "180–365 ngày", tu: 180, den: 365 },
  { ma: "365+", nhan: "Trên 1 năm", tu: 365, den: null },
  { ma: "90+", nhan: "Từ 90 ngày trở lên", tu: 90, den: null },
] as const;

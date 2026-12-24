// "Khách đã về" (so sánh Seoul Spa 24/12/2026, mục 1): khách trong ngày đã hoàn thành (lịch Hoàn thành hoặc buổi Đã làm xong) để soát cuối ngày:
// đã thu tiền chưa, còn nợ không, đã hẹn lần sau chưa, buổi đã có ghi chú chưa. CHỈ ĐỌC. Hàm thuần, phần đọc DB ở trang /lich-hen/khach-da-ve.
import type { CoQuyen } from "@/lib/quyen";
import { coQuyen } from "@/lib/quyen";

/** Cột tiền (tổng hoá đơn, số nợ): chỉ người có "baocao.tien" (Chủ, Kỹ thuật, Quản lý, Thu ngân, Lễ tân, Kế toán, Nhà đầu tư, Chỉ xem).
 *  Chuyên viên trị liệu, bác sĩ, tư vấn, marketing (tuyến đầu không có quyền tiền) chỉ thấy "có hoá đơn / còn nợ" dạng có / không. */
export const xemTienKhachVe = (nd: CoQuyen | null | undefined) => coQuyen(nd, "baocao.tien");

export type LichVe = { khachId: string; xongLuc: string | null; dichVu: string[]; nv: string[] };
export type BuoiVe = { khachId: string; xongLuc: string | null; dichVu: string; nv: string[]; ghiChu: string | null; keTiepNgay: string | null };
export type HoaDonVe = { khachId: string; trangThai: string; tong: number };

export type DongKhachVe = {
  khachId: string; khachTen: string; gioXong: string | null; dichVu: string[]; nv: string[];
  /** Hoá đơn đã chốt trong ngày: số đơn và tổng phải thu. coNhap = còn hoá đơn nháp chưa chốt. */ soHoaDon: number; tongHoaDon: number; coNhap: boolean;
  /** Tổng nợ còn lại của khách (mọi hoá đơn đã chốt). */ conNo: number;
  /** Ngày lịch hẹn kế tiếp (sau ngày đang xem, còn hiệu lực); null = chưa hẹn. keTiepGhi = ngày chuyên viên ghi "lần tới" ở buổi (chỉ để gợi ý). */ henLai: string | null; keTiepGhi: string | null;
  soBuoi: number; buoiThieuGhiChu: number;
  co: { chuaHen: boolean; thieuGhiChu: boolean; conNo: boolean; chuaHoaDon: boolean };
};

const trong = (s: string | null | undefined) => !(s ?? "").trim();
const moiNhat = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b);

/** Gộp lịch Hoàn thành + buổi Đã làm xong của ngày thành MỘT dòng mỗi khách. Giờ xong = muộn nhất trong các lịch / buổi.
 *  Cờ đỏ: chưa có lịch hẹn kế tiếp; có buổi chưa ghi chú (ghi chú trống); còn nợ. "Chưa có hoá đơn" là cờ vàng (khách trừ thẻ thì không cần hoá đơn). */
export function gopKhachDaVe(o: {
  lich: readonly LichVe[]; buoi: readonly BuoiVe[]; hoaDon: readonly HoaDonVe[];
  noTheoKhach: ReadonlyMap<string, number>; henTheoKhach: ReadonlyMap<string, string>; tenKhach: ReadonlyMap<string, string>;
}): DongKhachVe[] {
  const m = new Map<string, DongKhachVe>();
  const lay = (id: string) => {
    let d = m.get(id);
    if (!d) {
      d = { khachId: id, khachTen: o.tenKhach.get(id) ?? "Khách", gioXong: null, dichVu: [], nv: [], soHoaDon: 0, tongHoaDon: 0, coNhap: false, conNo: 0, henLai: null, keTiepGhi: null, soBuoi: 0, buoiThieuGhiChu: 0,
        co: { chuaHen: false, thieuGhiChu: false, conNo: false, chuaHoaDon: false } };
      m.set(id, d);
    }
    return d;
  };
  const them = (ds: string[], x: string) => { const t = x.trim(); if (t && !ds.includes(t)) ds.push(t); };
  for (const l of o.lich) { const d = lay(l.khachId); d.gioXong = moiNhat(d.gioXong, l.xongLuc); l.dichVu.forEach((x) => them(d.dichVu, x)); l.nv.forEach((x) => them(d.nv, x)); }
  for (const b of o.buoi) {
    const d = lay(b.khachId);
    d.gioXong = moiNhat(d.gioXong, b.xongLuc); them(d.dichVu, b.dichVu); b.nv.forEach((x) => them(d.nv, x));
    d.soBuoi++;
    if (trong(b.ghiChu)) d.buoiThieuGhiChu++;
    if (b.keTiepNgay && (!d.keTiepGhi || b.keTiepNgay < d.keTiepGhi)) d.keTiepGhi = b.keTiepNgay;
  }
  for (const h of o.hoaDon) {
    const d = m.get(h.khachId);
    if (!d) continue;
    if (h.trangThai === "hoan_thanh") { d.soHoaDon++; d.tongHoaDon += Number(h.tong) || 0; } else if (h.trangThai === "nhap") d.coNhap = true;
  }
  for (const d of m.values()) {
    d.conNo = Math.max(0, Number(o.noTheoKhach.get(d.khachId) ?? 0));
    d.henLai = o.henTheoKhach.get(d.khachId) ?? null;
    d.co = { chuaHen: !d.henLai, thieuGhiChu: d.buoiThieuGhiChu > 0, conNo: d.conNo > 0, chuaHoaDon: d.soHoaDon === 0 };
  }
  // Mới về gần nhất lên đầu; khách không có giờ xong (lịch cũ chưa ghi giờ) xuống cuối.
  return [...m.values()].sort((a, b) => (b.gioXong ?? "").localeCompare(a.gioXong ?? "") || a.khachTen.localeCompare(b.khachTen, "vi"));
}

export const dongThieu = (d: DongKhachVe) => d.co.chuaHen || d.co.thieuGhiChu || d.co.conNo;

/**
 * Màn Tài chính › Công nợ phải thu theo kỳ (việc chị Dung Kế toán hỏi Đầu kỳ / Tăng / Giảm xem ở đâu, 29/12/2026).
 * Số liệu lấy ĐÚNG hàm của cổng /api/msc/cong-no-khach (docCongNoKhach → ghepCongNoKhach) nên khớp hệt số bot gửi.
 * Tệp này chỉ có phần chọn kỳ + lọc dòng (thuần, không đụng CSDL), dùng chung cho màn và nút Xuất Excel.
 */
import { boDau, congNgay } from "@/lib/dinh-dang";
import type { DongCongNo } from "@/lib/api-msc-cong-no";

/** Thứ trong tuần theo ISO: thứ 2 = 0 … chủ nhật = 6. */
const thuIso = (d: string) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;
const dauThang = (d: string) => `${d.slice(0, 7)}-01`;

/** Ba kỳ nhanh tính từ hôm nay (giờ VN). Tuần trước = thứ 2 – chủ nhật của tuần liền trước. */
export function kyNhanh(hom: string) {
  const thu2TuanNay = congNgay(hom, -thuIso(hom));
  const cuoiThangTruoc = congNgay(dauThang(hom), -1);
  return [
    { ma: "tuan-truoc", nhan: "Tuần trước", tu: congNgay(thu2TuanNay, -7), den: congNgay(thu2TuanNay, -1) },
    { ma: "thang-nay", nhan: "Tháng này", tu: dauThang(hom), den: hom },
    { ma: "thang-truoc", nhan: "Tháng trước", tu: dauThang(cuoiThangTruoc), den: cuoiThangTruoc },
  ] as const;
}

/** Lọc theo tên / mã khách (không phân biệt dấu, hoa thường). Hàm gốc đã bỏ khách cả 4 số = 0. */
export function locDongKy(dong: DongCongNo[], q: string) {
  const tim = boDau(q.trim());
  if (!tim) return dong;
  return dong.filter((r) => boDau(r.ten).includes(tim) || boDau(r.ma_kh ?? "").includes(tim));
}

export function congDongKy(dong: DongCongNo[]) {
  return dong.reduce((s, r) => ({ dau_ky: s.dau_ky + r.dau_ky, tang: s.tang + r.tang, giam: s.giam + r.giam, cuoi_ky: s.cuoi_ky + r.cuoi_ky }), { dau_ky: 0, tang: 0, giam: 0, cuoi_ky: 0 });
}

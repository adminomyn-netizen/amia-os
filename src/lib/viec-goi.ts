// "Việc gọi hôm nay" (CRM Đợt 1, việc 1.2 + 1.3, 24/12/2026): gom các hàng đợi gọi đang rời nhau về một màn, đứng CẠNH các màn cũ (Sếp chốt câu 7).
// Không thêm bảng nguồn: đọc lại hàng đợi Chăm sóc (ds_cham_soc), Hộp Lead (lead 0313/0381), thẻ sắp hết (ds_the_sap_het), phiếu cọc (0371).
// Phần THUẦN (không đọc CSDL), có test.
import { soNgayGiua } from "@/lib/quy-dinh-tinh";

export type TabViecGoi = "lead" | "nhac_lich" | "khong_den" | "sau_dieu_tri" | "den_khong_mua" | "hen_goi_lai" | "the_sap_het" | "coc_den_han" | "danh_thuc";
export const TAB_VIEC_GOI: { ma: TabViecGoi; nhan: string; mota: string; hang?: string[] }[] = [
  { ma: "lead", nhan: "Lead mới, quá SLA", mota: "Lead ở cột Mới và lead còn mở đã quá SLA của cột. SLA cột Mới 15 phút trong giờ mở cửa; ngoài giờ tính từ đầu ca sáng hôm sau." },
  { ma: "nhac_lich", nhan: "Nhắc lịch ngày mai", mota: "Khách có lịch hẹn ngày mai: gọi nhắc và xác nhận.", hang: ["nhac_lich"] },
  { ma: "khong_den", nhan: "Hẹn không đến / Huỷ", mota: "Lịch gần đây bị ghi không đến hoặc bị huỷ mà khách chưa đặt lại.", hang: ["khong_den", "huy_lich"] },
  { ma: "sau_dieu_tri", nhan: "Sau điều trị", mota: "Khách vừa hoàn thành dịch vụ cách đây N ngày (chỉnh ở màn Chăm sóc khách).", hang: ["sau_dieu_tri"] },
  { ma: "den_khong_mua", nhan: "Đến mà không mua", mota: "Khách đã đến (lịch hoàn thành) nhưng không hoá đơn, không trừ thẻ.", hang: ["den_khong_mua"] },
  { ma: "hen_goi_lai", nhan: "Hẹn gọi lại", mota: "Khách hẹn gọi lại hôm nay hoặc đã quá ngày, và lead có nhắc liên hệ lại đến hạn.", hang: ["hen_goi_lai"] },
  { ma: "the_sap_het", nhan: "Thẻ sắp hết", mota: "Thẻ còn ít buổi hoặc sắp hết hạn (ngưỡng như màn Thẻ sắp hết)." },
  { ma: "coc_den_han", nhan: "Cọc đến hạn", mota: "Phiếu cọc chưa tất toán đã tới mốc nhắc đầu tiên hoặc quá hạn tất toán." },
  { ma: "danh_thuc", nhan: "Đánh thức khách", mota: "Khách ngủ đông trong các đợt đánh thức còn mở (tạo ở màn Khách ngủ đông) được giao cho bạn; quản lý thấy cả đợt. Khách đã đặt lịch lại hoặc đã quay lại thì tự rời danh sách." },
];
export const laTabViecGoi = (v: unknown): v is TabViecGoi => typeof v === "string" && TAB_VIEC_GOI.some((t) => t.ma === v);


/** Dòng gọi mới nhất của (khách, loại, ngày gốc) quyết định còn hiện không: cùng luật cham_soc_hien (0100/0330).
 *  Chưa gọi → hiện; "không nghe máy" không hẹn, không bấm "không cần gọi lại", gọi từ hôm qua trở về trước → hiện lại; còn lại → ẩn. */
export function conHienSauGoi(moi: { trang_thai: string; ngay_goi_lai: string | null; khong_can_goi_lai: boolean; ngay_goi: string } | null | undefined, hom: string): boolean {
  if (!moi) return true;
  return moi.trang_thai === "khong_nghe_may" && !moi.ngay_goi_lai && !moi.khong_can_goi_lai && moi.ngay_goi < hom;
}

/** Một lần liên hệ (gọi chăm sóc hoặc liên hệ lead). */
export type LanLienHe = { khachId?: string | null; leadId?: string | null; nguoiId: string | null; luc: string };
export const GIO_CO_LIEN_HE = 24;

/** 1.3: lần liên hệ gần nhất TRONG 24 GIỜ với khách / lead của dòng (tránh hai người gọi trùng làm phiền khách). Không có → null. */
export function lienHeGanNhat(ds: LanLienHe[], dong: { khachId?: string | null; leadIds?: string[] }, bay: number): LanLienHe | null {
  const tu = bay - GIO_CO_LIEN_HE * 3600e3;
  const leads = new Set(dong.leadIds ?? []);
  let tot: LanLienHe | null = null;
  for (const x of ds) {
    const t = Date.parse(x.luc);
    if (!(t >= tu && t <= bay)) continue;
    const khop = (!!dong.khachId && x.khachId === dong.khachId) || (!!x.leadId && leads.has(x.leadId));
    if (khop && (!tot || t > Date.parse(tot.luc))) tot = x;
  }
  return tot;
}

/** Phiếu cọc vào hàng "Cọc đến hạn": còn mở (đang giữ / chờ xử lý), đã tới mốc nhắc đầu tiên (N ngày kể từ ngày cọc, cùng cách đếm ngayNhacCoc) hoặc quá hạn. */
export function cocDenHan(p: { tt: string; ngayCoc: string; hanTatToan: string; hom: string; mocNhac: number[] }): boolean {
  if (p.tt !== "dang_giu" && p.tt !== "cho_xu_ly") return false;
  if (p.tt === "cho_xu_ly" || p.hom > p.hanTatToan) return true;
  const ngayThu = soNgayGiua(p.ngayCoc, p.hom);
  const dau = p.mocNhac.length ? Math.min(...p.mocNhac) : 7;
  return ngayThu >= dau;
}

/** Thứ tự tab lead: lead cột Mới đã quá SLA → lead cột Mới còn trong SLA → lead cột khác đã quá SLA; trong mỗi nhóm cũ trước.
 *  Lead cột Mới KHÔNG bao giờ bị cắt (cột khác giới hạn `toiDaKhac` dòng) để lead vừa vào luôn thấy ngay. */
export function sapDongLead<T extends { laMoi: boolean; quaSla: boolean; luc: string }>(ds: T[], toiDaKhac = 100): T[] {
  const nhom = (x: T) => (x.laMoi ? (x.quaSla ? 0 : 1) : 2);
  const sap = [...ds].sort((a, b) => nhom(a) - nhom(b) || a.luc.localeCompare(b.luc));
  const moi = sap.filter((x) => x.laMoi), khac = sap.filter((x) => !x.laMoi && x.quaSla).slice(0, toiDaKhac);
  return [...moi, ...khac];
}

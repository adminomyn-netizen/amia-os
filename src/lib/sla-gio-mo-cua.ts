// SLA lead "Mới" theo GIỜ MỞ CỬA (CRM Đợt 1, Sếp chốt câu 2 ngày 24/12/2026): trong giờ mở cửa 15 phút; ngoài giờ tính từ đầu ca sáng hôm sau
// (lead vào trước giờ mở cửa trong ngày thì tính từ giờ mở cửa hôm đó; ngày nghỉ bỏ qua). Phút còn lại khi sắp đóng cửa dời sang đầu ca kế tiếp.
// Giờ mở cửa lấy từ Cài đặt › Giờ làm việc (chi_nhanh.gio_lam_viec, thiếu thì giờ chung cua_hang.gio_lam_viec) qua gioBaThu. Phần THUẦN, có test.
import type { GioNgay, KhoaThu } from "@/lib/gio-lam-viec";

const VN = 7 * 3600e3, NGAY = 86400e3;
const THU_THEO_GETDAY: KhoaThu[] = ["cn", "t2", "t3", "t4", "t5", "t6", "t7"];
const phut = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Hạn SLA: từ `batDau` cộng `slaPhut` phút TRONG GIỜ MỞ CỬA của chi nhánh (giờ Việt Nam). Cả tuần nghỉ (dữ liệu sai) thì tính như đồng hồ thường. */
export function hanSla(batDau: Date, slaPhut: number, gio: Record<KhoaThu, GioNgay>): Date {
  let con = Math.max(0, slaPhut);
  const t = batDau.getTime() + VN;
  let ngay = Math.floor(t / NGAY), phutTrongNgay = (t - ngay * NGAY) / 60000;
  for (let i = 0; i < 400; i++) {
    const g = gio[THU_THEO_GETDAY[new Date(ngay * NGAY).getUTCDay()]];
    if (g && !g.nghi) {
      const mo = phut(g.mo), dong = phut(g.dong);
      const tu = Math.max(phutTrongNgay, mo);
      if (tu < dong) {
        if (con <= dong - tu) return new Date(ngay * NGAY + (tu + con) * 60000 - VN);
        con -= dong - tu;
      }
    }
    ngay += 1; phutTrongNgay = 0;
  }
  return new Date(batDau.getTime() + slaPhut * 60000);
}

/** Quá SLA của cột: lead còn mở, cột có SLA, đã qua hạn. Có `gio` (cột "Mới") thì hạn tính theo giờ mở cửa; không có thì như đồng hồ thường. */
export function quaSlaGio(giaiDoanLuc: string, slaPhut: number | null, ketQua: string, bay: number, gio?: Record<KhoaThu, GioNgay> | null): boolean {
  if (ketQua !== "open" || !slaPhut) return false;
  const han = gio ? hanSla(new Date(giaiDoanLuc), slaPhut, gio).getTime() : new Date(giaiDoanLuc).getTime() + slaPhut * 60000;
  return bay > han;
}

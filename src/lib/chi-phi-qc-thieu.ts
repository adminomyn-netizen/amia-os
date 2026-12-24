// 2.8 CRM Đợt 2: chi phí quảng cáo phải đủ từng ngày thì CPL, chi phí / khách đến, ROAS ở /marketing/pheu mới có nghĩa.
// Meta tự kéo (cron meta-ads, chiến dịch mã meta-…) giữ nguyên; kênh khác Marketing nhập tay ở /marketing/quang-cao, hạn 10:00 sáng hôm sau (Sếp chốt câu 8).
// Phần THUẦN, có test.
import { congNgay } from "@/lib/dinh-dang";

export const GIO_HAN_NHAP = 10;
export type CdChiPhi = { id: string; ma: string; ten: string; trang_thai: string; bat_dau: string | null; ket_thuc: string | null };
export type DongChiPhi = { chien_dich_id: string; ngay: string };
export type NgayThieu = { meta: string[]; khac: { cd: CdChiPhi; ngay: string[] }[]; denNgay: string | null };

export const laCdMeta = (ma: string) => ma.startsWith("meta-");
/** Chiến dịch giả đếm hội thoại Pancake, không có chi phí. */
export const laCdPancake = (ma: string) => ma === "pancake-hoi-thoai";

/** Ngày cuối đã tới hạn nhập: trước 10:00 hôm nay (giờ VN) thì hạn mới tới hôm kia, từ 10:00 thì tới hôm qua. */
export function ngayCuoiDenHan(bayIso: string): string {
  const vn = new Date(Date.parse(bayIso) + 7 * 3600e3);
  const hom = vn.toISOString().slice(0, 10);
  return congNgay(hom, vn.getUTCHours() >= GIO_HAN_NHAP ? -1 : -2);
}

function cacNgay(tu: string, den: string): string[] {
  const ra: string[] = [];
  for (let d = tu; d <= den && ra.length < 400; d = congNgay(d, 1)) ra.push(d);
  return ra;
}

/** Ngày THIẾU chi phí trong kỳ [tu, den] (chỉ tới ngày đã quá hạn nhập). Dòng chi phí 0 đ vẫn tính là ĐÃ nhập.
 *  - Kênh khác (không phải meta-…, không phải chiến dịch giả Pancake): chiến dịch đang chạy (từ ngày bắt đầu, không có thì từ đầu kỳ) hoặc đã kết thúc có đủ ngày bắt đầu / kết thúc;
 *    mỗi ngày chạy mà không có dòng nào là thiếu. Nháp / chờ duyệt / đã duyệt / tạm dừng không tính.
 *  - Meta: chỉ báo ngày không có dòng Meta nào kể từ ngày có số Meta đầu tiên trong kỳ (Meta không trả ngày 0 đ, nên một ngày trống cả Meta là dấu hiệu kéo hỏng). */
export function ngayThieuChiPhi(cds: CdChiPhi[], cp: DongChiPhi[], tu: string, den: string, bayIso: string): NgayThieu {
  const cuoi = [den, ngayCuoiDenHan(bayIso)].sort()[0];
  if (cuoi < tu) return { meta: [], khac: [], denNgay: null };
  const co = new Set(cp.map((r) => `${r.chien_dich_id}|${r.ngay}`));
  const laMeta = new Set(cds.filter((c) => laCdMeta(c.ma)).map((c) => c.id));
  const khac: NgayThieu["khac"] = [];
  for (const c of cds) {
    if (laCdMeta(c.ma) || laCdPancake(c.ma)) continue;
    if (c.trang_thai !== "dang_chay" && !(c.trang_thai === "ket_thuc" && c.bat_dau && c.ket_thuc)) continue;
    const a = [tu, c.bat_dau ?? tu].sort()[1], b = [cuoi, c.ket_thuc ?? cuoi].sort()[0];
    if (a > b) continue;
    const thieu = cacNgay(a, b).filter((d) => !co.has(`${c.id}|${d}`));
    if (thieu.length) khac.push({ cd: c, ngay: thieu });
  }
  const ngayMeta = new Set(cp.filter((r) => laMeta.has(r.chien_dich_id) && r.ngay >= tu && r.ngay <= cuoi).map((r) => r.ngay));
  const dauMeta = [...ngayMeta].sort()[0];
  const meta = dauMeta ? cacNgay(dauMeta, cuoi).filter((d) => !ngayMeta.has(d)) : [];
  return { meta, khac: khac.sort((x, y) => y.ngay.length - x.ngay.length), denNgay: cuoi };
}

/** "01/12, 02/12, 05/12 +3 ngày" — gọn cho một dòng cảnh báo. */
export function ngayGon(ds: string[], toiDa = 6): string {
  const d = ds.slice(0, toiDa).map((x) => `${x.slice(8, 10)}/${x.slice(5, 7)}`).join(", ");
  return ds.length > toiDa ? `${d} +${ds.length - toiDa} ngày` : d;
}

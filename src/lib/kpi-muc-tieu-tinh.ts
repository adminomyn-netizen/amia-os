import { chuanSdt } from "@/lib/dinh-dang";

/**
 * Phần tính THUẦN của KPI mục tiêu (không đụng CSDL, không cache) để kiểm thử riêng: ngày làm việc, tiến độ, báo cáo hằng ngày theo mẫu chị Thuý,
 * khách mục tiêu trùng, cảnh báo cần kiểm soát.
 */
const n = (x: unknown) => Number(x ?? 0) || 0;

export type TienDo = { mucTieu: number; tong: number; pct: number; canDat: number; mucTieuNgay: number; luyKeMucTieu: number; duBao: number; canMoiNgay: number; trangThai: "dat" | "dung" | "sat" | "cham" | "chua" };

/** Chọn tháng xem KPI: YYYY-MM bất kỳ từ 2024-01 (không giới hạn tháng 11 như trang hoa hồng); sai/thiếu thì lấy tháng của hôm nay. */
export function chonThangKpi(q: string | undefined, homNay: string) {
  const ok = q && /^\d{4}-(0[1-9]|1[0-2])$/.test(q) && q >= "2024-01" && q <= "2100-12" ? q : homNay.slice(0, 7);
  const [nam, thang] = ok.split("-").map(Number);
  return { nam, thang, khoa: ok };
}

/** Số ngày làm việc của tháng: do Giám đốc chi nhánh đặt (so_ngay_lam), chưa đặt thì mọi ngày lịch của tháng. Không trừ ngày lễ / ngày nghỉ nhân sự (spa mở cả tuần). */
export function ngayLamViec(soNgayLam: number | null | undefined, soNgayLich: number): number {
  const v = Math.round(Number(soNgayLam));
  return v >= 1 && v <= 31 ? Math.min(v, Math.max(1, soNgayLich)) : Math.max(1, soNgayLich);
}

/** Số ngày làm việc "đã qua" khi đã qua `ngayLichQua` ngày lịch: chia tỉ lệ, làm tròn, tối đa bằng số ngày làm việc. */
export function tinhNgayQua(ngayLichQua: number, ngayLam: number, soNgayLich: number): number {
  if (ngayLichQua <= 0) return 0;
  return Math.min(ngayLam, Math.round(ngayLichQua * ngayLam / Math.max(1, soNgayLich)));
}

/** Tiến độ của một dòng (người, phòng hay cả chi nhánh) so với mục tiêu tháng. Mục tiêu ngày = mục tiêu tháng / số ngày làm việc. */
export function tinhTienDo(mucTieu: number | null, tong: number, b: { ngayLam: number; ngayQua: number }): TienDo {
  const ngayLam = Math.max(1, b.ngayLam), qua = Math.min(b.ngayQua, ngayLam);
  const mt = mucTieu ?? 0;
  const pct = mt > 0 ? tong / mt : 0;
  const luyKe = mt * qua / ngayLam;
  const con = ngayLam - qua;
  const canDat = mt - tong;
  const duBao = qua > 0 ? tong / qua * ngayLam : 0;
  const canMoiNgay = con > 0 ? Math.max(0, canDat) / con : Math.max(0, canDat);
  let trangThai: TienDo["trangThai"] = "chua";
  if (mt > 0) trangThai = tong >= mt ? "dat" : tong >= luyKe ? "dung" : tong >= luyKe * 0.8 ? "sat" : "cham";
  return { mucTieu: mt, tong, pct, canDat, mucTieuNgay: mt / ngayLam, luyKeMucTieu: luyKe, duBao, canMoiNgay, trangThai };
}

const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
/** "T5 01/10" như cột Ngày của mẫu chị Thuý. */
export const nhanNgay = (d: string) => `${THU[new Date(`${d}T00:00:00Z`).getUTCDay()]} ${d.slice(8)}/${d.slice(5, 7)}`;

export type DongNgay = { ngay: string; nhan: string; denNgay: boolean; soDon: number; thucThu: number; chiTieuNgay: number; luyKeThu: number; luyKeChiTieu: number; pct: number; chenh: number };
/**
 * Báo cáo hằng ngày theo tab "Báo cáo T10": mỗi ngày lịch một dòng. Chỉ tiêu ngày = mục tiêu / số ngày làm việc; lũy kế chỉ tiêu chia theo cùng luật
 * "ngày đã qua" của tinhTienDo (đến cuối tháng đúng bằng mục tiêu tháng, không vượt dù số ngày làm việc ít hơn số ngày lịch). Ngày chưa đến để trống số thực.
 */
export function baoCaoHangNgay(o: { ngayThang: string[]; homNay: string; mucTieu: number | null; ngayLam: number; thu: number[]; soDon: number[] }): DongNgay[] {
  const mt = o.mucTieu ?? 0, ngayLam = Math.max(1, o.ngayLam), soNgay = o.ngayThang.length;
  let luyKe = 0;
  return o.ngayThang.map((d, i) => {
    const den = d <= o.homNay;
    if (den) luyKe += o.thu[i] ?? 0;
    const lkCt = mt * tinhNgayQua(i + 1, ngayLam, soNgay) / ngayLam;
    return { ngay: d, nhan: nhanNgay(d), denNgay: den, soDon: den ? o.soDon[i] ?? 0 : 0, thucThu: den ? o.thu[i] ?? 0 : 0, chiTieuNgay: mt / ngayLam, luyKeThu: den ? luyKe : 0, luyKeChiTieu: lkCt, pct: den && lkCt > 0 ? luyKe / lkCt : 0, chenh: den ? luyKe - lkCt : 0 };
  });
}

export type KhachMt = { id: string; nhanVienId: string; khachId: string | null; sdt: string | null; ngay: string };
/**
 * Khách mục tiêu bị ghi trùng: cùng một khách (cùng khach_id, hoặc cùng số điện thoại) do từ 2 người trở lên ghi trong CÙNG một ngày.
 * Trả về, cho mỗi dòng bị trùng, danh sách id nhân viên KHÁC cũng ghi khách đó.
 */
export function timKhachTrung(ds: KhachMt[]): Map<string, string[]> {
  const nhom = new Map<string, KhachMt[]>();
  for (const k of ds) {
    const khoa: string[] = [];
    if (k.khachId) khoa.push(`k:${k.khachId}`);
    const s = chuanSdt(k.sdt ?? "");
    if (s.length >= 9) khoa.push(`s:${s}`);
    for (const x of khoa) { const g = nhom.get(`${k.ngay}|${x}`) ?? []; g.push(k); nhom.set(`${k.ngay}|${x}`, g); }
  }
  const ra = new Map<string, Set<string>>();
  for (const g of nhom.values()) {
    if (new Set(g.map((x) => x.nhanVienId)).size < 2) continue;
    for (const k of g) { const s = ra.get(k.id) ?? new Set<string>(); for (const o of g) if (o.nhanVienId !== k.nhanVienId) s.add(o.nhanVienId); ra.set(k.id, s); }
  }
  return new Map([...ra].map(([id, s]) => [id, [...s]]));
}

/** Khách có thực thu từ ngày lập đến hết tháng → "Đã chốt" + doanh thu thực đạt. `thuTheoKhach`: tổng thực thu của từng khach_id trong khoảng đó. */
export function ketQuaChot(khachId: string | null, thuTheoKhach: Record<string, number>): { chot: boolean; thucDat: number } {
  const t = khachId ? Math.round(n(thuTheoKhach[khachId])) : 0;
  return { chot: t > 0, thucDat: t };
}

/** muc "tram" = chỉ để biết (không phải lỗi, không phải việc phải làm). */
export type CanhBao = { ma: string; muc: "loi" | "cho" | "tram"; chu: string; href?: string };
export const NHAN_MUC_CANH_BAO = { loi: "Cần làm", cho: "Lưu ý", tram: "Thông tin" } as const;
export type VaoCanhBao = {
  khoa: string; hom: string; gioVN: number;
  mucTieuCn: number | null; mucTieuCnRieng: number | null; tongMucTieuNguoi: number; soDongMucTieu: number; soNgayLamDat: boolean; choXacNhan: boolean;
  chuaGanNguoi: number; ngayLam: number; ngayQua: number; ngayLich: number;
  nguoi: { ten: string; mucTieu: number | null; tong: number }[];
  khachHomNay: number | null; soCapTrung: number; ngayTrungGanNhat: string | null;
  /** Tên người có doanh thu trong tháng nhưng quản lý chưa nhập Cần đạt KPI từng nhân viên. Bỏ trống = không kiểm. */
  chuaDatCanDat?: string[];
};
const tr = (x: number) => `${Math.round(x).toLocaleString("vi-VN")}đ`;
/** Khối "Cần kiểm soát": cảnh báo tự động, không gửi tin cho ai. Chỉ xét tháng đã/đang diễn ra (tháng tương lai chưa cần). */
export function taoCanhBao(v: VaoCanhBao): CanhBao[] {
  const ra: CanhBao[] = [];
  const thangHienTai = v.hom.slice(0, 7), daBatDau = v.khoa <= thangHienTai, laThangNay = v.khoa === thangHienTai;
  const [nam, thang] = v.khoa.split("-");
  if (v.mucTieuCn == null) ra.push({ ma: "chua-co-muc-tieu", muc: "loi", chu: `Tháng ${Number(thang)}/${nam} chưa có mục tiêu chi nhánh${v.soDongMucTieu === 0 ? "" : " (mới có mục tiêu từng người)"}. Giám đốc chi nhánh bấm “Lập mục tiêu tháng” hoặc “Sao chép từ tháng trước”.` });
  if (v.mucTieuCnRieng != null && v.tongMucTieuNguoi > 0 && v.mucTieuCnRieng !== v.tongMucTieuNguoi) {
    const c = v.mucTieuCnRieng - v.tongMucTieuNguoi;
    // Tổng cá nhân CAO hơn chi nhánh là chồng chéo có chủ ý (bác sĩ / giám đốc / tư vấn cùng một đơn, email chỉ tiêu 11/2026 của P. HCNS): chỉ là thông tin, không phải lỗi. Thấp hơn thì vẫn là lưu ý (còn phần chưa giao).
    ra.push({ ma: "lech-muc-tieu", muc: c > 0 ? "cho" : "tram", chu: c > 0 ? `Tổng mục tiêu từng người ${tr(v.tongMucTieuNguoi)} thấp hơn mục tiêu chi nhánh ${tr(v.mucTieuCnRieng)} đúng ${tr(Math.abs(c))}.` : `Tổng mục tiêu từng người ${tr(v.tongMucTieuNguoi)} cao hơn mục tiêu chi nhánh ${tr(v.mucTieuCnRieng)} đúng ${tr(Math.abs(c))}: chồng chéo vì bác sĩ, giám đốc, tư vấn cùng một đơn (theo email chỉ tiêu của Phòng HCNS), không phải lỗi.` });
  }
  if (v.choXacNhan && v.soDongMucTieu > 0) ra.push({ ma: "cho-xac-nhan", muc: "cho", chu: "Mục tiêu tháng này đang ở dạng tạm (sao chép hoặc lấy theo tháng trước), chờ Giám đốc chi nhánh xác nhận: mở “Lập mục tiêu tháng” và bấm Lưu để xác nhận." });
  if (v.chuaGanNguoi > 0) ra.push({ ma: "chua-gan-nguoi", muc: "cho", chu: `${tr(v.chuaGanNguoi)} doanh số chưa gắn người chốt (tính vào cả chi nhánh, không tính cho ai).` });
  if (v.mucTieuCn != null && !v.soNgayLamDat) ra.push({ ma: "chua-dat-ngay-lam", muc: "cho", chu: `Chưa đặt số ngày làm việc của tháng, đang dùng ${v.ngayLich} ngày lịch. Đặt trong “Lập mục tiêu tháng” nếu chỉ tiêu tính theo ít ngày hơn (chị Thuý tháng 10 đặt 26).` });
  if (daBatDau && v.ngayLam > 0 && v.ngayQua * 3 >= v.ngayLam) {
    const khong = v.nguoi.filter((x) => (x.mucTieu ?? 0) > 0 && x.tong <= 0).map((x) => x.ten);
    if (khong.length) ra.push({ ma: "khong-doanh-so", muc: "cho", chu: `${khong.length} người có mục tiêu nhưng chưa có đồng doanh số nào sau ${v.ngayQua}/${v.ngayLam} ngày làm việc: ${khong.join(", ")}.` });
  }
  if (daBatDau && v.chuaDatCanDat?.length) ra.push({ ma: "chua-dat-can-dat", muc: "cho", chu: `${v.chuaDatCanDat.length} người có doanh thu nhưng chưa được đặt Cần đạt KPI từng nhân viên: ${v.chuaDatCanDat.join(", ")}.`, href: "#kpi-nhan-vien" });
  if (v.soCapTrung > 0) ra.push({ ma: "khach-trung", muc: "cho", chu: `${v.soCapTrung} dòng khách mục tiêu bị ghi trùng (2 người cùng ghi một khách trong một ngày).`, href: v.ngayTrungGanNhat ? `/bao-cao/kpi/khach-muc-tieu?ngay=${v.ngayTrungGanNhat}` : undefined });
  if (laThangNay && v.khachHomNay === 0 && v.gioVN >= 10) ra.push({ ma: "chua-co-khach-hom-nay", muc: "cho", chu: "Hôm nay chưa ai ghi khách mục tiêu (đã qua 10h sáng).", href: `/bao-cao/kpi/khach-muc-tieu?ngay=${v.hom}` });
  return ra;
}

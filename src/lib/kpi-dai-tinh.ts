import { gonTien, mucBaoDong, mucTieuCnThang, tinhMoc, type Moc, type Muc, type MucTieuThang } from "@/lib/kpi-chi-tieu-tinh";
import type { CanhBao } from "@/lib/kpi-muc-tieu-tinh";

/**
 * Dải KPI đầu trang cho MỌI vai và timeline CẢ NĂM (chị Lâm 29/11/2026): phần tính THUẦN, có test. Không bịa số chỉ tiêu: chưa đặt thì để null,
 * phần "tạm chia từ chỉ tiêu năm" chỉ để hiển thị, KHÔNG BAO GIỜ ghi vào CSDL.
 */
export const GHI_CHU_DIEN_NHANH = "Điền nhanh, chờ xác nhận";

const soNgayThang = (nam: number, thang: number) => new Date(Date.UTC(nam, thang, 0)).getUTCDate();
export const soNgayNam = (nam: number) => (nam % 4 === 0 && (nam % 100 !== 0 || nam % 400 === 0) ? 366 : 365);
const tuNgay = (nam: number, thang: number, ngay = 1) => `${nam}-${String(thang).padStart(2, "0")}-${String(ngay).padStart(2, "0")}`;

/* ───────── Gộp nhiều chi nhánh + che số tiền theo quyền ───────── */
/** Cộng các kỳ của nhiều chi nhánh: chỉ cộng chi nhánh CÓ chỉ tiêu kỳ đó (chi nhánh chưa đặt thì không tính vào cả chỉ tiêu lẫn thực đạt, để % không méo). Không chi nhánh nào có chỉ tiêu thì trả về kỳ không chỉ tiêu (thực đạt = tổng). */
export function gopMoc(ds: Moc[]): Moc {
  const co = ds.filter((m) => m.chiTieu != null);
  if (!co.length) return tinhMoc({ chiTieu: null, thuc: ds.reduce((s, m) => s + m.thuc, 0), luyKe: 0, conNgay: Math.max(0, ...ds.map((m) => m.conNgay)) });
  return tinhMoc({ chiTieu: co.reduce((s, m) => s + (m.chiTieu ?? 0), 0), thuc: co.reduce((s, m) => s + m.thuc, 0), luyKe: co.reduce((s, m) => s + m.luyKe, 0), conNgay: Math.max(...co.map((m) => m.conNgay)) });
}

/** Kỳ gọn gửi xuống trình duyệt. coTien = false thì BỎ hết số tiền tuyệt đối (chỉ còn %, màu): che ở máy chủ, không chỉ ẩn ở giao diện.
 *  Rà soát 24/12/2026 (việc 9): "còn cần" (conThieu) cũng là tiền VNĐ — gửi kèm % thì tính ngược ra đúng doanh số chi nhánh (thuc = conThieu·pct/(1−pct)), nên cũng null. */
export type MocGon = { chiTieu: number | null; thuc: number | null; chenh: number | null; pct: number | null; conThieu: number | null; mau: Muc };
export function gonMoc(m: Moc, coTien: boolean): MocGon {
  return { chiTieu: coTien ? m.chiTieu : null, thuc: coTien ? m.thuc : null, chenh: coTien && m.chiTieu != null ? m.chenh : null, pct: m.pct, conThieu: coTien ? m.conThieu : null, mau: m.mau };
}

/** Các tháng (1-12) CHƯA có chỉ tiêu chi nhánh (dòng chi nhánh hoặc tổng từng người), cho cả năm. Với nhiều chi nhánh: tháng chưa ai đặt. */
export function thangChuaDat(mt: Record<number, MucTieuThang>[]): number[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => mt.every((x) => mucTieuCnThang(x[m]) == null));
}

/* ───────── Timeline cả năm ───────── */
export type DongThang = {
  thang: number; trangThai: "qua" | "dang" | "chua-toi";
  /** Chỉ tiêu đã đặt thật (null = chưa đặt). */
  chiTieu: number | null;
  /** Chỉ tiêu TẠM chia từ chỉ tiêu năm theo ngày (chỉ khi chưa đặt tháng và có chỉ tiêu năm). Chỉ hiển thị, không lưu. */
  chiTieuTam: number | null;
  /** Thực đạt; null = CHƯA CÓ DỮ LIỆU (không phải 0) hoặc tháng chưa tới. */
  thuc: number | null; coDuLieu: boolean;
  pct: number | null; luyKe: number; chenh: number | null; mau: Muc;
  choXacNhan: boolean;
};
export type VaoCaNam = {
  nam: number; hom: string; frac: number;
  mtThang: Record<number, MucTieuThang>; mtNam: MucTieuThang;
  /** Doanh số cả chi nhánh từng tháng tới hôm qua ("cn"); tháng không có dòng = chưa có dữ liệu. */
  dsCn: Record<number, number | undefined>;
  /** Thực thu hôm nay của cả chi nhánh (cộng vào tháng đang chạy). */
  thucHomNay: number;
  /** Số ngày làm việc đã đặt của tháng đang chạy (null = đủ ngày lịch). */
  soNgayLam: number | null;
  /** Tháng nào có dòng chi nhánh ghi chú "chờ xác nhận". */
  choXacNhan?: number[];
};
export type KetQuaCaNam = {
  dong: DongThang[];
  chiTieuNam: number | null;
  /** Tổng chỉ tiêu 12 tháng ĐÃ ĐẶT THẬT (không tính phần tạm). */
  tongThangDaDat: number; soThangDaDat: number; soThangChuaDat: number;
  /** Mốc cả năm: chỉ tiêu năm riêng nếu có, không thì tổng các tháng đã đặt (cơ sở = nhãn nói rõ). */
  moc: Moc; coSo: "nam" | "tong-thang" | "chua";
  thucNam: number; soThangCoDuLieu: number;
};

export function tinhCaNam(v: VaoCaNam): KetQuaCaNam {
  const namHom = Number(v.hom.slice(0, 4)), thangHom = Number(v.hom.slice(5, 7)), ngayHom = Number(v.hom.slice(8, 10));
  const cho = new Set(v.choXacNhan ?? []);
  const dong: DongThang[] = [];
  for (let m = 1; m <= 12; m++) {
    const trangThai: DongThang["trangThai"] = v.nam < namHom || (v.nam === namHom && m < thangHom) ? "qua" : v.nam === namHom && m === thangHom ? "dang" : "chua-toi";
    const chiTieu = mucTieuCnThang(v.mtThang[m]);
    const ngayLich = soNgayThang(v.nam, m);
    const chiTieuTam = chiTieu == null && v.mtNam.cn != null ? Math.round((v.mtNam.cn * ngayLich) / soNgayNam(v.nam)) : null;
    const dung = chiTieu ?? chiTieuTam;
    const homNayVao = trangThai === "dang" ? v.thucHomNay : 0;
    const dsThang = v.dsCn[m];
    const coDuLieu = trangThai === "chua-toi" ? false : trangThai === "dang" ? true : dsThang !== undefined;
    const thuc = trangThai === "chua-toi" ? null : coDuLieu ? (dsThang ?? 0) + homNayVao : null;
    let luyKe = 0;
    if (trangThai === "qua") luyKe = dung ?? 0;
    else if (trangThai === "dang" && dung != null) {
      const ngayLam = Math.min(ngayLich, Math.max(1, Math.round(v.soNgayLam ?? 0) || ngayLich));
      luyKe = (dung * Math.min(ngayLam, Math.max(0, ngayHom - 1 + v.frac))) / ngayLam;
    }
    dong.push({
      thang: m, trangThai, chiTieu, chiTieuTam, thuc, coDuLieu,
      pct: thuc != null && dung != null && dung > 0 ? thuc / dung : null, luyKe,
      chenh: thuc != null && dung != null ? thuc - luyKe : null,
      mau: thuc != null && dung != null ? mucBaoDong(thuc, luyKe, dung) : "chua",
      choXacNhan: cho.has(m),
    });
  }
  const daDat = dong.filter((d) => d.chiTieu != null);
  const tongThangDaDat = daDat.reduce((s, d) => s + (d.chiTieu ?? 0), 0);
  const thucNam = dong.reduce((s, d) => s + (d.thuc ?? 0), 0);
  // Mốc cả năm. Cơ sở: chỉ tiêu năm riêng; không có thì tổng các tháng đã đặt. Tiến độ = tổng tiến độ từng tháng (chỉ tiêu dùng cho tiến độ là chỉ tiêu hiệu lực của tháng).
  const chiTieuNam = v.mtNam.cn;
  const co = chiTieuNam != null && chiTieuNam > 0 ? chiTieuNam : tongThangDaDat > 0 ? tongThangDaDat : null;
  const coSo: KetQuaCaNam["coSo"] = chiTieuNam != null && chiTieuNam > 0 ? "nam" : tongThangDaDat > 0 ? "tong-thang" : "chua";
  const luyKeNam = chiTieuNam != null && chiTieuNam > 0
    ? (v.nam < namHom ? chiTieuNam : v.nam > namHom ? 0 : (chiTieuNam * (Math.round((Date.UTC(namHom, thangHom - 1, ngayHom) - Date.UTC(namHom, 0, 1)) / 86_400_000) + v.frac)) / soNgayNam(v.nam))
    : dong.reduce((s, d) => s + d.luyKe, 0);
  const moc = tinhMoc({ chiTieu: co, thuc: thucNam, luyKe: luyKeNam, conNgay: 0 });
  return { dong, chiTieuNam, tongThangDaDat, soThangDaDat: daDat.length, soThangChuaDat: 12 - daDat.length, moc, coSo, thucNam, soThangCoDuLieu: dong.filter((d) => d.coDuLieu).length };
}

/* ───────── Tuần và ngày của một tháng ───────── */
export type DongNgay = { ngay: string; thu: number; thuc: number | null; chiTieu: number | null; pct: number | null; mau: Muc; trangThai: "qua" | "nay" | "chua-toi" };
export type DongTuan = { nhan: string; tu: string; den: string; soNgay: number; chiTieu: number | null; thuc: number | null; pct: number | null; mau: Muc };
/**
 * Ngày/tuần của tháng. Chỉ tiêu ngày = chỉ tiêu hiệu lực của tháng (thật hoặc tạm) / số ngày làm việc của tháng (đủ ngày lịch nếu chưa đặt số ngày).
 * Tháng không có dòng dữ liệu nào (kể cả tháng đã qua) = chưa có dữ liệu: thuc null. Có dữ liệu mà ngày không có dòng = 0 (ngày không thu).
 * Tuần chạy từ thứ Hai tới Chủ nhật, cắt theo ranh tháng.
 */
export function tinhNgayTuan(o: { nam: number; thang: number; hom: string; frac: number; chiTieuThang: number | null; soNgayLam: number | null; thuTheoNgay: Record<string, number>; thangCoDuLieu: boolean }): { ngay: DongNgay[]; tuan: DongTuan[] } {
  const ngayLich = soNgayThang(o.nam, o.thang), ngayLam = Math.min(ngayLich, Math.max(1, Math.round(o.soNgayLam ?? 0) || ngayLich));
  const ct = o.chiTieuThang != null && o.chiTieuThang > 0 ? o.chiTieuThang / ngayLam : null;
  const ngay: DongNgay[] = [];
  for (let d = 1; d <= ngayLich; d++) {
    const s = tuNgay(o.nam, o.thang, d);
    const trangThai: DongNgay["trangThai"] = s < o.hom ? "qua" : s === o.hom ? "nay" : "chua-toi";
    const thu = o.thuTheoNgay[s] ?? 0;
    const coSo = trangThai !== "chua-toi" && (o.thangCoDuLieu || trangThai === "nay");
    const thuc = coSo ? thu : null;
    const luyKe = trangThai === "nay" ? (ct ?? 0) * o.frac : ct ?? 0;
    ngay.push({ ngay: s, thu, thuc, chiTieu: ct, pct: thuc != null && ct != null ? thuc / ct : null, mau: thuc != null && ct != null ? mucBaoDong(thuc, luyKe, ct, trangThai === "nay" ? 0.1 : 0) : "chua", trangThai });
  }
  const tuan: DongTuan[] = [];
  let i = 0;
  while (i < ngay.length) {
    const thuHai = new Date(`${ngay[i].ngay}T00:00:00Z`).getUTCDay();   // 0 = CN
    const dem = thuHai === 0 ? 1 : 8 - thuHai;
    const nhom = ngay.slice(i, i + dem);
    i += dem;
    const coThuc = nhom.some((x) => x.thuc != null);
    const thuc = coThuc ? nhom.reduce((s, x) => s + (x.thuc ?? 0), 0) : null;
    const chiTieu = ct != null ? ct * nhom.length : null;
    const luyKe = nhom.reduce((s, x) => s + (x.trangThai === "chua-toi" ? 0 : x.trangThai === "nay" ? (ct ?? 0) * o.frac : ct ?? 0), 0);
    tuan.push({ nhan: `${nhom[0].ngay.slice(8)}–${nhom[nhom.length - 1].ngay.slice(8)}/${String(o.thang).padStart(2, "0")}`, tu: nhom[0].ngay, den: nhom[nhom.length - 1].ngay, soNgay: nhom.length, chiTieu, thuc, pct: thuc != null && chiTieu != null ? thuc / chiTieu : null, mau: thuc != null && chiTieu != null ? mucBaoDong(thuc, luyKe, chiTieu) : "chua" });
  }
  return { ngay, tuan };
}

/* ───────── Điền nhanh cả năm ───────── */
/** Tháng nào được điền nhanh: CHỈ tháng chưa có chỉ tiêu nào (không dòng chi nhánh, không chỉ tiêu từng người). Không bao giờ đè tháng đã có. */
export function thangCanDienNhanh(mtThang: Record<number, MucTieuThang>): number[] {
  return Array.from({ length: 12 }, (_, i) => i + 1).filter((m) => mucTieuCnThang(mtThang[m]) == null && mtThang[m]?.cn == null);
}
/** Đọc số tiền điền nhanh từ chuỗi người nhập ("3.000.000.000", "3 000 000 000", "3000000000"). null = không hợp lệ (âm, 0, không phải số). */
export function docSoTienNhap(s: string): number | null {
  const t = s.replace(/[\s.,đ₫]/g, "");
  if (!/^\d{1,13}$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

/* ───────── Cảnh báo chỉ tiêu năm ───────── */
/** Cảnh báo thêm cho khối "Cần kiểm soát": số tháng cả năm chưa có chỉ tiêu và chưa có chỉ tiêu năm. Mã MỚI, không đụng canhBaoNam. */
export function canhBaoCaNam(o: { nam: number; mtThang: Record<number, MucTieuThang>; mtNam: MucTieuThang }): CanhBao[] {
  const ra: CanhBao[] = [];
  const chua = thangChuaDat([o.mtThang]);
  if (o.mtNam.cn == null) ra.push({ ma: "nam-chua-co-chi-tieu-nam", muc: "loi", chu: `Chưa đặt chỉ tiêu năm ${o.nam}.` });
  if (chua.length) ra.push({ ma: "nam-thieu-thang", muc: chua.length === 12 ? "loi" : "cho", chu: `${chua.length}/12 tháng của năm ${o.nam} chưa có chỉ tiêu (tháng ${chua.join(", ")}). Dữ liệu bù sau, nhập ngay trên dòng tháng hoặc bấm “Điền nhanh cả năm”.` });
  return ra;
}

/** Tiến độ thời gian của một năm dạng ngày/365 (để vẽ vạch "hôm nay" trên thanh cả năm). */
export function tienDoThoiGianNam(hom: string, nam: number, frac: number): number {
  const n = Number(hom.slice(0, 4));
  if (nam < n) return 1; if (nam > n) return 0;
  const qua = Math.round((Date.UTC(n, Number(hom.slice(5, 7)) - 1, Number(hom.slice(8, 10))) - Date.UTC(n, 0, 1)) / 86_400_000);
  return Math.min(1, (qua + frac) / soNgayNam(n));
}

/* ───────── Câu cho dải đầu trang ───────── */
const pc = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100).toLocaleString("vi-VN")}%`);
export const dauChenh = (x: number) => `${x >= 0 ? "+" : "-"}${gonTien(Math.abs(x))}`;
/** Câu so tiến độ cho người đọc nhanh (chị Lâm 5/12/2026: "mới đạt 9,9tr sao lại -40tr"): ngày thì nêu rõ "đến giờ này cần X"; kỳ dài thì "chậm/vượt X so tiến độ". */
export function cauTienDo(thuc: number, chenh: number, laNgay = false): string {
  if (laNgay) return chenh < 0 ? `đến giờ này cần ${gonTien(thuc - chenh)}, đang thiếu ${gonTien(-chenh)}` : `đã vượt tiến độ đến giờ này ${gonTien(chenh)}`;
  return chenh < 0 ? `chậm ${gonTien(-chenh)} so tiến độ` : `vượt ${gonTien(chenh)} so tiến độ`;
}
/** Câu một dòng cho người KHÔNG có chỉ tiêu cá nhân (hoặc để kèm): chi nhánh hôm nay. Người không có quyền xem tiền chỉ thấy % (không "còn cần X", 24/12/2026). */
export function cauChiNhanh(ten: string, ngay: MocGon, coTien: boolean): string {
  if (ngay.chiTieu == null && ngay.pct == null) return coTien && ngay.thuc != null ? `${ten}: hôm nay thực thu ${gonTien(ngay.thuc)}, tháng này chưa đặt chỉ tiêu.` : `${ten}: tháng này chưa đặt chỉ tiêu.`;
  const du = ngay.conThieu != null ? ngay.conThieu <= 0 : ngay.pct != null && ngay.pct >= 1;
  const con = du ? "đã đủ chỉ tiêu ngày" : ngay.conThieu != null ? `còn cần ${gonTien(ngay.conThieu)}` : "chưa đủ chỉ tiêu ngày";
  return coTien && ngay.thuc != null && ngay.chiTieu != null ? `${ten}: hôm nay ${gonTien(ngay.thuc)}/${gonTien(ngay.chiTieu)}, ${con}.` : `${ten}: hôm nay đạt ${pc(ngay.pct)}, ${con}.`;
}

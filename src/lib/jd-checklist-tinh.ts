import type { VaiTro } from "@/lib/quyen";
import { DO_BANG, VAI_JD, type DoBang, type TanSuat, type VaiJd } from "@/lib/jd-checklist-seed";
import { duocSuaNut, duocXemNguoi, duocXemNut, type NguoiGiao } from "@/lib/kpi-giao-tinh";

/**
 * Mô tả công việc (JD) + checklist công việc ngày theo vai + chỉ số gọi data (chị Lâm 29/11/2026). Phần THUẦN (vai, quyền, % hoàn thành, cảnh báo quá giờ, đo tự động), có test.
 * Nguồn dữ liệu: Drive (Sơ đồ & JD 2027 dự thảo, Checklist 2023, KPI T11/2026); KHÔNG áp chế tài phạt tiền (chưa chốt).
 */

/* ───────── Vai (chức danh) trong phạm vi KINH DOANH ───────── */
export const NHAN_VAI_JD: Record<VaiJd, string> = {
  quan_ly_chi_nhanh: "Giám đốc chi nhánh / Quản lý chi nhánh",
  tu_van: "Tư vấn",
  telesales: "Telesales",
  thu_ngan: "Thu ngân - Lễ tân",
  tri_lieu: "Nhân viên Trị liệu",
  truong_bp_tri_lieu: "Trưởng bộ phận Trị liệu",
  bac_si: "Bác sĩ",
  le_tan_cu: "Lễ tân (bản cũ 2019-2020, chỉ để đối chiếu)",
};
export const laVaiJd = (s: string): s is VaiJd => (VAI_JD as readonly string[]).includes(s);

export type HoSoVai = { nhomHh: string | null; vaiTro: VaiTro | string; chucDanh: string | null };
const TRUONG_BP_TL = /tr[ưu][ởo]ng\s+(b[ộo]\s*ph[ậa]n|bp)\s+tr[ịi]\s*li[ệe]u/i;
const KHONG_PHAI_THU_NGAN = /th[ủu]\s*qu[ỹy]|k[ếe]\s*to[áa]n/i;
/**
 * Một nhân viên thuộc vai JD nào. Không dựa riêng `vai_tro`: ở Vinh Telesales có vai_tro = tu_van (nhận ra bằng nhom_hh = telesale), Trưởng BP Trị liệu có vai_tro = ktv (nhận ra bằng chức danh),
 * Giám đốc chi nhánh nhận ra bằng nhom_hh = gd_chi_nhanh. Không nhận ra được (Chủ, Kỹ thuật, Kế toán, HCNS, tạp vụ, "Thủ quỹ"...) → null, không bịa vai.
 */
export function vaiJdCuaNv(x: HoSoVai): VaiJd | null {
  const v = x.vaiTro, nh = x.nhomHh;
  if (v === "chu" || v === "ky_thuat" || v === "nha_dau_tu" || v === "chi_xem") return null;
  if (nh === "gd_chi_nhanh") return "quan_ly_chi_nhanh";
  if (nh === "telesale") return "telesales";
  if (nh === "bac_si" || v === "bac_si") return "bac_si";
  if (nh === "tri_lieu" || v === "ktv") return TRUONG_BP_TL.test(x.chucDanh ?? "") ? "truong_bp_tri_lieu" : "tri_lieu";
  if (nh === "tu_van" || v === "tu_van") return "tu_van";
  if (v === "thu_ngan" || v === "le_tan") return nh === "gian_tiep_nv" || nh === "gian_tiep_ql" || KHONG_PHAI_THU_NGAN.test(x.chucDanh ?? "") ? null : "thu_ngan";
  if (v === "quan_ly") return "quan_ly_chi_nhanh";
  return null;
}
/** JD của vai nào dùng checklist của vai nào. Trưởng BP Trị liệu chưa có checklist riêng trong tài liệu: dùng tạm checklist Trị liệu (ghi rõ trên trang). Lễ tân bản cũ không phải JD của ai. */
export function vaiChecklistCua(v: VaiJd | null): VaiJd | null {
  if (!v || v === "le_tan_cu") return null;
  return v === "truong_bp_tri_lieu" ? "tri_lieu" : v;
}
export const CHECKLIST_DUNG_TAM = "Chưa có checklist riêng cho Trưởng bộ phận Trị liệu trong tài liệu: đang dùng tạm checklist Nhân viên Trị liệu. Chị Lâm chốt thì sửa ở trang quản lý.";
/** JD hiện cho nhân viên: bản đối chiếu (Lễ tân cũ) không bao giờ hiện là JD của ai. */
export const vaiJdHienChoNv = (v: VaiJd | null): VaiJd | null => (v && v !== "le_tan_cu" ? v : null);

/* ───────── Quyền (một cửa, máy chủ kiểm bằng các hàm này) ───────── */
/** Xem trang quản lý JD + checklist mẫu của chi nhánh: Chủ/Kỹ thuật/Kế toán, Giám đốc chi nhánh + vai Quản lý/Chỉ xem của chính chi nhánh đó (cùng ma trận "xem nút phòng" của giao chỉ tiêu). */
export const duocXemQuanLyJd = (v: NguoiGiao, cnId: string | null | undefined): boolean => duocXemNut(v, "phong", { cnId });
/** SỬA JD / checklist mẫu: Chủ, Kỹ thuật; Giám đốc chi nhánh trong chi nhánh mình (cùng ma trận "sửa nút phòng"). Quản lý thường, Kế toán, Chỉ xem: chỉ xem. */
export const duocSuaJd = (v: NguoiGiao, cnId: string | null | undefined): boolean => duocSuaNut(v, "phong", { cnId });
/** Xem checklist của MỘT người: chính mình luôn được; còn lại theo kieuXemNguoi (quản lý chi nhánh, trưởng phòng của phòng đó, Chủ/Kỹ thuật/Kế toán). */
export const duocXemChecklistNguoi = (v: NguoiGiao, o: { nvId: string; pbId?: string | null; cnId?: string | null }): boolean => duocXemNguoi(v, o);
/** Nhập hộ số gọi cho người khác: chính mình; hoặc người có quyền giao chỉ tiêu cho nút Nhân viên đó (Chủ/Kỹ thuật, Giám đốc chi nhánh, trưởng phòng của người đó). */
export const duocNhapGoiHo = (v: NguoiGiao, o: { nvId: string; pbId?: string | null; cnId?: string | null }): boolean => o.nvId === v.nhanVienId || duocSuaNut(v, "nhan_vien", { cnId: o.cnId, pbId: o.pbId });

/* ───────── Tần suất, hạn giờ, cảnh báo ───────── */
export const NHAN_TAN_SUAT: Record<TanSuat, string> = { hang_ngay: "Hằng ngày", thu_2: "Thứ 2 hằng tuần", khi_co: "Khi có việc", dinh_ky: "Định kỳ (tuần/tháng)" };
/** Thứ trong tuần của một ngày YYYY-MM-DD (0 = Chủ nhật, 1 = thứ 2). */
export const thuTrongTuan = (ngay: string) => new Date(`${ngay}T00:00:00Z`).getUTCDay();
/** Mục có áp dụng cho NGÀY này không (chỉ mục áp dụng mới tính vào mẫu số % và cảnh báo). */
export const apDungNgay = (t: TanSuat, ngay: string): boolean => t === "hang_ngay" || (t === "thu_2" && thuTrongTuan(ngay) === 1);

/** Ngưỡng cảnh báo quá giờ (hằng số cấu hình, như NGUONG_BAO_DONG của KPI): quá hạn > vangPhut phút mà mục bắt buộc chưa xong = vàng; quá từ doPhut phút = đỏ. */
export const NGUONG_CHECKLIST = { vangPhut: 0, doPhut: 60 } as const;
const RE_GIO = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const laGioHopLe = (s: string | null | undefined): s is string => !!s && RE_GIO.test(s);
export const phutTuGio = (g: string): number => Number(g.slice(0, 2)) * 60 + Number(g.slice(3, 5));
export const phutHienTaiVN = (d: Date = new Date()): number => {
  const [h, m] = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false }).split(":").map(Number);
  return (h % 24) * 60 + m;
};

/* ───────── Đo tự động từ phần mềm ───────── */
export const laDoBang = (s: string | null | undefined): s is DoBang => !!s && (DO_BANG as readonly string[]).includes(s);
export const NGUON_DO: Record<DoBang, string> = {
  xac_nhan_lich: "Lịch hẹn hôm nay trên phần mềm (còn lịch “chưa xác nhận” thì chưa xong)",
  lich_ket_qua: "Lịch hẹn hôm nay trên phần mềm (còn lịch chưa có kết quả thì chưa xong)",
  goi_cuoc: "Khách/lead đã ghi kết quả liên lạc hôm nay (Chăm sóc khách, Hộp Lead) + số nhập tay",
  goi_lich: "Lịch hẹn của ngày hôm nay do bạn tạo (không tính lịch huỷ) + số nhập tay",
  bao_cao_ngay: "Đã nộp Báo cáo ngày hôm nay (Nơi làm việc › Báo cáo ngày)",
};

/** Các chỉ số gọi nối với phần mềm (mã trong muc_tieu_chi_so_nv). Cần đạt là SỐ MỖI NGÀY làm việc. */
export const MA_GOI = ["goi_cuoc", "goi_lich", "goi_cskh", "goi_phut"] as const;
export type MaGoi = (typeof MA_GOI)[number];
export const laMaGoi = (s: string): s is MaGoi => (MA_GOI as readonly string[]).includes(s);
export const NHAN_MA_GOI: Record<MaGoi, string> = { goi_cuoc: "Khách liên lạc / ngày", goi_lich: "Lịch hẹn mới / ngày", goi_cskh: "Chăm sóc sau dịch vụ / ngày", goi_phut: "Phút đàm thoại / ngày" };
/**
 * Chỉ tiêu MỖI NGÀY mặc định chỉ khi tài liệu có SỐ RÕ (dùng khi quản lý chưa nhập Cần đạt riêng cho người đó; không ghi vào bảng Cần đạt):
 * Tư vấn: liên lạc tối thiểu 50 khách + thiết lập 7 lịch hẹn khách đến mỗi ngày; Trị liệu: 30 khách + 3 lịch (Checklist 2023, tab chung + từng người). Telesales: TRỐNG (KPI T11/2026 để trống). "4-5 khách" chăm sóc sau dịch vụ không phải một số rõ: để trống.
 */
export const NGUON_CHI_TIEU_GOI = "Checklist Tư vấn / Trị liệu 2023 (tài liệu cũ); bản 2027 và KPI T11/2026 chưa có số";
export const CHI_TIEU_GOI_MAC_DINH: Record<MaGoi, Partial<Record<VaiJd, number>>> = {
  goi_cuoc: { tu_van: 50, tri_lieu: 30 },
  goi_lich: { tu_van: 7, tri_lieu: 3 },
  goi_cskh: {},
  goi_phut: {},
};
/** Chỉ tiêu ngày hiệu lực của một người: Cần đạt quản lý đã nhập (> 0) trước, không có thì mặc định theo vai (nếu tài liệu có số rõ), không có nữa thì null. */
export function chiTieuGoiNgay(ma: MaGoi, vai: VaiJd | null, canDat: number | null | undefined): { gia: number | null; nguon: "da_giao" | "mac_dinh_2023" | "chua_co" } {
  if (canDat != null && canDat > 0) return { gia: canDat, nguon: "da_giao" };
  const md = vai ? CHI_TIEU_GOI_MAC_DINH[ma][vai] : undefined;
  return md != null ? { gia: md, nguon: "mac_dinh_2023" } : { gia: null, nguon: "chua_co" };
}
/** Trung bình mỗi ngày làm việc đã qua (làm tròn 1 chữ số). Chưa qua ngày nào (≤ 0) thì coi là 1 ngày. */
export const trungBinhNgay = (tong: number, ngayQua: number): number => Math.round((tong / Math.max(1, ngayQua)) * 10) / 10;

export type DuLieuNgay = {
  /** Cuộc liên lạc đã ghi trong ngày: khách (Chăm sóc khách) hoặc lead (Hộp Lead), theo người ghi. */
  lienLac: { nv: string; khoa: string; loai?: string }[];
  /** Lịch hẹn có giờ hẹn trong ngày (đã bỏ lịch lịch sử SalonHero). */
  lich: { taoBoi: string | null; nvId: string | null; trangThai: string }[];
  baoCao: ReadonlySet<string>;
  /** Số nhập tay `${nv}|${chi_so}` → số. */
  tay: ReadonlyMap<string, number>;
  /** Cần đạt quản lý đã nhập `${nv}|${chi_so}` → số mỗi ngày. */
  canDat: ReadonlyMap<string, number>;
};
export type DoTuDong = { dat: number; can: number | null; xong: boolean; chiTiet: string; nguon: DoBang };
const LICH_CHO_KET_QUA = new Set(["chua_xac_nhan", "da_xac_nhan", "cho_phuc_vu", "dang_phuc_vu"]);

/** Số "phần mềm" + "nhập tay" của một chỉ số gọi trong ngày. Liên lạc đếm KHÁCH/LEAD khác nhau (không đếm trùng một khách gọi 2 lần). */
export function soGoiNgay(ma: MaGoi, nv: string, d: DuLieuNgay): { phanMem: number; nhapTay: number } {
  const tay = d.tay.get(`${nv}|${ma}`) ?? 0;
  if (ma === "goi_cuoc") return { phanMem: new Set(d.lienLac.filter((x) => x.nv === nv).map((x) => x.khoa)).size, nhapTay: tay };
  if (ma === "goi_cskh") return { phanMem: new Set(d.lienLac.filter((x) => x.nv === nv && x.loai === "sau_dieu_tri").map((x) => x.khoa)).size, nhapTay: tay };
  if (ma === "goi_lich") return { phanMem: d.lich.filter((l) => l.taoBoi === nv && l.trangThai !== "huy").length, nhapTay: tay };
  return { phanMem: 0, nhapTay: tay };
}

/** Một mục đo tự động cho một người. `toanChiNhanh` (Giám đốc chi nhánh): lịch của cả chi nhánh; người khác: lịch do mình tạo hoặc được giao. Mã lạ → null (mục đó tick tay). */
export function doTuDong(ma: string | null | undefined, nv: { id: string; vai: VaiJd | null }, d: DuLieuNgay): DoTuDong | null {
  if (!laDoBang(ma)) return null;
  const toan = nv.vai === "quan_ly_chi_nhanh";
  const lich = d.lich.filter((l) => l.trangThai !== "huy" && (toan || l.taoBoi === nv.id || l.nvId === nv.id));
  if (ma === "bao_cao_ngay") { const x = d.baoCao.has(nv.id); return { dat: x ? 1 : 0, can: 1, xong: x, chiTiet: x ? "Đã nộp báo cáo ngày" : "Chưa nộp báo cáo ngày", nguon: ma }; }
  if (ma === "xac_nhan_lich") {
    const chua = lich.filter((l) => l.trangThai === "chua_xac_nhan").length;
    return { dat: lich.length - chua, can: lich.length, xong: chua === 0, chiTiet: lich.length === 0 ? "Hôm nay chưa có lịch hẹn nào" : chua === 0 ? `Đã xác nhận đủ ${lich.length} lịch` : `Còn ${chua}/${lich.length} lịch chưa xác nhận`, nguon: ma };
  }
  if (ma === "lich_ket_qua") {
    const cho = lich.filter((l) => LICH_CHO_KET_QUA.has(l.trangThai)).length;
    return { dat: lich.length - cho, can: lich.length, xong: cho === 0, chiTiet: lich.length === 0 ? "Hôm nay chưa có lịch hẹn nào" : cho === 0 ? `Cả ${lich.length} lịch đã có kết quả` : `Còn ${cho}/${lich.length} lịch chưa có kết quả`, nguon: ma };
  }
  const goi: MaGoi = ma === "goi_cuoc" ? "goi_cuoc" : "goi_lich";
  const { phanMem, nhapTay } = soGoiNgay(goi, nv.id, d);
  const dat = phanMem + nhapTay;
  const ct = chiTieuGoiNgay(goi, nv.vai, d.canDat.get(`${nv.id}|${goi}`));
  const goc = ct.nguon === "da_giao" ? "chỉ tiêu quản lý đã giao" : ct.nguon === "mac_dinh_2023" ? "mặc định theo checklist 2023, quản lý chưa giao riêng" : "chưa có chỉ tiêu: tính xong khi đã làm ít nhất 1";
  return { dat, can: ct.gia, xong: ct.gia != null ? dat >= ct.gia : dat > 0, chiTiet: `${dat}${ct.gia != null ? `/${ct.gia}` : ""} (phần mềm ${phanMem}${nhapTay ? ` + nhập tay ${nhapTay}` : ""}); ${goc}`, nguon: ma };
}

/* ───────── % hoàn thành + cảnh báo ───────── */
export type MucChecklist = { id: string; thuTu: number; gio: string; hanGio: string | null; noiDung: string; batBuoc: boolean; tanSuat: TanSuat; doBang: string | null };
export type Tre = "khong" | "vang" | "do";
export type KetQuaMuc = {
  id: string; apDung: boolean;
  /** Bắt buộc HÔM NAY: đánh dấu bắt buộc VÀ tần suất Hằng ngày (chị Lâm: bắt buộc = Hằng ngày). Mục thứ 2 / khi có việc / định kỳ chỉ để tick, không vào mẫu số và không cảnh báo. */
  batBuocHomNay: boolean;
  tuDo: boolean; xong: boolean; tre: Tre; hanGio: string | null; chiTiet: string | null; lucTick: string | null;
};
export type MauCanhBao = "xanh" | "vang" | "do" | "chua";
export type TomTatChecklist = { batBuoc: number; batBuocXong: number; tong: number; tongXong: number; pct: number | null; treVang: number; treDo: number; mau: MauCanhBao };
const xauHon = (a: Tre, b: Tre): Tre => (a === "do" || b === "do" ? "do" : a === "vang" || b === "vang" ? "vang" : "khong");

/**
 * Tính checklist của một người trong một ngày. `phutHienTai` = số phút từ 00:00 giờ Việt Nam (null = không xét quá giờ, ví dụ xem ngày đã qua). Mục tự đo mà `tuDo` không có kết quả (mã lạ) thì coi như tick tay.
 * % = số mục BẮT BUỘC (hằng ngày) đã xong / số mục bắt buộc hằng ngày. Mục thứ 2 chỉ hiện vào thứ 2; mục thứ 2, khi-có-việc, định kỳ không vào mẫu số. Không có mục bắt buộc → pct = null, màu "chua".
 * Cảnh báo: mục bắt buộc hôm nay có hạn giờ, chưa xong, quá hạn > vangPhut = vàng, ≥ doPhut = đỏ. Không áp chế tài phạt tiền.
 */
export function tinhChecklist(muc: readonly MucChecklist[], vao: { ngay: string; phutHienTai: number | null; tick: ReadonlyMap<string, string>; tuDo: ReadonlyMap<string, DoTuDong> }): { muc: KetQuaMuc[]; tomTat: TomTatChecklist } {
  let tre: Tre = "khong", batBuoc = 0, batBuocXong = 0, tong = 0, tongXong = 0, treVang = 0, treDo = 0;
  const ra: KetQuaMuc[] = [];
  for (const m of [...muc].sort((a, b) => a.thuTu - b.thuTu)) {
    const apDung = apDungNgay(m.tanSuat, vao.ngay);
    const bb = m.batBuoc && m.tanSuat === "hang_ngay";
    const auto = vao.tuDo.get(m.id) ?? null;
    const xong = auto ? auto.xong : vao.tick.has(m.id);
    let t: Tre = "khong";
    if (bb && !xong && vao.phutHienTai != null && laGioHopLe(m.hanGio)) {
      const quaPhut = vao.phutHienTai - phutTuGio(m.hanGio);
      t = quaPhut >= NGUONG_CHECKLIST.doPhut ? "do" : quaPhut > NGUONG_CHECKLIST.vangPhut ? "vang" : "khong";
    }
    if (t === "do") treDo++; else if (t === "vang") treVang++;
    tre = xauHon(tre, t);
    if (apDung) { tong++; if (xong) tongXong++; }
    if (bb) { batBuoc++; if (xong) batBuocXong++; }
    ra.push({ id: m.id, apDung, batBuocHomNay: bb, tuDo: !!auto, xong, tre: t, hanGio: m.hanGio, chiTiet: auto?.chiTiet ?? null, lucTick: auto ? null : vao.tick.get(m.id) ?? null });
  }
  const pct = batBuoc > 0 ? batBuocXong / batBuoc : null;
  const mau: MauCanhBao = batBuoc === 0 ? "chua" : tre === "do" ? "do" : tre === "vang" ? "vang" : "xanh";
  return { muc: ra, tomTat: { batBuoc, batBuocXong, tong, tongXong, pct, treVang, treDo, mau } };
}


export { BANG_DO_TU_DONG, DO_BANG, GIO_CUOI_NGAY_THEO_VAI, GIO_HAN_MAC_DINH, TAN_SUAT, VAI_JD, hanGioTuGio, tanSuatTuGio } from "@/lib/jd-checklist-seed";
export type { DoBang, TanSuat, VaiJd };

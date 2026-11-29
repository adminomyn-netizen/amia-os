/**
 * Báo cáo NGÀY theo từng nhân sự: gọi / thăm hỏi bao nhiêu khách (đếm theo "Ghi kết quả"), đặt bao nhiêu lịch, khách đến, thực thu.
 * Phần TÍNH thuần (không đụng cơ sở dữ liệu) để kiểm bằng test; phần nạp dữ liệu ở bao-cao-goi-ngay.ts.
 *
 * Định nghĩa (cùng cách đếm với KPI nhân viên, ghi rõ trên trang):
 *  - Khách gọi/thăm hỏi = số KHÁCH khác nhau người đó "Ghi kết quả" trong ngày (Chăm sóc khách: cham_soc_cuoc_goi).
 *  - Lead liên lạc = số LEAD khác nhau người đó ghi liên hệ (gọi/Zalo/SMS) trong ngày (Hộp Lead: lead_lien_he).
 *  - Kết quả theo kết quả MỚI NHẤT của từng khách trong ngày.
 *  - Lịch đặt = lịch hẹn người đó TẠO trong ngày (trừ huỷ, trừ lịch import SalonHero).
 *  - Khách đến = lịch người đó tạo, giờ hẹn hôm nay, đã hoàn thành (đếm khách khác nhau).
 *  - Thực thu = tiền thu thật trong ngày chia cho người chốt theo luật hoa hồng (cùng nguồn KPI mục tiêu).
 *  - Nhập tay = số gọi ngoài phần mềm (goi_nhap_tay), chỉ HIỂN THỊ RIÊNG, không cộng vào số phần mềm.
 */
export type TrangThaiGoi = "da_lien_lac" | "khong_nghe_may" | "hen_goi_lai" | "tu_choi" | "da_dat_lich";
export const NHAN_TRANG_THAI_GOI: Record<TrangThaiGoi, string> = {
  da_lien_lac: "Đã liên lạc", khong_nghe_may: "Không nghe máy", hen_goi_lai: "Hẹn gọi lại", tu_choi: "Từ chối", da_dat_lich: "Đã đặt lịch",
};

export type VaoGoiNgay = {
  /** Cuộc gọi chăm sóc đã ghi kết quả trong ngày (đã sắp tăng dần theo thời gian). */
  cuocGoi: { nv: string; khach: string; trangThai: string }[];
  /** Lead được liên hệ trong ngày (gọi/Zalo/SMS). */
  lead: { nv: string; lead: string }[];
  /** Lịch hẹn người đó tạo trong ngày (đã bỏ huỷ và lịch import). */
  lichTao: { nv: string; khach: string | null }[];
  /** Lịch hẹn giờ hẹn hôm nay đã hoàn thành, theo người tạo. */
  lichDen: { nv: string; khach: string | null }[];
  /** Thực thu hôm nay đã chia theo người (tiền). */
  thu: { nv: string; tien: number }[];
  /** Số gọi nhập tay theo người. */
  tay: { nv: string; soLuong: number }[];
  /** Ghi chú khách người đó viết trong ngày (đã bỏ ghi chú import). */
  ghiChu: { nv: string; khach: string }[];
  /** Phiếu tư vấn người đó ghi trong ngày. */
  tuVan: { nv: string; khach: string }[];
};

export type DongGoiNgay = {
  nv: string;
  khachGoi: number; leadLienLac: number; tongGhi: number;
  daLienLac: number; khongNgheMay: number; henGoiLai: number; tuChoi: number; daDatLich: number;
  lichDat: number; khachDen: number; thucThu: number; nhapTay: number;
  ghiChu: number; tuVan: number; khachCs: number;
};
const rong = (nv: string): DongGoiNgay => ({ nv, khachGoi: 0, leadLienLac: 0, tongGhi: 0, daLienLac: 0, khongNgheMay: 0, henGoiLai: 0, tuChoi: 0, daDatLich: 0, lichDat: 0, khachDen: 0, thucThu: 0, nhapTay: 0, ghiChu: 0, tuVan: 0, khachCs: 0 });

/** Gom số liệu một ngày theo từng người. `nvIds` = người cần hiện dòng (có hoạt động hay không đều có dòng, số 0). */
export function gomGoiNgay(v: VaoGoiNgay, nvIds: readonly string[]): DongGoiNgay[] {
  const ra = new Map<string, DongGoiNgay>(nvIds.map((id) => [id, rong(id)]));
  const lay = (id: string) => { let x = ra.get(id); if (!x) { x = rong(id); ra.set(id, x); } return x; };

  // Kết quả mới nhất của từng (người, khách) trong ngày.
  const moiNhat = new Map<string, { nv: string; tt: string }>();
  for (const c of v.cuocGoi) moiNhat.set(`${c.nv}|${c.khach}`, { nv: c.nv, tt: c.trangThai });
  for (const { nv, tt } of moiNhat.values()) {
    const x = lay(nv); x.khachGoi++;
    if (tt === "da_lien_lac") x.daLienLac++; else if (tt === "khong_nghe_may") x.khongNgheMay++; else if (tt === "hen_goi_lai") x.henGoiLai++; else if (tt === "tu_choi") x.tuChoi++; else if (tt === "da_dat_lich") x.daDatLich++;
    // trạng thái lạ (nếu sau này thêm) vẫn tính vào khachGoi, không rơi mất.
  }
  const leadKhac = new Set<string>();
  for (const l of v.lead) { const k = `${l.nv}|${l.lead}`; if (!leadKhac.has(k)) { leadKhac.add(k); lay(l.nv).leadLienLac++; } }

  for (const l of v.lichTao) lay(l.nv).lichDat++;
  // Ghi chú / tư vấn: đếm KHÁCH khác nhau; "khách được chăm sóc" = hợp khách khác nhau của gọi, ghi chú, tư vấn, lịch hẹn.
  const khachCs = new Map<string, Set<string>>();
  const them = (nv: string, khach: string | null) => { if (!khach) return; let g = khachCs.get(nv); if (!g) { g = new Set(); khachCs.set(nv, g); } g.add(khach); };
  for (const c of v.cuocGoi) them(c.nv, c.khach);
  for (const l of v.lichTao) them(l.nv, l.khach);
  const gcKhac = new Set<string>();
  for (const g of v.ghiChu) { const k = `${g.nv}|${g.khach}`; if (!gcKhac.has(k)) { gcKhac.add(k); lay(g.nv).ghiChu++; } them(g.nv, g.khach); }
  const tvKhac = new Set<string>();
  for (const g of v.tuVan) { const k = `${g.nv}|${g.khach}`; if (!tvKhac.has(k)) { tvKhac.add(k); lay(g.nv).tuVan++; } them(g.nv, g.khach); }
  for (const [nv, g] of khachCs) lay(nv).khachCs = g.size;
  const denKhac = new Set<string>();
  for (const l of v.lichDen) { const k = `${l.nv}|${l.khach ?? `?${denKhac.size}`}`; if (!denKhac.has(k)) { denKhac.add(k); lay(l.nv).khachDen++; } }
  for (const t of v.thu) lay(t.nv).thucThu += t.tien;
  for (const t of v.tay) lay(t.nv).nhapTay += t.soLuong;

  for (const x of ra.values()) { x.tongGhi = x.khachGoi + x.leadLienLac; x.thucThu = Math.round(x.thucThu); }
  return [...ra.values()];
}

const COT_SO = ["khachGoi", "leadLienLac", "tongGhi", "daLienLac", "khongNgheMay", "henGoiLai", "tuChoi", "daDatLich", "lichDat", "khachDen", "thucThu", "nhapTay", "ghiChu", "tuVan", "khachCs"] as const;
/** Cộng các dòng đang hiện. */
export function tongGoiNgay(ds: readonly DongGoiNgay[]): Omit<DongGoiNgay, "nv"> {
  const t = { khachGoi: 0, leadLienLac: 0, tongGhi: 0, daLienLac: 0, khongNgheMay: 0, henGoiLai: 0, tuChoi: 0, daDatLich: 0, lichDat: 0, khachDen: 0, thucThu: 0, nhapTay: 0, ghiChu: 0, tuVan: 0, khachCs: 0 };
  for (const d of ds) for (const k of COT_SO) t[k] += d[k];
  return t;
}

/** Sắp xếp: nhiều ghi kết quả nhất trước; người chưa ghi gì xuống cuối (để quản lý thấy ngay ai chưa làm). */
export function sapGoiNgay(ds: DongGoiNgay[]): DongGoiNgay[] {
  return [...ds].sort((a, b) => (b.khachCs - a.khachCs) || (b.tongGhi - a.tongGhi) || (b.lichDat - a.lichDat) || (b.thucThu - a.thucThu));
}

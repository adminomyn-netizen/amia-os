/** Gộp hoa hồng bán (theo ngày thu tiền) và phí trị liệu (theo ngày làm) của một người thành từng ngày.
 *  Không tự tính mức: tỉ lệ từng dòng và hệ số trần lấy từ bảng tính tháng, nên cộng các ngày ra đúng số tháng (lệch vài đồng do làm tròn). */

export type TyLeDong = { tl: number; nhan: string; ngayHd: string; nguoi: { nv: string; tl: number }[] };
export type DongThuNgay = { ngay: string; dong_id: string; ma_hd: string; khach: string | null; ten: string; tt: number };
export type CaNgay = { ngay: string; dongId: string; maHd: string; khach: string; ten: string; soDv: number; nv: string; doiTuong: "bac_si" | "tri_lieu"; tien: number; chuaGia?: boolean };

export type ViecBan = { dongId: string; maHd: string; khach: string; ten: string; nhan: string; thu: number; tl: number; hh: number };
export type ViecCa = { dongId: string; maHd: string; khach: string; ten: string; soDv: number; phi: number; chuaGia: boolean };
export type NgayHoaHong = { ngay: string; hhBan: number; phi: number; tong: number; luyKe: number; ban: ViecBan[]; ca: ViecCa[] };

export function gopTheoNgay(x: {
  nv: string;
  /** người thuộc nhóm được hưởng hoa hồng bán */
  duocHhBan: boolean;
  /** mốc phần mềm nằm TRONG tháng (BangThang.mocPhanMem): hoá đơn / ca trước ngày này đã tính tay, không tính tiền.
   *  null = tháng không có mốc: hoá đơn tháng trước khách trả trong tháng này vẫn tính, như bảng tháng. */
  tuTra: string | null;
  thu: DongThuNgay[];
  tyLe: Record<string, TyLeDong>;
  ca: CaNgay[];
  heSo: { bac_si: number; tri_lieu: number };
}): { ngay: NgayHoaHong[]; hhBan: number; phi: number; tong: number } {
  const ngay = new Map<string, NgayHoaHong>();
  const lay = (k: string) => {
    let r = ngay.get(k);
    if (!r) { r = { ngay: k, hhBan: 0, phi: 0, tong: 0, luyKe: 0, ban: [], ca: [] }; ngay.set(k, r); }
    return r;
  };
  if (x.duocHhBan) for (const t of x.thu) {
    const d = x.tyLe[t.dong_id];
    if (!d || (x.tuTra && d.ngayHd < x.tuTra)) continue;
    const phan = d.nguoi.filter((p) => p.nv === x.nv).reduce((s, p) => s + p.tl, 0);
    if (!phan) continue;
    const thu = Number(t.tt) * phan / 100, hh = thu * d.tl, r = lay(t.ngay);
    r.hhBan += hh;
    r.ban.push({ dongId: t.dong_id, maHd: t.ma_hd, khach: t.khach ?? "Khách lẻ", ten: t.ten, nhan: d.nhan, thu, tl: d.tl, hh });
  }
  for (const c of x.ca) {
    if (c.nv !== x.nv || (x.tuTra && c.ngay < x.tuTra)) continue;
    const phi = c.chuaGia ? 0 : c.tien * x.heSo[c.doiTuong], r = lay(c.ngay);
    r.phi += phi;
    r.ca.push({ dongId: c.dongId, maHd: c.maHd, khach: c.khach, ten: c.ten, soDv: c.soDv, phi, chuaGia: !!c.chuaGia });
  }
  const ds = [...ngay.values()].sort((a, b) => (a.ngay < b.ngay ? -1 : 1));
  let hhBan = 0, phi = 0;
  for (const r of ds) { hhBan += r.hhBan; phi += r.phi; r.tong = r.hhBan + r.phi; r.luyKe = hhBan + phi; }
  return { ngay: ds.reverse(), hhBan, phi, tong: hhBan + phi };
}

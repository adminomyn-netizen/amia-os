import type { sb } from "@/lib/db";
import { MOC_HH_PHAN_MEM, NHOM_HH_BAN, nguoiChot } from "@/lib/cs-hoa-hong";
import { docHet, ngayXuat, type BangXuat } from "@/lib/xuat-excel";

/** Chia doanh số bán theo từng người (chị Dung kế toán 3/12/2026): dịch vụ gì, ngày nào, ai bán, chia cho ai, mỗi người bao nhiêu. */
export type NguoiDongBan = { nv: string; ten: string; vai: "ban" | "tu_van"; tl: number };
export type DongBan = { dongId: string; hoaDonId: string; maHd: string; ngay: string; khach: string; ten: string; loai: string; soLuong: number; doanhSo: number; thucThu: number; truTheHd: number; nguoi: NguoiDongBan[] };

export const LOAI_BAN: Record<string, string> = { goi_the: "Bán thẻ / liệu trình", dich_vu: "Dịch vụ lẻ", san_pham: "Sản phẩm" };
export const tenGon = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
/** Lọc "chưa ghi người bán". */
export const CHUA_GHI = "trong";

export async function layBanChia(db: ReturnType<typeof sb>, l: { tu: string; den: string; cn?: string }): Promise<DongBan[]> {
  const ds = await docHet((a, b) => db.rpc("bc_ban_chia", { p_tu: l.tu, p_den: l.den, p_cn: l.cn }).range(a, b));
  return ds.map((r) => ({
    dongId: r.dong_id, hoaDonId: r.hoa_don_id, maHd: r.ma_hd, ngay: r.ngay, khach: r.khach ?? "Khách lẻ", ten: r.ten, loai: r.loai, soLuong: Number(r.so_luong), doanhSo: Number(r.doanh_so), thucThu: Number(r.thuc_thu), truTheHd: Number(r.tru_the_hd),
    nguoi: ((r.nguoi as NguoiDongBan[] | null) ?? []).map((p) => ({ nv: p.nv, ten: tenGon(p.ten), vai: p.vai, tl: Number(p.tl) })),
  }));
}

export type PhanChia = NguoiDongBan & { doanhSo: number; thucThu: number; huongHh: boolean };
/** Phần của từng người trên một dòng. `huongHh`: người được tính hoa hồng bán theo chính sách (có tư vấn thì tư vấn, không thì người bán). */
export function phanChia(d: DongBan): PhanChia[] {
  const chot = new Set(nguoiChot(d.nguoi.map((p) => ({ nv: p.nv, vai: p.vai, tl: p.tl }))).map((p) => `${p.vai}|${p.nv}`));
  return d.nguoi.map((p) => ({ ...p, doanhSo: (d.doanhSo * p.tl) / 100, thucThu: (d.thucThu * p.tl) / 100, huongHh: chot.has(`${p.vai}|${p.nv}`) }));
}

export type TongNguoi = { id: string; ten: string; the: number; dvLe: number; sanPham: number; dsBan: number; ttBan: number; dsTuVan: number; ttHh: number; /** phần của ttHh thuộc hoá đơn lập từ ngày mốc (phần phần mềm trả) */ ttHhMoc: number };
export type CotSo = keyof Omit<TongNguoi, "id" | "ten">;

/** Ngày mốc áp dụng cho khoảng đang xem: chỉ khi khoảng nằm trong một tháng có mốc và bắt đầu trước mốc. */
export const mocTrongKy = (tu: string, den: string) => { const m = MOC_HH_PHAN_MEM[tu.slice(0, 7)]; return m && tu.slice(0, 7) === den.slice(0, 7) && tu < m && den >= m ? m : undefined; };
/** Chỉ nhóm tư vấn và trị liệu viên được trả hoa hồng bán (PL05 A), đúng như Bảng tính hoa hồng tháng. */
export const trongDienHhBan = (nhom: string | null | undefined) => !!nhom && NHOM_HH_BAN.includes(nhom);
export async function layNhomNv(db: ReturnType<typeof sb>) {
  const { data, error } = await db.from("nhan_vien").select("id, nhom_hh");
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((x) => [x.id, x.nhom_hh as string | null]));
}
const rong = (id: string, ten: string): TongNguoi => ({ id, ten, the: 0, dvLe: 0, sanPham: 0, dsBan: 0, ttBan: 0, dsTuVan: 0, ttHh: 0, ttHhMoc: 0 });
const congBan = (t: TongNguoi, loai: string, ds: number, tt: number) => {
  if (loai === "goi_the") t.the += ds; else if (loai === "san_pham") t.sanPham += ds; else t.dvLe += ds;
  t.dsBan += ds; t.ttBan += tt;
};
const tron = (t: TongNguoi): TongNguoi => ({ ...t, the: Math.round(t.the), dvLe: Math.round(t.dvLe), sanPham: Math.round(t.sanPham), dsBan: Math.round(t.dsBan), ttBan: Math.round(t.ttBan), dsTuVan: Math.round(t.dsTuVan), ttHh: Math.round(t.ttHh), ttHhMoc: Math.round(t.ttHhMoc) });

export function gomBanChia(ds: DongBan[], moc?: string) {
  const m = new Map<string, TongNguoi>();
  const chuaGhi = rong(CHUA_GHI, "Chưa ghi người bán");
  const truThe = new Map<string, number>();
  let tienDong = 0, thucThu = 0;
  for (const d of ds) {
    tienDong += d.doanhSo; thucThu += d.thucThu;
    if (d.truTheHd) truThe.set(d.hoaDonId, d.truTheHd);
    const phan = phanChia(d);
    // Phần chưa chia cho người bán (dòng không ghi, hoặc tỉ lệ cộng lại dưới 100%) gom vào một hàng riêng để tổng luôn khớp.
    const con = 100 - phan.filter((p) => p.vai === "ban").reduce((s, p) => s + p.tl, 0);
    if (con > 0.05) {
      congBan(chuaGhi, d.loai, (d.doanhSo * con) / 100, (d.thucThu * con) / 100);
      // Dòng chỉ ghi tư vấn: hoa hồng theo chính sách tính cho tư vấn (đã cộng ở dưới); không ghi ai cả thì nằm ở đây.
      if (!phan.length) { chuaGhi.ttHh += d.thucThu; if (moc && d.ngay >= moc) chuaGhi.ttHhMoc += d.thucThu; }
    }
    for (const p of phan) {
      const t = m.get(p.nv) ?? rong(p.nv, p.ten);
      if (p.vai === "ban") congBan(t, d.loai, p.doanhSo, p.thucThu); else t.dsTuVan += p.doanhSo;
      if (p.huongHh) { t.ttHh += p.thucThu; if (moc && d.ngay >= moc) t.ttHhMoc += p.thucThu; }
      m.set(p.nv, t);
    }
  }
  const tru = [...truThe.values()].reduce((s, x) => s + x, 0);
  return {
    nguoi: [...m.values()].map(tron).sort((a, b) => b.dsBan - a.dsBan || b.ttHh - a.ttHh || a.ten.localeCompare(b.ten, "vi")),
    chuaGhi: tron(chuaGhi),
    tienDong: Math.round(tienDong), truThe: Math.round(tru), doanhSo: Math.round(tienDong - tru), thucThu: Math.round(thucThu),
  };
}

const boDau = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
export const khopChu = (q: string | undefined, ...chuoi: string[]) => !q || boDau(chuoi.join(" ")).includes(boDau(q.trim()));

export function locBan(ds: DongBan[], l: { nv?: string; q?: string }) {
  return ds.filter((d) => (!l.nv || (l.nv === CHUA_GHI ? !d.nguoi.some((p) => p.vai === "ban") : d.nguoi.some((p) => p.nv === l.nv))) && khopChu(l.q, d.khach, d.ten, d.maHd));
}

export const moTaChia = (d: DongBan, vai: "ban" | "tu_van") => phanChia(d).filter((p) => p.vai === vai).map((p) => `${p.ten} ${p.tl.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%: ${Math.round(p.doanhSo).toLocaleString("vi-VN")}`);

/** Các trang Excel: tổng theo người, chia theo người (một dòng cho mỗi người trên mỗi dòng bán), và từng dòng bán. */
export function bangBanChia(ds: DongBan[], l: { nv?: string; q?: string }, o: { moc?: string; nhom?: Map<string, string | null> } = {}): BangXuat[] {
  const g = gomBanChia(ds, o.moc), loc = locBan(ds, l);
  const dien = (id: string) => (!o.nhom || id === CHUA_GHI ? "" : trongDienHhBan(o.nhom.get(id)) ? "Trong diện" : "Ngoài diện");
  const nvLoc = l.nv && l.nv !== CHUA_GHI ? l.nv : undefined;
  const tong = [...g.nguoi, g.chuaGhi];
  const cong = (k: CotSo) => tong.reduce((s, r) => s + r[k], 0);
  const ngayMoc = o.moc ? `${o.moc.slice(8)}/${o.moc.slice(5, 7)}` : "";
  return [
    { ten: "Tổng theo người", dong: [...tong.map((r) => ({ ...r, dien: dien(r.id) })), { ten: "CỘNG", dien: "", the: cong("the"), dvLe: cong("dvLe"), sanPham: cong("sanPham"), dsBan: cong("dsBan"), ttBan: cong("ttBan"), dsTuVan: cong("dsTuVan"), ttHh: cong("ttHh"), ttHhMoc: cong("ttHhMoc") }], cot: [
      { nhan: "Nhân viên", khoa: "ten", rong: 34 }, ...(o.nhom ? [{ nhan: "Diện hoa hồng bán", khoa: "dien", rong: 20 }] : []), { nhan: "Bán thẻ / liệu trình", khoa: "the", tien: true }, { nhan: "Dịch vụ lẻ", khoa: "dvLe", tien: true }, { nhan: "Sản phẩm", khoa: "sanPham", tien: true },
      { nhan: "Doanh số bán được chia", khoa: "dsBan", tien: true, rong: 24 }, { nhan: "Thực thu phần bán", khoa: "ttBan", tien: true, rong: 20 }, { nhan: "Doanh số tư vấn", khoa: "dsTuVan", tien: true }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, rong: 24 }, ...(o.moc ? [{ nhan: `Trong đó hoá đơn lập từ ${ngayMoc} (phần mềm trả)`, khoa: "ttHhMoc", tien: true, rong: 44 }] : [])] },
    { ten: "Chia theo người", dong: loc.flatMap((d) => {
      const phan = phanChia(d);
      const dong = (p: PhanChia | null) => ({
        ngay: ngayXuat(d.ngay), maHd: d.maHd, khach: d.khach, ten: d.ten, loai: LOAI_BAN[d.loai] ?? d.loai, caDong: Math.round(d.doanhSo), ttDong: Math.round(d.thucThu),
        nv: p?.ten ?? "Chưa ghi người bán", vai: p ? (p.vai === "ban" ? "Bán" : "Tư vấn") : "", tl: p?.tl ?? 0, ds: Math.round(p?.doanhSo ?? 0), tt: Math.round(p?.thucThu ?? 0), hh: p?.huongHh ? "Có" : "",
        cung: p ? phan.filter((x) => x.vai === p.vai && x.nv !== p.nv).map((x) => `${x.ten} ${x.tl}%`).join(", ") : "",
      });
      const ra = phan.filter((p) => !nvLoc || p.nv === nvLoc).map(dong);
      // Phần bán chưa ghi cho ai vẫn có một dòng riêng, để cộng cột "Doanh số được chia" của vai Bán ra đúng tiền hàng.
      const con = 100 - phan.filter((p) => p.vai === "ban").reduce((s, p) => s + p.tl, 0);
      if (!nvLoc && con > 0.05) ra.push({ ...dong(null), vai: "Bán", tl: Math.round(con * 100) / 100, ds: Math.round((d.doanhSo * con) / 100), tt: Math.round((d.thucThu * con) / 100), hh: phan.length ? "" : "Chưa ai" });
      return ra;
    }), cot: [
      { nhan: "Ngày hoá đơn", khoa: "ngay", rong: 13 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ / thẻ / sản phẩm", khoa: "ten", rong: 46 }, { nhan: "Loại", khoa: "loai", rong: 20 },
      { nhan: "Doanh số cả dòng", khoa: "caDong", tien: true }, { nhan: "Thực thu cả dòng", khoa: "ttDong", tien: true }, { nhan: "Nhân viên", khoa: "nv", rong: 28 }, { nhan: "Vai", khoa: "vai", rong: 9 }, { nhan: "Tỉ lệ %", khoa: "tl", tp: true },
      { nhan: "Doanh số được chia", khoa: "ds", tien: true }, { nhan: "Thực thu được chia", khoa: "tt", tien: true }, { nhan: "Tính hoa hồng", khoa: "hh", rong: 14 }, { nhan: "Chia cùng", khoa: "cung", rong: 40 }] },
    { ten: "Từng dòng bán", dong: loc.map((d) => ({ ngay: ngayXuat(d.ngay), maHd: d.maHd, khach: d.khach, ten: d.ten, loai: LOAI_BAN[d.loai] ?? d.loai, caDong: Math.round(d.doanhSo), ttDong: Math.round(d.thucThu), ban: moTaChia(d, "ban").join("; "), tv: moTaChia(d, "tu_van").join("; "), tru: d.truTheHd })), cot: [
      { nhan: "Ngày hoá đơn", khoa: "ngay", rong: 13 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ / thẻ / sản phẩm", khoa: "ten", rong: 46 }, { nhan: "Loại", khoa: "loai", rong: 20 },
      { nhan: "Doanh số cả dòng", khoa: "caDong", tien: true }, { nhan: "Thực thu trong kỳ", khoa: "ttDong", tien: true }, { nhan: "Chia doanh số bán", khoa: "ban", rong: 60 }, { nhan: "Tư vấn", khoa: "tv", rong: 50 }, { nhan: "Hoá đơn trả bằng thẻ/cọc", khoa: "tru", tien: true, rong: 24 }] },
  ];
}

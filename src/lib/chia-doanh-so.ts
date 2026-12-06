import type { sb } from "@/lib/db";
import { NHOM_HH_BAN, nguoiChot } from "@/lib/cs-hoa-hong";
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

export type TongNguoi = { id: string; ten: string; the: number; dvLe: number; sanPham: number; dsBan: number; ttBan: number; dsTuVan: number; ttHh: number };
export type CotSo = keyof Omit<TongNguoi, "id" | "ten">;

/** Chỉ nhóm trong NHOM_HH_BAN (tư vấn, trị liệu viên, bác sĩ) được trả hoa hồng bán, đúng như Bảng tính hoa hồng tháng. */
export const trongDienHhBan = (nhom: string | null | undefined) => !!nhom && NHOM_HH_BAN.includes(nhom);
export async function layNhomNv(db: ReturnType<typeof sb>) {
  const { data, error } = await db.from("nhan_vien").select("id, nhom_hh");
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((x) => [x.id, x.nhom_hh as string | null]));
}
const rong = (id: string, ten: string): TongNguoi => ({ id, ten, the: 0, dvLe: 0, sanPham: 0, dsBan: 0, ttBan: 0, dsTuVan: 0, ttHh: 0 });
const congBan = (t: TongNguoi, loai: string, ds: number, tt: number) => {
  if (loai === "goi_the") t.the += ds; else if (loai === "san_pham") t.sanPham += ds; else t.dvLe += ds;
  t.dsBan += ds; t.ttBan += tt;
};
const tron = (t: TongNguoi): TongNguoi => ({ ...t, the: Math.round(t.the), dvLe: Math.round(t.dvLe), sanPham: Math.round(t.sanPham), dsBan: Math.round(t.dsBan), ttBan: Math.round(t.ttBan), dsTuVan: Math.round(t.dsTuVan), ttHh: Math.round(t.ttHh) });

export function gomBanChia(ds: DongBan[]) {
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
      if (!phan.length) chuaGhi.ttHh += d.thucThu;
    }
    for (const p of phan) {
      const t = m.get(p.nv) ?? rong(p.nv, p.ten);
      if (p.vai === "ban") congBan(t, d.loai, p.doanhSo, p.thucThu); else t.dsTuVan += p.doanhSo;
      if (p.huongHh) t.ttHh += p.thucThu;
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

/** Làm tròn tiền từng dòng theo kiểu cộng dồn trong từng hoá đơn: cộng các dòng của một hoá đơn luôn đúng số của hoá đơn. */
function tronDong(ds: DongBan[]) {
  const don = new Map<string, { ds: number; tt: number; rds: number; rtt: number }>();
  return new Map(ds.map((d) => {
    const c = don.get(d.hoaDonId) ?? { ds: 0, tt: 0, rds: 0, rtt: 0 };
    c.ds += d.doanhSo; c.tt += d.thucThu;
    const ra = { ds: Math.round(c.ds) - c.rds, tt: Math.round(c.tt) - c.rtt };
    c.rds += ra.ds; c.rtt += ra.tt; don.set(d.hoaDonId, c);
    return [d.dongId, ra];
  }));
}
/** Chia một số tiền nguyên theo tỉ lệ ra các phần nguyên cộng đúng bằng nhau; đồng lẻ ưu tiên người đang bị hụt nhiều nhất (`no`). */
function chiaNguyen(tien: number, phan: { nv: string; tl: number }[], no: Map<string, number>) {
  const tl = phan.reduce((s, p) => s + p.tl, 0), du = Math.abs(tl - 100) <= 0.05;
  const dich = du ? tien : Math.round((tien * tl) / 100);
  const dung = phan.map((p) => (du ? (tien * p.tl) / tl : (tien * p.tl) / 100));
  const ra = dung.map((x) => Math.floor(x + 1e-6));
  const uuTien = dung.map((x, i) => ({ i, thieu: x - ra[i] + (no.get(phan[i].nv) ?? 0) })).sort((a, b) => b.thieu - a.thieu || a.i - b.i);
  for (let k = 0, con = dich - ra.reduce((s, x) => s + x, 0); k < con; k++) ra[uuTien[k % uuTien.length].i] += 1;
  phan.forEach((p, i) => no.set(p.nv, (no.get(p.nv) ?? 0) + dung[i] - ra[i]));
  return ra;
}

export type DongNguoi = { nv: string | null; ten: string; vai: "ban" | "tu_van"; tl: number; dsBan: number | ""; ttBan: number | ""; dsTv: number | ""; ttHh: number | ""; tinh: "Có" | "Chưa ai" | "" };
/** Từng dòng bán tách theo người, số nguyên. Cột bán (kể cả hàng "Chưa ghi người bán") cộng đúng tiền dòng; tư vấn là ghi nhận riêng, nằm ở cột riêng. */
export function chiaTungNguoi(ds: DongBan[]) {
  const tron = tronDong(ds), no = { ds: new Map<string, number>(), tt: new Map<string, number>(), tv: new Map<string, number>(), hh: new Map<string, number>() };
  return new Map(ds.map((d) => {
    const t = tron.get(d.dongId)!, phan = phanChia(d), ban = phan.filter((p) => p.vai === "ban"), tv = phan.filter((p) => p.vai === "tu_van");
    const con = 100 - ban.reduce((s, p) => s + p.tl, 0);
    const hangBan = [...ban.map((p) => ({ nv: p.nv, ten: p.ten, tl: p.tl, that: true })), ...(con > 0.05 ? [{ nv: CHUA_GHI, ten: "Chưa ghi người bán", tl: Math.round(con * 100) / 100, that: false }] : [])];
    const dsB = chiaNguyen(t.ds, hangBan, no.ds), ttB = chiaNguyen(t.tt, hangBan, no.tt), dsT = chiaNguyen(t.ds, tv, no.tv), ttT = chiaNguyen(t.tt, tv, no.hh);
    const dongBan: DongNguoi[] = hangBan.map((p, i) => {
      const chuaAi = !phan.length, chot = p.that && !tv.length;
      return { nv: p.that ? p.nv : null, ten: p.ten, vai: "ban", tl: p.tl, dsBan: dsB[i], ttBan: ttB[i], dsTv: "", ttHh: chot || chuaAi ? ttB[i] : "", tinh: chot ? "Có" : chuaAi ? "Chưa ai" : "" };
    });
    const dongTv: DongNguoi[] = tv.map((p, i) => ({ nv: p.nv, ten: p.ten, vai: "tu_van", tl: p.tl, dsBan: "", ttBan: "", dsTv: dsT[i], ttHh: ttT[i], tinh: "Có" }));
    const that = dongBan.filter((x) => x.nv), thieu = dongBan.filter((x) => !x.nv);
    return [d.dongId, { ...t, nguoi: [...that, ...dongTv, ...thieu] }];
  }));
}

const moTaChia = (nguoi: DongNguoi[], vai: "ban" | "tu_van") => nguoi.filter((p) => p.nv && p.vai === vai).map((p) => `${p.ten} ${p.tl.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}%: ${Number(vai === "ban" ? p.dsBan : p.dsTv).toLocaleString("vi-VN")}`).join("; ");

/** Các trang Excel: tổng theo người, chia theo người (một dòng cho mỗi người trên mỗi dòng bán), và từng dòng bán. */
export function bangBanChia(ds: DongBan[], l: { nv?: string; q?: string }, o: { nhom?: Map<string, string | null> } = {}): BangXuat[] {
  const g = gomBanChia(ds), loc = locBan(ds, l), chia = chiaTungNguoi(ds);
  const dien = (id: string) => (!o.nhom || id === CHUA_GHI ? "" : trongDienHhBan(o.nhom.get(id)) ? "Trong diện" : "Ngoài diện");
  const nvLoc = l.nv && l.nv !== CHUA_GHI ? l.nv : undefined;
  const tong = [...g.nguoi, g.chuaGhi];
  const cong = (k: CotSo) => tong.reduce((s, r) => s + r[k], 0);
  return [
    { ten: "Tổng theo người", dong: [...tong.map((r) => ({ ...r, dien: dien(r.id) })), { ten: "CỘNG", dien: "", the: cong("the"), dvLe: cong("dvLe"), sanPham: cong("sanPham"), dsBan: cong("dsBan"), ttBan: cong("ttBan"), dsTuVan: cong("dsTuVan"), ttHh: cong("ttHh") }], cot: [
      { nhan: "Nhân viên", khoa: "ten", rong: 34 }, ...(o.nhom ? [{ nhan: "Diện hoa hồng bán", khoa: "dien", rong: 20 }] : []), { nhan: "Bán thẻ / liệu trình", khoa: "the", tien: true }, { nhan: "Dịch vụ lẻ", khoa: "dvLe", tien: true }, { nhan: "Sản phẩm", khoa: "sanPham", tien: true },
      { nhan: "Doanh số bán được chia", khoa: "dsBan", tien: true, rong: 24 }, { nhan: "Thực thu phần bán", khoa: "ttBan", tien: true, rong: 20 }, { nhan: "Doanh số tư vấn", khoa: "dsTuVan", tien: true }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, rong: 24 }] },
    { ten: "Chia theo người", dong: loc.flatMap((d) => {
      const c = chia.get(d.dongId)!;
      return c.nguoi.filter((p) => !nvLoc || p.nv === nvLoc).map((p) => ({
        ngay: ngayXuat(d.ngay), maHd: d.maHd, khach: d.khach, ten: d.ten, loai: LOAI_BAN[d.loai] ?? d.loai, caDong: c.ds, ttDong: c.tt,
        nv: p.ten, vai: p.vai === "ban" ? "Bán" : "Tư vấn", tl: p.tl, dsBan: p.dsBan, ttBan: p.ttBan, dsTv: p.dsTv, ttHh: p.ttHh, tinh: p.tinh,
        cung: p.nv ? c.nguoi.filter((x) => x.nv && x.vai === p.vai && x.nv !== p.nv).map((x) => `${x.ten} ${x.tl}%`).join(", ") : "",
      }));
    }), cot: [
      { nhan: "Ngày hoá đơn", khoa: "ngay", rong: 13 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ / thẻ / sản phẩm", khoa: "ten", rong: 46 }, { nhan: "Loại", khoa: "loai", rong: 20 },
      { nhan: "Doanh số cả dòng (không cộng)", khoa: "caDong", tien: true, rong: 30 }, { nhan: "Thực thu cả dòng (không cộng)", khoa: "ttDong", tien: true, rong: 30 }, { nhan: "Nhân viên", khoa: "nv", rong: 28 }, { nhan: "Vai", khoa: "vai", rong: 9 }, { nhan: "Tỉ lệ %", khoa: "tl", tp: true },
      { nhan: "Doanh số bán được chia", khoa: "dsBan", tien: true, boTrong: true, rong: 24 }, { nhan: "Thực thu phần bán", khoa: "ttBan", tien: true, boTrong: true, rong: 20 }, { nhan: "Doanh số tư vấn", khoa: "dsTv", tien: true, boTrong: true }, { nhan: "Thực thu tính hoa hồng", khoa: "ttHh", tien: true, boTrong: true, rong: 24 },
      { nhan: "Tính hoa hồng", khoa: "tinh", rong: 14 }, { nhan: "Chia cùng", khoa: "cung", rong: 40 }] },
    { ten: "Từng dòng bán", dong: loc.map((d) => ({ ngay: ngayXuat(d.ngay), maHd: d.maHd, khach: d.khach, ten: d.ten, loai: LOAI_BAN[d.loai] ?? d.loai, caDong: chia.get(d.dongId)!.ds, ttDong: chia.get(d.dongId)!.tt, ban: moTaChia(chia.get(d.dongId)!.nguoi, "ban"), tv: moTaChia(chia.get(d.dongId)!.nguoi, "tu_van"), tru: d.truTheHd })), cot: [
      { nhan: "Ngày hoá đơn", khoa: "ngay", rong: 13 }, { nhan: "Mã hoá đơn", khoa: "maHd", rong: 14 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ / thẻ / sản phẩm", khoa: "ten", rong: 46 }, { nhan: "Loại", khoa: "loai", rong: 20 },
      { nhan: "Doanh số cả dòng", khoa: "caDong", tien: true }, { nhan: "Thực thu trong kỳ", khoa: "ttDong", tien: true }, { nhan: "Chia doanh số bán", khoa: "ban", rong: 60 }, { nhan: "Tư vấn", khoa: "tv", rong: 50 }, { nhan: "Hoá đơn trả bằng thẻ/cọc", khoa: "tru", tien: true, rong: 24 }] },
  ];
}

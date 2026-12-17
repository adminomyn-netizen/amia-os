import type { sb } from "@/lib/db";
import { soVN, tienVN } from "@/lib/dinh-dang";

/** Công nợ theo gói và sổ tiền cọc theo mẫu kế toán (RPC cong_no_chi_tiet, cong_no_tong_hop, migration 0390). Dùng chung cho màn hình và xuất Excel. */
export type TheCongNo = {
  the_id: string; ma: string | null; ngay_cap: string; ten: string | null; hoa_don_id: string | null; hoa_don_ma: string | null;
  tach: boolean; so_the: number | null; c: number | null; d: number | null; xoa: number | null; e: number | null;
  f: number; g: number | null; h: number; i: number | null; j: number; k: number | null;
  e_dong: number | null; canh: "tu_buoi" | "qua_tien" | "lam_het" | null; buoi_canh: number | null;
};
export type DongCocTho = { ngay: string; kieu: "dat" | "tru" | "dieu_chinh"; loai: string; so_tien: number; ma_the: string | null; hoa_don_ma: string | null; ghi_chu: string | null };
export type ChiTietCongNo = {
  khach: { id: string; ma: string | null; ho_ten: string } | null; den: string;
  the: TheCongNo[]; con_no: number; no_khac: number;
  coc: { dau_ky: number; dong: DongCocTho[]; thu_hoi_du: number };
};
type SoTongHop = { c: number; d: number; xoa: number; e: number; i: number; k: number; no_khac: number; con_no: number; coc_dau: number; coc_dat: number; coc_tru: number; coc_dc: number; coc_con: number };
export type DongTongHop = SoTongHop & { khach_id: string; ma: string | null; ho_ten: string; khong_tach: number; canh: number };
export type TongHopCongNo = { den: string; so_khach: number; tong: SoTongHop; dong: DongTongHop[] };

export type LocCongNo = { cn?: string | null; tu?: string; den?: string };
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
export const docNgay = (v?: string | null) => (v && NGAY.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);
export const laUuid = (v?: string | null): v is string => !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export async function docChiTietCongNo(db: ReturnType<typeof sb>, khach: string, o: LocCongNo): Promise<ChiTietCongNo> {
  const { data, error } = await db.rpc("cong_no_chi_tiet", { p_khach: khach, p_cn: o.cn || undefined, p_tu: o.tu, p_den: o.den });
  if (error) throw new Error(`Không đọc được công nợ của khách: ${error.message}`);
  return data as unknown as ChiTietCongNo;
}

/** Chị Dung 17/12: tách Đã thu của từng hoá đơn thành tiền thật (TM/CK/quẹt) và tiền trừ thẻ (cọc / thẻ tiền).
 *  Cộng dòng thu, trừ dòng hoàn (kể cả dòng đảo), tính đến ngày `den`. */
export type GiaoDichThu = { ngay: string; hoan: boolean; pt: string; so: number; the?: { ma: string; coc: boolean } };
export type ThuHoaDon = { tien: number; the: { ma: string; coc: boolean; so: number }[]; gd: GiaoDichThu[] };
export async function docThuTheoHoaDon(db: ReturnType<typeof sb>, hd: string[], den?: string): Promise<Map<string, ThuHoaDon>> {
  const kq = new Map<string, ThuHoaDon>();
  const ids = [...new Set(hd.filter(Boolean))];
  if (!ids.length) return kq;
  let q = db.from("thanh_toan").select("hoa_don_id, ngay, loai, phuong_thuc, so_tien, the_id").in("hoa_don_id", ids);
  if (den) q = q.lte("ngay", den);
  const { data: tt } = await q;
  const theIds = [...new Set((tt ?? []).map((r) => r.the_id).filter((v): v is string => !!v))];
  const { data: dsThe } = theIds.length ? await db.from("the_khach").select("id, ma, goi_id").in("id", theIds) : { data: [] as { id: string; ma: string | null; goi_id: string | null }[] };
  const goiIds = [...new Set((dsThe ?? []).map((t) => t.goi_id).filter((v): v is string => !!v))];
  const { data: dsGoi } = goiIds.length ? await db.from("goi_the").select("id, la_coc").in("id", goiIds) : { data: [] as { id: string; la_coc: boolean | null }[] };
  const coc = new Set((dsGoi ?? []).filter((g) => g.la_coc).map((g) => g.id));
  const the = new Map((dsThe ?? []).map((t) => [t.id, { ma: t.ma ?? "thẻ", coc: !!t.goi_id && coc.has(t.goi_id) }]));
  for (const r of tt ?? []) {
    if (!r.hoa_don_id) continue;
    const dau = r.loai === "hoan" ? -1 : 1, so = dau * Number(r.so_tien ?? 0);
    const o = kq.get(r.hoa_don_id) ?? { tien: 0, the: [], gd: [] };
    const tg = r.the_id ? the.get(r.the_id) ?? { ma: "thẻ", coc: false } : undefined;
    if (Math.abs(so) >= 1) o.gd.push({ ngay: String(r.ngay ?? "").slice(0, 10), hoan: r.loai === "hoan", pt: r.phuong_thuc ?? "", so, the: tg });
    if (r.the_id) {
      const t = tg!;
      const c = o.the.find((x) => x.ma === t.ma);
      if (c) c.so += so; else o.the.push({ ...t, so });
    } else o.tien += so;
    kq.set(r.hoa_don_id, o);
  }
  for (const o of kq.values()) { o.the = o.the.filter((x) => Math.abs(x.so) >= 1); o.gd.sort((a, b) => a.ngay.localeCompare(b.ngay)); }
  return kq;
}
const TEN_PT: Record<string, string> = { tien_mat: "Tiền mặt", chuyen_khoan: "Chuyển khoản", quet_the: "Quẹt thẻ", the_tien: "Thẻ tiền" };
/** Từng lần thu của hoá đơn (chị Dung 17/12 14:15): "13/12/2026 · Trừ cọc M24156 · 2.000.000". */
export function chuGiaoDich(g: GiaoDichThu): string {
  const [y, m, d] = g.ngay.split("-");
  const cach = g.the ? `${g.the.coc ? "Trừ cọc" : "Trừ thẻ tiền"} ${g.the.ma}` : TEN_PT[g.pt] ?? (g.pt || "Thu");
  return `${d && m ? `${d}/${m}/${y}` : g.ngay} · ${g.hoan ? "Hoàn " + cach.charAt(0).toLowerCase() + cach.slice(1) : cach} · ${Math.round(g.so).toLocaleString("vi-VN")}`;
}
/** Tuổi nợ = số ngày từ ngày mua gói (ngày hoá đơn) đến ngày xem báo cáo. */
export function tuoiNo(tuNgay: string | null | undefined, den: string): number | null {
  if (!tuNgay) return null;
  const a = Date.parse(tuNgay.slice(0, 10)), b = Date.parse(den.slice(0, 10));
  return Number.isNaN(a) || Number.isNaN(b) ? null : Math.max(0, Math.round((b - a) / 86400000));
}
/** Cùng nhóm với ô "Công nợ theo tuổi nợ" ở Tổng quan. */
export function nhomTuoiNo(n: number): string {
  return n <= 30 ? "0-30 ngày" : n <= 90 ? "31-90 ngày" : "Trên 90 ngày";
}
/** Chữ diễn giải: "HĐ thu: 1.000.000 tiền + 2.000.000 trừ cọc M24156". Rỗng nếu hoá đơn không trừ thẻ nào. */
export function chuThuHoaDon(o?: ThuHoaDon): string {
  if (!o || !o.the.length) return "";
  const vn = (v: number) => Math.round(v).toLocaleString("vi-VN");
  const phan = [...(Math.abs(o.tien) >= 1 ? [`${vn(o.tien)} tiền TM/CK`] : []), ...o.the.map((t) => `${vn(t.so)} trừ ${t.coc ? "cọc" : "thẻ tiền"} ${t.ma}`)];
  return `Hoá đơn thu: ${phan.join(" + ")}`;
}

export async function docTongHopCongNo(db: ReturnType<typeof sb>, o: LocCongNo): Promise<TongHopCongNo> {
  const { data, error } = await db.rpc("cong_no_tong_hop", { p_cn: o.cn || undefined, p_tu: o.tu, p_den: o.den });
  if (error) throw new Error(`Không đọc được tổng hợp công nợ: ${error.message}`);
  return data as unknown as TongHopCongNo;
}

export type DongCanhBao = { khach_ma: string | null; ho_ten: string; chi_nhanh: string | null; tu_salonhero: boolean; the: TheCongNo };

export async function docCanhBaoCongNo(db: ReturnType<typeof sb>, cn?: string | null): Promise<DongCanhBao[]> {
  const { data, error } = await db.rpc("cong_no_canh_bao", { p_cn: cn || undefined });
  if (error) throw new Error(`Không đọc được danh sách cảnh báo công nợ: ${error.message}`);
  return data as unknown as DongCanhBao[];
}

/** Câu cảnh báo thu ngân cho một thẻ. */
export function chuCanhBao(t: TheCongNo): string {
  const no = tienVN(Math.round(t.e_dong ?? 0));
  if (t.canh === "tu_buoi") return (t.buoi_canh ?? 0) <= t.h ? `Đã làm quá tiền trả từ buổi thứ ${soVN(t.buoi_canh ?? 0)}, còn nợ ${no}` : `Từ buổi thứ ${soVN(t.buoi_canh ?? 0)} phải thu thêm, còn nợ ${no}`;
  if (t.canh === "qua_tien") {
    // qua_tien = làm thêm 1 buổi nữa là vượt tiền đã trả của dòng hoá đơn; chỉ nói "đã làm quá" khi tiền đã dùng của thẻ thật sự vượt tiền đã trả.
    if (t.h <= 0) return `Chưa làm buổi nào; buổi đầu tiên phải thu thêm, còn nợ ${no}`;
    return (t.i ?? 0) > (t.d ?? 0) + 1000 ? `Đã làm quá tiền trả, còn nợ ${no}` : `Buổi tiếp theo phải thu thêm, còn nợ ${no}`;
  }
  if (t.canh === "lam_het") return `Đã làm hết buổi, còn nợ ${no}`;
  return "";
}

export type DongCoc = { ngay: string; dienGiai: string; dat: number; tru: number; dc: number };

export function dongCoc(x: DongCocTho): DongCoc {
  const hd = x.hoa_don_ma ? ` · ${x.hoa_don_ma}` : "";
  const ten = x.kieu === "tru" ? (x.so_tien < 0 ? "Hoàn lại tiền đã trừ cọc" : "Trừ cọc") : x.kieu === "dieu_chinh" ? "Điều chỉnh" : x.so_tien < 0 ? "Huỷ / sửa hoá đơn đặt cọc" : "Đặt cọc";
  return { ngay: x.ngay, dienGiai: `${ten}${hd}${x.ma_the ? ` · thẻ ${x.ma_the}` : ""}`, dat: x.kieu === "dat" ? x.so_tien : 0, tru: x.kieu === "tru" ? x.so_tien : 0, dc: x.kieu === "dieu_chinh" ? x.so_tien : 0 };
}

export function tongCoc(c: ChiTietCongNo["coc"]) {
  const dong = c.dong.map(dongCoc);
  const dat = dong.reduce((s, x) => s + x.dat, 0), tru = dong.reduce((s, x) => s + x.tru, 0), dc = dong.reduce((s, x) => s + x.dc, 0);
  return { dong, dat, tru, dc, con: c.dau_ky + dat - tru + dc };
}

/** Nguồn gốc từng thẻ cọc còn số dư (chị Dung 17/12/2026): cọc ngày nào, trả bằng gì, hay thẻ 0đ không thu tiền. */
export type NguonCoc = { khach_id: string; ma_the: string; ngay_cap: string | null; con: number; hd_id: string | null; hd_ma: string | null; ngay_hd: string | null; da_thu: number | null; gia_coc: number; ghi_chu: string | null; tt: Record<string, number> | null };
const PT_NGAN: Record<string, string> = { chuyen_khoan: "CK", tien_mat: "TM", quet_the: "quẹt thẻ", the_tien: "trừ thẻ tiền" };
const soTien = (v: number) => Math.round(v).toLocaleString("vi-VN");
const ngayNgan = (d: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "?");

export async function docNguonCoc(db: ReturnType<typeof sb>, cn?: string | null): Promise<Map<string, NguonCoc[]>> {
  const { data, error } = await db.rpc("cong_no_coc_nguon", { p_cn: cn || undefined });
  if (error) throw new Error(`Không đọc được nguồn tiền cọc: ${error.message}`);
  const m = new Map<string, NguonCoc[]>();
  for (const r of (data ?? []) as unknown as NguonCoc[]) m.set(r.khach_id, [...(m.get(r.khach_id) ?? []), r]);
  return m;
}

/** Một dòng ngắn: "M15846: 31/01/2024 · CK 40.000.000 · SH-24011223 (cọc căng chỉ)". */
export function chuNguonCoc(n: NguonCoc): string {
  if (!n.hd_ma) return `${n.ma_the}: cấp ${ngayNgan(n.ngay_cap)} · không thấy hoá đơn gốc`;
  const tt = Object.entries(n.tt ?? {}).filter(([, s]) => Number(s) !== 0);
  const tien = !tt.length || Number(n.gia_coc) === 0 ? "thẻ 0đ, không thu tiền" : tt.map(([k, s]) => `${PT_NGAN[k] ?? k} ${soTien(Number(s))}`).join(" + ");
  const kem = tt.length && Number(n.da_thu ?? 0) > Number(n.gia_coc) ? ` (HĐ có cả món khác, cọc ${soTien(Number(n.gia_coc))})` : "";
  return `${n.ma_the}: ${ngayNgan(n.ngay_hd)} · ${tien}${kem} · ${n.hd_ma}${n.ghi_chu ? ` (${n.ghi_chu.slice(0, 80)})` : ""}`;
}

/** Chị Dung 17/12 16:25: báo cáo "Tổng hợp đặt cọc – công nợ – dư nợ net" (đổi tên 16:49) theo form file Excel chị gửi.
 *  Dư nợ net = Tổng nợ − Cọc còn lại (dương: khách còn nợ ròng; âm: công ty đang giữ tiền cọc của khách). */
export const PHAN_LOAI_NET = ["Chỉ có nợ", "Còn nợ ròng sau cấn cọc", "Cọc lớn hơn nợ", "Cọc cấn đủ nợ", "Chỉ có cọc (giữ tiền khách)"] as const;
export const duNoNet = (r: SoTongHop) => r.con_no - r.coc_con;
export function ketLuanNet(r: SoTongHop): (typeof PHAN_LOAI_NET)[number] {
  if (r.coc_con <= 0) return "Chỉ có nợ";
  if (r.con_no <= 0) return "Chỉ có cọc (giữ tiền khách)";
  const n = duNoNet(r);
  return n > 0 ? "Còn nợ ròng sau cấn cọc" : n < 0 ? "Cọc lớn hơn nợ" : "Cọc cấn đủ nợ";
}
/** Chỉ khách còn cọc hoặc còn nợ, xếp theo dư nợ net giảm dần (khách nợ ròng nhiều nhất lên đầu). */
export const dongNet = <T extends SoTongHop>(dong: T[]) => dong.filter((r) => r.coc_con > 0 || r.con_no > 0).sort((a, b) => duNoNet(b) - duNoNet(a));
export function tomTatNet(dong: SoTongHop[]) {
  const l = dongNet(dong);
  const nhom = PHAN_LOAI_NET.map((ten) => { const g = l.filter((r) => ketLuanNet(r) === ten); return { ten, so_khach: g.length, coc: g.reduce((s, r) => s + r.coc_con, 0), no: g.reduce((s, r) => s + r.con_no, 0), net: g.reduce((s, r) => s + duNoNet(r), 0) }; });
  return { coKhachCoc: l.filter((r) => r.coc_con > 0).length, coKhachNo: l.filter((r) => r.con_no > 0).length, soKhach: l.length,
    coc: l.reduce((s, r) => s + r.coc_con, 0), no: l.reduce((s, r) => s + r.con_no, 0), net: l.reduce((s, r) => s + duNoNet(r), 0), nhom };
}

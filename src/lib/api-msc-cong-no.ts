/**
 * Phần tính thuần (có test, không đụng CSDL) của cổng API CHỈ ĐỌC /api/msc/cong-no-khach cho MSC OS (việc chị Dung Kế toán giao, 29/12/2026).
 * Nợ khách đầu kỳ / cuối kỳ lấy ĐÚNG hàm của màn Tài chính › Công nợ khách › Tổng hợp (RPC cong_no_tong_hop qua docTongHopCongNo, cột "Tổng nợ" = con_no),
 * toàn bộ chi nhánh. Tăng / giảm là phần tách theo ngày của CHÍNH công thức con_no đó:
 *   con_no(khách, ngày D) = Σ hoá đơn hoàn thành của khách có ngay_hd ≤ D: tổng phải thu − (thu − hoàn có ngày ≤ D) − (xoá nợ có ngày ≤ D).
 * Trả mã khách + tên khách, KHÔNG SĐT, email, ghi chú, bệnh án.
 */

export const PHAM_VI_CONG_NO_KHACH = "msc.cong_no_khach";
export const SO_TOP = 10;

/** Một dòng khách từ cong_no_tong_hop (chỉ các trường cổng dùng). */
export type DongNoRpc = { khach_id: string; ma: string | null; ho_ten: string; con_no: number | string };
/** Hoá đơn hoàn thành, có khách, ngay_hd ≤ den (tpt = tổng phải thu). */
export type HoaDonNo = { id: string; khach_id: string; ngay_hd: string; tpt: number };
/** Một khoản làm giảm nợ của hoá đơn: thu (+), hoàn (−), xoá nợ (+), khôi phục nợ (−). */
export type GiaoDichNo = { hoa_don_id: string; ngay: string; so: number };

export type DongCongNo = {
  ma_kh: string | null; ten: string;
  dau_ky: number; tang: number; giam: number; cuoi_ky: number;
  no_tu_ngay: string | null; so_ngay: number | null;
  lech?: number;
};
export type TopCongNo = { ma_kh: string | null; ten: string; no: number; no_tu_ngay: string | null; so_ngay: number | null };
export type KetQuaCongNo = {
  tu: string; den: string; tao_luc: string;
  tong: { dau_ky: number; tang: number; giam: number; cuoi_ky: number; so_khach_no: number; lech?: number };
  top: TopCongNo[];
  dong: DongCongNo[];
  dinh_nghia: Record<string, string>;
};

export const DINH_NGHIA_CONG_NO = {
  dau_ky: "Nợ khách cuối ngày (tu − 1): cột \"Tổng nợ\" (còn phải thu gói + nợ ngoài thẻ) của AMIA › Tài chính › Công nợ khách › Tổng hợp (hàm cong_no_tong_hop), toàn bộ chi nhánh. Không trừ tiền cọc (khác \"Dư nợ net\").",
  cuoi_ky: "Nợ khách cuối ngày den, cùng hàm và cùng cột với dau_ky.",
  tang: "Nợ mới phát sinh trong [tu, den]: với mỗi hoá đơn hoàn thành có khách lập trong khoảng, tổng phải thu trừ mọi khoản đã thu (kể cả trừ thẻ tiền / cọc, trừ phiếu hoàn) và xoá nợ có ngày đến hết ngày lập hoá đơn. Có thể âm nếu khách trả dư ngay trong ngày.",
  giam: "Thu nợ trong [tu, den]: mọi khoản thu (trừ phiếu hoàn, kể cả trừ thẻ tiền / cọc) và xoá nợ có ngày trong khoảng và SAU ngày lập hoá đơn, của hoá đơn hoàn thành có khách lập đến hết den.",
  no_tu_ngay: "Ngày lập của hoá đơn cũ nhất còn nợ tại den (nợ từng hoá đơn tính đến den theo cùng công thức). so_ngay = den − no_tu_ngay (ngày). null khi khách không còn nợ dương.",
  dong: "Mọi khách có ít nhất một trong dau_ky, tang, giam, cuoi_ky khác 0, xếp cuoi_ky giảm dần. Cộng các dòng = tong. top = 10 khách nợ cuối kỳ nhiều nhất.",
  lech: "Chỉ có khi dau_ky + tang − giam ≠ cuoi_ky (lệch ≥ 1 đồng): lech = cuoi_ky − (dau_ky + tang − giam). Số KHÔNG bị ép khớp; lệch thường do hoá đơn bị sửa / huỷ / đổi khách sau ngày, hoặc dữ liệu khoá sổ được nhập lùi.",
  don_vi: "Tiền: đồng (VND), số nguyên. Ngày: giờ Việt Nam. Trạng thái hoá đơn lấy theo hiện tại (hoá đơn đã huỷ không tính ở mọi ngày).",
} as const;

const so = (v: number | string | null | undefined) => Math.round(Number(v ?? 0)) || 0;
export const truNgay = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const soNgay = (tu: string, den: string) => Math.round((Date.parse(`${den}T00:00:00Z`) - Date.parse(`${tu}T00:00:00Z`)) / 86_400_000);

/** Tăng / giảm theo từng khách, tách theo ngày từ công thức con_no. hoaDon: mọi hoá đơn có giao dịch trong khoảng hoặc lập trong khoảng. */
export function tachTangGiam(tu: string, den: string, hoaDon: HoaDonNo[], giaoDich: GiaoDichNo[]) {
  const hd = new Map(hoaDon.filter((h) => h.ngay_hd <= den).map((h) => [h.id, h]));
  const kq = new Map<string, { tang: number; giam: number }>();
  const lay = (k: string) => { let o = kq.get(k); if (!o) kq.set(k, (o = { tang: 0, giam: 0 })); return o; };
  for (const h of hd.values()) if (h.ngay_hd >= tu) lay(h.khach_id).tang += so(h.tpt);
  for (const g of giaoDich) {
    const h = hd.get(g.hoa_don_id);
    if (!h || g.ngay > den) continue;
    if (h.ngay_hd >= tu && g.ngay <= h.ngay_hd) lay(h.khach_id).tang -= so(g.so);
    else if (g.ngay >= tu && g.ngay > h.ngay_hd) lay(h.khach_id).giam += so(g.so);
  }
  return kq;
}

/** Ngày hoá đơn cũ nhất còn nợ (> 0,5 đồng) tại den, theo từng khách. */
export function noTuNgay(den: string, hoaDon: HoaDonNo[], giaoDich: GiaoDichNo[]) {
  const con = new Map(hoaDon.filter((h) => h.ngay_hd <= den).map((h) => [h.id, Number(h.tpt)]));
  for (const g of giaoDich) if (g.ngay <= den && con.has(g.hoa_don_id)) con.set(g.hoa_don_id, con.get(g.hoa_don_id)! - Number(g.so));
  const kq = new Map<string, string>();
  for (const h of hoaDon) {
    if (h.ngay_hd > den || (con.get(h.id) ?? 0) <= 0.5) continue;
    const c = kq.get(h.khach_id);
    if (!c || h.ngay_hd < c) kq.set(h.khach_id, h.ngay_hd);
  }
  return kq;
}

export function ghepCongNoKhach(o: {
  tu: string; den: string; taoLuc: string;
  dau: DongNoRpc[]; cuoi: DongNoRpc[];
  tangGiam: Map<string, { tang: number; giam: number }>;
  tuNgay: Map<string, string>;
  /** Tên/mã của khách có phát sinh nhưng không nằm trong hai lần gọi hàm. */
  khachThem?: { id: string; ma: string | null; ho_ten: string }[];
}): KetQuaCongNo {
  const ten = new Map<string, { ma: string | null; ten: string }>();
  for (const k of o.khachThem ?? []) ten.set(k.id, { ma: k.ma, ten: k.ho_ten });
  for (const r of [...o.dau, ...o.cuoi]) ten.set(r.khach_id, { ma: r.ma, ten: r.ho_ten });
  const dau = new Map(o.dau.map((r) => [r.khach_id, so(r.con_no)])), cuoi = new Map(o.cuoi.map((r) => [r.khach_id, so(r.con_no)]));
  const ids = new Set([...dau.keys(), ...cuoi.keys(), ...o.tangGiam.keys()]);
  const dong: DongCongNo[] = [];
  for (const id of ids) {
    const d = dau.get(id) ?? 0, c = cuoi.get(id) ?? 0, tg = o.tangGiam.get(id) ?? { tang: 0, giam: 0 };
    if (!d && !c && !tg.tang && !tg.giam) continue;
    const n = ten.get(id) ?? { ma: null, ten: "" };
    const tuN = c > 0 ? o.tuNgay.get(id) ?? null : null;
    const r: DongCongNo = { ma_kh: n.ma, ten: n.ten, dau_ky: d, tang: tg.tang, giam: tg.giam, cuoi_ky: c, no_tu_ngay: tuN, so_ngay: tuN ? Math.max(0, soNgay(tuN, o.den)) : null };
    const lech = c - (d + tg.tang - tg.giam);
    if (Math.abs(lech) >= 1) r.lech = lech;
    dong.push(r);
  }
  dong.sort((a, b) => b.cuoi_ky - a.cuoi_ky || (a.ma_kh ?? "").localeCompare(b.ma_kh ?? ""));
  const cong = (k: "dau_ky" | "tang" | "giam" | "cuoi_ky") => dong.reduce((s, r) => s + r[k], 0);
  const tong: KetQuaCongNo["tong"] = { dau_ky: cong("dau_ky"), tang: cong("tang"), giam: cong("giam"), cuoi_ky: cong("cuoi_ky"), so_khach_no: dong.filter((r) => r.cuoi_ky > 0).length };
  const lechTong = tong.cuoi_ky - (tong.dau_ky + tong.tang - tong.giam);
  if (Math.abs(lechTong) >= 1) tong.lech = lechTong;
  const top = dong.filter((r) => r.cuoi_ky > 0).slice(0, SO_TOP).map((r) => ({ ma_kh: r.ma_kh, ten: r.ten, no: r.cuoi_ky, no_tu_ngay: r.no_tu_ngay, so_ngay: r.so_ngay }));
  return { tu: o.tu, den: o.den, tao_luc: o.taoLuc, tong, top, dong, dinh_nghia: { ...DINH_NGHIA_CONG_NO } };
}

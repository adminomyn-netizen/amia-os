// Báo cáo "Doanh số theo ngày" › bấm một dòng của Bảng số liệu chi tiết (chị Dung, 29/12/2026): danh sách hoá đơn + phiếu thu
// của ngày / tuần / tháng đó kèm khách hàng. CHỈ ĐỌC. Mỗi số tách đúng theo bc_doanh_thu_ngay + bc_doanh_thu_ngay_vi + bc_cod_ngay
// (cùng bảng, cùng điều kiện lọc), nên cộng các dòng lại ra đúng số của dòng trong bảng:
//   - Đơn mới / Doanh số: v_hd_doanh_thu (hoá đơn hoàn thành, bỏ công nợ đầu kỳ) theo ngày lập; Doanh số = tong_don − tru_the.
//   - Thu: mọi dòng thanh_toan theo NGÀY THU (không lọc trạng thái hoá đơn), dấu + thu / − hoàn.
//     Ngày đơn = ngày thu → Thu đơn mới; ngày đơn < ngày thu → Thu nợ cũ; thẻ tiền → Trừ thẻ tiền (không phải tiền vào quỹ);
//     Ship COD → COD chờ về, trừ khỏi Thu đơn mới / Thu nợ cũ / Thực thu (tachCodThucThu).
//   - Nợ mới: hoá đơn hoàn thành lập trong kỳ: max(tổng phải thu − mọi khoản thu CÙNG NGÀY đơn, 0).
import type { sb } from "@/lib/db";
import { docHet } from "@/lib/xuat-excel";
import { maPhieuThu } from "@/lib/phieu-thu";

type Db = ReturnType<typeof sb>;

export type CotTien = "thu_don_moi" | "thu_no_cu" | "thuc_thu" | "tien_mat" | "chuyen_khoan" | "quet_the" | "momo" | "vnpay" | "shopee" | "grab" | "vi_khac" | "cod_cho_ve" | "tru_the_tien";
export type TongKy = { so_don: number; doanh_thu: number; no_moi: number } & Record<CotTien, number>;
export const COT_TONG_KY: (keyof TongKy)[] = ["so_don", "doanh_thu", "thu_don_moi", "thu_no_cu", "thuc_thu", "tien_mat", "chuyen_khoan", "quet_the", "momo", "vnpay", "shopee", "grab", "vi_khac", "cod_cho_ve", "tru_the_tien", "no_moi"];
const tongRong = (): TongKy => Object.fromEntries(COT_TONG_KY.map((k) => [k, 0])) as TongKy;

export type LoaiDongKy = "don_moi" | "thu_no_cu" | "thu_don_khac" | "thu_truoc_ngay_don";
export const TEN_LOAI_DONG_KY: Record<LoaiDongKy, string> = {
  don_moi: "Đơn mới",
  thu_no_cu: "Thu nợ cũ",
  thu_don_khac: "Thu trên đơn chưa hoàn thành / đã huỷ",
  thu_truoc_ngay_don: "Thu trước ngày lập đơn",
};

export type KhachKy = { id: string | null; ten: string; ma: string; dienThoai: string | null };
export type DongKy = {
  khoa: string; loai: LoaiDongKy; luc: string | null; ngay: string;
  hoaDonId: string; maHd: string; maPhieu: string; khach: KhachKy; nhanVien: string;
  /** Doanh số / nợ mới chỉ có ở dòng Đơn mới. */
  doanhSo: number; noMoi: number;
  /** Tiền thu theo hình thức (nhãn → số, có dấu), đúng các cột của bảng. */
  thu: { nhan: string; so: number }[];
  tong: TongKy;
};

// ---- Dữ liệu đọc từ sổ (đã rút gọn) ----
export type HdKy = {
  id: string; ma: string; ngay_hd: string; tao_luc: string | null; tong_phai_thu: number; tru_the: number;
  khach: KhachKy; nhanVien: string;
};
export type TtKy = {
  id: string; hoa_don_id: string; loai: string; phuong_thuc: string; so_tien: number; ngay: string; tao_luc: string | null; loai_vi: string | null; so_phieu: number | null;
  nguoiThu: string; hd: { ma: string; ngay_hd: string; khach: KhachKy };
};

const VI: Record<string, CotTien> = { MOMO: "momo", VNPAY: "vnpay", SHOPEE: "shopee", GRAB: "grab" };
const NHAN_COT: Partial<Record<CotTien, string>> = { tien_mat: "Tiền mặt", chuyen_khoan: "Chuyển khoản", quet_the: "Quẹt thẻ", momo: "Momo", vnpay: "VNPay", shopee: "Shopee Pay", grab: "GrabPay", vi_khac: "Ví điện tử khác", cod_cho_ve: "COD chờ về", tru_the_tien: "Trừ thẻ tiền" };

/** Cộng một khoản thu vào tổng, đúng như các CASE của bc_doanh_thu_ngay / _vi / bc_cod_ngay + tachCodThucThu. */
function congThu(t: TongKy, p: TtKy) {
  const so = p.loai === "thu" ? p.so_tien : -p.so_tien;
  const pt = p.phuong_thuc;
  if (pt !== "the_tien" && pt !== "ship_cod") {
    if (p.hd.ngay_hd === p.ngay) t.thu_don_moi += so;
    else if (p.hd.ngay_hd < p.ngay) t.thu_no_cu += so;
    if (p.hd.ngay_hd <= p.ngay) t.thuc_thu += so;
  }
  if (pt === "tien_mat") t.tien_mat += so;
  else if (pt === "chuyen_khoan") t.chuyen_khoan += so;
  else if (pt === "quet_the") t.quet_the += so;
  else if (pt === "the_tien") t.tru_the_tien += so;
  else if (pt === "ship_cod") { if (p.hd.ngay_hd <= p.ngay) t.cod_cho_ve += so; }
  // SQL: loai_vi NOT IN (...) với loai_vi rỗng là NULL → không vào cột Ví điện tử khác (vẫn tính vào Thực thu).
  else if (pt === "vi_dien_tu" && p.loai_vi != null) t[VI[p.loai_vi] ?? "vi_khac"] += so;
}

const congTong = (a: TongKy, b: TongKy) => { for (const k of COT_TONG_KY) a[k] += b[k]; };
const dsThu = (t: TongKy) => (Object.keys(NHAN_COT) as CotTien[]).filter((k) => t[k] !== 0).map((k) => ({ nhan: NHAN_COT[k]!, so: t[k] }));

/** Ghép hoá đơn + khoản thu của kỳ [tu, den] thành các dòng (hoá đơn mới kèm tiền thu cùng ngày; mỗi phiếu thu nợ cũ một dòng) và tổng. Hàm thuần, không đọc sổ. */
export function gomChiTietKy(hds: HdKy[], tts: TtKy[]): { dong: DongKy[]; tong: TongKy } {
  const dong: DongKy[] = [];
  const theoHd = new Map<string, DongKy>();
  const tong = tongRong();
  // Nợ mới: mọi khoản thu cùng ngày đơn, kể cả thẻ tiền (bc_doanh_thu_ngay, CTE nomoi).
  const thuCungNgay = new Map<string, number>();
  for (const p of tts) if (p.hd.ngay_hd === p.ngay) thuCungNgay.set(p.hoa_don_id, (thuCungNgay.get(p.hoa_don_id) ?? 0) + (p.loai === "thu" ? p.so_tien : -p.so_tien));
  for (const h of hds) {
    const t = tongRong();
    t.so_don = 1;
    t.doanh_thu = h.tong_phai_thu - h.tru_the;
    t.no_moi = Math.max(h.tong_phai_thu - (thuCungNgay.get(h.id) ?? 0), 0);
    const d: DongKy = { khoa: `hd-${h.id}`, loai: "don_moi", luc: h.tao_luc, ngay: h.ngay_hd, hoaDonId: h.id, maHd: h.ma, maPhieu: "", khach: h.khach, nhanVien: h.nhanVien, doanhSo: t.doanh_thu, noMoi: t.no_moi, thu: [], tong: t };
    dong.push(d); theoHd.set(h.id, d);
  }
  const khac = new Map<string, DongKy>();
  for (const p of tts) {
    const cungNgay = p.hd.ngay_hd === p.ngay;
    let d = cungNgay ? theoHd.get(p.hoa_don_id) ?? khac.get(p.hoa_don_id) : undefined;
    if (!d) {
      const loai: LoaiDongKy = cungNgay ? "thu_don_khac" : p.hd.ngay_hd < p.ngay ? "thu_no_cu" : "thu_truoc_ngay_don";
      d = { khoa: cungNgay ? `khac-${p.hoa_don_id}` : `tt-${p.id}`, loai, luc: p.tao_luc, ngay: p.ngay, hoaDonId: p.hoa_don_id, maHd: p.hd.ma, maPhieu: cungNgay ? "" : maPhieuThu(p.so_phieu), khach: p.hd.khach, nhanVien: p.nguoiThu, doanhSo: 0, noMoi: 0, thu: [], tong: tongRong() };
      dong.push(d);
      if (cungNgay) khac.set(p.hoa_don_id, d);
    }
    congThu(d.tong, p);
  }
  for (const d of dong) { d.thu = dsThu(d.tong); congTong(tong, d.tong); }
  dong.sort((a, b) => a.ngay.localeCompare(b.ngay) || (a.luc ?? "").localeCompare(b.luc ?? "") || a.khoa.localeCompare(b.khoa));
  return { dong, tong };
}

type Kh = { ma: string | null; ho_ten: string | null; dien_thoai: string | null } | null;
const khach = (id: string | null, k: Kh, xemSdt: boolean): KhachKy => ({ id, ten: k?.ho_ten ?? "Khách lẻ", ma: k?.ma ?? "", dienThoai: k?.dien_thoai ? (xemSdt ? k.dien_thoai : "•••") : null });
type Kq<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/** Đọc sổ hoá đơn + sổ thu tiền của kỳ [tu, den] (một chi nhánh hoặc mọi chi nhánh) rồi gom như gomChiTietKy. Chỉ đọc. Không lấy giá vốn / lãi. */
export async function layChiTietKy(db: Db, tu: string, den: string, cn: string | undefined, xemSdt: boolean) {
  type VDoc = { hoa_don_id: string; tong_don: number | string; tru_the: number | string };
  type HDoc = { id: string; ma: string; ngay_hd: string; tao_luc: string | null; tong_phai_thu: number | string; khach_id: string | null; la_lich_su: boolean; thu_ngan_ten: string | null; khach: Kh; lap: { ho_ten: string | null } | null };
  type TDoc = { id: string; hoa_don_id: string; loai: string; phuong_thuc: string; so_tien: number | string; ngay: string; tao_luc: string | null; loai_vi: string | null; so_phieu: number | null; nguoi: { ho_ten: string | null } | null; hd: { ma: string; ngay_hd: string; khach_id: string | null; chi_nhanh_id: string; khach: Kh } };
  const [vs, hs, ts] = await Promise.all([
    docHet<VDoc>((a, b) => {
      let q = db.from("v_hd_doanh_thu").select("hoa_don_id, tong_don, tru_the").gte("ngay_hd", tu).lte("ngay_hd", den);
      if (cn) q = q.eq("chi_nhanh_id", cn);
      return q.order("hoa_don_id").range(a, b) as unknown as Kq<VDoc>;
    }),
    // Cùng điều kiện với v_hd_doanh_thu (hoàn thành, không phải công nợ đầu kỳ): lấy mã, giờ, khách, người lập.
    docHet<HDoc>((a, b) => {
      let q = db.from("hoa_don").select("id, ma, ngay_hd, tao_luc, tong_phai_thu, khach_id, la_lich_su, thu_ngan_ten, khach:khach_hang!hoa_don_khach_id_fkey(ma, ho_ten, dien_thoai), lap:nhan_vien!hoa_don_nguoi_lap_id_fkey(ho_ten)")
        .eq("trang_thai", "hoan_thanh").eq("la_so_du_dau", false).gte("ngay_hd", tu).lte("ngay_hd", den);
      if (cn) q = q.eq("chi_nhanh_id", cn);
      return q.order("id").range(a, b) as unknown as Kq<HDoc>;
    }),
    docHet<TDoc>((a, b) => {
      let q = db.from("thanh_toan").select("id, hoa_don_id, loai, phuong_thuc, so_tien, ngay, tao_luc, loai_vi, so_phieu, nguoi:nhan_vien!thanh_toan_nguoi_id_fkey(ho_ten), hd:hoa_don!thanh_toan_hoa_don_id_fkey!inner(ma, ngay_hd, khach_id, chi_nhanh_id, khach:khach_hang!hoa_don_khach_id_fkey(ma, ho_ten, dien_thoai))")
        .gte("ngay", tu).lte("ngay", den);
      if (cn) q = q.eq("hd.chi_nhanh_id", cn);
      return q.order("id").range(a, b) as unknown as Kq<TDoc>;
    }),
  ]);
  const v = new Map(vs.map((r) => [r.hoa_don_id, r]));
  const hds: HdKy[] = hs.filter((h) => v.has(h.id)).map((h) => ({
    id: h.id, ma: h.ma, ngay_hd: h.ngay_hd, tao_luc: h.tao_luc, tong_phai_thu: Number(v.get(h.id)!.tong_don), tru_the: Number(v.get(h.id)!.tru_the),
    khach: khach(h.khach_id, h.khach, xemSdt), nhanVien: (h.la_lich_su ? h.thu_ngan_ten : h.lap?.ho_ten) ?? "",
  }));
  const tts: TtKy[] = ts.map((t) => ({
    id: t.id, hoa_don_id: t.hoa_don_id, loai: t.loai, phuong_thuc: t.phuong_thuc, so_tien: Number(t.so_tien), ngay: t.ngay, tao_luc: t.tao_luc, loai_vi: t.loai_vi, so_phieu: t.so_phieu,
    nguoiThu: t.nguoi?.ho_ten ?? "", hd: { ma: t.hd.ma, ngay_hd: t.hd.ngay_hd, khach: khach(t.hd.khach_id, t.hd.khach, xemSdt) },
  }));
  return gomChiTietKy(hds, tts);
}

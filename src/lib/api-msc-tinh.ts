import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Phần tính thuần (có test) của cổng API chỉ đọc cho MSC Group: /api/msc/tong-hop.
 * Không đụng CSDL. Ghép số đã tính sẵn từ các hàm báo cáo của AMIA thành JSON CHỈ có số tổng hợp: không tên/SĐT/mã khách, không tên nhân viên.
 */

export const PHAM_VI_TONG_HOP = "msc.tong_hop";
export const SO_NGAY_MAC_DINH = 30;
export const SO_NGAY_TOI_DA = 92;

/** sha256 hex của khoá (bảng khoa_api_ngoai chỉ lưu dạng này). */
export const bamKhoa = (khoa: string) => createHash("sha256").update(khoa, "utf8").digest("hex");

/** Lấy khoá từ tiêu đề Authorization: "Bearer <khoá>". Khoá rỗng/quá dài/ký tự lạ ⇒ null. */
export function khoaTuTieuDe(h: string | null): string | null {
  const m = /^Bearer\s+([A-Za-z0-9._~+/=-]{20,200})$/.exec((h ?? "").trim());
  return m ? m[1] : null;
}

/** So băm của khoá gửi lên với từng dòng khoá đang bật, so sánh an toàn thời gian (không dừng sớm ở dòng khớp). Trả dòng khớp có đúng phạm vi, không thì null. */
export function timKhoaKhop<T extends { hash: string; pham_vi: string[] | null }>(khoa: string, dong: T[], phamVi: string): T | null {
  const nhan = Buffer.from(bamKhoa(khoa), "hex");
  let khop: T | null = null;
  for (const d of dong) {
    const mong = /^[0-9a-f]{64}$/.test(d.hash) ? Buffer.from(d.hash, "hex") : Buffer.alloc(32);
    if (timingSafeEqual(nhan, mong) && !khop) khop = d;
  }
  return khop && (khop.pham_vi ?? []).includes(phamVi) ? khop : null;
}

const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const hopLe = (s: string) => NGAY.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const congNgayUtc = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const soNgayGiua = (tu: string, den: string) => Math.round((Date.parse(`${den}T00:00:00Z`) - Date.parse(`${tu}T00:00:00Z`)) / 86_400_000) + 1;

/** Đọc tu/den (YYYY-MM-DD). Mặc định 30 ngày gần nhất đến hôm nay (giờ VN). den sau hôm nay ⇒ lấy hôm nay. Tối đa 92 ngày. */
export function docKhoang(tuQ: string | null, denQ: string | null, hom: string): { ok: true; tu: string; den: string } | { ok: false; loi: string } {
  if ((tuQ && !hopLe(tuQ)) || (denQ && !hopLe(denQ))) return { ok: false, loi: "tu/den phải có dạng YYYY-MM-DD." };
  const den = denQ && denQ < hom ? denQ : hom;
  const tu = tuQ ?? congNgayUtc(den, -(SO_NGAY_MAC_DINH - 1));
  if (tu > den) return { ok: false, loi: "tu phải trước hoặc bằng den (den không quá hôm nay)." };
  if (soNgayGiua(tu, den) > SO_NGAY_TOI_DA) return { ok: false, loi: `Khoảng ngày tối đa ${SO_NGAY_TOI_DA} ngày.` };
  return { ok: true, tu, den };
}

export type ChiNhanhRa = { id: string; ma: string; ten: string };
export type DongBcNgay = { ngay: string; so_don: number | string; doanh_thu: number | string; thuc_thu: number | string };
export type DongKhach = { ngay: string | null; chi_nhanh_id: string; khach_den: number; khach_le: number };
export type MocKpi = { chiTieu: number | null; thuc: number; pct: number | null };

export const DINH_NGHIA = {
  doanh_so: "Giá trị bán theo ngày lập hoá đơn: tổng phải thu của hoá đơn HOÀN THÀNH (bỏ hoá đơn huỷ/nháp và dòng số dư đầu kỳ) trừ phần trả bằng thẻ tiền. Gồm cả hoá đơn nhập lịch sử từ SalonHero. Đúng cột \"Doanh số\" của AMIA › Báo cáo › Doanh thu (hàm bc_doanh_thu_ngay).",
  thuc_thu: "Tiền thực nhận theo ngày thu: tổng phiếu thu trừ phiếu hoàn của mọi hình thức (tiền mặt, chuyển khoản, quẹt thẻ, ví) TRỪ thẻ tiền; gồm thu đơn mới và thu nợ cũ. Đúng cột \"Thực thu\" của AMIA › Báo cáo › Doanh thu (hàm bc_doanh_thu_ngay).",
  so_hoa_don: "Số hoá đơn hoàn thành theo ngày lập (bỏ huỷ/nháp, bỏ số dư đầu kỳ). Đúng cột \"Số đơn\" của Báo cáo › Doanh thu.",
  khach_den: "Số khách riêng biệt có hồ sơ có hoá đơn hoàn thành trong ngày (bỏ số dư đầu kỳ, bỏ khách đã ẩn do SalonHero xoá). Cùng luật trang Khách hàng › Gần đây. Cộng nhiều ngày = lượt khách (một người đến 2 ngày tính 2); số khách riêng biệt của cả khoảng ở tong_khoang.khach_den.",
  khach_le: "Số hoá đơn hoàn thành không gắn hồ sơ khách (khách lẻ), không nằm trong khach_den.",
  kpi_thang: "Chỉ tiêu doanh số tháng hiện tại của chi nhánh và số thực đạt theo màn KPI mục tiêu của AMIA (Báo cáo › KPI): thực đạt = doanh số tính KPI theo luật chia của chính sách hoa hồng (bc_cs_hh_dong) đến hôm qua + phần thu hôm nay. Số này KHÁC thực thu/doanh số của báo cáo doanh thu, không cộng trừ lẫn nhau. ty_le = thuc_dat / chi_tieu (0..1+), null khi chưa đặt chỉ tiêu.",
  don_vi: "Tiền: đồng (VND), số nguyên. Ngày: giờ Việt Nam (Asia/Ho_Chi_Minh).",
} as const;

const so = (x: unknown) => Math.round(Number(x ?? 0) || 0);

/** Ghép kết quả các hàm báo cáo thành JSON trả ra. Chỉ chọn các trường số; mọi thứ khác bị bỏ. */
export function ghepTongHop(o: {
  tu: string; den: string; hom: string;
  chiNhanh: ChiNhanhRa[];
  bcNgay: Record<string, DongBcNgay[]>;
  khach: DongKhach[];
  kpi: Record<string, MocKpi | null>;
}) {
  const kh = new Map(o.khach.map((k) => [`${k.chi_nhanh_id}|${k.ngay ?? "*"}`, k]));
  const ngay: { ngay: string; chi_nhanh_id: string; doanh_so: number; thuc_thu: number; so_hoa_don: number; khach_den: number; khach_le: number }[] = [];
  const tong: { chi_nhanh_id: string; doanh_so: number; thuc_thu: number; so_hoa_don: number; khach_den: number; luot_khach: number; khach_le: number }[] = [];
  for (const c of o.chiNhanh) {
    const t = { chi_nhanh_id: c.id, doanh_so: 0, thuc_thu: 0, so_hoa_don: 0, khach_den: Number(kh.get(`${c.id}|*`)?.khach_den ?? 0), luot_khach: 0, khach_le: 0 };
    for (const r of o.bcNgay[c.id] ?? []) {
      const k = kh.get(`${c.id}|${r.ngay}`);
      const d = { ngay: r.ngay, chi_nhanh_id: c.id, doanh_so: so(r.doanh_thu), thuc_thu: so(r.thuc_thu), so_hoa_don: so(r.so_don), khach_den: so(k?.khach_den), khach_le: so(k?.khach_le) };
      ngay.push(d);
      t.doanh_so += d.doanh_so; t.thuc_thu += d.thuc_thu; t.so_hoa_don += d.so_hoa_don; t.luot_khach += d.khach_den; t.khach_le += d.khach_le;
    }
    tong.push(t);
  }
  const nam = Number(o.hom.slice(0, 4)), thang = Number(o.hom.slice(5, 7));
  const kpi_thang = o.chiNhanh.map((c) => {
    const m = o.kpi[c.id];
    return { chi_nhanh_id: c.id, nam, thang, chi_tieu: m?.chiTieu != null ? so(m.chiTieu) : null, thuc_dat: m ? so(m.thuc) : null, ty_le: m?.pct != null && Number.isFinite(m.pct) ? Math.round(m.pct * 10000) / 10000 : null, co_so: !!m };
  });
  return {
    phien_ban: 1, tu: o.tu, den: o.den, hom_nay: o.hom,
    chi_nhanh: o.chiNhanh.map((c) => ({ id: c.id, ma: c.ma, ten: c.ten })),
    ngay, tong_khoang: tong, kpi_thang, dinh_nghia: DINH_NGHIA,
  };
}
export type TongHopMsc = ReturnType<typeof ghepTongHop>;

import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Phần tính thuần (có test) của cổng API chỉ đọc cho MSC Group: /api/msc/tong-hop và /api/msc/thu-chi-khach.
 * Không đụng CSDL. tong-hop: CHỈ số tổng hợp, không tên/SĐT/mã khách, không tên nhân viên. thu-chi-khach: từng khoản tiền, có tên khách (sổ quỹ MSC chỉ người có quyền quỹ xem), không SĐT/mã khách/ghi chú/nhân viên.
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

// ───────────── /api/msc/thu-chi-khach: từng khoản tiền liên quan khách trong một ngày (cho sổ quỹ noibo) ─────────────

export const PHAM_VI_THU_CHI_KHACH = "msc.thu_chi_khach";

/** Đọc ?ngay=YYYY-MM-DD. Thiếu ⇒ hôm nay (giờ VN). Không cho ngày sau hôm nay. */
export function docNgay(q: string | null, hom: string): { ok: true; ngay: string } | { ok: false; loi: string } {
  if (!q) return { ok: true, ngay: hom };
  if (!hopLe(q)) return { ok: false, loi: "ngay phải có dạng YYYY-MM-DD." };
  if (q > hom) return { ok: false, loi: "ngay không được sau hôm nay." };
  return { ok: true, ngay: q };
}

/** ?theo=ngay_thu (mặc định: ngày ghi sổ của khoản tiền) | ngay_nhap (ngày bấm ghi trên AMIA, giờ VN — bắt dòng ghi lùi ngày). */
export function docTheo(q: string | null): "ngay_thu" | "ngay_nhap" | null {
  if (!q || q === "ngay_thu") return "ngay_thu";
  return q === "ngay_nhap" ? "ngay_nhap" : null;
}

/** Danh mục loai trả ra. Thứ tự xét cho dòng thu: cọc → trả nợ cũ → theo hình thức. */
export const LOAI_THU_CHI_KHACH = [
  { loai: "khach_tra_tien_mat", huong: "thu", nhan: "Khách trả tiền mặt (hoá đơn trong ngày)" },
  { loai: "khach_chuyen_khoan", huong: "thu", nhan: "Khách chuyển khoản (hoá đơn trong ngày)" },
  { loai: "khach_quet_the", huong: "thu", nhan: "Khách quẹt thẻ (hoá đơn trong ngày)" },
  { loai: "khach_vi_dien_tu", huong: "thu", nhan: "Khách trả bằng ví điện tử (hoá đơn trong ngày)" },
  { loai: "tien_coc", huong: "thu", nhan: "Tiền cọc (hoá đơn chỉ gồm gói cọc), mọi hình thức" },
  { loai: "tra_no_cu", huong: "thu", nhan: "Khách trả nợ cũ (hoá đơn lập từ tháng trước), mọi hình thức; nợ đơn cùng tháng tính vào tiền khách trả theo hình thức" },
  { loai: "dao_khoan_thu", huong: "chi", nhan: "Đảo một khoản thu đã ghi (sửa hoá đơn, ghi sai ngày/tài khoản, huỷ lần trả nợ); dao_cua_id trỏ dòng thu gốc, dòng thu đúng được ghi lại riêng" },
  { loai: "hoan_khach", huong: "chi", nhan: "Hoàn tiền cho khách, gồm hoàn do huỷ hoá đơn đã thu (AMIA không tách hai trường hợp này)" },
] as const;
export type LoaiThuChiKhach = (typeof LOAI_THU_CHI_KHACH)[number]["loai"];

/** Dòng thanh_toan đọc từ DB (chỉ cột cần, KHÔNG ghi_chu/nguoi_id/ngan_hang). Tên khách lấy qua hoa_don → khach_hang (chỉ ho_ten). */
export type DongThanhToanDb = {
  id: string; ngay: string; loai: string; phuong_thuc: string; so_tien: number | string;
  tai_khoan_id: string | null; dao_cua_id: string | null; so_phieu: number | string | null; hoa_don_id: string;
  hoa_don: { ma: string | null; sh_ma: string | null; ngay_hd: string; chi_nhanh_id: string | null; khach_hang?: { ho_ten: string | null } | null } | null;
};
const HINH_THUC_QUY: Record<string, "tien_mat" | "ngan_hang"> = { tien_mat: "tien_mat", chuyen_khoan: "ngan_hang", quet_the: "ngan_hang", vi_dien_tu: "ngan_hang" };
const LOAI_THEO_HINH_THUC: Record<string, LoaiThuChiKhach> = { tien_mat: "khach_tra_tien_mat", chuyen_khoan: "khach_chuyen_khoan", quet_the: "khach_quet_the", vi_dien_tu: "khach_vi_dien_tu" };

/**
 * Ánh xạ dòng thanh_toan → dòng API. Bỏ thẻ tiền (the_tien: trừ số dư thẻ, không phải tiền vào quỹ) và ship_cod (sổ quỹ AMIA cũng bỏ, 0306),
 * cùng mọi hình thức lạ. so_tien luôn dương; huong cho biết cộng (thu) hay trừ (chi): ròng = Σthu − Σchi.
 */
export function anhXaThuChiKhach(dong: DongThanhToanDb[], o: { chiNhanhMa: Record<string, string>; hoaDonChiCoc: Set<string> }) {
  const ra: {
    id: string; ngay: string; huong: "thu" | "chi"; loai: LoaiThuChiKhach; hinh_thuc: string; quy_loai: "tien_mat" | "ngan_hang";
    tai_khoan_id: string | null; chi_nhanh_ma: string | null; so_tien: number; ma_hoa_don: string | null; ten_khach: string | null; so_phieu: number | null; dao_cua_id: string | null;
  }[] = [];
  for (const d of dong) {
    const quy = HINH_THUC_QUY[d.phuong_thuc];
    if (!quy || (d.loai !== "thu" && d.loai !== "hoan")) continue;
    const h = d.hoa_don;
    let loai: LoaiThuChiKhach;
    if (d.loai === "hoan") loai = d.dao_cua_id ? "dao_khoan_thu" : "hoan_khach";
    else if (o.hoaDonChiCoc.has(d.hoa_don_id)) loai = "tien_coc";
    else if (h && h.ngay_hd.slice(0, 7) < d.ngay.slice(0, 7)) loai = "tra_no_cu";  // Kế toán trưởng 16/12/2026: chỉ nợ của THÁNG TRƯỚC; nợ đơn cùng tháng tính như tiền khách trả
    else loai = LOAI_THEO_HINH_THUC[d.phuong_thuc];
    ra.push({
      id: d.id, ngay: d.ngay, huong: d.loai === "thu" ? "thu" : "chi", loai, hinh_thuc: d.phuong_thuc, quy_loai: quy,
      tai_khoan_id: quy === "ngan_hang" ? d.tai_khoan_id ?? null : null,
      chi_nhanh_ma: h?.chi_nhanh_id ? o.chiNhanhMa[h.chi_nhanh_id] ?? null : null,
      so_tien: so(d.so_tien), ma_hoa_don: h ? h.sh_ma || h.ma || null : null, ten_khach: h?.khach_hang?.ho_ten?.trim() || null,
      so_phieu: d.so_phieu == null ? null : so(d.so_phieu), dao_cua_id: d.dao_cua_id ?? null,
    });
  }
  return ra.sort((a, b) => (a.so_phieu ?? 0) - (b.so_phieu ?? 0) || a.id.localeCompare(b.id));
}
export type DongThuChiKhach = ReturnType<typeof anhXaThuChiKhach>[number];

/** Tổng để đối soát: ròng theo chi nhánh × quỹ (Σthu − Σchi). */
export function tongThuChiKhach(dong: DongThuChiKhach[]) {
  const m = new Map<string, { chi_nhanh_ma: string | null; quy_loai: string; thu: number; chi: number; rong: number }>();
  for (const d of dong) {
    const k = `${d.chi_nhanh_ma}|${d.quy_loai}`;
    const t = m.get(k) ?? { chi_nhanh_ma: d.chi_nhanh_ma, quy_loai: d.quy_loai, thu: 0, chi: 0, rong: 0 };
    if (d.huong === "thu") t.thu += d.so_tien; else t.chi += d.so_tien;
    t.rong = t.thu - t.chi;
    m.set(k, t);
  }
  return [...m.values()].sort((a, b) => `${a.chi_nhanh_ma}${a.quy_loai}`.localeCompare(`${b.chi_nhanh_ma}${b.quy_loai}`));
}

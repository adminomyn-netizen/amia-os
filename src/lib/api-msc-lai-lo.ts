/**
 * Phần tính thuần (có test) của 3 cổng API CHỈ ĐỌC cho MSC OS (việc 8 rà soát 24/12/2026) — màn CEO bên MSC ra LÃI LỖ THẬT + hiệu suất Sale/KTV:
 *   /api/msc/doanh-thu-buoi  (phạm vi msc.doanh_thu_buoi)  — doanh thu đã thực hiện theo buổi, ngày × chi nhánh × dịch vụ
 *   /api/msc/gia-von         (phạm vi msc.gia_von, NHẠY CẢM) — giá vốn vật tư tiêu hao theo buổi + giá vốn hàng bán
 *   /api/msc/hieu-suat       (phạm vi msc.hieu_suat)       — hiệu suất Sale / KTV theo tháng
 * Xác thực, nhật ký, khoảng ngày y như /api/msc/tong-hop (khoa_api_ngoai, api-msc-tinh.ts). Không đụng CSDL ở tệp này.
 * KHÔNG trả tên/SĐT/mã khách, không tên nhân viên (chỉ nhan_vien_id + ma_nv để MSC khớp người theo amia_nhan_vien_id / mã NV).
 * Đặc tả cho bên MSC: docs/api-msc-24-12.md.
 */

export const PHAM_VI_DOANH_THU_BUOI = "msc.doanh_thu_buoi";
export const PHAM_VI_GIA_VON = "msc.gia_von";
export const PHAM_VI_HIEU_SUAT = "msc.hieu_suat";
export const PHIEN_BAN = 1;
export const DON_VI_TIEN = "VND" as const;

const so = (x: unknown) => Math.round(Number(x ?? 0) || 0);
const soThuc = (x: unknown) => Number(x ?? 0) || 0;
const THANG = /^(\d{4})-(0[1-9]|1[0-2])$/;
const congNgayUtc = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Đọc ?thang=YYYY-MM (mặc định tháng hiện tại giờ VN). tu = ngày 1, den = cuối tháng hoặc hôm nay nếu là tháng đang chạy. Không cho tháng sau tháng hiện tại. */
export function docThang(q: string | null, hom: string): { ok: true; thang: string; tu: string; den: string } | { ok: false; loi: string } {
  const thang = q ?? hom.slice(0, 7);
  const m = THANG.exec(thang);
  if (!m) return { ok: false, loi: "thang phải có dạng YYYY-MM." };
  if (thang > hom.slice(0, 7)) return { ok: false, loi: "thang không được sau tháng hiện tại." };
  const tu = `${thang}-01`;
  const nam = Number(m[1]), th = Number(m[2]);
  const cuoi = congNgayUtc(`${th === 12 ? nam + 1 : nam}-${String(th === 12 ? 1 : th + 1).padStart(2, "0")}-01`, -1);
  return { ok: true, thang, tu, den: cuoi < hom ? cuoi : hom };
}

export type ChiNhanhRa = { id: string; ma: string; ten: string };
export type DichVuRa = { id: string; ma: string | null; ten: string };
const khung = (tu: string, den: string, chiNhanh: ChiNhanhRa[]) => ({
  phien_ban: PHIEN_BAN, tu, den, chi_nhanh: chiNhanh.map((c) => ({ id: c.id, ma: c.ma, ten: c.ten })), don_vi_tien: DON_VI_TIEN,
});

// ───────────── doanh thu đã thực hiện theo buổi ─────────────

/** Dòng hàm msc_doanh_thu_buoi (0426). */
export type DongDtBuoiDb = { ngay: string; chi_nhanh_id: string; dich_vu_id: string | null; so_buoi: number | string; doanh_thu_buoi: number | string; so_dv_le: number | string; doanh_so_dv_le: number | string };

export const GHI_CHU_DOANH_THU_BUOI = {
  doanh_thu_da_thuc_hien: "Doanh thu đã thực hiện (tên kế toán trưởng chốt 19/12/2026) = Σ giá trị các buổi ĐÃ LÀM trong ngày: buổi trừ thẻ trên AMIA (trạng thái đã làm; buổi huỷ không tính) lấy giá 1 buổi của thẻ, cộng dòng dùng thẻ trên hoá đơn SalonHero hoàn thành (số lượng × giá 1 buổi của thẻ; thẻ không giới hạn buổi = 0 đồng). Đúng cột \"Doanh thu buổi\" của AMIA › Báo cáo › Doanh thu (bc_doanh_thu_ngay). Ngày = ngày làm buổi.",
  so_buoi: "Số buổi đã làm theo cùng luật (dòng SalonHero tính theo số lượng). Đúng cột \"Buổi đã làm\" của Báo cáo › Doanh thu.",
  doanh_so_dich_vu_le: "Dịch vụ lẻ (mua và làm ngay, không qua thẻ): doanh số dòng dịch vụ có thành tiền trên hoá đơn hoàn thành (sau giảm giá cả đơn, chưa trừ phần trả bằng thẻ tiền), theo ngày lập hoá đơn. KHÔNG nằm trong doanh_thu_da_thuc_hien; muốn ra doanh thu dịch vụ đã làm đầy đủ thì cộng hai số.",
  so_dich_vu_le: "Số lượng dịch vụ lẻ theo cùng luật.",
  khong_gom: "Không gồm bán thẻ/gói (đó là doanh số, chưa thực hiện), không gồm sản phẩm bán lẻ (xem /api/msc/gia-von › hang_ban.doanh_thu), không gồm hoá đơn số dư đầu kỳ.",
  lam_tron: "Mỗi dòng làm tròn đến đồng; cộng các dòng có thể lệch ≤ 1 đồng/dòng so với tổng của báo cáo khi giá 1 buổi có số lẻ.",
  don_vi: "Tiền: đồng (VND), số nguyên. Ngày: giờ Việt Nam (Asia/Ho_Chi_Minh).",
} as const;

export function ghepDoanhThuBuoi(o: { tu: string; den: string; chiNhanh: ChiNhanhRa[]; dichVu: DichVuRa[]; dong: DongDtBuoiDb[] }) {
  const cn = new Set(o.chiNhanh.map((c) => c.id));
  const dv = new Map(o.dichVu.map((d) => [d.id, d]));
  const dong = o.dong.filter((r) => cn.has(r.chi_nhanh_id)).map((r) => ({
    ngay: r.ngay, chi_nhanh_id: r.chi_nhanh_id, dich_vu_id: r.dich_vu_id, dich_vu_ma: r.dich_vu_id ? dv.get(r.dich_vu_id)?.ma ?? null : null,
    dich_vu_ten: r.dich_vu_id ? dv.get(r.dich_vu_id)?.ten ?? null : null,
    so_buoi: so(r.so_buoi), doanh_thu_da_thuc_hien: so(r.doanh_thu_buoi), so_dich_vu_le: so(r.so_dv_le), doanh_so_dich_vu_le: so(r.doanh_so_dv_le),
  })).sort((a, b) => a.ngay.localeCompare(b.ngay) || a.chi_nhanh_id.localeCompare(b.chi_nhanh_id) || (a.dich_vu_id ?? "").localeCompare(b.dich_vu_id ?? ""));
  const tong = o.chiNhanh.map((c) => {
    const t = { chi_nhanh_id: c.id, so_buoi: 0, doanh_thu_da_thuc_hien: 0, so_dich_vu_le: 0, doanh_so_dich_vu_le: 0 };
    for (const d of dong) if (d.chi_nhanh_id === c.id) { t.so_buoi += d.so_buoi; t.doanh_thu_da_thuc_hien += d.doanh_thu_da_thuc_hien; t.so_dich_vu_le += d.so_dich_vu_le; t.doanh_so_dich_vu_le += d.doanh_so_dich_vu_le; }
    return t;
  });
  return { ...khung(o.tu, o.den, o.chiNhanh), dong, tong_khoang: tong, ghi_chu: GHI_CHU_DOANH_THU_BUOI };
}

// ───────────── giá vốn: vật tư tiêu hao theo buổi + hàng bán ─────────────

/** Dòng hàm msc_gia_von_vat_tu (0426). */
export type DongVatTuDb = {
  ngay: string; chi_nhanh_id: string; dich_vu_id: string | null; so_phieu: number | string; gia_von: number | string; so_dong_thieu_gia: number | string;
  so_luong_thieu_gia: number | string; so_phieu_chua_tru_kho: number | string; gia_tri_chua_tru_kho: number | string | null;
};
/** Dòng hàm msc_gia_von_hang_ban (0426). */
export type DongHangBanDb = {
  ngay: string; chi_nhanh_id: string; so_dong: number | string; doanh_thu: number | string; doanh_thu_co_gia_von: number | string; gia_von: number | string;
  so_dong_chua_co_gia_von: number | string; doanh_thu_chua_co_gia_von: number | string;
};

export const GHI_CHU_GIA_VON = {
  nhay_cam: "Số giá vốn là dữ liệu nhạy cảm: bên AMIA chỉ Chủ xem được (quyền gia_von.xem). Bên MSC chỉ hiện cho người tương đương.",
  vat_tu_gia_von: "Giá vốn vật tư tiêu hao = Σ(số xuất ròng × đơn giá) của các dòng sổ kho theo phiếu cấp vật tư (xuất cấp ca trừ dòng hoàn trả ca, gồm dòng điều chỉnh khi sửa phiếu sau khi trừ kho và dòng hoàn khi huỷ buổi). Đơn giá = đơn giá ghi trên dòng sổ kho lúc xuất. Ngày = ngày làm buổi của phiếu (phiếu theo buổi), phiếu cũ không gắn buổi lấy ngày ghi sổ. dich_vu_id = dịch vụ của phiếu.",
  vat_tu_thieu_gia: "so_dong_thieu_gia / so_luong_thieu_gia: dòng sổ kho của phiếu cấp KHÔNG có đơn giá — KHÔNG tính vào gia_von (không coi là 0đ); cần bổ sung giá nhập rồi mới đủ.",
  vat_tu_chua_tru_kho: "so_phieu_chua_tru_kho: phiếu đã kết thúc buổi nhưng kho không đủ nên CHƯA trừ kho (chưa có dòng sổ nào). gia_tri_chua_tru_kho = ước tính theo số cấp − số trả × đơn giá ghi trên phiếu; KHÔNG nằm trong gia_von. Khi kho trừ bù, phiếu chuyển sang gia_von (theo ngày làm buổi).",
  vat_tu_khong_gom: "Không gồm hao hụt, kiểm kê, điều chỉnh tồn, chuyển kho, xuất bán (xuất bán tính ở hang_ban).",
  hang_ban_gia_von: "Giá vốn hàng bán = Σ(giá vốn 1 đơn vị CHỐT lúc ghi dòng × số lượng) của dòng sản phẩm trên hoá đơn hoàn thành, theo ngày lập hoá đơn. Giá chốt lúc bán (từ 24/12/2026, migration 0421), đổi giá nhập sau đó không làm đổi số cũ. Cùng bộ lọc AMIA › Báo cáo › Sản phẩm đã bán.",
  hang_ban_doanh_thu: "doanh_thu = doanh số dòng sản phẩm (sau giảm giá cả đơn). doanh_thu_co_gia_von = phần doanh thu của các dòng ĐÃ có giá vốn; lãi gộp hàng bán chỉ nên tính = doanh_thu_co_gia_von − gia_von.",
  hang_ban_chua_co_gia_von: "so_dong_chua_co_gia_von / doanh_thu_chua_co_gia_von: dòng bán trước 0421 hoặc sản phẩm chưa có giá nhập — KHÔNG có giá vốn, KHÔNG suy 0. Hiện riêng là \"chưa có giá vốn\".",
  don_vi: "Tiền: đồng (VND), số nguyên. Ngày: giờ Việt Nam (Asia/Ho_Chi_Minh).",
} as const;

export function ghepGiaVon(o: { tu: string; den: string; chiNhanh: ChiNhanhRa[]; dichVu: DichVuRa[]; vatTu: DongVatTuDb[]; hangBan: DongHangBanDb[] }) {
  const cn = new Set(o.chiNhanh.map((c) => c.id));
  const dv = new Map(o.dichVu.map((d) => [d.id, d]));
  const vat_tu = o.vatTu.filter((r) => cn.has(r.chi_nhanh_id)).map((r) => ({
    ngay: r.ngay, chi_nhanh_id: r.chi_nhanh_id, dich_vu_id: r.dich_vu_id, dich_vu_ma: r.dich_vu_id ? dv.get(r.dich_vu_id)?.ma ?? null : null,
    dich_vu_ten: r.dich_vu_id ? dv.get(r.dich_vu_id)?.ten ?? null : null,
    so_phieu: so(r.so_phieu), gia_von: so(r.gia_von), so_dong_thieu_gia: so(r.so_dong_thieu_gia), so_luong_thieu_gia: Math.round(soThuc(r.so_luong_thieu_gia) * 1000) / 1000,
    so_phieu_chua_tru_kho: so(r.so_phieu_chua_tru_kho), gia_tri_chua_tru_kho: so(r.gia_tri_chua_tru_kho),
  })).sort((a, b) => a.ngay.localeCompare(b.ngay) || a.chi_nhanh_id.localeCompare(b.chi_nhanh_id) || (a.dich_vu_id ?? "").localeCompare(b.dich_vu_id ?? ""));
  const hang_ban = o.hangBan.filter((r) => cn.has(r.chi_nhanh_id)).map((r) => ({
    ngay: r.ngay, chi_nhanh_id: r.chi_nhanh_id, so_dong: so(r.so_dong), doanh_thu: so(r.doanh_thu), doanh_thu_co_gia_von: so(r.doanh_thu_co_gia_von), gia_von: so(r.gia_von),
    so_dong_chua_co_gia_von: so(r.so_dong_chua_co_gia_von), doanh_thu_chua_co_gia_von: so(r.doanh_thu_chua_co_gia_von),
  })).sort((a, b) => a.ngay.localeCompare(b.ngay) || a.chi_nhanh_id.localeCompare(b.chi_nhanh_id));
  const tong = o.chiNhanh.map((c) => {
    const t = {
      chi_nhanh_id: c.id, gia_von_vat_tu: 0, vat_tu_so_dong_thieu_gia: 0, vat_tu_so_phieu_chua_tru_kho: 0, vat_tu_gia_tri_chua_tru_kho: 0,
      doanh_thu_hang_ban: 0, doanh_thu_hang_ban_co_gia_von: 0, gia_von_hang_ban: 0, hang_ban_so_dong_chua_co_gia_von: 0, doanh_thu_hang_ban_chua_co_gia_von: 0,
    };
    for (const v of vat_tu) if (v.chi_nhanh_id === c.id) { t.gia_von_vat_tu += v.gia_von; t.vat_tu_so_dong_thieu_gia += v.so_dong_thieu_gia; t.vat_tu_so_phieu_chua_tru_kho += v.so_phieu_chua_tru_kho; t.vat_tu_gia_tri_chua_tru_kho += v.gia_tri_chua_tru_kho; }
    for (const h of hang_ban) if (h.chi_nhanh_id === c.id) {
      t.doanh_thu_hang_ban += h.doanh_thu; t.doanh_thu_hang_ban_co_gia_von += h.doanh_thu_co_gia_von; t.gia_von_hang_ban += h.gia_von;
      t.hang_ban_so_dong_chua_co_gia_von += h.so_dong_chua_co_gia_von; t.doanh_thu_hang_ban_chua_co_gia_von += h.doanh_thu_chua_co_gia_von;
    }
    return t;
  });
  return { ...khung(o.tu, o.den, o.chiNhanh), vat_tu, hang_ban, tong_khoang: tong, ghi_chu: GHI_CHU_GIA_VON };
}

// ───────────── hiệu suất Sale / KTV theo tháng ─────────────

/** Dòng hàm msc_hieu_suat (0426). */
export type DongHieuSuatDb = {
  chi_nhanh_id: string; nhan_vien_id: string; ds_ban: number | string; so_dong_ban: number | string; so_don_ban: number | string; ds_tu_van: number | string; so_don_tu_van: number | string;
  so_ca_phuc_vu: number | string; ds_phuc_vu: number | string; so_phieu_tu_van: number | string; so_phieu_chot: number | string; so_phieu_cho_chot: number | string;
  so_luot_co_gio: number | string; phut_thuc_hien: number | string;
};
export type NhanVienRa = { id: string; ma_nv: string | null };

export const GHI_CHU_HIEU_SUAT = {
  nguon: "Cùng nguồn ghi công của AMIA › Báo cáo › Theo nhân viên (bc_ghi_cong / bc_nhan_vien_ghi_cong): mỗi dòng hoá đơn hoàn thành và mỗi buổi đã làm chia cho người được ghi theo tỉ lệ (%) của dòng. Theo chi nhánh của hoá đơn / buổi; một người làm ở 2 chi nhánh có 2 dòng.",
  doanh_so_ban: "Doanh số vai Bán (thẻ/gói, sản phẩm, dịch vụ lẻ) × tỉ lệ, theo ngày lập hoá đơn. so_dong_ban = số dòng hàng; so_don_ban = số hoá đơn khác nhau có dòng người đó đứng Bán.",
  doanh_so_tu_van: "Doanh số vai Tư vấn × tỉ lệ (gồm buổi có người tư vấn). so_don_tu_van = số hoá đơn / buổi khác nhau.",
  ty_le_chot: "Theo phiếu tư vấn (AMIA › Báo cáo › Tỉ lệ chốt): so_phieu_chot / so_phieu_tu_van theo ngày tư vấn, phiếu còn chờ chốt tính vào tổng; null khi chưa có phiếu. Tỉ lệ 0..1.",
  so_ca_phuc_vu: "Số ca vai Phục vụ (mỗi buổi đã làm / mỗi dòng dịch vụ hoá đơn người đó phục vụ tính 1, như cột \"Số lần phục vụ\" của báo cáo Theo nhân viên).",
  doanh_thu_buoi_ghi_cong: "Doanh thu dịch vụ ghi công vai Phục vụ × tỉ lệ: buổi trừ thẻ AMIA = giá 1 buổi; dòng dùng thẻ SalonHero = tổng tiền thẻ / tổng buổi (luật hoa hồng); dịch vụ lẻ = doanh số dòng. Vì luật định giá dòng SalonHero khác, Σ số này KHÔNG bằng doanh_thu_da_thuc_hien của /api/msc/doanh-thu-buoi.",
  gio_thuc_hien: "Giờ thực hiện dịch vụ = Σ(lúc xong − lúc bắt đầu) của các lượt chờ làm đã xong mà người đó có tên trong danh sách người làm (cả lượt có nhiều người: mỗi người tính đủ). Chỉ lượt bấm Bắt đầu trên AMIA mới có giờ (so_luot_co_gio); KHÔNG phải giờ chấm công: bảng chấm công cũ của AMIA (màn Nhân sự đã chuyển sang MSC OS) không trả ở cổng này.",
  nhan_vien: "nhan_vien_id = id nhân viên AMIA (MSC khớp qua nhan_su.amia_nhan_vien_id), ma_nv = mã nhân viên AMIA. Không trả tên nhân viên.",
  don_vi: "Tiền: đồng (VND), số nguyên. Giờ: số thập phân 2 chữ số. Ngày: giờ Việt Nam.",
} as const;

export function ghepHieuSuat(o: { thang: string; tu: string; den: string; chiNhanh: ChiNhanhRa[]; nhanVien: NhanVienRa[]; dong: DongHieuSuatDb[] }) {
  const cn = new Set(o.chiNhanh.map((c) => c.id));
  const ma = new Map(o.nhanVien.map((n) => [n.id, n.ma_nv]));
  const dong = o.dong.filter((r) => cn.has(r.chi_nhanh_id)).map((r) => {
    const tv = so(r.so_phieu_tu_van), chot = so(r.so_phieu_chot);
    return {
      chi_nhanh_id: r.chi_nhanh_id, nhan_vien_id: r.nhan_vien_id, ma_nv: ma.get(r.nhan_vien_id) ?? null,
      doanh_so_ban: so(r.ds_ban), so_don_ban: so(r.so_don_ban), so_dong_ban: so(r.so_dong_ban),
      doanh_so_tu_van: so(r.ds_tu_van), so_don_tu_van: so(r.so_don_tu_van),
      so_phieu_tu_van: tv, so_phieu_chot: chot, so_phieu_cho_chot: so(r.so_phieu_cho_chot), ty_le_chot: tv > 0 ? Math.round((chot / tv) * 10000) / 10000 : null,
      so_ca_phuc_vu: so(r.so_ca_phuc_vu), doanh_thu_buoi_ghi_cong: so(r.ds_phuc_vu),
      so_luot_co_gio: so(r.so_luot_co_gio), gio_thuc_hien: Math.round((soThuc(r.phut_thuc_hien) / 60) * 100) / 100,
    };
  }).sort((a, b) => a.chi_nhanh_id.localeCompare(b.chi_nhanh_id) || b.doanh_so_ban - a.doanh_so_ban || b.doanh_thu_buoi_ghi_cong - a.doanh_thu_buoi_ghi_cong || a.nhan_vien_id.localeCompare(b.nhan_vien_id));
  return { ...khung(o.tu, o.den, o.chiNhanh), thang: o.thang, dong, ghi_chu: GHI_CHU_HIEU_SUAT };
}

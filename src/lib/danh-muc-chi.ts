// Danh mục khoản chi 2 cấp (Hạng mục > Khoản) theo đặc tả "Báo cáo dòng tiền theo tháng" của kế toán (0387).
// Khoản nằm trong bảng loai_thu_chi (cột hang_muc); dùng chung cho phiếu đề xuất, phiếu chi sổ quỹ, ngân sách và báo cáo dòng tiền.
export const HANG_MUC_CHI = [
  { ma: "chi_phi", ten: "I. Chi phí" },
  { ma: "cho_vay", ten: "II. Cho vay" },
  { ma: "thanh_toan_mua_hang", ten: "III. Thanh toán mua hàng" },
  { ma: "trich_loi_nhuan", ten: "IV. Trích lợi nhuận" },
  { ma: "cong_doan", ten: "V. Chi công đoàn" },  // Kế toán trưởng 16/12/2026: hạng mục riêng, không thuộc chi phí, vẫn lên dòng tiền tháng
  { ma: "noi_bo", ten: "VI. Chi nội bộ" },  // Kế toán trưởng 16/12/2026: chi tiền cho chi nhánh khác, không thuộc chi phí (mã y hệt noibo)
  { ma: "coc_ky_quy", ten: "VII. Cọc / ký quỹ" },  // Kế toán trưởng 21/12/2026: Đặt cọc NCC, theo dõi riêng, không thuộc chi phí, không vào công nợ (0406)
] as const;
export const TEN_HANG_MUC: Record<string, string> = Object.fromEntries(HANG_MUC_CHI.map((h) => [h.ma, h.ten]));
const THU_TU_HM: Record<string, number> = Object.fromEntries(HANG_MUC_CHI.map((h, i) => [h.ma, i]));
/** Mã 3 khoản công nợ nhà cung cấp (thanh toán NCC chọn 1 trong 3, mặc định vật tư). */
export const KHOAN_CONG_NO_NCC = ["tt_cn_vat_tu", "tt_cn_may_moc", "tt_cn_cu_khac"] as const;

export type KhoanChi = { id: string; ten: string; hang_muc: string | null; thu_tu: number; hoat_dong?: boolean; ma?: string | null };

/** Nhãn hiện trong ô chọn: "I. Chi phí › Điện". */
export const nhanKhoan = (k: Pick<KhoanChi, "ten" | "hang_muc">) => (k.hang_muc && TEN_HANG_MUC[k.hang_muc] ? `${TEN_HANG_MUC[k.hang_muc]} › ${k.ten}` : k.ten);

/** Khoản trong danh mục (có hạng mục), xếp theo hạng mục rồi thứ tự. */
export const sapXepKhoan = <T extends KhoanChi>(ds: T[]) =>
  ds.filter((k) => k.hang_muc && k.hang_muc in THU_TU_HM).sort((a, b) => THU_TU_HM[a.hang_muc!] - THU_TU_HM[b.hang_muc!] || a.thu_tu - b.thu_tu || a.ten.localeCompare(b.ten, "vi"));

/** Lựa chọn khoản chi cho biểu mẫu: chỉ khoản đang dùng trong danh mục. */
export const luaChonKhoan = (ds: KhoanChi[]) => sapXepKhoan(ds.filter((k) => k.hoat_dong !== false)).map((k) => ({ gia_tri: k.id, nhan: nhanKhoan(k) }));

// ── Báo cáo dòng tiền theo tháng ──
export type ChiTheoKhoan = { chi_nhanh_id: string; loai_thu_chi_id: string | null; tien: number; so_phieu: number };
export type DongDongTien = { kieu: "khoan" | "tong_hm" | "tong"; hangMuc: string; khoan: string; theoCn: Record<string, number>; tong: number; soPhieu: number };
export const NGOAI_DANH_MUC = "Ngoài danh mục";

/** Bảng Hạng mục > Khoản × chi nhánh: mỗi khoản một dòng (kể cả 0 để đủ mẫu), dòng tổng từng hạng mục, rồi khối "Ngoài danh mục"
 *  (loại hệ thống, loại cũ chưa ánh xạ, phiếu chưa phân loại — chỉ hiện khi có tiền) để Tổng cuối bằng đúng tổng chi thực tế. */
export function dungBaoCaoDongTien(khoan: KhoanChi[], loaiKhac: { id: string; ten: string }[], chi: ChiTheoKhoan[], cnIds: string[]): DongDongTien[] {
  const theoKhoan = new Map<string, ChiTheoKhoan[]>();
  for (const c of chi) { const k = c.loai_thu_chi_id ?? ""; const ds = theoKhoan.get(k) ?? []; ds.push(c); theoKhoan.set(k, ds); }
  const dong = (hangMuc: string, ten: string, id: string): DongDongTien => {
    const theoCn = Object.fromEntries(cnIds.map((c) => [c, 0])) as Record<string, number>;
    let soPhieu = 0;
    for (const c of theoKhoan.get(id) ?? []) { if (c.chi_nhanh_id in theoCn) { theoCn[c.chi_nhanh_id] += Number(c.tien); soPhieu += Number(c.so_phieu); } }
    return { kieu: "khoan", hangMuc, khoan: ten, theoCn, tong: Object.values(theoCn).reduce((a, b) => a + b, 0), soPhieu };
  };
  const cong = (ds: DongDongTien[], kieu: "tong_hm" | "tong", hangMuc: string): DongDongTien => {
    const theoCn = Object.fromEntries(cnIds.map((c) => [c, ds.reduce((t, d) => t + d.theoCn[c], 0)])) as Record<string, number>;
    return { kieu, hangMuc, khoan: "", theoCn, tong: ds.reduce((t, d) => t + d.tong, 0), soPhieu: ds.reduce((t, d) => t + d.soPhieu, 0) };
  };
  const kq: DongDongTien[] = [], tatCaKhoan: DongDongTien[] = [];
  const daXep = sapXepKhoan(khoan);
  for (const hm of HANG_MUC_CHI) {
    // Khoản đang dùng luôn hiện (đủ mẫu); khoản đã ngừng dùng chỉ hiện khi tháng đó có chi.
    const ds = daXep.filter((k) => k.hang_muc === hm.ma).map((k) => ({ k, d: dong(hm.ten, k.ten, k.id) })).filter(({ k, d }) => k.hoat_dong !== false || d.tong !== 0).map(({ d }) => d);
    kq.push(...ds, cong(ds, "tong_hm", hm.ten)); tatCaKhoan.push(...ds);
  }
  const trongDm = new Set(daXep.map((k) => k.id));
  const tenKhac = new Map(loaiKhac.map((l) => [l.id, l.ten]));
  const khac = [...theoKhoan.keys()].filter((id) => !trongDm.has(id)).map((id) => dong(NGOAI_DANH_MUC, id ? tenKhac.get(id) ?? "Loại khác" : "Chưa phân loại", id)).filter((d) => d.tong !== 0)
    .sort((a, b) => a.khoan.localeCompare(b.khoan, "vi"));
  if (khac.length) { kq.push(...khac, cong(khac, "tong_hm", NGOAI_DANH_MUC)); tatCaKhoan.push(...khac); }
  kq.push(cong(tatCaKhoan, "tong", "Tổng"));
  return kq;
}

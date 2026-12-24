import { NGUONG_DAU_THANG, mucBaoDong, mucXauNhat, type Muc } from "@/lib/kpi-chi-tieu-tinh";

/**
 * Đo lường 5 ways (chị Lâm 2/12/2026): doanh số = KHÁCH MỚI × GIÁ TRỊ ĐƠN + KHÁCH CŨ QUAY LẠI × TẦN SUẤT. Mỗi phòng một khối: Tiếp thị (kéo khách) → Tư vấn bán (chốt) → CSKH (giữ khách).
 * Phần THUẦN (không đụng CSDL), có test. Nguyên tắc "không số liệu dư thừa": chỉ đo cách nào có dữ liệu thật trong hệ thống; cách chưa đo được thì nói thẳng lý do và ai cần nhập, không hiện số 0 giả.
 * Chỉ tiêu lấy từ bộ slide "MSC26_TKHĐ Định hướng phát triển 2026" (mục tiêu hoạt động AVI = chi nhánh Vinh), mỗi dòng ghi rõ số trang. Slide có chỗ tự mâu thuẫn (chuyển đổi 90% và 44%, giá trị đơn 18/24,9/30 triệu): mỗi chỉ số lấy ĐÚNG số của phòng phụ trách nó, không lấy trung bình.
 */
export const CHI_TIEU_NAM_VINH = {
  /** Slide 42 (Mục tiêu kinh doanh 2026) và slide 44 (Tư vấn): "AVI_1200KH/1 năm". */
  khachMoi: { giaTri: 1200, nguon: "Slide 42, 44: AVI 1.200 khách mới/năm" },
  /** Slide 44: "Giữ giá trị trung bình đơn 18.000.000/1 KH mới". (Slide 43 ghi 30 triệu cho đơn tư vấn tại điểm nói chung, slide 44 ghi 24,9 triệu cho nhóm có sẵn khách: không dùng cho khách mới.) */
  giaTriDonMoi: { giaTri: 18_000_000, nguon: "Slide 44: giữ giá trị đơn TB 18 triệu/khách mới" },
  /** Slide 44: "Tăng 138 KH cũ từ tệp lâu không qua". */
  khachCuVe: { giaTri: 138, nguon: "Slide 44: kéo 138 khách cũ lâu không đến quay lại" },
  /** Slide 44: "Duy trì lịch khách hàng còn liệu trình 1 ngày tối thiểu 25 lịch". */
  khachDenNgay: { giaTri: 25, nguon: "Slide 44: tối thiểu 25 khách/ngày" },
} as const;
/** Khách vắng từ bao nhiêu ngày thì tính là "khách cũ lâu không đến" (slide 44 chia 1–3, 3–6, 6–12 tháng; lấy mốc 3 tháng). Phải khớp hàm SQL bc_5_ways (0367). */
/** Số khách mới có mua tối thiểu để tính giá trị đơn trung bình. */
export const MAU_TOI_THIEU_DON = 3;
export const NGAY_VANG_KHACH_CU = 90;

export type DongSql = { thang: number; ds_tong: number; ds_moi: number; khach_moi: number; moi_mua: number; cu_ve: number; khach_den: number };
/** Một dòng của bc_chot_luot_den (0428): tháng × tư vấn viên (null = lượt đến không có phiếu tư vấn), số lượt đến, số lượt có mua / trừ thẻ. */
export type DongChot = { thang: number; tu_van_id: string | null; den: number; chot: number };
/** Số lượt đến tối thiểu để tính tỉ lệ chốt (ít hơn thì chưa đủ mẫu, như giá trị đơn). */
export const MAU_TOI_THIEU_CHOT = 3;
export type Bo = "Tiếp thị" | "Tư vấn bán" | "CSKH";
export type Cach = {
  ma: "khach_moi" | "ti_le_chot" | "gia_tri_don" | "khach_cu_ve" | "khach_den_ngay";
  stt: number; bo: Bo; ten: string; donVi: string;
  /** Giá trị và chỉ tiêu của THÁNG đang xem. thuc = null: chưa có mẫu để tính (ví dụ chưa có khách mới nào nên chưa có giá trị đơn). */
  thang: { thuc: number | null; chiTieu: number | null; mau: Muc };
  /** Lũy kế từ đầu năm tới hết tháng đang xem. */
  nam: { thuc: number | null; chiTieu: number | null; mau: Muc };
  nguon: string; cach: string;
};
export type Ket5W = { thang: number; nam: number; dsThang: { thuc: number; chiTieu: number | null; moi: number; cu: number; mau: Muc }; cach: Cach[]; mau: Muc };

const tong = (ds: number[]) => ds.reduce((a, b) => a + b, 0);
export const soNgayThang = (nam: number, thang: number) => new Date(Date.UTC(nam, thang, 0)).getUTCDate();

/** Tỉ trọng từng tháng theo chỉ tiêu doanh số chi nhánh (mùa Tết cao thì chỉ tiêu khách mới cũng cao). Không có chỉ tiêu tháng nào thì chia đều 1/12. Tháng thiếu chỉ tiêu trong năm có chỉ tiêu khác = 0. */
export function trongSoThang(mt: Record<number, number>): number[] {
  const t = Array.from({ length: 12 }, (_, i) => Math.max(0, mt[i + 1] ?? 0));
  const s = tong(t);
  return s > 0 ? t.map((x) => x / s) : t.map(() => 1 / 12);
}

/** Tiến độ thời gian của tháng đang xem (0..1) giống kpi-giao-tinh: đã qua = 1, đang chạy = (ngày-1+phần ngày)/số ngày, chưa tới = 0. */
export function tienDo(nam: number, thang: number, hom: string, frac = 0): number {
  const k = nam * 12 + thang, h = Number(hom.slice(0, 4)) * 12 + Number(hom.slice(5, 7));
  if (k < h) return 1; if (k > h) return 0;
  return Math.min(1, Math.max(0, (Number(hom.slice(8, 10)) - 1 + frac) / soNgayThang(nam, thang)));
}

/** Số ngày đã trôi qua trong tháng (để chia ra "khách đến mỗi ngày"): tháng đã qua = cả tháng, tháng đang chạy = tới hết hôm qua (hôm nay chưa trọn ngày). */
export function ngayDaQua(nam: number, thang: number, hom: string): number {
  const k = nam * 12 + thang, h = Number(hom.slice(0, 4)) * 12 + Number(hom.slice(5, 7));
  if (k < h) return soNgayThang(nam, thang);
  if (k > h) return 0;
  return Math.max(0, Number(hom.slice(8, 10)) - 1);
}

/** Dựng kết quả 5 ways cho một tháng. `dong` = 12 dòng của bc_5_ways; `mtDs` = chỉ tiêu doanh số chi nhánh theo tháng (1..12); `coChiTieu` = chi nhánh có bộ chỉ tiêu slide (hiện chỉ Vinh). */
/** Tỉ lệ chốt của các dòng bc_chot_luot_den: lượt có mua / lượt đến; dưới MAU_TOI_THIEU_CHOT lượt thì null (chưa đủ mẫu). */
export function tiLeChot(ds: DongChot[]): { den: number; chot: number; tiLe: number | null } {
  const den = tong(ds.map((d) => d.den)), chot = tong(ds.map((d) => d.chot));
  return { den, chot, tiLe: den >= MAU_TOI_THIEU_CHOT ? chot / den : null };
}

/** Tỉ lệ chốt từng tư vấn viên trong tháng (người không có phiếu tư vấn gom vào khoá ""), nhiều lượt đến trước. */
export function chotTheoTuVan(ds: DongChot[], thang: number): { tuVanId: string; den: number; chot: number; tiLe: number | null }[] {
  const m = new Map<string, DongChot[]>();
  for (const d of ds) if (d.thang === thang) { const k = d.tu_van_id ?? ""; m.set(k, [...(m.get(k) ?? []), d]); }
  return [...m.entries()].map(([tuVanId, a]) => ({ tuVanId, ...tiLeChot(a) })).sort((a, b) => b.den - a.den || a.tuVanId.localeCompare(b.tuVanId));
}

export function dung5Ways(o: { dong: DongSql[]; mtDs: Record<number, number>; nam: number; thang: number; hom: string; frac?: number; coChiTieu: boolean; dsKpi?: number | null; chot?: DongChot[] }): Ket5W {
  const { dong, mtDs, nam, thang, hom } = o;
  const w = trongSoThang(mtDs);
  const tien = tienDo(nam, thang, hom, o.frac ?? 0);
  const cuoi = dong.filter((d) => d.thang <= thang);
  const ht = dong.find((d) => d.thang === thang) ?? { thang, ds_tong: 0, ds_moi: 0, khach_moi: 0, moi_mua: 0, cu_ve: 0, khach_den: 0 };
  const wThang = w[thang - 1], wLuyKe = tong(w.slice(0, thang - 1)) + wThang * tien;
  const ct = CHI_TIEU_NAM_VINH;

  // Số đếm theo kỳ: so với tiến độ (chỉ tiêu × tiến độ thời gian), đầu tháng có ân hạn.
  const dem = (thuc: number, chiTieuKy: number | null, tienKy: number): { thuc: number; chiTieu: number | null; mau: Muc } => ({
    thuc, chiTieu: chiTieuKy, mau: chiTieuKy == null ? "chua" : mucBaoDong(thuc, chiTieuKy * tienKy, chiTieuKy, NGUONG_DAU_THANG),
  });
  const kN = (nam: number) => (o.coChiTieu ? nam : null);
  const cMoi = dem(ht.khach_moi, kN(ct.khachMoi.giaTri * wThang), tien);
  const cMoiNam = dem(tong(cuoi.map((d) => d.khach_moi)), kN(ct.khachMoi.giaTri * (tong(w.slice(0, thang))) ), wLuyKe / Math.max(1e-9, tong(w.slice(0, thang))));
  const cCu = dem(ht.cu_ve, kN(ct.khachCuVe.giaTri * wThang), tien);
  const cCuNam = dem(tong(cuoi.map((d) => d.cu_ve)), kN(ct.khachCuVe.giaTri * tong(w.slice(0, thang))), wLuyKe / Math.max(1e-9, tong(w.slice(0, thang))));

  // Giá trị đơn khách mới: so thẳng với chỉ tiêu (không theo tiến độ). Dưới MAU_TOI_THIEU_DON khách mới có mua thì chưa tính (1 khách mua 76 triệu không phải "giá trị đơn trung bình").
  const gt = (ds: number, n: number) => (n >= MAU_TOI_THIEU_DON ? ds / n : null);
  const so = (thuc: number | null): { thuc: number | null; chiTieu: number | null; mau: Muc } => {
    const c = o.coChiTieu ? ct.giaTriDonMoi.giaTri : null;
    return { thuc, chiTieu: c, mau: thuc == null || c == null ? "chua" : mucBaoDong(thuc, c, c) };
  };
  const gThang = so(gt(ht.ds_moi, ht.moi_mua));
  const gNam = so(gt(tong(cuoi.map((d) => d.ds_moi)), tong(cuoi.map((d) => d.moi_mua))));

  // Khách đến mỗi ngày: trung bình trên số ngày đã qua; so thẳng với chỉ tiêu mỗi ngày.
  const nq = ngayDaQua(nam, thang, hom);
  const tbThang = nq > 0 ? ht.khach_den / nq : null;
  const ngayNam = tong(Array.from({ length: thang }, (_, i) => (i + 1 === thang ? nq : soNgayThang(nam, i + 1))));
  const tbNam = ngayNam > 0 ? tong(cuoi.map((d) => d.khach_den)) / ngayNam : null;
  const c4 = o.coChiTieu ? ct.khachDenNgay.giaTri : null;
  // Trung bình mỗi ngày dao động mạnh khi mới có vài ngày: tháng đang chạy và chưa đủ 5 ngày thì không báo đỏ (tối đa vàng).
  const den = (x: number | null, dauThang = false) => {
    const m: Muc = x == null || c4 == null ? "chua" : mucBaoDong(x, c4, c4);
    return { thuc: x, chiTieu: c4, mau: dauThang && m === "do" ? ("vang" as Muc) : m };
  };

  // Tỉ lệ chốt (0428): đọc từ đúng luật hàng đợi "Đến mà không mua". Slide 2026 có hai số tự mâu thuẫn (90% và 44%) nên CHƯA đặt mốc: chờ Sếp chốt.
  const chotThang = tiLeChot((o.chot ?? []).filter((d) => d.thang === thang)), chotNam = tiLeChot((o.chot ?? []).filter((d) => d.thang <= thang));
  const tl = (x: number | null) => ({ thuc: x, chiTieu: null, mau: "chua" as Muc });

  const cach: Cach[] = [
    { ma: "khach_moi", stt: 1, bo: "Tiếp thị", ten: "Khách mới", donVi: "khách", thang: cMoi, nam: cMoiNam, nguon: ct.khachMoi.nguon, cach: "Khách có lần đến hoặc mua ĐẦU TIÊN trong đời rơi vào kỳ này. Chỉ tiêu năm chia theo mùa như chỉ tiêu doanh số." },
    { ma: "ti_le_chot", stt: 2, bo: "Tư vấn bán", ten: "Tỉ lệ chốt", donVi: "%", thang: tl(chotThang.tiLe), nam: tl(chotNam.tiLe), nguon: `Tháng này ${chotThang.chot.toLocaleString("vi-VN")}/${chotThang.den.toLocaleString("vi-VN")} lượt đến có mua. Chưa có mốc: slide ghi hai số khác nhau, chờ chốt.`, cach: `Lượt đến = khách có lịch hoàn thành trong ngày. Có mua = có hoá đơn (cùng ngày hoặc gắn lịch) hoặc trừ buổi thẻ; còn lại là "Đến mà không mua" (cùng luật hàng đợi Chăm sóc). Hôm nay chưa tính. Cần từ ${MAU_TOI_THIEU_CHOT} lượt đến trở lên.` },
    { ma: "gia_tri_don", stt: 3, bo: "Tư vấn bán", ten: "Giá trị đơn khách mới", donVi: "đ/khách", thang: gThang, nam: gNam, nguon: ct.giaTriDonMoi.nguon, cach: `Doanh số của khách mới trong tháng đầu chia cho số khách mới có mua. Cần từ ${MAU_TOI_THIEU_DON} khách mới có mua trở lên mới tính, ít hơn thì chưa đủ mẫu.` },
    { ma: "khach_cu_ve", stt: 4, bo: "CSKH", ten: "Khách cũ quay lại", donVi: "khách", thang: cCu, nam: cCuNam, nguon: ct.khachCuVe.nguon, cach: `Khách vắng từ ${NGAY_VANG_KHACH_CU} ngày trở lên (không check-in, không hoá đơn) rồi quay lại trong kỳ.` },
    { ma: "khach_den_ngay", stt: 5, bo: "CSKH", ten: "Khách đến mỗi ngày", donVi: "khách/ngày", thang: den(tbThang, tien < 1 && nq < 5), nam: den(tbNam, tien < 1 && nq < 5), nguon: ct.khachDenNgay.nguon, cach: "Mỗi khách mỗi ngày có check-in hoặc hoá đơn tính 1 lượt, chia cho số ngày đã qua." },
  ];
  const dsChi = mtDs[thang] ?? null;
  // Doanh số tháng lấy đúng số của thanh đầu trang / Chỉ tiêu theo cấp (dsKpi) để các màn không lệch nhau; phần khách mới/cũ chia theo tỷ lệ hoá đơn.
  const dsThuc = o.dsKpi != null ? Math.round(o.dsKpi) : ht.ds_tong;
  const dsMoi = o.dsKpi != null ? (ht.ds_tong > 0 ? Math.round(dsThuc * Math.min(1, ht.ds_moi / ht.ds_tong)) : 0) : ht.ds_moi;
  const dsMau: Muc = dsChi == null || dsChi <= 0 ? "chua" : mucBaoDong(dsThuc, dsChi * tien, dsChi, NGUONG_DAU_THANG);
  return { thang, nam, dsThang: { thuc: dsThuc, chiTieu: dsChi && dsChi > 0 ? dsChi : null, moi: dsMoi, cu: dsThuc - dsMoi, mau: dsMau }, cach, mau: mucXauNhat(dsMau, ...cach.map((c) => c.thang.mau)) };
}

/** Định dạng nhanh cho giao diện. */
export const gonSo = (x: number | null, donVi: string): string => {
  if (x == null) return "—";
  if (donVi === "%") return `${Math.round(x * 100)}%`;
  if (donVi.startsWith("đ")) return x >= 1e9 ? `${(x / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} tỷ` : `${(x / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} triệu`;
  return x.toLocaleString("vi-VN", { maximumFractionDigits: donVi.includes("ngày") ? 1 : 0 });
};

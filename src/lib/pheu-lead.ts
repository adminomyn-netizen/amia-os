/** Phễu Lead → Doanh thu (0381, chị Lâm 08/12/2026): gom các dòng bc_pheu_lead (mỗi lead một dòng) theo nguồn / chiến dịch / người phụ trách,
 *  ghép chi phí quảng cáo để ra CPL, chi phí mỗi khách đến, ROAS. Hàm thuần (không đọc DB) để test được. */

export type DongPheu = {
  nguon_id: string | null; chien_dich_id: string | null; owner_id: string | null;
  da_lien_he: boolean; dat_lich: boolean; da_den: boolean; da_mua: boolean;
  doanh_thu: number | string | null; phut_phan_hoi: number | string | null;
};
export type ChiPhiCd = { chien_dich_id: string; chi_phi: number | string };

export type NhomPheu = {
  khoa: string; lead: number; lienHe: number; datLich: number; daDen: number; mua: number; doanhThu: number;
  /** null = không gắn được chi phí cho nhóm này (vd theo người phụ trách). */
  chiPhi: number | null; cpl: number | null; cpDen: number | null; roas: number | null;
  /** Phút từ lúc lead phát sinh đến lần liên hệ đầu, trung vị (bỏ lead chưa liên hệ và số âm do dữ liệu cũ). */
  phanHoiTrungVi: number | null;
};

/** Trung vị; mảng rỗng → null. */
export function trungVi(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b), g = Math.floor(s.length / 2);
  return s.length % 2 ? s[g] : (s[g - 1] + s[g]) / 2;
}

/** Tỉ lệ a/b (0..1); b = 0 → null. */
export const tiLe = (a: number, b: number) => (b > 0 ? a / b : null);

function tinhNhom(khoa: string, ds: DongPheu[], chiPhi: number | null): NhomPheu {
  let lienHe = 0, datLich = 0, daDen = 0, mua = 0, doanhThu = 0;
  const phut: number[] = [];
  for (const d of ds) {
    if (d.da_lien_he) lienHe++;
    if (d.dat_lich) datLich++;
    if (d.da_den) daDen++;
    if (d.da_mua) mua++;
    doanhThu += Number(d.doanh_thu ?? 0) || 0;
    const p = d.phut_phan_hoi == null ? NaN : Number(d.phut_phan_hoi);
    if (Number.isFinite(p) && p >= 0) phut.push(p);
  }
  const lead = ds.length;
  return {
    khoa, lead, lienHe, datLich, daDen, mua, doanhThu, chiPhi,
    cpl: chiPhi != null && lead > 0 ? Math.round(chiPhi / lead) : null,
    cpDen: chiPhi != null && daDen > 0 ? Math.round(chiPhi / daDen) : null,
    roas: chiPhi != null && chiPhi > 0 ? doanhThu / chiPhi : null,
    phanHoiTrungVi: trungVi(phut),
  };
}

/** Gom theo khoá (null/undefined → "" = chưa gắn). `chiPhi` có thì nhóm lấy chi phí theo khoá (khoá có chi phí mà không có lead vẫn hiện một dòng);
 *  không có thì chi phí nhóm là null. Sắp nhiều lead lên trước, rồi doanh thu. */
export function gomPheu(ds: DongPheu[], khoa: (d: DongPheu) => string | null | undefined, chiPhi?: Map<string, number>): NhomPheu[] {
  const m = new Map<string, DongPheu[]>();
  for (const d of ds) {
    const k = khoa(d) ?? "";
    const a = m.get(k);
    if (a) a.push(d); else m.set(k, [d]);
  }
  if (chiPhi) for (const [k, v] of chiPhi) if (v > 0 && !m.has(k)) m.set(k, []);
  return [...m.entries()]
    .map(([k, a]) => tinhNhom(k, a, chiPhi ? chiPhi.get(k) ?? 0 : null))
    .sort((a, b) => b.lead - a.lead || b.doanhThu - a.doanhThu || (b.chiPhi ?? 0) - (a.chiPhi ?? 0));
}

/** Dòng tổng của cả kỳ. */
export const tongPheu = (ds: DongPheu[], chiPhi: number | null) => tinhNhom("", ds, chiPhi);

/** Cộng chi phí quảng cáo theo khoá suy ra từ chiến dịch (vd chính chiến dịch, hoặc nguồn của chiến dịch). Khoá null → "" (chưa gắn). */
export function chiPhiTheo(cp: ChiPhiCd[], khoaCd: (chienDichId: string) => string | null | undefined): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of cp) {
    const k = khoaCd(r.chien_dich_id) ?? "";
    m.set(k, (m.get(k) ?? 0) + (Number(r.chi_phi) || 0));
  }
  return m;
}

/** Chỉ tiêu Đợt 1 CRM (Sếp chốt câu 10, 24/12/2026): 3 số theo TUẦN phát sinh lead (thứ Hai → Chủ nhật, giờ Việt Nam).
 *  Phản hồi đầu = trung vị phút từ lúc lead phát sinh tới lần liên hệ đầu (phút đồng hồ, như cột phễu; chưa trừ giờ đóng cửa).
 *  Tỉ lệ ra lịch = lead có lịch / lead đã liên hệ được. Tỉ lệ đến = lead đã đến / lead có lịch. */
export type DongTuanVao = { phat_sinh: string | null; phut_phan_hoi: number | string | null; da_lien_he: boolean; dat_lich: boolean; da_den: boolean };
export type ChiTieuTuan = { tuan: string; lead: number; lienHe: number; datLich: number; daDen: number; phanHoiTrungVi: number | null; tiLeRaLich: number | null; tiLeDen: number | null };

/** Thứ Hai (YYYY-MM-DD) của tuần chứa thời điểm `iso`, theo giờ Việt Nam. */
export function dauTuanVN(iso: string): string {
  const d = new Date(Date.parse(iso) + 7 * 3600e3);
  const lui = (d.getUTCDay() + 6) % 7;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - lui)).toISOString().slice(0, 10);
}

export function chiTieuTheoTuan(ds: DongTuanVao[]): ChiTieuTuan[] {
  const m = new Map<string, DongTuanVao[]>();
  for (const d of ds) {
    if (!d.phat_sinh) continue;
    const k = dauTuanVN(d.phat_sinh);
    const a = m.get(k);
    if (a) a.push(d); else m.set(k, [d]);
  }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([tuan, a]) => {
    const lienHe = a.filter((d) => d.da_lien_he).length, datLich = a.filter((d) => d.dat_lich).length, daDen = a.filter((d) => d.da_den).length;
    const phut = a.map((d) => (d.phut_phan_hoi == null ? NaN : Number(d.phut_phan_hoi))).filter((p) => Number.isFinite(p) && p >= 0);
    return { tuan, lead: a.length, lienHe, datLich, daDen, phanHoiTrungVi: trungVi(phut), tiLeRaLich: tiLe(datLich, lienHe), tiLeDen: tiLe(daDen, datLich) };
  });
}

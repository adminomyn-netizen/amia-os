/** Chia chi phí quảng cáo theo chi nhánh (P0-B "0441", Sếp 25/12/2026). Hàm thuần, không đọc DB, để test được.
 *
 *  Trước đây chi_phi_qc_ngay không có cột chi nhánh: lọc một chi nhánh thì cộng NGUYÊN chi phí mọi chiến dịch dùng chung
 *  (chiến dịch không gắn chi nhánh) vào chi nhánh đó → mỗi chi nhánh đều gánh 100%, cộng các chi nhánh lớn hơn tổng thật.
 *
 *  Luật chia (Sếp chốt câu 7 ngày 25/12/2026 — đổi luật chỉ sửa ở đây):
 *   0. Chỉ có MỘT chi nhánh đang hoạt động (hiện tại: chỉ AMIA Vinh chạy quảng cáo) → mọi chiến dịch dùng chung 100% về chi nhánh đó.
 *   1. Chiến dịch gắn chi nhánh → 100% về chi nhánh đó.
 *   Mục 2–3 dành cho lúc có từ 2 chi nhánh hoạt động trở lên (Sếp: "chỉ khi có chi nhánh mới mới chia"):
 *   2. Chiến dịch dùng chung → chia theo số lead mới của CHÍNH chiến dịch đó ở từng chi nhánh trong kỳ.
 *   3. Chiến dịch dùng chung mà kỳ này không có lead nào → chia theo tổng lead mới của mọi chiến dịch trong kỳ theo chi nhánh;
 *      kỳ không có lead nào → chia đều cho các chi nhánh đang hoạt động.
 *   Chia theo đồng nguyên, phần lẻ dồn theo phần dư lớn nhất → tổng các chi nhánh LUÔN bằng tổng gốc của chiến dịch.
 *   Chi nhánh ngừng hoạt động (giữ lịch sử) vẫn nhận phần theo lead nếu có lead trong kỳ; không nhận phần chia đều. */

export type DongChiPhi = { chien_dich_id: string; chi_phi: number | string };
export type LeadCn = { chien_dich_id: string | null; chi_nhanh_id: string | null };

/** Chia nguyên `tong` theo trọng số; phần lẻ dồn cho phần dư lớn nhất (hoà thì theo thứ tự khoá). Tổng ra = tong. */
export function chiaNguyen(tong: number, trongSo: Map<string, number>): Map<string, number> {
  const ra = new Map<string, number>();
  const khoa = [...trongSo.keys()].filter((k) => (trongSo.get(k) ?? 0) > 0).sort();
  const tongTs = khoa.reduce((s, k) => s + (trongSo.get(k) ?? 0), 0);
  if (!khoa.length || tongTs <= 0 || !tong) return ra;
  let da = 0;
  const du: { k: string; r: number }[] = [];
  for (const k of khoa) {
    const chinh = (tong * (trongSo.get(k) ?? 0)) / tongTs, nguyen = Math.floor(chinh);
    ra.set(k, nguyen); da += nguyen; du.push({ k, r: chinh - nguyen });
  }
  du.sort((a, b) => b.r - a.r || (a.k < b.k ? -1 : 1));
  for (let i = 0; i < tong - da; i++) { const k = du[i % du.length].k; ra.set(k, (ra.get(k) ?? 0) + 1); }
  return ra;
}

/** Chi phí theo (chiến dịch, chi nhánh) trong kỳ. Trả map chien_dich_id → (chi_nhanh_id → tiền).
 *  `cnCuaCd`: chi nhánh gắn của chiến dịch (null = dùng chung). `leadMoi`: lead mới trong kỳ (mọi chi nhánh). */
export function phanBoChiPhiQc(
  cp: DongChiPhi[], cnCuaCd: (chienDichId: string) => string | null | undefined, leadMoi: LeadCn[], cnHoatDong: string[],
): Map<string, Map<string, number>> {
  const tongCd = new Map<string, number>();
  for (const r of cp) tongCd.set(r.chien_dich_id, (tongCd.get(r.chien_dich_id) ?? 0) + (Number(r.chi_phi) || 0));
  const theoCd = new Map<string, Map<string, number>>(), chung = new Map<string, number>();
  for (const l of leadMoi) {
    if (!l.chi_nhanh_id) continue;
    chung.set(l.chi_nhanh_id, (chung.get(l.chi_nhanh_id) ?? 0) + 1);
    if (!l.chien_dich_id) continue;
    const m = theoCd.get(l.chien_dich_id) ?? new Map<string, number>();
    m.set(l.chi_nhanh_id, (m.get(l.chi_nhanh_id) ?? 0) + 1);
    theoCd.set(l.chien_dich_id, m);
  }
  const deu = new Map(cnHoatDong.map((c) => [c, 1]));
  const ra = new Map<string, Map<string, number>>();
  for (const [cd, tong] of tongCd) {
    const gan = cnCuaCd(cd);
    if (gan) { ra.set(cd, new Map([[gan, tong]])); continue; }
    if (cnHoatDong.length === 1) { ra.set(cd, new Map([[cnHoatDong[0], tong]])); continue; }
    const ts = theoCd.get(cd)?.size ? theoCd.get(cd)! : chung.size ? chung : deu;
    const chia = chiaNguyen(tong, ts);
    // Không có chi nhánh nào để chia (không lead, không chi nhánh hoạt động) → để "" (chưa phân bổ) cho tổng không hụt.
    ra.set(cd, chia.size || !tong ? chia : new Map([["", tong]]));
  }
  return ra;
}

/** Dòng chi phí (chien_dich_id, chi_phi) đã chia cho MỘT chi nhánh; cn = null → nguyên tổng theo chiến dịch (không chia). */
export function chiPhiCuaChiNhanh(phanBo: Map<string, Map<string, number>>, cn: string | null): DongChiPhi[] {
  const ra: DongChiPhi[] = [];
  for (const [cd, m] of phanBo) {
    const so = cn ? m.get(cn) ?? 0 : [...m.values()].reduce((s, x) => s + x, 0);
    if (so) ra.push({ chien_dich_id: cd, chi_phi: so });
  }
  return ra;
}

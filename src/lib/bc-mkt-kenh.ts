/** Báo cáo Marketing theo kênh (/marketing/bao-cao/kenh): lead → hẹn → đến → mua, chi phí quảng cáo, CPL, CAC, doanh số. Hàm thuần để test.
 *  Lead / hẹn / đến / mua lấy từ bc_pheu_lead (mỗi lead một dòng) như /marketing/pheu. */

export type DongLead = { lead_id: string; nguon_id: string | null; chien_dich_id: string | null; dat_lich: boolean; da_den: boolean; da_mua: boolean };
export type TienLead = { doanhSo: number; thucThu: number };
export type HangKenh = {
  khoa: string; lead: number; hen: number; den: number; mua: number; doanhSo: number; thucThu: number;
  /** null = nhóm không gắn chi phí quảng cáo. */
  chiPhi: number | null;
  /** Giá mỗi lead / mỗi khách mua; null khi chi phí bằng 0 hoặc không có lead / khách mua (màn hiện "—"). */
  cpl: number | null; cac: number | null;
  /** Tỉ lệ từng bước (0..1), tính trên đúng những người đã qua bước trước nên không vượt 100% (khách mua thẳng không qua hẹn không tính vào "đến → mua"). */
  leadHen: number | null; henDen: number | null; denMua: number | null; leadMua: number | null;
};

const chia = (a: number, b: number) => (b > 0 ? a / b : null);
/** Giá mỗi đơn vị: chi phí 0 hoặc không có chi phí thì không có giá (không hiện "0 đ"). */
export const giaMoi = (chiPhi: number | null, so: number) => (chiPhi != null && chiPhi > 0 && so > 0 ? Math.round(chiPhi / so) : null);

function tinh(khoa: string, ds: DongLead[], chiPhi: number | null, tien: Map<string, TienLead>): HangKenh {
  let hen = 0, den = 0, mua = 0, henDen = 0, denMua = 0, doanhSo = 0, thucThu = 0;
  for (const d of ds) {
    if (d.dat_lich) hen++;
    if (d.da_den) den++;
    if (d.da_mua) mua++;
    if (d.dat_lich && d.da_den) henDen++;
    if (d.da_den && d.da_mua) denMua++;
    const t = tien.get(d.lead_id);
    if (t) { doanhSo += t.doanhSo; thucThu += t.thucThu; }
  }
  const lead = ds.length;
  return { khoa, lead, hen, den, mua, doanhSo, thucThu, chiPhi, cpl: giaMoi(chiPhi, lead), cac: giaMoi(chiPhi, mua),
    leadHen: chia(hen, lead), henDen: chia(henDen, hen), denMua: chia(denMua, den), leadMua: chia(mua, lead) };
}

/** Gom theo khoá ("" = chưa gắn). Khoá chỉ có chi phí mà không có lead vẫn hiện một dòng. `chiPhi` không truyền = không tính chi phí. */
export function gomKenh(ds: DongLead[], khoa: (d: DongLead) => string | null, tien: Map<string, TienLead>, chiPhi?: Map<string, number>): HangKenh[] {
  const m = new Map<string, DongLead[]>();
  for (const d of ds) {
    const k = khoa(d) ?? "";
    const a = m.get(k);
    if (a) a.push(d); else m.set(k, [d]);
  }
  if (chiPhi) for (const [k, v] of chiPhi) if (v > 0 && !m.has(k)) m.set(k, []);
  return [...m].map(([k, a]) => tinh(k, a, chiPhi ? chiPhi.get(k) ?? 0 : null, tien))
    .sort((a, b) => b.lead - a.lead || b.mua - a.mua || (b.chiPhi ?? 0) - (a.chiPhi ?? 0));
}

export const tongKenh = (ds: DongLead[], tien: Map<string, TienLead>, chiPhi: number | null) => tinh("", ds, chiPhi, tien);

/** Doanh số và thực thu của từng lead từ hoá đơn gắn lead (tên số tiền chị Dung chốt 19/12):
 *  - Doanh số = tổng đơn hoàn thành (v_hd_doanh_thu: kể cả nợ, bỏ số dư đầu) trừ phần trả bằng thẻ tiền.
 *  - Thực thu = thu trừ hoàn, không tính thẻ tiền và Ship COD chưa về quỹ. */
export function tienTheoLead(
  hoaDon: { id: string; lead_id: string | null }[],
  doanhThu: { hoa_don_id: string | null; tong_don: number | null; tru_the: number | null }[],
  thanhToan: { hoa_don_id: string; loai: string; so_tien: number; phuong_thuc: string }[],
): Map<string, TienLead> {
  const leadCua = new Map(hoaDon.flatMap((h) => (h.lead_id ? [[h.id, h.lead_id] as const] : [])));
  const ra = new Map<string, TienLead>();
  const o = (hd: string | null) => {
    const l = hd ? leadCua.get(hd) : undefined;
    if (!l) return null;
    let x = ra.get(l);
    if (!x) ra.set(l, (x = { doanhSo: 0, thucThu: 0 }));
    return x;
  };
  for (const r of doanhThu) { const x = o(r.hoa_don_id); if (x) x.doanhSo += Number(r.tong_don ?? 0) - Number(r.tru_the ?? 0); }
  for (const t of thanhToan) {
    if (t.phuong_thuc === "the_tien" || t.phuong_thuc === "ship_cod") continue;
    const x = o(t.hoa_don_id);
    if (x) x.thucThu += (t.loai === "thu" ? 1 : -1) * Number(t.so_tien);
  }
  return ra;
}

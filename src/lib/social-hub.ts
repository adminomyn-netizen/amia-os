/** Social Hub đợt 1 (26/12/2026, spec 01_SPEC_DAU_NOI_SOCIAL P1): hàm thuần cho Hộp thư 3 cột, Khách cần xử lý, Hiệu quả theo nguồn.
 *  CHỈ ĐỌC: không gửi tin / gắn thẻ / phân công lên Pancake. Dữ liệu từ hop_thu_* (máy đồng bộ Pancake ghi), lead, lich_hen, bc_pheu_lead. */

export type TinGon = { hoi_thoai_id: string; huong: string; tao_luc: string };
/** Trạng thái trả lời của một hội thoại, tính từ tin trong DB (không phải cờ "đã xem" của Pancake). */
export type TraLoi = { chuaTraLoi: boolean; khachChoTu: string | null; tinCuoiHuong: "den" | "di" | null };

/** Từ các tin (mọi hội thoại, thứ tự bất kỳ): hội thoại nào tin cuối là của khách thì "chưa trả lời", kèm lúc tin khách ĐẦU TIÊN sau lần page trả lời cuối.
 *  Lưu ý: tin page gồm cả tin tự động (bot) vì Pancake không tách được; nên "đã trả lời" có thể là bot trả lời. */
export function tinhTraLoi(tin: TinGon[]): Map<string, TraLoi> {
  const theo = new Map<string, TinGon[]>();
  for (const t of tin) { const a = theo.get(t.hoi_thoai_id); if (a) a.push(t); else theo.set(t.hoi_thoai_id, [t]); }
  const ra = new Map<string, TraLoi>();
  for (const [id, ds] of theo) {
    ds.sort((a, b) => (a.tao_luc < b.tao_luc ? -1 : a.tao_luc > b.tao_luc ? 1 : 0));
    const cuoi = ds[ds.length - 1];
    if (!cuoi || cuoi.huong !== "den") { ra.set(id, { chuaTraLoi: false, khachChoTu: null, tinCuoiHuong: cuoi ? "di" : null }); continue; }
    let i = ds.length - 1;
    while (i > 0 && ds[i - 1].huong === "den") i--;
    ra.set(id, { chuaTraLoi: true, khachChoTu: ds[i].tao_luc, tinCuoiHuong: "den" });
  }
  return ra;
}

/** Che số điện thoại: 0912345678 → 0912***678. Ngắn quá thì che hết. */
export function anSdt(s: string | null | undefined): string | null {
  const d = String(s ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.length < 7) return "***";
  return `${d.slice(0, 4)}***${d.slice(-3)}`;
}

export const LOC_HOP_THU = [
  { ma: "tat_ca", nhan: "Tất cả" },
  { ma: "chua_tra_loi", nhan: "Chưa trả lời (30 ngày)" },
  { ma: "chua_doc", nhan: "Chưa đọc" },
  { ma: "cua_toi", nhan: "Của tôi" },
  { ma: "chua_giao", nhan: "Chưa giao" },
  { ma: "chua_noi", nhan: "Chưa nối khách/lead" },
] as const;
export type MaLoc = (typeof LOC_HOP_THU)[number]["ma"];
export const laMaLoc = (s: unknown): s is MaLoc => LOC_HOP_THU.some((l) => l.ma === s);

export type DongHopThu = {
  id: string; kenh: string; ten_khach: string | null; tin_cuoi: string | null; sdt: string | null;
  chua_doc: number; khach_id: string | null; lead_id: string | null;
  /** Người phụ trách = owner của lead đã nối (CRM AMIA). Hội thoại chưa nối lead thì null = chưa giao. */
  owner_id: string | null;
  chuaTraLoi: boolean;
};

/** Lọc danh sách hội thoại theo nút lọc + kênh + người phụ trách + tìm (tên / số cuối SĐT / đoạn tin cuối, không dấu). */
export function locHopThu<T extends DongHopThu>(ds: T[], o: { loc: MaLoc; kenh?: string | null; nguoi?: string | null; toi?: string | null; q?: string | null; boDau: (s: string) => string }): T[] {
  const q = o.q ? o.boDau(o.q.trim()) : "";
  return ds.filter((h) => {
    if (o.kenh && h.kenh !== o.kenh) return false;
    if (o.nguoi && h.owner_id !== o.nguoi) return false;
    switch (o.loc) {
      case "chua_tra_loi": if (!h.chuaTraLoi) return false; break;
      case "chua_doc": if (h.chua_doc <= 0) return false; break;
      case "cua_toi": if (!o.toi || h.owner_id !== o.toi) return false; break;
      case "chua_giao": if (h.owner_id) return false; break;
      case "chua_noi": if (h.khach_id || h.lead_id) return false; break;
    }
    if (!q) return true;
    const so = (h.sdt ?? "").replace(/\D/g, "");
    return o.boDau(h.ten_khach ?? "").includes(q) || o.boDau(h.tin_cuoi ?? "").includes(q) || (/^\d{3,}$/.test(q) && so.endsWith(q));
  });
}

/** Phút đã chờ → chữ ngắn: 25 phút, 3,5 giờ, 2 ngày. */
export function choDep(phut: number): string {
  if (phut < 60) return `${Math.max(0, Math.round(phut))} phút`;
  if (phut < 1440) return `${(phut / 60).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ`;
  return `${Math.floor(phut / 1440)} ngày`;
}

/** Lý do nối/gỡ khách: bắt buộc, 5–500 ký tự (khớp ràng buộc của 0441). */
export function kiemLyDo(s: string): string | null {
  const t = s.trim();
  if (t.length < 5) return "Ghi lý do (ít nhất 5 ký tự), ví dụ: khách tự gửi SĐT trong tin, đã gọi xác nhận.";
  if (t.length > 500) return "Lý do tối đa 500 ký tự.";
  return null;
}

/** Mã khách hoặc SĐT để nối: SĐT chuẩn về 0xxxxxxxxx; còn lại coi là mã khách (viết hoa). */
export function phanLoaiTimKhach(s: string, chuanSdt: (s: string) => string): { sdt: string } | { ma: string } | null {
  const t = s.trim();
  if (!t) return null;
  const so = chuanSdt(t);
  if (/^0\d{9,10}$/.test(so)) return { sdt: so };
  if (/^[A-Za-z0-9._-]{2,40}$/.test(t)) return { ma: t.toUpperCase() };
  return null;
}

/** Hàng đợi "Khách cần xử lý" (view trên lead CRM hiện có, không pipeline mới). */
export const HANG_DOI = [
  { ma: "chua_phan", nhan: "Chưa phân người" },
  { ma: "can_tra_loi", nhan: "Cần trả lời" },
  { ma: "can_hen", nhan: "Cần gọi / hẹn" },
  { ma: "den_han", nhan: "Đến hạn" },
  { ma: "khach_hen", nhan: "Khách có hẹn" },
  { ma: "da_dong", nhan: "Đã đóng / sai nhu cầu" },
] as const;
export type MaHangDoi = (typeof HANG_DOI)[number]["ma"];

export type LeadHangDoi = {
  id: string; ket_qua: string | null; owner_id: string | null; trang_thai_phan_bo: string | null;
  nhac_som_nhat: string | null; han_tac_vu: string | null; hen_sap_toi: string | null; da_dat_lich: boolean; chua_tra_loi: boolean;
};

/** Một lead có thể nằm ở nhiều hàng; lead đã đóng (won/lost) hoặc trùng/không hợp lệ chỉ ở "Đã đóng". `bayGio` ISO. */
export function hangCuaLead(l: LeadHangDoi, bayGio: string): MaHangDoi[] {
  const dong = l.ket_qua === "won" || l.ket_qua === "lost" || l.trang_thai_phan_bo === "lead_trung" || l.trang_thai_phan_bo === "khong_hop_le";
  if (dong) return ["da_dong"];
  const ra: MaHangDoi[] = [];
  if (!l.owner_id) ra.push("chua_phan");
  if (l.chua_tra_loi) ra.push("can_tra_loi");
  if (!l.da_dat_lich && !l.hen_sap_toi) ra.push("can_hen");
  const han = [l.nhac_som_nhat, l.han_tac_vu].filter((x): x is string => !!x).sort()[0];
  if (han && han <= bayGio) ra.push("den_han");
  if (l.hen_sap_toi) ra.push("khach_hen");
  return ra;
}

export type VanHanh = { hoiThoaiMoi: string[]; daTraLoi: number; phanHoiTrungViPhut: number | null };
/** Góc vận hành (Hiệu quả): hội thoại MỚI trong kỳ = tin đầu tiên của hội thoại nằm trong [tu, den) (không theo inserted_at của Pancake, bị đặt lại khi đăng nhập lại).
 *  Phản hồi đầu = từ tin khách đầu tiên đến tin trang đầu tiên sau đó; trung vị trên hội thoại đã được trả lời. Tin trang có thể là bot (Pancake không tách). */
export function tomTatVanHanh(tin: TinGon[], tuIso: string, denIso: string): VanHanh {
  const theo = new Map<string, TinGon[]>();
  for (const t of tin) { const a = theo.get(t.hoi_thoai_id); if (a) a.push(t); else theo.set(t.hoi_thoai_id, [t]); }
  const moi: string[] = [], phut: number[] = [];
  for (const [id, ds] of theo) {
    ds.sort((a, b) => (a.tao_luc < b.tao_luc ? -1 : a.tao_luc > b.tao_luc ? 1 : 0));
    const dau = Date.parse(ds[0].tao_luc);
    if (!(dau >= Date.parse(tuIso) && dau < Date.parse(denIso))) continue;
    moi.push(id);
    const k = ds.find((t) => t.huong === "den");
    if (!k) continue;
    const tra = ds.find((t) => t.huong === "di" && t.tao_luc > k.tao_luc);
    if (tra) phut.push((Date.parse(tra.tao_luc) - Date.parse(k.tao_luc)) / 60000);
  }
  phut.sort((a, b) => a - b);
  const g = Math.floor(phut.length / 2);
  return { hoiThoaiMoi: moi, daTraLoi: phut.length, phanHoiTrungViPhut: phut.length ? (phut.length % 2 ? phut[g] : (phut[g - 1] + phut[g]) / 2) : null };
}

/** Giờ hiện tại (ms) — tách hàm để trang máy chủ tính "đã chờ bao lâu" mà không gọi Date.now() trực tiếp trong lúc dựng. */
export const bayGioMs = () => Date.now();

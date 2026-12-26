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
  { ma: "chua_tra_loi", nhan: "Chưa trả lời" },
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
  /** 0442: 'tin_rieng' | 'binh_luan'. Chưa chạy 0442 thì không có (= tin riêng). */
  loai?: string | null;
};

/** Lọc danh sách hội thoại theo nút lọc + kênh + người phụ trách + tìm (tên / số cuối SĐT / đoạn tin cuối, không dấu). */
export function locHopThu<T extends DongHopThu>(ds: T[], o: { loc: MaLoc; kenh?: string | null; loai?: string | null; nguoi?: string | null; toi?: string | null; q?: string | null; boDau: (s: string) => string }): T[] {
  const q = o.q ? o.boDau(o.q.trim()) : "";
  return ds.filter((h) => {
    if (o.kenh && h.kenh !== o.kenh) return false;
    if (o.loai && (h.loai ?? "tin_rieng") !== o.loai) return false;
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

/** Chữ cái cho ảnh đại diện khi không có ảnh (Pancake không trả ảnh khách qua API công khai): "Nguyễn Thị An" → "NA". */
export function chuCaiDau(ten: string | null | undefined): string {
  const t = String(ten ?? "").trim().split(/\s+/).filter(Boolean);
  if (!t.length) return "?";
  return (t.length === 1 ? t[0].slice(0, 2) : t[0][0] + t[t.length - 1][0]).toUpperCase();
}

/** Màu nền ảnh đại diện cố định theo tên (cùng khách luôn cùng màu). Trả chỉ số 0..n-1. */
export function soMau(chuoi: string, n: number): number {
  let h = 0;
  for (const c of chuoi) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return h % n;
}

/** Giờ ngắn kiểu app chat (giờ VN): hôm nay "14:05", hôm qua "Hôm qua", trong 7 ngày "T6", xa hơn "24/12". */
export function gioNgan(iso: string | null | undefined, bayGio: number): string {
  if (!iso) return "";
  const vn = (ms: number) => new Date(ms + 7 * 3600000);
  const d = vn(Date.parse(iso)), n = vn(bayGio);
  const ngay = (x: Date) => Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate());
  const lech = Math.round((ngay(n) - ngay(d)) / 86400000);
  if (lech <= 0) return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  if (lech === 1) return "Hôm qua";
  if (lech < 7) return ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][d.getUTCDay()];
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Khách hỏi giá / ưu đãi (không dấu, chữ thường). */
const HOI_GIA = /\bbao nhieu\b|\bbn (tien|k|ạ|a|vay)\b|\bgia (bao|the nao|sao|ca|nhieu|bn|goi|lieu trinh|dich vu|nhu the nao)\b|\b(bang|bao) gia\b|\bchi phi\b|\bnhieu tien\b|\buu dai\b|\bkhuyen mai\b|\bgia\s*\?|\bhet bao\b/;

export type NguCanhGoiY = {
  chuaTraLoi: boolean; phutCho: number | null; coSdt: boolean; coKhach: boolean;
  lead: { ketQua: string; daDatLich: boolean } | null;
  henSapToi: string | null; // ISO lịch hẹn sắp tới (chưa huỷ)
  goiConBuoi: { ten: string; con: number }[];
  ngayTuLanDenCuoi: number | null;
  tinKhachGanDay: string[]; // vài tin khách gần nhất (đã bỏ dấu, chữ thường)
};
export type GoiY = { ma: string; muc: "gap" | "nen"; chu: string };

/** Gợi ý việc tiếp theo cho người trực chat (chỉ là gợi ý, không tự làm gì). Tối đa 3, việc gấp lên trước. */
export function goiYViecTiep(c: NguCanhGoiY): GoiY[] {
  const ra: GoiY[] = [];
  if (c.chuaTraLoi && (c.phutCho ?? 0) >= 10) ra.push({ ma: "tra_loi", muc: "gap", chu: `Khách đã chờ ${choDep(c.phutCho ?? 0)}: trả lời ngay trên Pancake` });
  const hoiGia = c.tinKhachGanDay.some((t) => HOI_GIA.test(t));
  const conGoi = c.goiConBuoi.filter((g) => g.con > 0);
  if (!c.coSdt && !c.coKhach) ra.push({ ma: "xin_sdt", muc: hoiGia ? "gap" : "nen", chu: hoiGia ? "Khách hỏi giá nhưng chưa để số: xin SĐT để tư vấn và tạo lead" : "Chưa có SĐT: xin số để tạo lead" });
  else if (c.coSdt && !c.lead && !c.coKhach) ra.push({ ma: "tao_lead", muc: "gap", chu: "Đã có SĐT nhưng chưa có lead: tạo lead từ hội thoại" });
  if (!c.henSapToi) {
    if (hoiGia && (c.coSdt || c.coKhach)) ra.push({ ma: "hen", muc: "gap", chu: "Khách hỏi giá, chưa có hẹn: gọi tư vấn và mời đặt lịch" });
    else if (c.lead?.ketQua === "open" && !c.lead.daDatLich) ra.push({ ma: "hen", muc: "nen", chu: "Lead đang chăm, chưa đặt lịch: gọi hẹn" });
    if (conGoi.length) ra.push({ ma: "nhac_buoi", muc: "nen", chu: `Khách còn ${conGoi[0].con} buổi ${conGoi[0].ten}${conGoi.length > 1 ? ` (+${conGoi.length - 1} gói)` : ""}: nhắc đặt buổi tiếp` });
    else if (c.coKhach && (c.ngayTuLanDenCuoi ?? 0) >= 60) ra.push({ ma: "quay_lai", muc: "nen", chu: `Khách cũ ${c.ngayTuLanDenCuoi} ngày chưa quay lại: mời quay lại` });
  } else ra.push({ ma: "xac_nhan", muc: "nen", chu: "Đã có hẹn sắp tới: nhắn xác nhận trước 1 ngày" });
  return ra.sort((a, b) => (a.muc === b.muc ? 0 : a.muc === "gap" ? -1 : 1)).slice(0, 3);
}

/** Che SĐT khách gõ trong nội dung tin (Hộp thư luôn che SĐT): "0912 345 678" / "+84912345678" → "0912***678". Số khác (giá, mã) giữ nguyên. */
export function cheSdtTrongChu(s: string): string {
  return s.replace(/(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){8,10}(?!\d)/g, (m) => {
    let d = m.replace(/\D/g, "");
    if (d.startsWith("84")) d = "0" + d.slice(2);
    return /^0\d{9,10}$/.test(d) ? `${d.slice(0, 4)}***${d.slice(-3)}` : m;
  });
}

// Số đếm trên Lịch hẹn / Sơ đồ chỗ (so sánh Seoul Spa 24/12/2026, mục 1 và 3). Hàm thuần, không gọi DB.
import { boDau } from "@/lib/dinh-dang";

/** Lịch "còn hiệu lực" trong ngày: mọi trạng thái trừ Đã huỷ / Khách không đến (cùng nghĩa homLich ở /lich-hen). Lịch đã Hoàn thành vẫn tính. */
export const lichConHieuLuc = (l: { trang_thai: string }) => l.trang_thai !== "huy" && l.trang_thai !== "khong_den";

export const KHU_CHUA_XEP = "";
export type DemKhu = { tong: number; moi: number };

/** Đếm Tổng / Khách mới theo khu của Sơ đồ chỗ. Khu của lịch = khu của chỗ (cho_lam.khu) trùng tên với lich_hen.phong (không phân biệt hoa thường, bỏ khoảng trắng đầu cuối).
 *  Lịch chưa xếp chỗ, chỗ chỉ có trong chữ ghi ở lịch, hoặc chỗ chưa gắn khu → nhóm "Chưa xếp khu" (khoá chuỗi rỗng).
 *  Khách mới = lich_hen.khach_moi (gắn 1 lần lúc tạo lịch: khách chưa có lịch nào khác và chưa có hoá đơn hoàn thành, 0202). */
export function demTheoKhu(cho: readonly { ten: string; khu: string | null }[], lich: readonly { phong: string | null; trang_thai: string; khach_moi: boolean | null }[]): { tong: DemKhu; theoKhu: Map<string, DemKhu> } {
  const khoa = (t: string | null) => (t ?? "").trim().toLowerCase();
  const khuCua = new Map<string, string>();
  for (const c of cho) if (!khuCua.has(khoa(c.ten))) khuCua.set(khoa(c.ten), (c.khu ?? "").trim());
  const tong: DemKhu = { tong: 0, moi: 0 }, theoKhu = new Map<string, DemKhu>();
  for (const l of lich) {
    if (!lichConHieuLuc(l)) continue;
    const khu = khoa(l.phong) ? khuCua.get(khoa(l.phong)) ?? KHU_CHUA_XEP : KHU_CHUA_XEP;
    const d = theoKhu.get(khu) ?? { tong: 0, moi: 0 };
    d.tong++; tong.tong++;
    if (l.khach_moi) { d.moi++; tong.moi++; }
    theoKhu.set(khu, d);
  }
  return { tong, theoKhu };
}

/** Thứ tự nhóm khu: theo thứ tự chỗ trong danh mục, "Chưa xếp khu" luôn cuối. */
export function thuTuKhu(khuCuaCho: readonly string[], coChuaXep: boolean): string[] {
  const ds = [...new Set(khuCuaCho.map((k) => k.trim()).filter(Boolean))];
  return coChuaXep || khuCuaCho.some((k) => !k.trim()) ? [...ds, KHU_CHUA_XEP] : ds;
}

/** Dịch vụ soi da: tên chứa "soi da" (không dấu, không phân biệt hoa thường, gộp khoảng trắng): "Soi da", "SOI DA 3D", "Soi Da + tư vấn"... */
export const laDichVuSoiDa = (ten: string | null | undefined) => /\bsoi[\s_-]*da\b/.test(boDau(ten ?? ""));

/** Trạng thái lịch tính là khách đã đến soi / đã soi xong. */
export const DA_DEN_SOI: readonly string[] = ["cho_phuc_vu", "dang_phuc_vu", "hoan_thanh"];
export type DemSoiDa = { tong: number; daDen: number; chua: number };

/** Đếm lịch soi da trong danh sách lịch (của một ngày): lịch còn hiệu lực có ít nhất một dịch vụ soi da.
 *  daDen = đã đến / đang soi / đã xong (Chờ phục vụ, Đang phục vụ, Hoàn thành); chua = còn lại (Chưa xác nhận, Đã xác nhận).
 *  Lịch huỷ / khách không đến không tính vào cả ba số. `tenDv(lich)` trả tên các dịch vụ của lịch (kể cả tên ghi sẵn ở lịch cũ SalonHero). */
export function demSoiDa<L extends { trang_thai: string }>(lich: readonly L[], tenDv: (l: L) => readonly (string | null | undefined)[]): DemSoiDa {
  let tong = 0, daDen = 0;
  for (const l of lich) {
    if (!lichConHieuLuc(l) || !tenDv(l).some(laDichVuSoiDa)) continue;
    tong++;
    if (DA_DEN_SOI.includes(l.trang_thai)) daDen++;
  }
  return { tong, daDen, chua: tong - daDen };
}

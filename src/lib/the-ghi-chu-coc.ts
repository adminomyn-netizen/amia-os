import { sb } from "@/lib/db";

/** Thẻ tiền thuộc gói đặt cọc? (gói "Tiền đặt cọc", SalonHero cũ ghi "THẺ ĐẶT CỌC"). */
export const laTheCoc = (ten: string | null | undefined) => /cọc/i.test(ten ?? "");

const ngayVnKey = (s: string | null) => (s ? new Date(Date.parse(s) + 7 * 3600e3).toISOString().slice(0, 10) : "");
const gon = (s: string | null | undefined) => (s ?? "").split(" · Người lập")[0].trim();
const laGhiChuMacDinh = (s: string) => !s || /^Chuyển từ SalonHero/i.test(s);

export type GhiChuCoc = { noiDung: string | null; hd: { id: string; ma: string } | null };

/** Khách cọc cho gói gì, tổng tiền gói bao nhiêu: lấy ghi chú của hoá đơn bán thẻ cọc (thu ngân ghi lúc thu cọc).
 *  Thẻ cấp trong AMIA OS nối thẳng qua hoa_don_dong_id; thẻ chuyển từ SalonHero dò hoá đơn cùng khách, cùng ngày (giờ VN),
 *  có dòng chứa chữ "cọc" đúng bằng tiền thẻ (khớp ~96% thẻ cọc). Đề xuất nhóm AVI 19/12/2026. */
export async function layGhiChuCoc(the: { id: string; khach_id: string | null; hoa_don_dong_id?: string | null; tong_tien: number | string | null; ngay_cap: string | null; ghi_chu?: string | null }[]) {
  const ra = new Map<string, GhiChuCoc>();
  if (!the.length) return ra;
  const db = sb();
  const idsDong = the.map((t) => t.hoa_don_dong_id).filter((x): x is string => !!x);
  const idsK = [...new Set(the.filter((t) => !t.hoa_don_dong_id && t.khach_id).map((t) => t.khach_id!))];
  const [{ data: dongThang }, { data: hdK }] = await Promise.all([
    idsDong.length ? db.from("hoa_don_dong").select("id, ghi_chu, hoa_don_id").in("id", idsDong) : Promise.resolve({ data: [] as { id: string; ghi_chu: string | null; hoa_don_id: string }[] }),
    idsK.length ? db.from("hoa_don").select("id, ma, khach_id, ngay_hd, ghi_chu, hoa_don_dong!inner(ten, thanh_tien, ghi_chu)").in("khach_id", idsK).ilike("hoa_don_dong.ten", "%cọc%").limit(2000)
      : Promise.resolve({ data: [] as { id: string; ma: string; khach_id: string; ngay_hd: string; ghi_chu: string | null; hoa_don_dong: { ten: string; thanh_tien: number; ghi_chu: string | null }[] }[] }),
  ]);
  const idsHdThang = [...new Set((dongThang ?? []).map((d) => d.hoa_don_id))];
  const { data: hdThang } = idsHdThang.length ? await db.from("hoa_don").select("id, ma, ghi_chu").in("id", idsHdThang) : { data: [] as { id: string; ma: string; ghi_chu: string | null }[] };
  const hdTheoId = new Map((hdThang ?? []).map((h) => [h.id, h]));
  for (const t of the) {
    let noiDung: string | null = null, hd: GhiChuCoc["hd"] = null;
    if (t.hoa_don_dong_id) {
      const d = (dongThang ?? []).find((x) => x.id === t.hoa_don_dong_id), h = d ? hdTheoId.get(d.hoa_don_id) : undefined;
      if (h) { hd = { id: h.id, ma: h.ma }; noiDung = gon(d?.ghi_chu) || gon(h.ghi_chu) || null; }
    } else if (t.khach_id) {
      const tien = Number(t.tong_tien ?? 0), ngay = ngayVnKey(t.ngay_cap);
      const khop = (hdK ?? []).filter((h) => h.khach_id === t.khach_id && ngayVnKey(h.ngay_hd) === ngay && (h.hoa_don_dong ?? []).some((d) => Number(d.thanh_tien) === tien));
      if (khop.length === 1) {
        const h = khop[0], d = h.hoa_don_dong.find((x) => Number(x.thanh_tien) === tien);
        hd = { id: h.id, ma: h.ma }; noiDung = gon(d?.ghi_chu) || gon(h.ghi_chu) || null;
      }
    }
    const gcThe = gon(t.ghi_chu);
    if (!laGhiChuMacDinh(gcThe)) noiDung = noiDung ? `${noiDung} · ${gcThe}` : gcThe;
    ra.set(t.id, { noiDung, hd });
  }
  return ra;
}

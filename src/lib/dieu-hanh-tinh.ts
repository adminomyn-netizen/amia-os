/** Phần tính thuần của màn Điều hành (không đọc DB) để test được. */

/** Giờ làm mặc định khi chi nhánh chưa khai gio_lam_viec (giống KPI: 8:00–20:00 giờ VN). */
export const GIO_MO_MD = 8, GIO_DONG_MD = 20;

const VN = 7 * 3600_000, NGAY = 86400_000;

/** Số phút nằm trong giờ làm (giờ VN, từ `mo` đến `dong` mỗi ngày) giữa hai mốc ms. Ngoài giờ làm không tính. */
export function phutTrongGioLam(tu: number, den: number, mo = GIO_MO_MD, dong = GIO_DONG_MD): number {
  if (!(den > tu) || !(dong > mo)) return 0;
  let tong = 0;
  for (let d = Math.floor((tu + VN) / NGAY); d <= Math.floor((den + VN) / NGAY); d++) {
    const a = d * NGAY - VN + mo * 3600_000, b = d * NGAY - VN + dong * 3600_000;
    tong += Math.max(0, Math.min(b, den) - Math.max(a, tu));
  }
  return Math.floor(tong / 60_000);
}

/** "08:00" / "8" → giờ (số thực); sai thì giá trị mặc định. */
export function gioTuChu(s: unknown, md: number) {
  const m = /^(\d{1,2})(?::(\d{2}))?/.exec(String(s ?? "").trim());
  if (!m) return md;
  const g = Number(m[1]) + Number(m[2] ?? 0) / 60;
  return g >= 0 && g <= 24 ? g : md;
}

export type TinPage = { hoi_thoai_id: string; huong: "den" | "di" | string; tao_luc: string };

/** Hội thoại đang chờ page trả lời: tin cuối là của khách → trả mốc tin khách ĐẦU TIÊN sau lần page trả lời gần nhất. */
export function mocChoTraLoi(tin: TinPage[]): Map<string, number> {
  const theoHt = new Map<string, TinPage[]>();
  for (const t of tin) { const a = theoHt.get(t.hoi_thoai_id); if (a) a.push(t); else theoHt.set(t.hoi_thoai_id, [t]); }
  const kq = new Map<string, number>();
  for (const [id, ds] of theoHt) {
    ds.sort((x, y) => Date.parse(x.tao_luc) - Date.parse(y.tao_luc));
    let i = ds.length - 1;
    if (i < 0 || ds[i].huong !== "den") continue;
    while (i > 0 && ds[i - 1].huong === "den") i--;
    kq.set(id, Date.parse(ds[i].tao_luc));
  }
  return kq;
}

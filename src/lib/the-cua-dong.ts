import type { sb } from "@/lib/db";
import { giaTriThe } from "@/lib/dinh-dang";
import { docHet } from "@/lib/xuat-excel";

/** Số buổi và giá trị thẻ đi kèm một dòng bán hoặc một mã thẻ, cho file tháng của Kế toán (chị Dung 3/12/2026). */
export type ThongTinThe = { soBuoi: number | string; giaTri: number | null; giaBuoi: number | null };
export type TheTho = { ma: string; loai: string; hoa_don_dong_id: string | null; khach_id: string; ngay_cap: string; goi_id: string | null; trang_thai: string; so_buoi_tong: number | null; tong_tien: number | null; gia_tri_buoi: number | null };
export type DongTho = { id: string; loai: string; khachId: string | null; ngay: string; goiId: string | null; soLuong: number };

export function gomThe(the: TheTho[]): ThongTinThe {
  const laTien = the.every((t) => t.loai === "tien" || t.so_buoi_tong == null);
  const gia = the.map(giaTriThe), buoi = new Set(the.map((t) => (t.loai === "tien" || t.gia_tri_buoi == null ? null : Number(t.gia_tri_buoi))));
  return {
    soBuoi: laTien ? "thẻ tiền" : the.some((t) => (t.so_buoi_tong ?? 0) >= 999999) ? "không giới hạn" : the.reduce((s, t) => s + (t.so_buoi_tong ?? 0), 0),
    giaTri: gia.some((x) => x == null) ? null : gia.reduce<number>((s, x) => s + x!, 0),
    giaBuoi: buoi.size === 1 ? [...buoi][0] : null,
  };
}

/** Ghép thẻ vào dòng bán. Thẻ bán trên AMIA OS nối thẳng bằng dòng hoá đơn. Thẻ chuyển từ SalonHero không có nối: chỉ ghép khi đúng một thẻ cùng khách, cùng gói, cấp đúng ngày bán.
 *  Dòng dịch vụ lẻ không có thẻ: số buổi = số lượng trên hoá đơn. */
export function ghepTheVaoDong(dong: DongTho[], the: TheTho[]) {
  const ra = new Map<string, ThongTinThe>();
  for (const d of dong) {
    let c = the.filter((t) => t.hoa_don_dong_id === d.id && t.trang_thai !== "thu_hoi");
    if (!c.length && d.loai === "goi_the" && d.goiId) {
      const f = the.filter((t) => !t.hoa_don_dong_id && t.khach_id === d.khachId && t.ngay_cap === d.ngay && t.goi_id === d.goiId);
      if (f.length === 1) c = f;
    }
    if (c.length) ra.set(d.id, gomThe(c));
    else if (d.loai === "dich_vu") ra.set(d.id, { soBuoi: d.soLuong, giaTri: null, giaBuoi: null });
  }
  return ra;
}

const COT = "ma, loai, hoa_don_dong_id, khach_id, ngay_cap, goi_id, trang_thai, so_buoi_tong, tong_tien, gia_tri_buoi";
const khuc = <T,>(ds: T[], n = 150) => Array.from({ length: Math.ceil(ds.length / n) }, (_, i) => ds.slice(i * n, i * n + n));

export async function layTheTheoDong(db: ReturnType<typeof sb>, ban: { dongId: string; ngay: string; loai: string; soLuong: number }[]) {
  const ids = ban.map((b) => b.dongId);
  const dong = (await Promise.all(khuc(ids).map((k) => docHet((a, b) => db.from("hoa_don_dong").select("id, goi_id, hoa_don:hoa_don_id(khach_id)").in("id", k).order("id").range(a, b))))).flat();
  const them = new Map(dong.map((x) => { const h = x.hoa_don as unknown as { khach_id: string | null } | { khach_id: string | null }[] | null; return [x.id, { goiId: x.goi_id, khachId: (Array.isArray(h) ? h[0] : h)?.khach_id ?? null }]; }));
  const khach = [...new Set([...them.values()].map((x) => x.khachId).filter((x): x is string => !!x))];
  const the = (await Promise.all(khuc(khach).map((k) => docHet((a, b) => db.from("the_khach").select(COT).in("khach_id", k).order("ma").range(a, b))))).flat() as TheTho[];
  return ghepTheVaoDong(ban.map((x) => ({ id: x.dongId, loai: x.loai, ngay: x.ngay, soLuong: x.soLuong, goiId: them.get(x.dongId)?.goiId ?? null, khachId: them.get(x.dongId)?.khachId ?? null })), the);
}

export async function layTheTheoMa(db: ReturnType<typeof sb>, ma: string[]) {
  const the = (await Promise.all(khuc([...new Set(ma)]).map((k) => docHet((a, b) => db.from("the_khach").select(COT).in("ma", k).order("ma").range(a, b))))).flat() as TheTho[];
  return new Map(the.map((t) => [t.ma, gomThe([t])]));
}

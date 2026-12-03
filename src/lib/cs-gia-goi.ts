import type { sb } from "@/lib/db";
import { NHAN_KHOAN_BAN } from "@/lib/cs-hoa-hong";
import type { DongGoiTho } from "@/lib/cs-hoa-hong-tai";
import { layTheTheoDong } from "@/lib/the-cua-dong";
import { docHet } from "@/lib/xuat-excel";

/** Gói trong tháng cho Kế toán (0378): giá bán gói, phần đã trả ở hoá đơn khác, số buổi, thu trong kỳ, còn nợ, mức hoa hồng đang xét. */
export type DongGoi = DongGoiTho & {
  maHd: string; khach: string; ten: string; conNo: number;
  /** số buổi của riêng dòng này (theo thẻ cấp); null = không xét theo buổi hoặc phần mềm không nối được thẻ */
  soBuoiDong: number | null;
  /** hai số đang dùng để xét mức: Kế toán nhập, không nhập thì lấy trên hoá đơn */
  giaXetCaGoi: number; soBuoiXet: number | null; traTruoc: number | null; giaBuoi: number | null; muc: string;
};

export function ghepDongGoi(d: DongGoiTho, tt: { maHd: string; khach: string; ten: string; conNo: number; buoiThe?: number | string }): DongGoi {
  const soBuoiDong = d.buoiDonVi == null ? null : typeof tt.buoiThe === "number" ? tt.buoiThe : d.soLuong * d.buoiDonVi;
  const giaXetCaGoi = d.nhap?.giaCaGoi ?? d.giaHd, soBuoiXet = d.nhap ? d.nhap.soBuoi : soBuoiDong;
  return {
    ...d, maHd: tt.maHd, khach: tt.khach, ten: tt.ten, conNo: tt.conNo, soBuoiDong, giaXetCaGoi, soBuoiXet,
    traTruoc: d.nhap ? d.nhap.giaCaGoi - d.giaHd : null, giaBuoi: soBuoiXet ? Math.round(giaXetCaGoi / soBuoiXet) : null, muc: NHAN_KHOAN_BAN[d.khoan],
  };
}

const khuc = <T,>(ds: T[], n = 150) => Array.from({ length: Math.ceil(ds.length / n) }, (_, i) => ds.slice(i * n, i * n + n));
const mot = <T,>(x: T | T[] | null | undefined) => (Array.isArray(x) ? x[0] : x) ?? null;

export async function layDongGoi(db: ReturnType<typeof sb>, tho: DongGoiTho[]): Promise<DongGoi[]> {
  const dong = (await Promise.all(khuc(tho.map((d) => d.dongId)).map((k) => docHet((a, b) => db.from("hoa_don_dong").select("id, ten, hoa_don:hoa_don_id(ma, con_no, khach:khach_id(ho_ten))").in("id", k).order("id").range(a, b))))).flat();
  const the = await layTheTheoDong(db, tho.map((d) => ({ dongId: d.dongId, ngay: d.ngay, loai: d.loai, soLuong: d.soLuong })));
  type Hd = { ma: string; con_no: number | null; khach: { ho_ten: string } | { ho_ten: string }[] | null };
  const ten = new Map(dong.map((x) => { const h = mot(x.hoa_don as unknown as Hd | Hd[] | null); return [x.id, { ten: x.ten, maHd: h?.ma ?? "", conNo: Number(h?.con_no ?? 0), khach: mot(h?.khach)?.ho_ten ?? "Khách lẻ" }]; }));
  return tho.map((d) => ghepDongGoi(d, { ...(ten.get(d.dongId) ?? { ten: "", maHd: "", conNo: 0, khach: "" }), buoiThe: the.get(d.dongId)?.soBuoi }))
    .sort((a, b) => b.ngay.localeCompare(a.ngay) || b.maHd.localeCompare(a.maHd) || a.ten.localeCompare(b.ten, "vi"));
}

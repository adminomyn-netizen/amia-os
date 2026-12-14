import "server-only";
// Đọc khoá kỳ và sổ VAT bổ sung (0388).
import { sb } from "@/lib/db";
import { layHet } from "@/lib/hoa-don-dien-tu-truy-van";

/** Tháng của ngày này (YYYY-MM-DD) đã khoá sổ chưa. */
export async function kyDaKhoa(ngay: string): Promise<boolean> {
  const { data } = await sb().from("ky_ke_toan").select("trang_thai").eq("thang", ngay.slice(0, 7)).maybeSingle();
  return data?.trang_thai === "da_khoa";
}

/** Các tháng (YYYY-MM) đang khoá sổ. */
export async function dsKyKhoa(): Promise<Set<string>> {
  const { data } = await sb().from("ky_ke_toan").select("thang").eq("trang_thai", "da_khoa");
  return new Set((data ?? []).map((k) => k.thang));
}

export type DongVatBoSung = {
  id: string; hoa_don_id: string; ngay: string; chenh: number; so_chung_tu: string | null; ky_hieu: string | null; ly_do: string; nguoi_id: string; tao_luc: string;
};
const COT = "id, hoa_don_id, ngay, chenh, so_chung_tu, ky_hieu, ly_do, nguoi_id, tao_luc";

/** Các dòng đã ghi của một hoá đơn, cũ trước. */
export async function layVatBoSungCuaDon(hoaDonId: string): Promise<DongVatBoSung[]> {
  const { data, error } = await sb().from("hoa_don_vat_bo_sung").select(COT).eq("hoa_don_id", hoaDonId).order("tao_luc").order("id");
  if (error) throw new Error(error.message);
  return (data ?? []) as DongVatBoSung[];
}

/** Các dòng ghi trong khoảng ngày [tu, den] (ngày GHI), lọc chi nhánh nếu có. */
export async function layVatBoSungTrongKy(tu: string, den: string, cn?: string | null): Promise<DongVatBoSung[]> {
  return layHet<DongVatBoSung>((a, b) => {
    const q = sb().from("hoa_don_vat_bo_sung").select(COT).gte("ngay", tu).lte("ngay", den);
    return (cn ? q.eq("chi_nhanh_id", cn) : q).order("ngay").order("tao_luc").order("id").range(a, b);
  });
}

/** Tổng chênh đã ghi theo từng hoá đơn (cho các tệp Excel hoá đơn). */
export async function tongVatBoSung(ids: string[]): Promise<Map<string, number>> {
  const ra = new Map<string, number>();
  for (let i = 0; i < ids.length; i += 100) {
    const lo = ids.slice(i, i + 100);
    const dong = await layHet<{ hoa_don_id: string; chenh: number }>((a, b) => sb().from("hoa_don_vat_bo_sung").select("hoa_don_id, chenh").in("hoa_don_id", lo).order("tao_luc").order("id").range(a, b));
    for (const d of dong) ra.set(d.hoa_don_id, (ra.get(d.hoa_don_id) ?? 0) + Number(d.chenh));
  }
  return ra;
}

export type DongVatBoSungDayDu = DongVatBoSung & {
  maHd: string; ngayHd: string; khach: string; nguoi: string;
  /** Hoá đơn gốc không còn ở trạng thái lúc ghi (kỳ đã mở lại, hoặc đơn không còn hoàn thành): kế toán cần rà để khỏi tính trùng. */
  canRa: boolean;
};

/** Sổ VAT bổ sung của một khoảng ngày ghi, kèm hoá đơn gốc. `chiCuaNguoiLap`: người chỉ xem được hoá đơn mình lập. */
export async function laySoVatBoSung(tu: string, den: string, cn?: string | null, chiCuaNguoiLap?: string | null): Promise<DongVatBoSungDayDu[]> {
  const dong = await layVatBoSungTrongKy(tu, den, cn);
  if (!dong.length) return [];
  const db = sb();
  const theoLo = async <T,>(ids: string[], doc: (lo: string[]) => PromiseLike<{ data: T[] | null }>) => { const ra: T[] = []; for (let i = 0; i < ids.length; i += 100) ra.push(...((await doc(ids.slice(i, i + 100))).data ?? [])); return ra; };
  const hds = await theoLo([...new Set(dong.map((d) => d.hoa_don_id))], (lo) => db.from("hoa_don").select("id, ma, ngay_hd, khach_id, trang_thai, nguoi_lap_id").in("id", lo));
  const [khach, nv, khoa] = await Promise.all([
    theoLo([...new Set(hds.map((h) => h.khach_id).filter((x): x is string => !!x))], (lo) => db.from("khach_hang").select("id, ho_ten").in("id", lo)),
    theoLo([...new Set(dong.map((d) => d.nguoi_id))], (lo) => db.from("nhan_vien").select("id, ho_ten").in("id", lo)),
    dsKyKhoa(),
  ]);
  const mHd = new Map(hds.map((h) => [h.id, h])), mK = new Map(khach.map((k) => [k.id, k.ho_ten])), mNv = new Map(nv.map((x) => [x.id, x.ho_ten]));
  return dong.flatMap((d) => {
    const h = mHd.get(d.hoa_don_id);
    if (chiCuaNguoiLap && h?.nguoi_lap_id !== chiCuaNguoiLap) return [];
    return [{
      ...d, maHd: h?.ma ?? "", ngayHd: h?.ngay_hd ?? "", khach: h?.khach_id ? mK.get(h.khach_id) ?? "" : "Khách lẻ", nguoi: mNv.get(d.nguoi_id) ?? "",
      canRa: !h || h.trang_thai !== "hoan_thanh" || !khoa.has(h.ngay_hd.slice(0, 7)),
    }];
  });
}

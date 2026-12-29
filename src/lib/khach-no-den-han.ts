import "server-only";
/**
 * Khách nợ đến hạn cần nhắc (Kế toán duyệt 29/12/2026): phần ĐỌC CSDL, dùng chung cho màn "của tôi", màn tổng và Excel.
 * Nợ từng hoá đơn, cờ đến hạn, người phụ trách đều lấy từ hàm no_den_han (0476) — hàm này cộng đúng cong_no_dong như Công nợ tổng hợp.
 * Không đọc giá vốn / lãi.
 */
import type { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { docHet } from "@/lib/xuat-excel";
import { MOC_DEN_HAN_NGAY, thu2CuaTuan, type DongNo } from "@/lib/khach-no-den-han-tinh";

type Db = ReturnType<typeof sb>;
export type LanGoi = { hoa_don_id: string; nhan_vien_id: string; ket_qua: string; hen_tra_moi: string | null; ghi_chu: string | null; luc: string };
export type DongNoDu = DongNo & { khach: { ma: string | null; ho_ten: string; dien_thoai: string | null } | null; goi: string; lanCuoi: LanGoi | null; trang_thai: string | null };

/** Mọi hoá đơn còn nợ (cn = chi nhánh, null = toàn bộ), kèm khách, tên gói trên hoá đơn và lần gọi gần nhất. */
export async function docNoCanNhac(db: Db, cn: string | null): Promise<{ ds: DongNoDu[]; daGoiTuanNay: Set<string>; tuTuan: string }> {
  const { data, error } = await db.rpc("no_den_han", { p_cn: cn ?? undefined, p_moc: MOC_DEN_HAN_NGAY });
  if (error) throw new Error(error.message);
  const dong = ((data ?? []) as DongNo[]).map((d) => ({ ...d, con_no: Number(d.con_no) }));
  const hd = dong.map((d) => d.hoa_don_id), kh = [...new Set(dong.map((d) => d.khach_id).filter((x): x is string => !!x))];
  const tuTuan = thu2CuaTuan(homNayHCM());
  const theo = <T,>(ids: string[], f: (lo: string[]) => PromiseLike<{ data: T[] | null }>) =>
    Promise.all(Array.from({ length: Math.ceil(ids.length / 200) }, (_, i) => f(ids.slice(i * 200, i * 200 + 200)))).then((r) => r.flatMap((x) => x.data ?? []));
  const [khach, dongHd, goi, xl] = await Promise.all([
    theo(kh, (lo) => db.from("khach_hang").select("id, ma, ho_ten, dien_thoai").in("id", lo)),
    theo(hd, (lo) => db.from("hoa_don_dong").select("hoa_don_id, ten, thanh_tien").in("hoa_don_id", lo)),
    hd.length ? docHet((a, b) => db.from("cong_no_goi_nhac").select("hoa_don_id, nhan_vien_id, ket_qua, hen_tra_moi, ghi_chu, luc").in("hoa_don_id", hd).order("luc", { ascending: false }).order("id").range(a, b)) : Promise.resolve([] as LanGoi[]),
    theo(hd, (lo) => db.from("cong_no_khach_xu_ly").select("hoa_don_id, trang_thai").in("hoa_don_id", lo)),
  ]);
  const mKh = new Map(khach.map((k) => [k.id, k]));
  const mGoi = new Map<string, { ten: string; tien: number }[]>();
  for (const d of dongHd) mGoi.set(d.hoa_don_id, [...(mGoi.get(d.hoa_don_id) ?? []), { ten: d.ten ?? "", tien: Number(d.thanh_tien ?? 0) }]);
  const lanCuoi = new Map<string, LanGoi>(), daGoiTuanNay = new Set<string>();
  const batDauTuan = new Date(`${tuTuan}T00:00:00+07:00`).getTime();
  for (const g of goi as LanGoi[]) {
    if (!lanCuoi.has(g.hoa_don_id)) lanCuoi.set(g.hoa_don_id, g);
    if (Date.parse(g.luc) >= batDauTuan) daGoiTuanNay.add(g.hoa_don_id);
  }
  const mXl = new Map(xl.map((x) => [x.hoa_don_id, x.trang_thai as string]));
  const ds = dong.map((d) => {
    const k = d.khach_id ? mKh.get(d.khach_id) : undefined;
    const ten = [...new Set((mGoi.get(d.hoa_don_id) ?? []).sort((a, b) => b.tien - a.tien).map((x) => x.ten).filter(Boolean))];
    return { ...d, khach: k ? { ma: k.ma, ho_ten: k.ho_ten, dien_thoai: k.dien_thoai } : null, goi: ten.slice(0, 3).join(", ") + (ten.length > 3 ? ` +${ten.length - 3}` : ""), lanCuoi: lanCuoi.get(d.hoa_don_id) ?? null, trang_thai: mXl.get(d.hoa_don_id) ?? null };
  }).sort((a, b) => Number(b.den_han) - Number(a.den_han) || b.qua_ngay - a.qua_ngay || b.con_no - a.con_no);
  return { ds, daGoiTuanNay, tuTuan };
}

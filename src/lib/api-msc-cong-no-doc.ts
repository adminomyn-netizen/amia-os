/**
 * Phần ĐỌC CSDL của cổng /api/msc/cong-no-khach (chỉ select + gọi hàm cong_no_tong_hop, không ghi gì). Phần tính ở api-msc-cong-no.ts.
 */
import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { docTongHopCongNo } from "@/lib/cong-no-the";
import { ghepCongNoKhach, noTuNgay, tachTangGiam, truNgay, type DongNoRpc, type GiaoDichNo, type HoaDonNo } from "@/lib/api-msc-cong-no";

type Db = ReturnType<typeof sb>;
const LO = 200;

async function docHetTrang<T>(lay: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, ten: string): Promise<T[]> {
  const ra: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await lay(i, i + 999);
    if (error) throw new Error(`${ten}: ${error.message}`);
    ra.push(...(data ?? []));
    if (!data || data.length < 1000) return ra;
  }
}
async function theoLo<T>(ids: string[], lay: (lo: string[]) => Promise<T[]>): Promise<T[]> {
  const ra: T[] = [];
  for (let i = 0; i < ids.length; i += LO) ra.push(...(await lay(ids.slice(i, i + LO))));
  return ra;
}

const hdRa = (r: { id: string; khach_id: string | null; ngay_hd: string; tong_phai_thu: number | null }): HoaDonNo => ({ id: r.id, khach_id: r.khach_id!, ngay_hd: r.ngay_hd, tpt: Number(r.tong_phai_thu ?? 0) });
const ttRa = (r: { hoa_don_id: string | null; ngay: string; loai: string; so_tien: number | null }): GiaoDichNo => ({ hoa_don_id: r.hoa_don_id!, ngay: r.ngay, so: (r.loai === "thu" ? 1 : -1) * Number(r.so_tien ?? 0) });
const xnRa = (r: { hoa_don_id: string; ngay: string; loai: string; so_tien: number | null }): GiaoDichNo => ({ hoa_don_id: r.hoa_don_id, ngay: r.ngay, so: (r.loai === "xoa_no" ? 1 : -1) * Number(r.so_tien ?? 0) });

/** Hoá đơn tính nợ (cùng điều kiện cong_no_tong_hop): hoàn thành, có khách, lập đến hết den. */
const hdTheoId = (db: Db, ids: string[], den: string) => theoLo(ids, async (lo) => {
  const { data, error } = await db.from("hoa_don").select("id, khach_id, ngay_hd, tong_phai_thu").in("id", lo).eq("trang_thai", "hoan_thanh").not("khach_id", "is", null).lte("ngay_hd", den);
  if (error) throw new Error(`hoa_don: ${error.message}`);
  return (data ?? []).map(hdRa);
});
/** Mọi khoản thu/hoàn + xoá nợ có ngày ≤ den của các hoá đơn (lọc thêm tuNgay nếu có). */
const gdTheoHd = (db: Db, ids: string[], den: string, truocNgay?: string) => theoLo(ids, async (lo) => {
  let qt = db.from("thanh_toan").select("hoa_don_id, ngay, loai, so_tien").in("hoa_don_id", lo).lte("ngay", den);
  let qx = db.from("hoa_don_dieu_chinh_no").select("hoa_don_id, ngay, loai, so_tien").in("hoa_don_id", lo).lte("ngay", den);
  if (truocNgay) { qt = qt.lt("ngay", truocNgay); qx = qx.lt("ngay", truocNgay); }
  const [t, x] = await Promise.all([qt, qx]);
  if (t.error) throw new Error(`thanh_toan: ${t.error.message}`);
  if (x.error) throw new Error(`hoa_don_dieu_chinh_no: ${x.error.message}`);
  return [...(t.data ?? []).map(ttRa), ...(x.data ?? []).map(xnRa)];
});

/** Đọc + tính (không nhớ đệm). db là client máy chủ (service role); chỉ ĐỌC. */
export async function docCongNoKhach(db: Db, tu: string, den: string) {
  const truoc = truNgay(tu, 1);
  const [kqDau, kqCuoi, hdMoi, ttKy, xnKy] = await Promise.all([
    docTongHopCongNo(db, { cn: null, tu: truoc, den: truoc }),
    docTongHopCongNo(db, { cn: null, tu, den }),
    docHetTrang((a, b) => db.from("hoa_don").select("id, khach_id, ngay_hd, tong_phai_thu").eq("trang_thai", "hoan_thanh").not("khach_id", "is", null).gte("ngay_hd", tu).lte("ngay_hd", den).order("id").range(a, b), "hoa_don"),
    docHetTrang((a, b) => db.from("thanh_toan").select("hoa_don_id, ngay, loai, so_tien").not("hoa_don_id", "is", null).gte("ngay", tu).lte("ngay", den).order("id").range(a, b), "thanh_toan"),
    docHetTrang((a, b) => db.from("hoa_don_dieu_chinh_no").select("hoa_don_id, ngay, loai, so_tien").gte("ngay", tu).lte("ngay", den).order("id").range(a, b), "hoa_don_dieu_chinh_no"),
  ]);
  const moi = hdMoi.map(hdRa), idMoi = new Set(moi.map((h) => h.id));
  const gdKy = [...ttKy.map(ttRa), ...xnKy.map(xnRa)];
  // Hoá đơn cũ có thu/xoá nợ trong kỳ + các khoản trả trước ngày tu của hoá đơn mới.
  const [hdCu, gdTruoc] = await Promise.all([
    hdTheoId(db, [...new Set(gdKy.map((g) => g.hoa_don_id))].filter((id) => !idMoi.has(id)), den),
    gdTheoHd(db, [...idMoi], den, tu),
  ]);
  const tangGiam = tachTangGiam(tu, den, [...moi, ...hdCu], [...gdKy, ...gdTruoc]);

  // Ngày hoá đơn cũ nhất còn nợ tại den, cho các khách còn nợ dương.
  const cuoi = (kqCuoi.dong ?? []) as unknown as DongNoRpc[], dau = (kqDau.dong ?? []) as unknown as DongNoRpc[];
  const khachNo = cuoi.filter((r) => Number(r.con_no) > 0).map((r) => r.khach_id);
  const hdKhachNo = await theoLo(khachNo, async (lo) => docHetTrang((a, b) => db.from("hoa_don").select("id, khach_id, ngay_hd, tong_phai_thu").in("khach_id", lo).eq("trang_thai", "hoan_thanh").not("khach_id", "is", null).lte("ngay_hd", den).order("id").range(a, b), "hoa_don").then((l) => l.map(hdRa)));
  const tuNgay = noTuNgay(den, hdKhachNo, await gdTheoHd(db, hdKhachNo.map((h) => h.id), den));

  const coTen = new Set([...dau, ...cuoi].map((r) => r.khach_id));
  const thieu = [...tangGiam.keys()].filter((id) => !coTen.has(id));
  const khachThem = await theoLo(thieu, async (lo) => {
    const { data, error } = await db.from("khach_hang").select("id, ma, ho_ten").in("id", lo);
    if (error) throw new Error(`khach_hang: ${error.message}`);
    return data ?? [];
  });
  return ghepCongNoKhach({ tu, den, taoLuc: new Date().toISOString(), dau, cuoi, tangGiam, tuNgay, khachThem });
}


/**
 * Bản có nhớ đệm 5 phút theo (tu, den, hôm nay), dùng chung cho cổng /api/msc/cong-no-khach, màn Công nợ phải thu theo kỳ và nút Xuất Excel của màn đó
 * (cùng một kết quả, đỡ gọi hàm nặng nhiều lần trên CSDL). Lỗi đọc ⇒ ném ra để không nhớ đệm kết quả hỏng.
 */
export const docCongNoKhachDem = unstable_cache(async (tu: string, den: string, hom: string) => { void hom; return docCongNoKhach(sb(), tu, den); }, ["api-msc-cong-no-khach-v1"], { revalidate: 300 });

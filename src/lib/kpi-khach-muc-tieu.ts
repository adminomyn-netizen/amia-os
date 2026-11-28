import { sb } from "@/lib/db";
import { congNgay } from "@/lib/dinh-dang";
import { docHet } from "@/lib/kpi-muc-tieu";
import { ketQuaChot, timKhachTrung } from "@/lib/kpi-muc-tieu-tinh";

/**
 * Khách mục tiêu hằng ngày (tab "Khách hàng mục tiêu" của chị Thuý). Cột kết quả KHÔNG lưu mà tự tính:
 * "Đã chốt" nếu khách (khach_id) có thực thu (cùng nguồn bc_cs_hh_dong như doanh số KPI, trừ thẻ tiền) từ ngày lập đến hết tháng của ngày đó.
 */
export type KhachMucTieu = {
  id: string; ngay: string; nhanVienId: string; nhanVien: string; khachId: string | null; tenKhach: string; sdt: string; goiBan: string; doanhThuMucTieu: number; ghiChu: string; taoBoi: string | null;
  chot: boolean; thucDat: number; trungVoi: string[];
};
const chia = <T,>(a: T[], k = 80) => Array.from({ length: Math.ceil(a.length / k) }, (_, i) => a.slice(i * k, i * k + k));
const cuoiThang = (ngay: string) => { const [y, m] = ngay.split("-").map(Number); return congNgay(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`, -1); };
const tenGon = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");

/** Tổng thực thu theo khách từ `tu` đến `den` (chỉ các khach_id cần xem). Trả object thường. */
async function thuTheoKhach(cnId: string, khIds: string[], tu: string, den: string): Promise<Record<string, number>> {
  const ra: Record<string, number> = {};
  if (!khIds.length) return ra;
  const db = sb();
  const { data, error } = await db.rpc("bc_cs_hh_dong", { p_tu: tu, p_den: den, p_cn: cnId });
  if (error) throw new Error(error.message);
  const dong = (data ?? []) as unknown as { hoa_don_id: string; tt: number | string }[];
  if (!dong.length) return ra;
  const thuHd = new Map<string, number>();
  for (const r of dong) thuHd.set(r.hoa_don_id, (thuHd.get(r.hoa_don_id) ?? 0) + (Number(r.tt) || 0));
  for (const c of chia(khIds)) {
    const hd = await docHet((a, b) => db.from("hoa_don").select("id, khach_id").in("khach_id", c).order("id").range(a, b));
    for (const h of hd) if (h.khach_id && thuHd.has(h.id)) ra[h.khach_id] = (ra[h.khach_id] ?? 0) + (thuHd.get(h.id) ?? 0);
  }
  return ra;
}

/** Các dòng khách mục tiêu của một ngày (cả chi nhánh), kèm kết quả tự tính và cảnh báo trùng. */
export async function layKhachMucTieuNgay(cnId: string, ngay: string): Promise<KhachMucTieu[]> {
  const db = sb();
  const { data, error } = await db.from("khach_muc_tieu_ngay").select("*").eq("chi_nhanh_id", cnId).eq("ngay", ngay).order("tao_luc");
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  if (!rows.length) return [];
  const nvIds = [...new Set(rows.map((r) => r.nhan_vien_id))];
  const [{ data: nv }, thu] = await Promise.all([
    db.from("nhan_vien").select("id, ho_ten").in("id", nvIds),
    thuTheoKhach(cnId, [...new Set(rows.map((r) => r.khach_id).filter((x): x is string => !!x))], ngay, cuoiThang(ngay)),
  ]);
  const ten = new Map((nv ?? []).map((x) => [x.id, tenGon(x.ho_ten)]));
  const trung = timKhachTrung(rows.map((r) => ({ id: r.id, nhanVienId: r.nhan_vien_id, khachId: r.khach_id, sdt: r.sdt, ngay: r.ngay })));
  return rows.map((r) => ({
    id: r.id, ngay: r.ngay, nhanVienId: r.nhan_vien_id, nhanVien: ten.get(r.nhan_vien_id) ?? "", khachId: r.khach_id, tenKhach: r.ten_khach, sdt: r.sdt ?? "", goiBan: r.goi_ban ?? "",
    doanhThuMucTieu: Number(r.doanh_thu_muc_tieu) || 0, ghiChu: r.ghi_chu ?? "", taoBoi: r.tao_boi, ...ketQuaChot(r.khach_id, thu),
    trungVoi: (trung.get(r.id) ?? []).map((id) => ten.get(id) ?? ""),
  }));
}

export type TomTatKhach = { so: number; mucTieu: number; chot: number; thucDat: number };
export const tomTatKhach = (ds: KhachMucTieu[]): TomTatKhach => ({ so: ds.length, mucTieu: ds.reduce((s, x) => s + x.doanhThuMucTieu, 0), chot: ds.filter((x) => x.chot).length, thucDat: ds.reduce((s, x) => s + x.thucDat, 0) });

/** Số dòng khách mục tiêu bị trùng trong tháng (để cảnh báo) và ngày trùng gần nhất. Không tính kết quả chốt nên nhẹ. */
export async function trungTrongThang(cnId: string, tu: string, den: string): Promise<{ soDong: number; ngayGanNhat: string | null }> {
  const db = sb();
  const { data, error } = await db.from("khach_muc_tieu_ngay").select("id, ngay, nhan_vien_id, khach_id, sdt").eq("chi_nhanh_id", cnId).gte("ngay", tu).lte("ngay", den).limit(5000);
  if (error) throw new Error(error.message);
  const t = timKhachTrung((data ?? []).map((r) => ({ id: r.id, nhanVienId: r.nhan_vien_id, khachId: r.khach_id, sdt: r.sdt, ngay: r.ngay })));
  const ngay = (data ?? []).filter((r) => t.has(r.id)).map((r) => r.ngay).sort();
  return { soDong: t.size, ngayGanNhat: ngay.length ? ngay[ngay.length - 1] : null };
}

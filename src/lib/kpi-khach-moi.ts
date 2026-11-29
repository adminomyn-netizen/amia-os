import { sb } from "@/lib/db";
import type { DongKm } from "@/lib/kpi-khach-moi-tinh";

const bo = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
async function chuyen(rows: { id: string; chi_nhanh_id: string; kenh: string; nhan_vien_id: string | null; chi_tieu: number; thuc_dat: number | null; ghi_chu: string | null }[]): Promise<DongKm[]> {
  const ids = [...new Set(rows.map((r) => r.nhan_vien_id).filter((x): x is string => !!x))];
  const { data: nvs } = ids.length ? await sb().from("nhan_vien").select("id, ho_ten, phong_ban_id").in("id", ids) : { data: [] as { id: string; ho_ten: string; phong_ban_id: string | null }[] };
  const nv = new Map((nvs ?? []).map((x) => [x.id, x]));
  return rows.map((r) => ({ id: r.id, cnId: r.chi_nhanh_id, kenh: r.kenh, nvId: r.nhan_vien_id, ten: r.nhan_vien_id ? bo(nv.get(r.nhan_vien_id)?.ho_ten ?? "?") : null, pbId: r.nhan_vien_id ? nv.get(r.nhan_vien_id)?.phong_ban_id ?? null : null, chiTieu: r.chi_tieu, thucDat: r.thuc_dat, ghiChu: r.ghi_chu }));
}
const COT = "id, chi_nhanh_id, kenh, nhan_vien_id, chi_tieu, thuc_dat, ghi_chu, sua_luc";

/** Mọi dòng khách mới của một chi nhánh trong tháng (chưa lọc theo quyền xem: trang phải lọc bằng hienKhachMoi). Chỉ dùng ở máy chủ. */
export async function layKhachMoi(cnId: string, nam: number, thang: number): Promise<DongKm[]> {
  const { data, error } = await sb().from("muc_tieu_khach_moi").select(COT).eq("chi_nhanh_id", cnId).eq("nam", nam).eq("thang", thang).order("sua_luc").order("kenh").limit(500);
  if (error) throw new Error(error.message);
  return chuyen(data ?? []);
}
/** Dòng khách mới của RIÊNG người này trong tháng (mọi chi nhánh). */
export async function layKhachMoiCuaToi(nvId: string, nam: number, thang: number): Promise<DongKm[]> {
  const { data, error } = await sb().from("muc_tieu_khach_moi").select(COT).eq("nhan_vien_id", nvId).eq("nam", nam).eq("thang", thang).order("kenh").limit(100);
  if (error) throw new Error(error.message);
  return chuyen(data ?? []);
}

import "server-only";
import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { docHet } from "@/lib/xuat-excel";
import type { DongKpi } from "@/lib/don-cua-toi-tinh";

/** Các dòng doanh số KPI (bc_cs_hh_dong — cùng nguồn "Số liệu của tôi", dải "Hôm nay bạn đạt", Theo dõi KPI) của một chi nhánh trong kỳ.
 *  Nhớ đệm 45 giây dùng chung cho mọi người cùng chi nhánh; mỗi người tự lọc phần của mình (phanDoanhSoCuaToi). */
export const layDongKpi = unstable_cache(async (tu: string, den: string, cn: string | null): Promise<DongKpi[]> => {
  const db = sb();
  const ds = await docHet((a, b) => db.rpc("bc_cs_hh_dong", { p_tu: tu, p_den: den, p_cn: (cn ?? undefined) as string }).select("dong_id, hoa_don_id, ngay_hd, loai, tt, nguoi").range(a, b));
  return ds.map((r) => ({
    dongId: r.dong_id, hoaDonId: r.hoa_don_id, ngayHd: r.ngay_hd, loai: r.loai, tt: Number(r.tt),
    nguoi: ((r.nguoi as { nv: string; vai: string; tl: number }[] | null) ?? []).map((p) => ({ nv: p.nv, vai: p.vai, tl: Number(p.tl) })),
  }));
}, ["dong-kpi-v1"], { revalidate: 45 });

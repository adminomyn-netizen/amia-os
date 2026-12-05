import { nguoiChot } from "@/lib/cs-hoa-hong";

/** Một dòng của bc_cs_hh_dong (nguồn doanh số KPI): tiền thu thật theo NGÀY THU trong kỳ (trừ thẻ tiền), chia theo dòng. */
export type DongKpi = { dongId: string; hoaDonId: string; ngayHd: string; loai: string; tt: number; nguoi: { nv: string; vai: string; tl: number }[] };
export type PhanToi = DongKpi & { vai: string; tl: number; phan: number; thuNo: boolean };

/** Phần doanh số KPI của MỘT người, đúng luật kpi_ds_nguoi_thang / Số liệu của tôi: dòng có tư vấn thì chia cho tư vấn, không thì cho người bán, theo tỉ lệ.
 *  `thuNo` = tiền thu trong kỳ của hoá đơn lập trước kỳ (trả nợ đơn cũ). */
export function phanDoanhSoCuaToi(ds: DongKpi[], nvId: string, tu: string) {
  const dong: PhanToi[] = [];
  let tong = 0, thuNo = 0;
  for (const d of ds) {
    const p = nguoiChot(d.nguoi).find((x) => x.nv === nvId);
    if (!p) continue;
    const phan = (d.tt * p.tl) / 100, laNo = d.ngayHd < tu;
    tong += phan; if (laNo) thuNo += phan;
    dong.push({ ...d, vai: p.vai, tl: p.tl, phan, thuNo: laNo });
  }
  return { dong, tong: Math.round(tong), thuNo: Math.round(thuNo) };
}

import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import type { DongChot, DongSql } from "@/lib/kpi-5ways-tinh";

const n = (x: unknown) => Number(x ?? 0) || 0;
/** Chi nhánh Vinh (AVI): chi nhánh duy nhất có bộ chỉ tiêu 5 ways từ slide Định hướng 2026. */
export const CN_VINH = "65636a91-511f-449c-a57a-1c53382bd8f4";

/** 12 dòng 5 ways của một chi nhánh trong một năm (hàm bc_5_ways, migration 0367) + chỉ tiêu doanh số chi nhánh từng tháng. Nhớ đệm 5 phút, tag "kpi-muc-tieu" như cây giao chỉ tiêu. */
export const layNam5Ways = unstable_cache(async (nam: number, cn: string): Promise<{ dong: DongSql[]; mtDs: Record<number, number>; chot: DongChot[] }> => {
  const db = sb();
  const [kq, mt, ch] = await Promise.all([
    db.rpc("bc_5_ways", { p_nam: nam, p_cn: cn }),
    db.from("muc_tieu_doanh_so").select("thang, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).is("nhan_vien_id", null),
    db.rpc("bc_chot_luot_den", { p_nam: nam, p_cn: cn }),  // 0428: tỉ lệ chốt đọc từ luật "Đến mà không mua"
  ]);
  if (kq.error) throw new Error(kq.error.message);
  if (ch.error) throw new Error(ch.error.message);
  if (mt.error) throw new Error(mt.error.message);
  const dong = ((kq.data ?? []) as Record<string, unknown>[]).map((r) => ({ thang: n(r.thang), ds_tong: n(r.ds_tong), ds_moi: n(r.ds_moi), khach_moi: n(r.khach_moi), moi_mua: n(r.moi_mua), cu_ve: n(r.cu_ve), khach_den: n(r.khach_den) }));
  const mtDs: Record<number, number> = {};
  for (const x of mt.data ?? []) mtDs[n(x.thang)] = n(x.muc_tieu);
  const chot = (ch.data ?? []).map((r) => ({ thang: n(r.thang), tu_van_id: r.tu_van_id ?? null, den: n(r.den), chot: n(r.chot) }));
  return { dong, mtDs, chot };
}, ["kpi-5ways-v2"], { revalidate: 300, tags: ["kpi-muc-tieu"] });

/** Những cách đo CHƯA có dữ liệu thật: đếm số dòng đã nhập trong năm để nói thẳng "chưa đo được" thay vì hiện số 0 giả. */
export type KhuyetSo = { ma: string; ten: string; bo: string; soDong: number; canNhap: string };
export const layKhuyetSo = unstable_cache(async (nam: number, cn: string): Promise<KhuyetSo[]> => {
  const db = sb(), tu = `${nam}-01-01`, den = `${nam + 1}-01-01`;
  const dem = async (q: PromiseLike<{ count: number | null; error: { message: string } | null }>) => { const r = await q; if (r.error) throw new Error(r.error.message); return r.count ?? 0; };
  const [lead, qc, gt, kn, dg] = await Promise.all([
    dem(db.from("lead").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).gte("tao_luc", tu).lt("tao_luc", den)),
    dem(db.from("chi_phi_qc_ngay").select("id", { count: "exact", head: true }).gte("ngay", tu).lt("ngay", den)),
    dem(db.from("khach_hang").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).eq("nguon", "khach_cu_gioi_thieu").gte("tao_luc", tu).lt("tao_luc", den)),
    dem(db.from("khieu_nai").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).gte("tiep_nhan_luc", tu).lt("tiep_nhan_luc", den)),
    dem(db.from("danh_gia_sau_dieu_tri").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).gte("tao_luc", tu).lt("tao_luc", den)),
  ]);
  return [
    { ma: "lead", ten: "Lead đổ về", bo: "Tiếp thị", soDong: lead, canNhap: "Mục tiêu 12.000 lead/năm. Lead chưa được ghi vào phần mềm thường xuyên; cần nối Pancake hoặc để telesale nhập." },
    { ma: "chi_phi_qc", ten: "Chi phí quảng cáo / khách mới", bo: "Tiếp thị", soDong: qc, canNhap: "Chi phí quảng cáo chỉ có vài tháng. Cần nhập hằng ngày để tính chi phí một khách mới." },
    { ma: "gioi_thieu", ten: "Khách được giới thiệu", bo: "CSKH", soDong: gt, canNhap: "Mục tiêu 50 khách giới thiệu. Nguồn “khách cũ giới thiệu” gần như chưa được chọn khi tạo khách." },
    { ma: "khieu_nai", ten: "Khiếu nại xử lý trong 2 ngày, hài lòng", bo: "CSKH", soDong: kn + dg, canNhap: "Chưa có khiếu nại hay đánh giá sau điều trị nào được nhập trong năm." },
  ];
}, ["kpi-5ways-khuyet-v2"], { revalidate: 600, tags: ["kpi-muc-tieu"] });

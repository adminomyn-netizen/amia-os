import type { sb } from "@/lib/db";

/** Báo cáo công nợ & phân bổ doanh thu theo khách (RPC bc_cong_no_phan_bo, migration 0382). Dùng chung cho màn hình và xuất Excel. */
export type SoPhanBo = {
  tong_don: number; da_thu: number; xoa_no: number; con_no: number;
  buoi_da_lam: number; buoi_con: number; da_phan_bo: number; chua_phan_bo: number;
  het_han: number; the_khong_gh: number; du_the_tien: number;
};
export type DongPhanBo = SoPhanBo & { khach_id: string; ma: string | null; ho_ten: string; so_hd: number };
export type KetQuaPhanBo = { so_khach: number; tong: SoPhanBo; dong: DongPhanBo[] };

export const LOC_PHAN_BO = [
  { ma: "no_hoac_pb", ten: "Còn nợ hoặc còn buổi chưa làm" },
  { ma: "no", ten: "Chỉ khách còn nợ" },
  { ma: "chua_pb", ten: "Chỉ khách còn buổi chưa làm" },
  { ma: "tat_ca", ten: "Tất cả khách" },
] as const;
export const docLocPhanBo = (v?: string) => (LOC_PHAN_BO.some((l) => l.ma === v) ? v! : "no_hoac_pb");

export async function docCongNoPhanBo(db: ReturnType<typeof sb>, o: { cn?: string | null; q?: string; loc?: string; gioiHan?: number }): Promise<KetQuaPhanBo> {
  const { data, error } = await db.rpc("bc_cong_no_phan_bo", { p_cn: (o.cn || undefined) as string, p_q: o.q || undefined, p_loc: docLocPhanBo(o.loc), p_gioi_han: o.gioiHan ?? 500 });
  if (error) throw new Error(`Không đọc được báo cáo công nợ & phân bổ: ${error.message}`);
  return data as unknown as KetQuaPhanBo;
}

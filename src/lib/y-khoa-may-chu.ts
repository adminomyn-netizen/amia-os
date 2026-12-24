import "server-only";
import { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { docQuyDinh, duocBoQuaChan } from "@/lib/quy-dinh";
import { coDiUng, thaiKyCua, type SucKhoeKhach } from "@/lib/y-khoa";

/** Dữ liệu cảnh báo y khoa cho màn Chờ làm (việc 5, rà soát 24/12/2026): hồ sơ sức khoẻ theo khách (dị ứng nguyên văn chỉ cho "hoso.xem"),
 *  dịch vụ nào có cờ chống chỉ định thai kỳ, công tắc chặn và người xem có được bỏ qua (ghi lý do) không. */
export type YKhoaChoLam = { sk: Record<string, NonNullable<SucKhoeKhach>>; xemChiTiet: boolean; dvCc: string[]; chan: boolean; boQua: boolean };
export async function docYKhoaChoLam(nd: CoQuyen & { vaiTro: CoQuyen["vaiTro"] }, khachIds: string[], dvIds: string[]): Promise<YKhoaChoLam> {
  const xemChiTiet = coQuyen(nd, "hoso.xem");
  const rong: YKhoaChoLam = { sk: {}, xemChiTiet, dvCc: [], chan: false, boQua: duocBoQuaChan(nd) };
  const ids = [...new Set(khachIds)];
  if (!ids.length) return rong;
  const db = sb();
  const { data } = await db.from("khach_suc_khoe").select("khach_id, thai_ky, di_ung").in("khach_id", ids);
  const sk: YKhoaChoLam["sk"] = {};
  for (const r of data ?? []) if (thaiKyCua(r) || coDiUng(r)) sk[r.khach_id] = { thai_ky: r.thai_ky, di_ung: xemChiTiet ? r.di_ung : coDiUng(r) ? "có" : null };
  const coThai = Object.values(sk).some((x) => thaiKyCua(x));
  const dv = [...new Set(dvIds)];
  const { data: cc } = coThai && dv.length ? await db.from("dich_vu").select("id").in("id", dv).eq("chong_chi_dinh_thai", true) : { data: [] as { id: string }[] };
  return { ...rong, sk, dvCc: (cc ?? []).map((x) => x.id), chan: coThai ? (await docQuyDinh()).chanThaiKy : false };
}

import "server-only";
import { sb } from "@/lib/db";
import { quaSlaGio } from "@/lib/sla-gio-mo-cua";
import { docGioMoCua } from "@/lib/sla-gio-mo-cua-may-chu";
import type { LeadQuaSla } from "@/lib/lead-sla";

/** Lead còn mở ở cột "Mới" (không trùng / không hợp lệ) đã quá SLA của cột, tính trong giờ mở cửa (luật Đợt 1, sla-gio-mo-cua.ts).
 *  Lọc trước ở DB theo đồng hồ thường (hạn theo giờ mở cửa không bao giờ sớm hơn) rồi mới đọc giờ mở cửa. `cn` = chỉ một chi nhánh, `ownerId` = chỉ lead người này giữ. */
export async function layLeadMoiQuaSla(cn: string | null, bay = Date.now(), ownerId?: string): Promise<{ slaPhut: number; ds: LeadQuaSla[] }> {
  const db = sb();
  const { data: gd } = await db.from("lead_giai_doan").select("id, sla_phut").eq("ma", "moi").eq("dang_dung", true).maybeSingle();
  if (!gd?.sla_phut) return { slaPhut: 0, ds: [] };
  let q = db.from("lead").select("id, ma, ho_ten, owner_id, chi_nhanh_id, giai_doan_luc").eq("giai_doan_id", gd.id).eq("ket_qua", "open")
    .not("trang_thai_phan_bo", "in", "(lead_trung,khong_hop_le)").lt("giai_doan_luc", new Date(bay - gd.sla_phut * 60000).toISOString()).order("giai_doan_luc").limit(1000);
  if (cn) q = q.eq("chi_nhanh_id", cn);
  if (ownerId) q = q.eq("owner_id", ownerId);
  const { data } = await q;
  if (!data?.length) return { slaPhut: gd.sla_phut, ds: [] };
  const gio = await docGioMoCua();
  return { slaPhut: gd.sla_phut, ds: data.filter((l) => quaSlaGio(l.giai_doan_luc, gd.sla_phut, "open", bay, gio.theoCn(l.chi_nhanh_id))) };
}

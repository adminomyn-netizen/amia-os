import "server-only";
import { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { canhBaoLeadSlaCho } from "@/lib/lead-sla";
import { layLeadMoiQuaSla } from "@/lib/lead-sla-may-chu";

/** Mục chuông "leadsla" (0430): lead cột Mới quá SLA trong giờ mở cửa chưa liên hệ, cho người giữ lead, người theo dõi chi nhánh và vai Chủ.
 *  Chỉ người mở được Hộp Lead (lead.xu_ly / mkt.xem) mới nhận, để bấm vào là xem được. */
export async function canhBaoLeadSla(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }) {
  if (!coQuyen(nd, "lead.xu_ly") && !coQuyen(nd, "mkt.xem")) return null;
  const laChu = nd.vaiTro === "chu";
  const { data: td } = nd.nhanVienId ? await sb().from("lead_nguoi_theo_doi").select("chi_nhanh_id").eq("nhan_vien_id", nd.nhanVienId) : { data: [] };
  const cnTheoDoi = (td ?? []).map((x) => x.chi_nhanh_id).filter((c) => !nd.chiNhanhId || c === nd.chiNhanhId);
  if (!laChu && !cnTheoDoi.length && !nd.nhanVienId) return null;
  // Không phải Chủ, không theo dõi chi nhánh nào → chỉ cần lead chính mình giữ (câu hỏi nhẹ hơn mỗi lần chuông hỏi).
  const { slaPhut, ds } = await layLeadMoiQuaSla(nd.chiNhanhId, Date.now(), !laChu && !cnTheoDoi.length ? nd.nhanVienId : undefined);
  const kq = canhBaoLeadSlaCho(ds, nd, cnTheoDoi, slaPhut);
  return kq ? { ma: kq.ma, nhan: kq.nhan, href: kq.href } : null;
}

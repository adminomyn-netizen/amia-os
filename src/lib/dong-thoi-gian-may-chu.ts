import "server-only";
import { sb } from "@/lib/db";
import { gopDongThoiGian, tuCuocGoi, tuGhiChuLead, tuLienHeLead, tuPhieuTuVan, type MucDtg } from "@/lib/dong-thoi-gian";

/** 2.2: đọc dòng thời gian chung của một khách. `phan` chọn sổ cần đọc (màn lead đã có liên hệ lead của chính nó thì chỉ lấy chăm sóc + tư vấn).
 *  Lead của khách = lead gắn khach_id hoặc cùng SĐT. */
export async function docDongThoiGian(p: { khachId: string | null; sdt?: string | null; phan: ("lead" | "cham_soc" | "tu_van")[]; boLeadId?: string; toiDa?: number }): Promise<{ ds: MucDtg[]; ten: Map<string, string> }> {
  const db = sb(), toiDa = p.toiDa ?? 100;
  const rong = { data: [] as never[] };
  let leads: { id: string; ma: string }[] = [];
  if (p.phan.includes("lead") && (p.khachId || p.sdt)) {
    const dk = [p.khachId ? `khach_id.eq.${p.khachId}` : null, p.sdt && /^0\d{9,10}$/.test(p.sdt) ? `sdt.eq.${p.sdt}` : null].filter(Boolean).join(",");
    const { data } = await db.from("lead").select("id, ma").or(dk).limit(50);
    leads = (data ?? []).filter((l) => l.id !== p.boLeadId);
  }
  const ids = leads.map((l) => l.id);
  const [{ data: ll }, { data: hd }, { data: cs }, { data: tv }] = await Promise.all([
    ids.length ? db.from("lead_lien_he").select("id, lead_id, kenh, ket_qua, ghi_chu, han_tiep, nguoi_id, tao_luc").in("lead_id", ids).order("tao_luc", { ascending: false }).limit(toiDa) : Promise.resolve(rong),
    ids.length ? db.from("lead_hoat_dong").select("id, lead_id, loai, noi_dung, nguoi_id, tao_luc").in("lead_id", ids).in("loai", ["ghi_chu", "goi", "nhan_tin"]).order("tao_luc", { ascending: false }).limit(toiDa) : Promise.resolve(rong),
    p.khachId && p.phan.includes("cham_soc") ? db.from("cham_soc_cuoc_goi").select("id, loai, ngay_goc, trang_thai, chi_tiet, noi_dung, ngay_goi_lai, diem, y_kien, nguoi_id, tao_luc").eq("khach_id", p.khachId).order("tao_luc", { ascending: false }).limit(toiDa) : Promise.resolve(rong),
    p.khachId && p.phan.includes("tu_van") ? db.from("phieu_tu_van").select("id, ma, ngay_tu_van, ket_qua, goi_quan_tam, ly_do_khong_chot, ngay_hen_lai, tu_van_vien_id, tao_luc").eq("khach_id", p.khachId).order("tao_luc", { ascending: false }).limit(toiDa) : Promise.resolve(rong),
  ]);
  const ma = new Map(leads.map((l) => [l.id, l.ma]));
  const ds = gopDongThoiGian([tuLienHeLead(ll ?? [], ma), tuGhiChuLead(hd ?? [], ma), p.khachId ? tuCuocGoi(cs ?? [], p.khachId) : [], p.khachId ? tuPhieuTuVan(tv ?? [], p.khachId) : []], toiDa);
  const idNv = [...new Set(ds.map((x) => x.nguoiId).filter((x): x is string => !!x))];
  const { data: nv } = idNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idNv) : { data: [] as { id: string; ho_ten: string }[] };
  return { ds, ten: new Map((nv ?? []).map((n) => [n.id, n.ho_ten])) };
}

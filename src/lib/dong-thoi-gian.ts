// 2.2 CRM Đợt 2: MỘT dòng thời gian chung cho hồ sơ khách và màn lead — "mở hồ sơ là thấy ai đã nói gì, hứa gì".
// Gom 3 sổ đang rời nhau: liên hệ lead (lead_lien_he + ghi chú tay lead_hoat_dong), cuộc gọi chăm sóc (cham_soc_cuoc_goi), phiếu tư vấn (phieu_tu_van).
// Không có tiền (báo giá phiếu tư vấn không hiện). Phần THUẦN, có test.
import { KENH_LIEN_HE, TT_LIEN_HE } from "@/lib/marketing";
import { nhanHang, nhanTrangThaiGoi } from "@/lib/cham-soc-hang-doi";
import { KET_QUA_TV } from "@/lib/tu-van";

export type NguonDtg = "lead" | "cham_soc" | "tu_van";
export type MucDtg = { khoa: string; luc: string; nguon: NguonDtg; tieuDe: string; chiTiet: string | null; nguoiId: string | null; href: string | null };

export const NHAN_NGUON_DTG: Record<NguonDtg, string> = { lead: "Liên hệ lead", cham_soc: "Gọi chăm sóc", tu_van: "Tư vấn" };

type LienHe = { id: string | number; lead_id: string; kenh: string; ket_qua: string; ghi_chu: string | null; han_tiep: string | null; nguoi_id: string | null; tao_luc: string };
type GhiChuLead = { id: string | number; lead_id: string; loai: string; noi_dung: string | null; nguoi_id: string | null; tao_luc: string };
type CuocGoi = { id: string; loai: string; ngay_goc: string; trang_thai: string; chi_tiet: string | null; noi_dung: string | null; ngay_goi_lai: string | null; diem?: number | null; y_kien?: string | null; nguoi_id: string | null; tao_luc: string };
type PhieuTv = { id: string; ma: string; ngay_tu_van: string; ket_qua: string; goi_quan_tam: string | null; ly_do_khong_chot: string | null; ngay_hen_lai: string | null; tu_van_vien_id: string | null; tao_luc: string };

const dmy = (d: string) => d.split("-").reverse().join("/");
const noi = (xs: (string | null | undefined | false)[]) => xs.filter(Boolean).join(" · ") || null;

export function tuLienHeLead(ds: LienHe[], maLead: Map<string, string>): MucDtg[] {
  return ds.map((l) => ({
    khoa: `ll-${l.id}`, luc: l.tao_luc, nguon: "lead", nguoiId: l.nguoi_id, href: `/marketing/lead/${l.lead_id}?tab=hoat-dong`,
    tieuDe: `${KENH_LIEN_HE[l.kenh] ?? l.kenh} · ${TT_LIEN_HE[l.ket_qua]?.ten ?? l.ket_qua}${maLead.get(l.lead_id) ? ` (lead ${maLead.get(l.lead_id)})` : ""}`,
    chiTiet: noi([l.ghi_chu, l.han_tiep && `hẹn liên hệ tiếp ${dmy(l.han_tiep.slice(0, 10))}`]),
  }));
}

/** Chỉ ghi chú / gọi / nhắn tin ghi tay trên lead (bỏ dòng hệ thống như đổi giai đoạn, giao người). */
export function tuGhiChuLead(ds: GhiChuLead[], maLead: Map<string, string>): MucDtg[] {
  const NHAN: Record<string, string> = { ghi_chu: "Ghi chú lead", goi: "Gọi (ghi trên lead)", nhan_tin: "Nhắn tin (ghi trên lead)" };
  return ds.filter((h) => h.loai in NHAN).map((h) => ({
    khoa: `lh-${h.id}`, luc: h.tao_luc, nguon: "lead", nguoiId: h.nguoi_id, href: `/marketing/lead/${h.lead_id}?tab=hoat-dong`,
    tieuDe: `${NHAN[h.loai]}${maLead.get(h.lead_id) ? ` (lead ${maLead.get(h.lead_id)})` : ""}`, chiTiet: h.noi_dung,
  }));
}

export function tuCuocGoi(ds: CuocGoi[], khachId: string): MucDtg[] {
  return ds.map((g) => ({
    khoa: `cs-${g.id}`, luc: g.tao_luc, nguon: "cham_soc", nguoiId: g.nguoi_id, href: `/khach-hang/${khachId}?tab=nhac-nho`,
    tieuDe: `${nhanHang(g.loai)} · ${nhanTrangThaiGoi(g.trang_thai)?.nhan ?? g.trang_thai}`,
    chiTiet: noi([g.chi_tiet, g.noi_dung, g.diem ? `Điểm hài lòng ${g.diem}/5` : null, g.y_kien && `Ý kiến: ${g.y_kien}`, g.ngay_goi_lai && `hẹn gọi lại ${dmy(g.ngay_goi_lai)}`]),
  }));
}

export function tuPhieuTuVan(ds: PhieuTv[], khachId: string): MucDtg[] {
  return ds.map((p) => ({
    khoa: `tv-${p.id}`, luc: p.tao_luc, nguon: "tu_van", nguoiId: p.tu_van_vien_id, href: `/khach-hang/${khachId}?tab=tu-van`,
    tieuDe: `Phiếu tư vấn ${p.ma} · ${KET_QUA_TV[p.ket_qua]?.ten ?? p.ket_qua}`,
    chiTiet: noi([p.goi_quan_tam && `Quan tâm: ${p.goi_quan_tam}`, p.ly_do_khong_chot && `Lý do chưa chốt: ${p.ly_do_khong_chot}`, p.ngay_hen_lai && `hẹn lại ${dmy(p.ngay_hen_lai)}`]),
  }));
}

/** Gộp, bỏ trùng theo khoá, mới nhất lên trước, cắt `toiDa`. */
export function gopDongThoiGian(nhom: MucDtg[][], toiDa = 100): MucDtg[] {
  const m = new Map<string, MucDtg>();
  for (const ds of nhom) for (const x of ds) if (!m.has(x.khoa)) m.set(x.khoa, x);
  return [...m.values()].sort((a, b) => Date.parse(b.luc) - Date.parse(a.luc) || a.khoa.localeCompare(b.khoa)).slice(0, toiDa);
}

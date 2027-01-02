import "server-only";
import { sb } from "@/lib/db";
import { congNgay } from "@/lib/dinh-dang";
import { docHet } from "@/lib/xuat-excel";

// Số liệu CÓ SẴN (không cần migration 0486) cho Tổng quan / Báo cáo Quản trị Marketing: chiến dịch, chi phí quảng cáo theo ngày,
// lead, hội thoại Pancake, nội dung. Chỉ đọc; không suy diễn lead / doanh thu từ nơi khác (đặc tả 10: thiếu nguồn hiện N/A).

export type ChienDichCoSan = { id: string; ma: string; ten: string; trang_thai: string; ngan_sach: number; bat_dau: string | null; ket_thuc: string | null; chi_nhanh_id: string | null; owner_id: string | null; kenh: string | null };
export type ChiPhiNgay = { ngay: string; chien_dich_id: string; chi_phi: number; hien_thi: number; click: number; tin_nhan_moi: number; lead_so: number };
export type LeadGon = { id: string; ma: string; chien_dich_id: string | null; nguon_id: string | null; chi_nhanh_id: string | null; ket_qua: string | null; trang_thai_lien_he: string | null; thoi_diem_phat_sinh: string };
export type NoiDungGon = { id: string; ma: string; tieu_de: string; loai: string; kenh: string | null; chien_dich_id: string | null; nguoi_phu_trach_id: string | null; han: string; trang_thai_duyet: string; ngay_dang: string | null; link_bai: string | null };
export const MA_PANCAKE = "pancake-hoi-thoai";
const moc = (ngay: string) => `${ngay}T00:00:00+07:00`;

export async function laySoCoSan(o: { tu: string; den: string; chienDich?: string; chiNhanh?: string }) {
  const db = sb();
  const [{ data: cdDs }, chiPhi, lead, { data: nd }, { data: nguon }] = await Promise.all([
    db.from("chien_dich").select("id, ma, ten, trang_thai, ngan_sach, bat_dau, ket_thuc, chi_nhanh_id, owner_id, kenh").order("tao_luc", { ascending: false }).limit(1000),
    docHet<ChiPhiNgay>((a, b) => db.from("chi_phi_qc_ngay").select("ngay, chien_dich_id, chi_phi, hien_thi, click, tin_nhan_moi, lead_so").gte("ngay", o.tu).lte("ngay", o.den).order("ngay").order("id").range(a, b)),
    docHet<LeadGon>((a, b) => {
      let q = db.from("lead").select("id, ma, chien_dich_id, nguon_id, chi_nhanh_id, ket_qua, trang_thai_lien_he, thoi_diem_phat_sinh").gte("thoi_diem_phat_sinh", moc(o.tu)).lt("thoi_diem_phat_sinh", moc(congNgay(o.den, 1)));
      if (o.chienDich) q = q.eq("chien_dich_id", o.chienDich);
      if (o.chiNhanh) q = q.eq("chi_nhanh_id", o.chiNhanh);
      return q.order("thoi_diem_phat_sinh").order("id").range(a, b);
    }),
    (() => { let q = db.from("noi_dung_mkt").select("id, ma, tieu_de, loai, kenh, chien_dich_id, nguoi_phu_trach_id, han, trang_thai_duyet, ngay_dang, link_bai").gte("han", o.tu).lte("han", o.den).limit(2000); if (o.chienDich) q = q.eq("chien_dich_id", o.chienDich); return q; })(),
    db.from("nguon_lead").select("id, ten"),
  ]);
  const chienDich = (cdDs ?? []) as ChienDichCoSan[];
  const pancake = chienDich.find((c) => c.ma === MA_PANCAKE)?.id ?? null;
  const cdCn = new Map(chienDich.map((c) => [c.id, c.chi_nhanh_id]));
  // Chi phí: bỏ dòng "chiến dịch" giả của Pancake (chỉ đếm hội thoại); lọc chiến dịch / chi nhánh theo chiến dịch (chiến dịch không gắn chi nhánh = mọi chi nhánh).
  const cp = chiPhi.filter((r) => r.chien_dich_id !== pancake && (!o.chienDich || r.chien_dich_id === o.chienDich) && (!o.chiNhanh || !cdCn.get(r.chien_dich_id) || cdCn.get(r.chien_dich_id) === o.chiNhanh));
  const hoiThoai = pancake ? chiPhi.filter((r) => r.chien_dich_id === pancake) : [];
  return {
    chienDich: chienDich.filter((c) => c.ma !== MA_PANCAKE), chiPhi: cp, hoiThoai, lead, noiDung: (nd ?? []) as NoiDungGon[],
    tenNguon: new Map((nguon ?? []).map((n) => [n.id, n.ten])), coPancake: !!pancake,
  };
}
/** Tổng chi phí quảng cáo mọi thời gian theo chiến dịch (để so với ngân sách chiến dịch). */
export async function daChiTheoChienDich(): Promise<Map<string, number>> {
  const ds = await docHet<{ chien_dich_id: string; chi_phi: number }>((a, b) => sb().from("chi_phi_qc_ngay").select("chien_dich_id, chi_phi").order("id").range(a, b));
  const m = new Map<string, number>();
  for (const r of ds) m.set(r.chien_dich_id, (m.get(r.chien_dich_id) ?? 0) + Number(r.chi_phi));
  return m;
}

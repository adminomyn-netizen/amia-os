import type { sb } from "@/lib/db";
import { docCauHinh, MOC_HH_PHAN_MEM, tinhPhiTriLieu, type CaDichVu, type CauHinhHh, type DongDonGia } from "@/lib/cs-hoa-hong";
import { docHet, ngayXuat, type BangXuat } from "@/lib/xuat-excel";
import { khopChu, tenGon } from "@/lib/chia-doanh-so";

/** Từng ca dịch vụ kèm bác sĩ, trị liệu viên và phí trị liệu (chị Dung kế toán 3/12/2026). Cùng nguồn và cùng cách tính với Bảng tính hoa hồng tháng. */
export type NguoiCa = { nv: string; ten: string; phi: number | null; phu: boolean; /** chưa xếp nhóm bác sĩ / trị liệu viên nên không được tính phí */ ngoaiNhom: boolean };
export type CaTriLieu = { id: string; ngay: string; hoaDonId: string | null; maHd: string; khach: string; ten: string; soLuong: number; bacSi: NguoiCa[]; triLieu: NguoiCa[]; phi: number; ghiChu: string; truocMoc: boolean };

/** Phí trị liệu theo chính sách áp dụng từ tháng 11/2026. */
export const THANG_CO_PHI = "2026-11";

export function gomCa(ca: CaDichVu[], hoaDon: Map<string, string | null>, donGia: DongDonGia[], nhomNv: (nv: string) => string | null, tenNv: (nv: string) => string, cfgThang: (thang: string) => CauHinhHh): CaTriLieu[] {
  const theoThang = new Map<string, CaDichVu[]>();
  for (const c of ca) { const t = c.ngay.slice(0, 7); theoThang.set(t, [...(theoThang.get(t) ?? []), c]); }
  const phi = new Map<string, Map<string, { tien: number; phu: boolean }>>();
  const thieuGia = new Set<string>();
  for (const [t, ds] of theoThang) {
    if (t < THANG_CO_PHI) continue;
    const kq = tinhPhiTriLieu(ds.filter((c) => c.nguoi.length || c.loaiTru), donGia, nhomNv, cfgThang(t));
    for (const d of kq.dong) { const m = phi.get(d.ca.dongId) ?? new Map(); m.set(d.nv, { tien: d.tien, phu: d.laPhuBs }); phi.set(d.ca.dongId, m); }
    for (const c of kq.chuaDonGia) thieuGia.add(c.ca.dongId);
  }
  return ca.map((c) => {
    const p = phi.get(c.dongId);
    const nguoi = c.nguoi.map((x) => ({ nv: x.nv, ten: tenNv(x.nv), phi: p?.get(x.nv)?.tien ?? null, phu: p?.get(x.nv)?.phu ?? false, ngoaiNhom: nhomNv(x.nv) !== "bac_si" && nhomNv(x.nv) !== "tri_lieu" }));
    const bacSi = nguoi.filter((x) => nhomNv(x.nv) === "bac_si"), triLieu = nguoi.filter((x) => nhomNv(x.nv) !== "bac_si");
    const thang = c.ngay.slice(0, 7), moc = MOC_HH_PHAN_MEM[thang];
    const ghiChu = c.loaiTru ? `Không tính phí: ${c.loaiTru}`
      : !c.nguoi.length ? "Chưa ghi người làm"
      : thang < THANG_CO_PHI ? ""
      : thieuGia.has(c.dongId) ? "Chưa có đơn giá phí"
      : !p ? "Người làm không thuộc nhóm bác sĩ / trị liệu viên" : "";
    return { id: c.dongId, ngay: c.ngay, hoaDonId: hoaDon.get(c.dongId) ?? null, maHd: c.maHd, khach: c.khach ?? "Khách lẻ", ten: c.ten, soLuong: c.soLuong, bacSi, triLieu, phi: nguoi.reduce((s, x) => s + (x.phi ?? 0), 0), ghiChu, truocMoc: !!moc && c.ngay < moc };
  });
}

export async function layCaTriLieu(db: ReturnType<typeof sb>, l: { tu: string; den: string; cn?: string }): Promise<CaTriLieu[]> {
  const [ds, dg, nv, cs] = await Promise.all([
    docHet((a, b) => db.rpc("bc_phi_tl_ca", { p_tu: l.tu, p_den: l.den, p_cn: l.cn as string }).order("ngay_hd", { ascending: false }).order("dong_id").range(a, b)),
    db.from("phi_tl_don_gia").select("id, doi_tuong, stt, ten, dvt, don_gia, dich_vu_ids, ten_ghep"),
    db.from("nhan_vien").select("id, ho_ten, nhom_hh"),
    db.from("cs_hoa_hong").select("hieu_luc_tu, cau_hinh").order("hieu_luc_tu", { ascending: false }),
  ]);
  for (const r of [dg, nv, cs]) if (r.error) throw new Error(r.error.message);
  const nguoi = new Map((nv.data ?? []).map((x) => [x.id, x]));
  const donGia: DongDonGia[] = (dg.data ?? []).map((x) => ({ id: x.id, doiTuong: x.doi_tuong as "bac_si" | "tri_lieu", stt: x.stt, ten: x.ten, dvt: x.dvt, donGia: Number(x.don_gia), dvIds: new Set(x.dich_vu_ids), tenGhep: new Set(x.ten_ghep) }));
  const ca: CaDichVu[] = ds.map((r) => ({ dongId: r.dong_id, ngay: r.ngay_hd, maHd: r.ma_hd, khach: r.khach, dvId: r.dich_vu_id, ten: r.ten, soLuong: Number(r.so_luong) || 1, nguoi: ((r.nguoi as { nv: string; tl: number }[] | null) ?? []).map((p) => ({ nv: p.nv, tl: Number(p.tl) })), loaiTru: r.loai_tru }));
  const hoaDon = new Map(ds.map((r) => [r.dong_id, r.hoa_don_id as string | null]));
  return gomCa(ca, hoaDon, donGia, (id) => nguoi.get(id)?.nhom_hh ?? null, (id) => tenGon(nguoi.get(id)?.ho_ten ?? "(đã xoá)"),
    (t) => docCauHinh((cs.data ?? []).find((x) => x.hieu_luc_tu <= `${t}-01`)?.cau_hinh));
}

export type TongCa = { id: string; ten: string; vai: string; soCa: number; soCaCoPhi: number; phiTruocMoc: number; phiTuMoc: number };
export const NGOAI_NHOM = "Chưa xếp nhóm hưởng phí";
export function gomNguoiLam(ds: CaTriLieu[]): TongCa[] {
  const m = new Map<string, TongCa>();
  for (const c of ds) for (const [vai, nhom] of [["Bác sĩ", c.bacSi], ["Trị liệu viên", c.triLieu]] as const) for (const p of nhom) {
    const t = m.get(p.nv) ?? { id: p.nv, ten: p.ten, vai: p.ngoaiNhom ? NGOAI_NHOM : vai, soCa: 0, soCaCoPhi: 0, phiTruocMoc: 0, phiTuMoc: 0 };
    t.soCa += 1;
    if (p.phi !== null) { t.soCaCoPhi += 1; if (c.truocMoc) t.phiTruocMoc += p.phi; else t.phiTuMoc += p.phi; }
    m.set(p.nv, t);
  }
  return [...m.values()].sort((a, b) => a.vai.localeCompare(b.vai, "vi") || b.phiTuMoc + b.phiTruocMoc - (a.phiTuMoc + a.phiTruocMoc) || b.soCa - a.soCa);
}

export const GHI_CHU_LOC = "thieu";
export function locCa(ds: CaTriLieu[], l: { nv?: string; q?: string }) {
  return ds.filter((c) => (!l.nv || (l.nv === GHI_CHU_LOC ? c.ghiChu !== "" && !c.ghiChu.startsWith("Không tính phí") : [...c.bacSi, ...c.triLieu].some((p) => p.nv === l.nv))) && khopChu(l.q, c.khach, c.ten, c.maHd));
}

export function bangCaTriLieu(ds: CaTriLieu[], l: { nv?: string; q?: string }, xemPhi: boolean): BangXuat[] {
  const loc = locCa(ds, l), ten = (x: NguoiCa[]) => x.map((p) => p.ten).join(", ");
  const phi = (x: NguoiCa[]) => x.reduce((s, p) => s + (p.phi ?? 0), 0);
  const nvLoc = l.nv && l.nv !== GHI_CHU_LOC ? l.nv : undefined;
  return [
    { ten: "Tổng theo người", dong: gomNguoiLam(ds).filter((r) => !nvLoc || r.id === nvLoc), cot: [
      { nhan: "Nhân viên", khoa: "ten", rong: 34 }, { nhan: "Vai", khoa: "vai", rong: 16 }, { nhan: "Số ca tham gia", khoa: "soCa", so: true, rong: 16 }, { nhan: "Số ca được tính phí", khoa: "soCaCoPhi", so: true, rong: 20 },
      ...(xemPhi ? [{ nhan: "Phí trước 17/11 (tham khảo, đã trả tính tay)", khoa: "phiTruocMoc", tien: true, rong: 40 }, { nhan: "Phí tính trên phần mềm", khoa: "phiTuMoc", tien: true, rong: 24 }] : [])] },
    { ten: "Từng ca", dong: loc.map((c) => ({ ngay: ngayXuat(c.ngay), maHd: c.maHd, khach: c.khach, ten: c.ten, sl: c.soLuong, bs: ten(c.bacSi), phiBs: phi(c.bacSi), tlv: ten(c.triLieu), phiTlv: phi(c.triLieu), phi: c.phi, moc: c.truocMoc ? "Trước 17/11 (đã trả tính tay)" : "", ghiChu: c.ghiChu })), cot: [
      { nhan: "Ngày", khoa: "ngay", rong: 12 }, { nhan: "Hoá đơn / thẻ", khoa: "maHd", rong: 16 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 }, { nhan: "Dịch vụ", khoa: "ten", rong: 46 }, { nhan: "Số lượng", khoa: "sl", so: true, rong: 10 },
      { nhan: "Bác sĩ", khoa: "bs", rong: 26 }, ...(xemPhi ? [{ nhan: "Phí bác sĩ", khoa: "phiBs", tien: true }] : []), { nhan: "Trị liệu viên", khoa: "tlv", rong: 40 }, ...(xemPhi ? [{ nhan: "Phí trị liệu viên", khoa: "phiTlv", tien: true }, { nhan: "Cộng phí", khoa: "phi", tien: true }, { nhan: "Mốc", khoa: "moc", rong: 22 }] : []), { nhan: "Ghi chú", khoa: "ghiChu", rong: 40 }] },
  ];
}

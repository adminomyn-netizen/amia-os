"use server";

import { revalidatePath, updateTag } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, soHoacNull } from "@/lib/form";
import { docCanDat, MA_CHI_SO } from "@/lib/kpi-nhan-vien-tinh";
import { ghiLichSu, nguoiGiaoMoi, type DongLichSu } from "@/lib/kpi-giao";
import { duocSuaNut, type NguoiGiao } from "@/lib/kpi-giao-tinh";
import { GHI_CHU_DIEN_NHANH, docSoTienNhap, thangCanDienNhanh } from "@/lib/kpi-dai-tinh";
import type { MucTieuThang } from "@/lib/kpi-chi-tieu-tinh";

type KQ = { ok?: true; loi?: string };
type Lap = { nd: NonNullable<Awaited<ReturnType<typeof kiemQuyen>>>; db: ReturnType<typeof sb>; cn: string; nam: number; thang: number; v: NguoiGiao; suaChung: boolean };
const CHUNG_CHU_GIAO = "Mục tiêu chung của chi nhánh do Chủ giao (Giám đốc chi nhánh chỉ giao cho phòng và từng người). Nhờ Chủ hoặc Kỹ thuật đổi ở “Giao chỉ tiêu theo cấp”.";

/** Chỉ Giám đốc chi nhánh (nhóm gd_chi_nhanh) hoặc Chủ / Kỹ thuật lập mục tiêu; đọc chi nhánh + tháng từ biểu mẫu. `suaChung` = được đổi số CHUNG của chi nhánh (cấp chi nhánh, từ trên xuống: chỉ Chủ / Kỹ thuật). Quyền đọc TƯƠI từ CSDL. */
async function kiemLap(fd: FormData): Promise<Lap | { loi: string }> {
  const nd = await kiemQuyen("baocao.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const cn = chuoi(fd, "chi_nhanh_id"), nam = Math.round(Number(chuoi(fd, "nam"))), thang = Math.round(Number(chuoi(fd, "thang")));
  if (!cn || !(nam >= 2024) || !(thang >= 1 && thang <= 12)) return { loi: "Thiếu chi nhánh hoặc tháng." };
  const v = await nguoiGiaoMoi(nd);
  const suaChung = duocSuaNut(v, "chi_nhanh", { cnId: cn });
  if (!(v.nhomHh === "gd_chi_nhanh" || suaChung)) return { loi: "Chỉ Giám đốc chi nhánh hoặc Chủ / Kỹ thuật lập mục tiêu (kế toán và quản lý thường chỉ xem)." };
  if (nd.chiNhanhId && nd.chiNhanhId !== cn) return { loi: "Bạn không thuộc chi nhánh này." };
  if (!duocSuaNut(v, "nhan_vien", { cnId: cn })) return { loi: "Bạn không có quyền giao chỉ tiêu cho người ở chi nhánh này." };
  return { nd, db, cn, nam, thang, v, suaChung };
}

/** Giám đốc chi nhánh (hoặc người có quyền sửa lương) lập mục tiêu doanh số tháng: mỗi người một ô `mt_<id nhân viên>`, ô `chung` cho cả chi nhánh và ô `so_ngay_lam` (số ngày làm việc của tháng, chỉ lưu ở dòng chi nhánh). Ô trống = xoá mục tiêu. Lưu = xác nhận: ghi chú "chờ xác nhận" (do sao chép / lấy tạm) được xoá. */
export async function luuMucTieuThang(fd: FormData): Promise<KQ> {
  const k = await kiemLap(fd);
  if ("loi" in k) return k;
  const { nd, db, cn, nam, thang, suaChung } = k;
  const soNgayTho = chuoi(fd, "so_ngay_lam");
  const soNgay = soNgayTho === "" ? null : Math.round(Number(soNgayTho));
  if (soNgay != null && !(soNgay >= 1 && soNgay <= 31)) return { loi: "Số ngày làm việc phải từ 1 đến 31." };
  if (suaChung && soNgay != null && fd.has("chung") && soHoacNull(fd, "chung") == null) return { loi: "Cần nhập mục tiêu chung của chi nhánh thì mới lưu được số ngày làm việc." };
  // Không phải Chủ / Kỹ thuật: số chung chi nhánh GIỮ NGUYÊN (không ghi, không xoá). Gửi số khác số đang lưu thì từ chối; số ngày làm việc chỉ cập nhật trên dòng chi nhánh ĐÃ có (không tạo dòng chi nhánh).
  let capNhatNgayChiNhanh = false;
  if (!suaChung) {
    const { data: cuCn } = await db.from("muc_tieu_doanh_so").select("id, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang).is("nhan_vien_id", null).maybeSingle();
    if (fd.has("chung")) {
      const gui = soHoacNull(fd, "chung"), dangLuu = cuCn ? Number(cuCn.muc_tieu) : null;
      if ((gui == null ? null : Math.max(0, Math.round(gui))) !== dangLuu) return { loi: CHUNG_CHU_GIAO };
    }
    if (fd.has("so_ngay_lam")) {
      if (!cuCn) return { loi: "Chủ chưa giao mục tiêu chung của chi nhánh tháng này nên chưa lưu được số ngày làm việc. Nhờ Chủ giao ở “Giao chỉ tiêu theo cấp” trước." };
      capNhatNgayChiNhanh = true;
    }
  }

  type Ghi = { chi_nhanh_id: string; nam: number; thang: number; nhan_vien_id: string | null; muc_tieu: number; sua_boi: string; sua_luc: string; so_ngay_lam?: number | null };
  const ghi: Ghi[] = [];
  const xoa: (string | null)[] = [];
  const them = (nv: string | null, v: number | null) => {
    if (v == null) { xoa.push(nv); return; }
    const g: Ghi = { chi_nhanh_id: cn, nam, thang, nhan_vien_id: nv, muc_tieu: Math.max(0, Math.round(v)), sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() };
    if (nv == null && fd.has("so_ngay_lam")) g.so_ngay_lam = soNgay;
    ghi.push(g);
  };
  for (const key of fd.keys()) if (key.startsWith("mt_")) them(key.slice(3), soHoacNull(fd, key));
  if (suaChung && fd.has("chung")) them(null, soHoacNull(fd, "chung"));

  const ls: DongLichSu[] = [];
  const dong = (nv: string | null, cu: number | null, moi: number | null): DongLichSu => ({ cap: nv ? "nhan_vien" : "chi_nhanh", chi_nhanh_id: cn, nhan_vien_id: nv, nam, thang, cu, moi });
  for (const g of ghi) {
    const q = db.from("muc_tieu_doanh_so").select("id, ghi_chu, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
    const { data: cu } = await (g.nhan_vien_id ? q.eq("nhan_vien_id", g.nhan_vien_id) : q.is("nhan_vien_id", null)).maybeSingle();
    const capNhat = { muc_tieu: g.muc_tieu, sua_boi: g.sua_boi, sua_luc: g.sua_luc, ...("so_ngay_lam" in g ? { so_ngay_lam: g.so_ngay_lam } : {}) };
    const xacNhan = /chờ/i.test(cu?.ghi_chu ?? "") ? { ghi_chu: null } : {};
    const { error } = cu ? await db.from("muc_tieu_doanh_so").update({ ...capNhat, ...xacNhan }).eq("id", cu.id) : await db.from("muc_tieu_doanh_so").insert(g);
    if (error) return { loi: thongBaoLoi(error) };
    ls.push(dong(g.nhan_vien_id, cu ? Number(cu.muc_tieu) : null, g.muc_tieu));
  }
  for (const nv of xoa) {
    const q0 = db.from("muc_tieu_doanh_so").select("muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
    const { data: cu } = await (nv ? q0.eq("nhan_vien_id", nv) : q0.is("nhan_vien_id", null)).maybeSingle();
    const q = db.from("muc_tieu_doanh_so").delete().eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
    const { error } = await (nv ? q.eq("nhan_vien_id", nv) : q.is("nhan_vien_id", null));
    if (error) return { loi: thongBaoLoi(error) };
    if (cu) ls.push(dong(nv, Number(cu.muc_tieu), null));
  }
  if (capNhatNgayChiNhanh) {
    const { error } = await db.from("muc_tieu_doanh_so").update({ so_ngay_lam: soNgay, sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() }).eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang).is("nhan_vien_id", null);
    if (error) return { loi: thongBaoLoi(error) };
  }
  await ghiLichSu(nd.nhanVienId, ls);
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "lap_muc_tieu_doanh_so", doi_tuong: "muc_tieu_doanh_so", chi_tiet: { chi_nhanh_id: cn, nam, thang, so_dong: ghi.length, xoa: xoa.length, so_ngay_lam: soNgay } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi"); revalidatePath("/bao-cao/kpi/theo-doi");
  return { ok: true };
}

/** Sao chép mục tiêu từ tháng liền trước sang tháng này. Chỉ khi tháng này CHƯA có dòng nào. Không sao chép số ngày làm việc (mỗi tháng một số, phải đặt lại) và ghi "chờ xác nhận". */
export async function saoChepThangTruoc(fd: FormData): Promise<KQ> {
  const k = await kiemLap(fd);
  if ("loi" in k) return k;
  const { nd, db, cn, nam, thang, suaChung } = k;
  const { count, error: e0 } = await db.from("muc_tieu_doanh_so").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
  if (e0) return { loi: thongBaoLoi(e0) };
  if ((count ?? 0) > 0) return { loi: "Tháng này đã có mục tiêu, không sao chép đè. Sửa trực tiếp trong biểu mẫu." };
  const tn = thang === 1 ? nam - 1 : nam, tt = thang === 1 ? 12 : thang - 1;
  if (tn < 2024) return { loi: "Không có tháng trước để sao chép." };
  const { data: nguon0, error: e1 } = await db.from("muc_tieu_doanh_so").select("nhan_vien_id, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", tn).eq("thang", tt);
  if (e1) return { loi: thongBaoLoi(e1) };
  // Dòng chi nhánh (số chung) chỉ Chủ / Kỹ thuật sao chép; Giám đốc chi nhánh chỉ chép chỉ tiêu từng người.
  const nguon = suaChung ? nguon0 : (nguon0 ?? []).filter((x) => x.nhan_vien_id);
  if (!nguon?.length) return { loi: `Tháng ${tt}/${tn} cũng chưa có mục tiêu để sao chép.` };
  const luc = new Date().toISOString(), ghiChu = `Sao chép từ tháng ${tt}/${tn}, chờ xác nhận`;
  const { error } = await db.from("muc_tieu_doanh_so").insert(nguon.map((x) => ({ chi_nhanh_id: cn, nam, thang, nhan_vien_id: x.nhan_vien_id, muc_tieu: x.muc_tieu, ghi_chu: ghiChu, sua_boi: nd.nhanVienId, sua_luc: luc })));
  if (error) return { loi: thongBaoLoi(error) };
  await ghiLichSu(nd.nhanVienId, nguon.map((x) => ({ cap: x.nhan_vien_id ? "nhan_vien" as const : "chi_nhanh" as const, chi_nhanh_id: cn, nhan_vien_id: x.nhan_vien_id, nam, thang, cu: null, moi: Number(x.muc_tieu), ghi_chu: ghiChu })));
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sao_chep_muc_tieu_doanh_so", doi_tuong: "muc_tieu_doanh_so", chi_tiet: { chi_nhanh_id: cn, nam, thang, tu_nam: tn, tu_thang: tt, so_dong: nguon.length } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi");
  return { ok: true };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Quản lý (Giám đốc chi nhánh hoặc người có quyền sửa lương) nhập "Cần đạt" của MỘT nhân viên trong tháng: mỗi chỉ số một ô `cd_<mã chỉ số>`. Ô trống = chưa đặt (xoá dòng). Không có số mặc định nào. Lưu = xác nhận (xoá ghi chú "chờ xác nhận" do sao chép). */
export async function luuCanDatNhanVien(fd: FormData): Promise<KQ> {
  const k = await kiemLap(fd);
  if ("loi" in k) return k;
  const { nd, db, cn, nam, thang } = k;
  const nv = chuoi(fd, "nhan_vien_id");
  if (!UUID.test(nv)) return { loi: "Chưa chọn nhân viên." };
  const { data: ng } = await db.from("nhan_vien").select("id").eq("id", nv).maybeSingle();
  if (!ng) return { loi: "Không thấy nhân viên này." };
  const luc = new Date().toISOString();
  const ghi: { chi_nhanh_id: string; nam: number; thang: number; nhan_vien_id: string; chi_so: string; gia_tri: number; ghi_chu: null; sua_boi: string; sua_luc: string }[] = [];
  const xoa: string[] = [];
  for (const ma of MA_CHI_SO) {
    if (!fd.has(`cd_${ma}`)) continue;
    const v = docCanDat(chuoi(fd, `cd_${ma}`));
    if (v === undefined) return { loi: `Ô “${ma}” phải là số không âm.` };
    if (v === null) xoa.push(ma); else ghi.push({ chi_nhanh_id: cn, nam, thang, nhan_vien_id: nv, chi_so: ma, gia_tri: Math.round(v * 100) / 100, ghi_chu: null, sua_boi: nd.nhanVienId, sua_luc: luc });
  }
  if (ghi.length) { const { error } = await db.from("muc_tieu_chi_so_nv").upsert(ghi, { onConflict: "chi_nhanh_id,nam,thang,nhan_vien_id,chi_so" }); if (error) return { loi: thongBaoLoi(error) }; }
  if (xoa.length) { const { error } = await db.from("muc_tieu_chi_so_nv").delete().eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang).eq("nhan_vien_id", nv).in("chi_so", xoa); if (error) return { loi: thongBaoLoi(error) }; }
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "lap_can_dat_nhan_vien", doi_tuong: "muc_tieu_chi_so_nv", chi_tiet: { chi_nhanh_id: cn, nam, thang, nhan_vien_id: nv, ghi: ghi.length, xoa: xoa.length } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi");
  return { ok: true };
}

/** Sao chép "Cần đạt" từng nhân viên từ tháng liền trước. Chỉ khi tháng này CHƯA có dòng nào; ghi "chờ xác nhận" (lưu lại từng người là xác nhận). */
export async function saoChepCanDatThangTruoc(fd: FormData): Promise<KQ> {
  const k = await kiemLap(fd);
  if ("loi" in k) return k;
  const { nd, db, cn, nam, thang } = k;
  const { count, error: e0 } = await db.from("muc_tieu_chi_so_nv").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
  if (e0) return { loi: thongBaoLoi(e0) };
  if ((count ?? 0) > 0) return { loi: "Tháng này đã có Cần đạt, không sao chép đè. Sửa từng người." };
  const tn = thang === 1 ? nam - 1 : nam, tt = thang === 1 ? 12 : thang - 1;
  if (tn < 2024) return { loi: "Không có tháng trước để sao chép." };
  const { data: nguon, error: e1 } = await db.from("muc_tieu_chi_so_nv").select("nhan_vien_id, chi_so, gia_tri").eq("chi_nhanh_id", cn).eq("nam", tn).eq("thang", tt);
  if (e1) return { loi: thongBaoLoi(e1) };
  if (!nguon?.length) return { loi: `Tháng ${tt}/${tn} cũng chưa có Cần đạt để sao chép.` };
  const luc = new Date().toISOString(), ghiChu = `Sao chép từ tháng ${tt}/${tn}, chờ xác nhận`;
  const { error } = await db.from("muc_tieu_chi_so_nv").insert(nguon.map((x) => ({ chi_nhanh_id: cn, nam, thang, nhan_vien_id: x.nhan_vien_id, chi_so: x.chi_so, gia_tri: x.gia_tri, ghi_chu: ghiChu, sua_boi: nd.nhanVienId, sua_luc: luc })));
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sao_chep_can_dat_nhan_vien", doi_tuong: "muc_tieu_chi_so_nv", chi_tiet: { chi_nhanh_id: cn, nam, thang, tu_nam: tn, tu_thang: tt, so_dong: nguon.length } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi");
  return { ok: true };
}

/** Quản lý lập CHỈ TIÊU NĂM (cả chi nhánh `chung` và từng người `nv_<id>`). Ô trống = xoá. Quý không có bảng riêng: quý = tổng 3 tháng của mục tiêu tháng. */
export async function luuChiTieuNam(fd: FormData): Promise<KQ> {
  fd.set("thang", "1");
  const k = await kiemLap(fd);
  if ("loi" in k) return k;
  const { nd, db, cn, nam, suaChung } = k;
  const luc = new Date().toISOString();
  const viec: { nv: string | null; v: number | null }[] = [];
  for (const key of fd.keys()) if (key.startsWith("nv_") && UUID.test(key.slice(3))) viec.push({ nv: key.slice(3), v: soHoacNull(fd, key) });
  if (fd.has("chung")) {
    if (suaChung) viec.push({ nv: null, v: soHoacNull(fd, "chung") });
    else {
      // Chỉ tiêu năm chung của chi nhánh: chỉ Chủ / Kỹ thuật đổi; gửi số khác số đang lưu thì từ chối.
      const { data: cuN } = await db.from("muc_tieu_nam").select("muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).is("nhan_vien_id", null).maybeSingle();
      const gui = soHoacNull(fd, "chung");
      if ((gui == null ? null : Math.max(0, Math.round(gui))) !== (cuN ? Number(cuN.muc_tieu) : null)) return { loi: CHUNG_CHU_GIAO };
    }
  }
  for (const { nv, v } of viec) {
    const q = db.from("muc_tieu_nam").select("id").eq("chi_nhanh_id", cn).eq("nam", nam);
    const { data: cu } = await (nv ? q.eq("nhan_vien_id", nv) : q.is("nhan_vien_id", null)).maybeSingle();
    if (v == null) {
      if (cu) { const { error } = await db.from("muc_tieu_nam").delete().eq("id", cu.id); if (error) return { loi: thongBaoLoi(error) }; }
      continue;
    }
    const gt = Math.max(0, Math.round(v));
    const { error } = cu ? await db.from("muc_tieu_nam").update({ muc_tieu: gt, sua_boi: nd.nhanVienId, sua_luc: luc }).eq("id", cu.id) : await db.from("muc_tieu_nam").insert({ chi_nhanh_id: cn, nam, nhan_vien_id: nv, muc_tieu: gt, sua_boi: nd.nhanVienId, sua_luc: luc });
    if (error) return { loi: thongBaoLoi(error) };
  }
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "lap_chi_tieu_nam", doi_tuong: "muc_tieu_nam", chi_tiet: { chi_nhanh_id: cn, nam, so_dong: viec.length } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi"); revalidatePath("/bao-cao/kpi/theo-doi");
  return { ok: true };
}

/** "Điền nhanh cả năm" (timeline cả năm, chị Lâm 29/11/2026): áp MỘT số mẫu cho các tháng CHƯA có chỉ tiêu nào của năm, sau khi người có quyền bấm xác nhận (`xac_nhan` = 1). Không bao giờ đè tháng đã có (dòng chi nhánh hay chỉ tiêu từng người). Ghi chú "Điền nhanh, chờ xác nhận": lưu lại từng tháng trong biểu mẫu là xác nhận. */
export async function dienNhanhCaNam(fd: FormData): Promise<KQ & { soThang?: number }> {
  fd.set("thang", "1");
  const k = await kiemLap(fd);
  if ("loi" in k) return k;
  const { nd, db, cn, nam, suaChung } = k;
  if (!suaChung) return { loi: CHUNG_CHU_GIAO };
  if (chuoi(fd, "xac_nhan") !== "1") return { loi: "Chưa xác nhận." };
  const so = docSoTienNhap(chuoi(fd, "so_tien"));
  if (so == null) return { loi: "Nhập số tiền lớn hơn 0 (ví dụ 3.000.000.000)." };
  const { data, error: e0 } = await db.from("muc_tieu_doanh_so").select("thang, nhan_vien_id, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam);
  if (e0) return { loi: thongBaoLoi(e0) };
  const mt: Record<number, MucTieuThang> = {};
  for (const x of data ?? []) { const m = (mt[x.thang] ??= { cn: null, nv: {} }); if (x.nhan_vien_id) m.nv[x.nhan_vien_id] = Number(x.muc_tieu) || 0; else m.cn = Number(x.muc_tieu) || 0; }
  const trong = thangCanDienNhanh(mt);
  if (!trong.length) return { loi: `Năm ${nam} không còn tháng trống để điền.` };
  const luc = new Date().toISOString();
  const { error } = await db.from("muc_tieu_doanh_so").insert(trong.map((thang) => ({ chi_nhanh_id: cn, nam, thang, nhan_vien_id: null, muc_tieu: so, ghi_chu: GHI_CHU_DIEN_NHANH, sua_boi: nd.nhanVienId, sua_luc: luc })));
  if (error) return { loi: thongBaoLoi(error) };
  await ghiLichSu(nd.nhanVienId, trong.map((thang) => ({ cap: "chi_nhanh" as const, chi_nhanh_id: cn, nam, thang, cu: null, moi: so, ghi_chu: GHI_CHU_DIEN_NHANH })));
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "dien_nhanh_muc_tieu_ca_nam", doi_tuong: "muc_tieu_doanh_so", chi_tiet: { chi_nhanh_id: cn, nam, muc_tieu: so, thang: trong } as never });
  updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi"); revalidatePath("/bao-cao/kpi/theo-doi");
  return { ok: true, soThang: trong.length };
}

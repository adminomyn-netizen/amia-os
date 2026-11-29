"use server";

import { revalidatePath, updateTag } from "next/cache";
import { kiemNoiBo, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { boGhiChuCho, chonDongSaoChep, duocSuaDong, duocThemXoaDong, ghiChuSaoChep, kiemChiTieuKm, kiemGhiChuKm, kiemTenKenh, nhanVienChonDuoc, quyenKhachMoi, trungDong } from "@/lib/kpi-khach-moi-tinh";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SO_NGUYEN = /^\d{1,6}$/;
type KQ = { ok?: true; loi?: string; soDong?: number };
const lamMoi = () => { updateTag("kpi-muc-tieu"); revalidatePath("/bao-cao/kpi"); revalidatePath("/so-lieu-cua-toi"); };
const COT = "id, chi_nhanh_id, nhan_vien_id, kenh, chi_tieu, thuc_dat, ghi_chu, nam, thang";
const nhatKy = (nguoiId: string, hanhDong: string, id: string | null, chiTiet: Record<string, unknown>) => sb().from("nhat_ky_truy_cap").insert({ nguoi_id: nguoiId, hanh_dong: hanhDong, doi_tuong: "muc_tieu_khach_moi", doi_tuong_id: id, chi_tiet: chiTiet as never }).then(() => undefined, () => undefined);

/** Đọc cn/năm/tháng từ form. */
function docThang(fd: FormData): { cn: string; nam: number; thang: number } | { loi: string } {
  const cn = chuoi(fd, "chi_nhanh_id"), nam = Math.round(Number(chuoi(fd, "nam"))), thang = Math.round(Number(chuoi(fd, "thang")));
  if (!UUID.test(cn)) return { loi: "Thiếu chi nhánh." };
  if (!(nam >= 2024 && nam <= 2100) || !(thang >= 1 && thang <= 12)) return { loi: "Thiếu hoặc sai tháng." };
  return { cn, nam, thang };
}
/** Người phụ trách (trống = dòng nhóm/chung): phải đúng chi nhánh, đang hoạt động, thuộc phạm vi kinh doanh. Trả phòng ban để kiểm quyền giao. */
async function docNguoi(nvId: string, cn: string, daCo = false): Promise<{ nvId: string | null; pbId: string | null } | { loi: string }> {
  if (nvId === "") return { nvId: null, pbId: null };
  if (!UUID.test(nvId)) return { loi: "Người phụ trách không hợp lệ." };
  const db = sb();
  const { data: n } = await db.from("nhan_vien").select("id, hoat_dong, vai_tro, chi_nhanh_id, phong_ban_id").eq("id", nvId).maybeSingle();
  if (!n) return { loi: "Không thấy người phụ trách này." };
  const tenPhong = n.phong_ban_id ? (await db.from("phong_ban").select("ten").eq("id", n.phong_ban_id).maybeSingle()).data?.ten ?? null : null;
  if (!daCo && !nhanVienChonDuoc({ hoatDong: n.hoat_dong, vaiTro: n.vai_tro, cnId: n.chi_nhanh_id, tenPhong }, cn)) return { loi: "Người này không chọn được: cần đang hoạt động, thuộc chi nhánh này và thuộc phòng trong phạm vi kinh doanh." };
  return { nvId: n.id, pbId: n.phong_ban_id };
}

/**
 * Sửa MỘT dòng mục tiêu khách hàng mới. `chi_tieu` (số khách chỉ tiêu): chỉ người có quyền giao (cấp trên giao: Chủ/Kỹ thuật, Giám đốc chi nhánh của chi nhánh đó, trưởng phòng của người đó; dòng chung của kênh chỉ Chủ/Kỹ thuật và Giám đốc).
 * `thuc_dat` (số khách mới đã có, nhập tay vì dữ liệu nguồn khách chưa tách theo kênh): người có quyền giao hoặc CHÍNH người của dòng; để trống = chưa nhập. Quyền kiểm ở ĐÂY (máy chủ, đọc tươi). Không gửi tin ra ngoài.
 */
export async function capNhatKhachMoi(fd: FormData): Promise<{ ok?: true; loi?: string }> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Thiếu mã dòng." };
  const db = sb();
  const { data: r } = await db.from("muc_tieu_khach_moi").select("id, chi_nhanh_id, nhan_vien_id, chi_tieu, thuc_dat, nam, thang").eq("id", id).maybeSingle();
  if (!r) return { loi: "Không thấy dòng này." };
  let pbId: string | null = null;
  if (r.nhan_vien_id) pbId = (await db.from("nhan_vien").select("phong_ban_id").eq("id", r.nhan_vien_id).maybeSingle()).data?.phong_ban_id ?? null;
  const q = quyenKhachMoi(await nguoiGiaoMoi(nd), { cnId: r.chi_nhanh_id, nvId: r.nhan_vien_id, pbId });
  const capNhat: { chi_tieu?: number; thuc_dat?: number | null; sua_boi: string; sua_luc: string } = { sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() };
  if (fd.has("chi_tieu")) {
    if (!q.giao) return { loi: "Chỉ tiêu khách mới do cấp trên giao; bạn không có quyền sửa dòng này." };
    const t = chuoi(fd, "chi_tieu").replace(/\./g, "");
    if (!SO_NGUYEN.test(t)) return { loi: "Chỉ tiêu phải là số khách nguyên, từ 0 trở lên." };
    capNhat.chi_tieu = Number(t);
  }
  if (fd.has("thuc_dat")) {
    if (!q.thuc) return { loi: "Bạn không có quyền nhập số khách mới đã có cho dòng này." };
    const t = chuoi(fd, "thuc_dat").replace(/\./g, "");
    if (t !== "" && !SO_NGUYEN.test(t)) return { loi: "Số khách mới đã có phải là số nguyên, từ 0 trở lên (để trống = chưa nhập)." };
    capNhat.thuc_dat = t === "" ? null : Number(t);
  }
  if (capNhat.chi_tieu === undefined && capNhat.thuc_dat === undefined) return { loi: "Không có gì để lưu." };
  const { error } = await db.from("muc_tieu_khach_moi").update(capNhat).eq("id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_muc_tieu_khach_moi", doi_tuong: "muc_tieu_khach_moi", doi_tuong_id: id, chi_tiet: { chi_nhanh_id: r.chi_nhanh_id, nam: r.nam, thang: r.thang, nhan_vien_id: r.nhan_vien_id, chi_tieu: [r.chi_tieu, capNhat.chi_tieu ?? null], thuc_dat: [r.thuc_dat, capNhat.thuc_dat ?? null] } as never });
  lamMoi();
  return { ok: true };
}


const TRUNG = "Kênh này đã có ở tháng này với cùng người phụ trách (hoặc cùng dòng nhóm/chung). Sửa dòng đã có, hoặc đổi tên kênh / người phụ trách.";

/** THÊM một dòng kênh: tên kênh, người phụ trách (trống = nhóm/chung), chỉ tiêu, ghi chú (tên các thành viên nhóm). Quyền ở ĐÂY: cấp trên giao (xem quyenKhachMoi). Thực đạt để trống. */
export async function themKenhKhachMoi(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const t = docThang(fd);
  if ("loi" in t) return t;
  const ten = kiemTenKenh(chuoi(fd, "kenh")); if ("loi" in ten) return ten;
  const ct = kiemChiTieuKm(chuoi(fd, "chi_tieu")); if ("loi" in ct) return ct;
  const gc = kiemGhiChuKm(chuoi(fd, "ghi_chu")); if ("loi" in gc) return gc;
  const ng = await docNguoi(chuoi(fd, "nhan_vien_id"), t.cn); if ("loi" in ng) return ng;
  const v = await nguoiGiaoMoi(nd);
  if (!duocThemXoaDong(v, { cnId: t.cn, nvId: ng.nvId, pbId: ng.pbId })) return { loi: ng.nvId ? "Chỉ tiêu khách mới do cấp trên giao; bạn không có quyền thêm kênh cho người này." : "Dòng nhóm/chung của kênh chỉ Chủ, Kỹ thuật và Giám đốc chi nhánh thêm được." };
  const db = sb();
  const { data: co, error: e0 } = await db.from("muc_tieu_khach_moi").select("id, kenh, nhan_vien_id").eq("chi_nhanh_id", t.cn).eq("nam", t.nam).eq("thang", t.thang).limit(500);
  if (e0) return { loi: thongBaoLoi(e0) };
  if (trungDong((co ?? []).map((r) => ({ id: r.id, kenh: r.kenh, nvId: r.nhan_vien_id })), { kenh: ten.ten, nvId: ng.nvId })) return { loi: TRUNG };
  const { data: moi, error } = await db.from("muc_tieu_khach_moi").insert({ chi_nhanh_id: t.cn, nam: t.nam, thang: t.thang, kenh: ten.ten, nhan_vien_id: ng.nvId, chi_tieu: ct.so, thuc_dat: null, ghi_chu: gc.ghiChu, sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() }).select("id").single();
  if (error) return { loi: error.code === "23505" ? TRUNG : thongBaoLoi(error) };
  await nhatKy(nd.nhanVienId, "them_muc_tieu_khach_moi", moi.id, { chi_nhanh_id: t.cn, nam: t.nam, thang: t.thang, kenh: ten.ten, nhan_vien_id: ng.nvId, chi_tieu: ct.so });
  lamMoi();
  return { ok: true };
}

/** SỬA tên kênh / chỉ tiêu / người phụ trách / ghi chú của MỘT dòng. Cần quyền giao ở dòng cũ và ở đích mới. Đổi người thì "đã có" (nhập tay của người cũ) về chưa nhập. Lưu = xác nhận: bỏ dấu "Sao chép..., chờ xác nhận" khỏi ghi chú. Không đụng "đã có" khi chỉ đổi tên/chỉ tiêu/ghi chú. */
export async function suaKenhKhachMoi(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Thiếu mã dòng." };
  const ten = kiemTenKenh(chuoi(fd, "kenh")); if ("loi" in ten) return ten;
  const ct = kiemChiTieuKm(chuoi(fd, "chi_tieu")); if ("loi" in ct) return ct;
  const gc = kiemGhiChuKm(chuoi(fd, "ghi_chu")); if ("loi" in gc) return gc;
  const db = sb();
  const { data: r } = await db.from("muc_tieu_khach_moi").select(COT).eq("id", id).maybeSingle();
  if (!r) return { loi: "Không thấy dòng này (có thể đã bị xoá). Tải lại trang." };
  const nvMoi = fd.has("nhan_vien_id") ? chuoi(fd, "nhan_vien_id") : r.nhan_vien_id ?? "";
  const doiNguoi = (nvMoi || null) !== r.nhan_vien_id;
  const ng = await docNguoi(nvMoi, r.chi_nhanh_id, !doiNguoi); if ("loi" in ng) return ng;
  const pbCu = r.nhan_vien_id ? (await db.from("nhan_vien").select("phong_ban_id").eq("id", r.nhan_vien_id).maybeSingle()).data?.phong_ban_id ?? null : null;
  const v = await nguoiGiaoMoi(nd);
  if (!duocSuaDong(v, { cnId: r.chi_nhanh_id, nvId: r.nhan_vien_id, pbId: pbCu }, { cnId: r.chi_nhanh_id, nvId: ng.nvId, pbId: ng.pbId })) return { loi: "Chỉ tiêu khách mới do cấp trên giao; bạn không có quyền sửa dòng này (hoặc chuyển sang người này)." };
  const ghiChuMoi = boGhiChuCho(gc.ghiChu);
  if (ten.ten === r.kenh && ct.so === r.chi_tieu && !doiNguoi && ghiChuMoi === (r.ghi_chu ?? null)) return { loi: "Không có thay đổi để lưu." };
  const { data: co, error: e0 } = await db.from("muc_tieu_khach_moi").select("id, kenh, nhan_vien_id").eq("chi_nhanh_id", r.chi_nhanh_id).eq("nam", r.nam).eq("thang", r.thang).limit(500);
  if (e0) return { loi: thongBaoLoi(e0) };
  if (trungDong((co ?? []).map((x) => ({ id: x.id, kenh: x.kenh, nvId: x.nhan_vien_id })), { kenh: ten.ten, nvId: ng.nvId, boQuaId: id })) return { loi: TRUNG };
  const capNhat: { kenh: string; chi_tieu: number; nhan_vien_id: string | null; ghi_chu: string | null; thuc_dat?: null; sua_boi: string; sua_luc: string } = { kenh: ten.ten, chi_tieu: ct.so, nhan_vien_id: ng.nvId, ghi_chu: ghiChuMoi, sua_boi: nd.nhanVienId, sua_luc: new Date().toISOString() };
  if (doiNguoi) capNhat.thuc_dat = null;
  const { error } = await db.from("muc_tieu_khach_moi").update(capNhat).eq("id", id);
  if (error) return { loi: error.code === "23505" ? TRUNG : thongBaoLoi(error) };
  await nhatKy(nd.nhanVienId, "sua_kenh_khach_moi", id, { chi_nhanh_id: r.chi_nhanh_id, nam: r.nam, thang: r.thang, kenh: [r.kenh, ten.ten], nhan_vien_id: [r.nhan_vien_id, ng.nvId], chi_tieu: [r.chi_tieu, ct.so], thuc_dat: [r.thuc_dat, doiNguoi ? null : r.thuc_dat] });
  lamMoi();
  return { ok: true };
}

/** XOÁ một dòng (client đã hỏi xác nhận). Quyền như thêm: cấp trên giao; chính người được gán KHÔNG xoá được. Ghi nhật ký đủ nội dung dòng cũ (kể cả số "đã có"). */
export async function xoaKenhKhachMoi(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  if (!UUID.test(id)) return { loi: "Thiếu mã dòng." };
  const db = sb();
  const { data: r } = await db.from("muc_tieu_khach_moi").select(COT).eq("id", id).maybeSingle();
  if (!r) return { loi: "Không thấy dòng này (có thể đã bị xoá). Tải lại trang." };
  const pb = r.nhan_vien_id ? (await db.from("nhan_vien").select("phong_ban_id").eq("id", r.nhan_vien_id).maybeSingle()).data?.phong_ban_id ?? null : null;
  if (!duocThemXoaDong(await nguoiGiaoMoi(nd), { cnId: r.chi_nhanh_id, nvId: r.nhan_vien_id, pbId: pb })) return { loi: "Chỉ cấp trên giao chỉ tiêu mới xoá được dòng này." };
  const { error } = await db.from("muc_tieu_khach_moi").delete().eq("id", id);
  if (error) return { loi: thongBaoLoi(error) };
  await nhatKy(nd.nhanVienId, "xoa_kenh_khach_moi", id, { chi_nhanh_id: r.chi_nhanh_id, nam: r.nam, thang: r.thang, kenh: r.kenh, nhan_vien_id: r.nhan_vien_id, chi_tieu: r.chi_tieu, thuc_dat: r.thuc_dat, ghi_chu: r.ghi_chu });
  lamMoi();
  return { ok: true };
}

/** SAO CHÉP khối khách mới từ tháng liền trước: chỉ khi tháng này của chi nhánh CHƯA có dòng nào; không chép "đã có"; ghi chú "Sao chép từ tháng M/YYYY, chờ xác nhận"; chỉ chép dòng mình có quyền giao, người còn hoạt động và còn chọn được. */
export async function saoChepKhachMoi(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const t = docThang(fd);
  if ("loi" in t) return t;
  const tn = t.thang === 1 ? t.nam - 1 : t.nam, tt = t.thang === 1 ? 12 : t.thang - 1;
  if (tn < 2024) return { loi: "Không có tháng trước để sao chép." };
  const db = sb();
  const [nay, truoc] = await Promise.all([
    db.from("muc_tieu_khach_moi").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", t.cn).eq("nam", t.nam).eq("thang", t.thang),
    db.from("muc_tieu_khach_moi").select(COT).eq("chi_nhanh_id", t.cn).eq("nam", tn).eq("thang", tt).order("sua_luc").limit(500),
  ]);
  if (nay.error || truoc.error) return { loi: thongBaoLoi(nay.error ?? truoc.error) };
  const ds = truoc.data ?? [];
  const ids = [...new Set(ds.map((r) => r.nhan_vien_id).filter((x): x is string => !!x))];
  const { data: nvs } = ids.length ? await db.from("nhan_vien").select("id, hoat_dong, vai_tro, chi_nhanh_id, phong_ban_id").in("id", ids) : { data: [] as { id: string; hoat_dong: boolean; vai_tro: string; chi_nhanh_id: string | null; phong_ban_id: string | null }[] };
  const nv = new Map((nvs ?? []).map((x) => [x.id, x]));
  const v = await nguoiGiaoMoi(nd);
  // Người đã có dòng tháng trước thì sao chép tiếp dù phòng nay ngoài phạm vi kinh doanh: chỉ cần còn hoạt động và đúng chi nhánh.
  const chon = chonDongSaoChep(ds, nay.count ?? 0, (r) => {
    if (!r.nhan_vien_id) return duocThemXoaDong(v, { cnId: r.chi_nhanh_id, nvId: null, pbId: null });
    const x = nv.get(r.nhan_vien_id);
    return !!x && x.hoat_dong && x.vai_tro !== "nha_dau_tu" && (x.chi_nhanh_id == null || x.chi_nhanh_id === r.chi_nhanh_id) && duocThemXoaDong(v, { cnId: r.chi_nhanh_id, nvId: x.id, pbId: x.phong_ban_id });
  });
  if (chon.loi) return { loi: chon.loi };
  if (!chon.chep.length) return { loi: "Bạn không có quyền giao các dòng cần sao chép (hoặc người phụ trách không còn hoạt động)." };
  const luc = new Date().toISOString();
  const { error } = await db.from("muc_tieu_khach_moi").insert(chon.chep.map((r) => ({ chi_nhanh_id: t.cn, nam: t.nam, thang: t.thang, kenh: r.kenh, nhan_vien_id: r.nhan_vien_id, chi_tieu: r.chi_tieu, thuc_dat: null, ghi_chu: ghiChuSaoChep(tt, tn, r.ghi_chu), sua_boi: nd.nhanVienId, sua_luc: luc })));
  if (error) return { loi: error.code === "23505" ? "Tháng này vừa có dòng khách mới (có người thêm trước). Tải lại trang." : thongBaoLoi(error) };
  await nhatKy(nd.nhanVienId, "sao_chep_khach_moi", null, { chi_nhanh_id: t.cn, nam: t.nam, thang: t.thang, tu: `${tt}/${tn}`, so_dong: chon.chep.length, bo_qua: chon.boQua });
  lamMoi();
  return { ok: true, soDong: chon.chep.length };
}

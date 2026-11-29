"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { kiemNoiBo, KHONG_DU_QUYEN, type NguoiDung } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { docSoTienNhap } from "@/lib/kpi-dai-tinh";
import { ghiLichSu, type DongLichSu } from "@/lib/kpi-giao";
import { duocSuaNut, type Cap, type NguoiGiao } from "@/lib/kpi-giao-tinh";

type KQ = { ok?: true; loi?: string; soDong?: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CAP: readonly Cap[] = ["cong_ty", "chi_nhanh", "phong", "nhan_vien"];

/** Ngữ cảnh quyền theo cấp, đọc TƯƠI từ CSDL (không dùng bản nhớ đệm): giám đốc chi nhánh = nhan_vien.nhom_hh, trưởng phòng = phong_ban.truong_phong_id. */
async function nguoiGiaoMoi(nd: NguoiDung): Promise<NguoiGiao> {
  const db = sb();
  const [{ data: me }, { data: pbs }] = await Promise.all([
    db.from("nhan_vien").select("nhom_hh").eq("id", nd.nhanVienId).maybeSingle(),
    db.from("phong_ban").select("id").eq("truong_phong_id", nd.nhanVienId).eq("hoat_dong", true),
  ]);
  return { nhanVienId: nd.nhanVienId, vaiTro: nd.vaiTro, quyen: nd.quyen, chiNhanhId: nd.chiNhanhId, nhomHh: me?.nhom_hh ?? null, truongPhongIds: (pbs ?? []).map((p) => p.id) };
}
const lamMoi = () => { revalidateTag("kpi-muc-tieu", "max"); revalidatePath("/bao-cao/kpi/giao-chi-tieu"); revalidatePath("/bao-cao/kpi"); revalidatePath("/bao-cao/kpi/theo-doi"); };

/** Giao / sửa / xoá chỉ tiêu MỘT nút của cây (cấp `cap`). Quyền kiểm ở ĐÂY (server), theo ma trận cấp: cấp trên giao cấp ngay dưới. so_tien trống = xoá (chưa giao). Lưu = xác nhận (xoá ghi chú "chờ xác nhận"). Ghi lịch sử cũ → mới. */
export async function giaoChiTieu(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const cap = chuoi(fd, "cap") as Cap, nam = Math.round(Number(chuoi(fd, "nam"))), thang = Math.round(Number(chuoi(fd, "thang")));
  const cn = chuoi(fd, "chi_nhanh_id"), pb = chuoi(fd, "phong_ban_id"), nv = chuoi(fd, "nhan_vien_id"), tho = chuoi(fd, "so_tien").trim();
  if (!CAP.includes(cap) || !(nam >= 2024 && nam <= 2100) || !(thang >= 1 && thang <= 12)) return { loi: "Thiếu cấp hoặc tháng." };
  const so = tho === "" ? null : docSoTienNhap(tho);
  if (tho !== "" && so == null) return { loi: "Nhập số tiền lớn hơn 0, hoặc để trống để xoá chỉ tiêu." };
  if (cap !== "cong_ty" && !UUID.test(cn)) return { loi: "Thiếu chi nhánh." };
  if ((cap === "phong") && !UUID.test(pb)) return { loi: "Thiếu phòng ban." };
  if (cap === "nhan_vien" && !UUID.test(nv)) return { loi: "Thiếu nhân viên." };
  const db = sb();
  let pbCuaNv: string | null = pb || null;
  if (cap === "nhan_vien") {
    const { data: ng } = await db.from("nhan_vien").select("phong_ban_id, chi_nhanh_id, hoat_dong").eq("id", nv).maybeSingle();
    if (!ng) return { loi: "Không thấy nhân viên này." };
    if (ng.chi_nhanh_id && ng.chi_nhanh_id !== cn) return { loi: "Nhân viên thuộc chi nhánh khác." };
    pbCuaNv = ng.phong_ban_id;
  }
  const v = await nguoiGiaoMoi(nd);
  if (!duocSuaNut(v, cap, { cnId: cn || null, pbId: pbCuaNv })) return { loi: "Bạn không có quyền giao chỉ tiêu ở nút này (chỉ cấp trên giao cho cấp ngay dưới)." };
  const luc = new Date().toISOString();
  const ls: DongLichSu = { cap, chi_nhanh_id: cn || null, phong_ban_id: cap === "phong" ? pb : cap === "nhan_vien" ? pbCuaNv : null, nhan_vien_id: cap === "nhan_vien" ? nv : null, nam, thang, cu: null, moi: so };

  if (cap === "cong_ty") {
    const { data: cu } = await db.from("muc_tieu_cong_ty").select("id, muc_tieu").eq("nam", nam).eq("thang", thang).maybeSingle();
    ls.cu = cu ? Number(cu.muc_tieu) : null;
    const r = so == null ? (cu ? await db.from("muc_tieu_cong_ty").delete().eq("id", cu.id) : { error: null }) : cu ? await db.from("muc_tieu_cong_ty").update({ muc_tieu: so, ghi_chu: null, sua_boi: nd.nhanVienId, sua_luc: luc }).eq("id", cu.id) : await db.from("muc_tieu_cong_ty").insert({ nam, thang, muc_tieu: so, sua_boi: nd.nhanVienId, sua_luc: luc });
    if (r.error) return { loi: thongBaoLoi(r.error) };
  } else if (cap === "phong") {
    const { data: cu } = await db.from("muc_tieu_phong").select("id, muc_tieu").eq("chi_nhanh_id", cn).eq("phong_ban_id", pb).eq("nam", nam).eq("thang", thang).maybeSingle();
    ls.cu = cu ? Number(cu.muc_tieu) : null;
    const r = so == null ? (cu ? await db.from("muc_tieu_phong").delete().eq("id", cu.id) : { error: null }) : cu ? await db.from("muc_tieu_phong").update({ muc_tieu: so, ghi_chu: null, sua_boi: nd.nhanVienId, sua_luc: luc }).eq("id", cu.id) : await db.from("muc_tieu_phong").insert({ chi_nhanh_id: cn, phong_ban_id: pb, nam, thang, muc_tieu: so, sua_boi: nd.nhanVienId, sua_luc: luc });
    if (r.error) return { loi: thongBaoLoi(r.error) };
  } else {
    // chi nhánh (nhan_vien_id null) và nhân viên cùng nằm ở muc_tieu_doanh_so
    const q = db.from("muc_tieu_doanh_so").select("id, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang);
    const { data: cu } = await (cap === "nhan_vien" ? q.eq("nhan_vien_id", nv) : q.is("nhan_vien_id", null)).maybeSingle();
    ls.cu = cu ? Number(cu.muc_tieu) : null;
    const r = so == null ? (cu ? await db.from("muc_tieu_doanh_so").delete().eq("id", cu.id) : { error: null }) : cu ? await db.from("muc_tieu_doanh_so").update({ muc_tieu: so, ghi_chu: null, sua_boi: nd.nhanVienId, sua_luc: luc }).eq("id", cu.id) : await db.from("muc_tieu_doanh_so").insert({ chi_nhanh_id: cn, nam, thang, nhan_vien_id: cap === "nhan_vien" ? nv : null, muc_tieu: so, sua_boi: nd.nhanVienId, sua_luc: luc });
    if (r.error) return { loi: thongBaoLoi(r.error) };
  }
  await ghiLichSu(nd.nhanVienId, [ls]);
  lamMoi();
  return { ok: true };
}

/** Sao chép chỉ tiêu từ tháng liền trước cho MỘT cấp (công ty / mọi chi nhánh / phòng của một chi nhánh / nhân viên của chi nhánh hoặc một phòng). Chỉ điền nút tháng này CHƯA có, không đè; chỉ nút người bấm có quyền giao; ghi chú "chờ xác nhận". */
export async function saoChepGiao(fd: FormData): Promise<KQ> {
  const nd = await kiemNoiBo();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const cap = chuoi(fd, "cap") as Cap, nam = Math.round(Number(chuoi(fd, "nam"))), thang = Math.round(Number(chuoi(fd, "thang")));
  const cn = chuoi(fd, "chi_nhanh_id"), pb = chuoi(fd, "phong_ban_id");
  if (!CAP.includes(cap) || !(nam >= 2024 && nam <= 2100) || !(thang >= 1 && thang <= 12)) return { loi: "Thiếu cấp hoặc tháng." };
  if ((cap === "phong" || cap === "nhan_vien") && !UUID.test(cn)) return { loi: "Thiếu chi nhánh." };
  const tn = thang === 1 ? nam - 1 : nam, tt = thang === 1 ? 12 : thang - 1;
  if (tn < 2024) return { loi: "Không có tháng trước để sao chép." };
  const db = sb();
  const v = await nguoiGiaoMoi(nd);
  const luc = new Date().toISOString(), ghi_chu = `Sao chép từ tháng ${tt}/${tn}, chờ xác nhận`;
  const ls: DongLichSu[] = [];
  let soDong = 0, tuChoi = 0;

  if (cap === "cong_ty") {
    if (!duocSuaNut(v, "cong_ty")) return { loi: "Bạn không có quyền giao chỉ tiêu cấp công ty." };
    const [{ data: nay }, { data: truoc }] = await Promise.all([db.from("muc_tieu_cong_ty").select("id").eq("nam", nam).eq("thang", thang).maybeSingle(), db.from("muc_tieu_cong_ty").select("muc_tieu").eq("nam", tn).eq("thang", tt).maybeSingle()]);
    if (nay) return { loi: "Tháng này đã có chỉ tiêu công ty, không sao chép đè." };
    if (!truoc) return { loi: `Tháng ${tt}/${tn} chưa có chỉ tiêu công ty để sao chép.` };
    const { error } = await db.from("muc_tieu_cong_ty").insert({ nam, thang, muc_tieu: truoc.muc_tieu, ghi_chu, sua_boi: nd.nhanVienId, sua_luc: luc });
    if (error) return { loi: thongBaoLoi(error) };
    ls.push({ cap, nam, thang, cu: null, moi: Number(truoc.muc_tieu), ghi_chu }); soDong = 1;
  } else if (cap === "phong") {
    const [{ data: nay }, { data: truoc }] = await Promise.all([db.from("muc_tieu_phong").select("phong_ban_id").eq("chi_nhanh_id", cn).eq("nam", nam).eq("thang", thang), db.from("muc_tieu_phong").select("phong_ban_id, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", tn).eq("thang", tt)]);
    const co = new Set((nay ?? []).map((x) => x.phong_ban_id));
    const ds = (truoc ?? []).filter((x) => !co.has(x.phong_ban_id) && (!pb || x.phong_ban_id === pb));
    const duoc = ds.filter((x) => duocSuaNut(v, "phong", { cnId: cn, pbId: x.phong_ban_id }));
    tuChoi = ds.length - duoc.length;
    if (duoc.length) { const { error } = await db.from("muc_tieu_phong").insert(duoc.map((x) => ({ chi_nhanh_id: cn, phong_ban_id: x.phong_ban_id, nam, thang, muc_tieu: x.muc_tieu, ghi_chu, sua_boi: nd.nhanVienId, sua_luc: luc }))); if (error) return { loi: thongBaoLoi(error) }; }
    for (const x of duoc) ls.push({ cap, chi_nhanh_id: cn, phong_ban_id: x.phong_ban_id, nam, thang, cu: null, moi: Number(x.muc_tieu), ghi_chu });
    soDong = duoc.length;
  } else {
    // chi nhánh (mọi chi nhánh) hoặc nhân viên (một chi nhánh, có thể một phòng): cùng bảng muc_tieu_doanh_so
    const laNv = cap === "nhan_vien";
    const sel = (a: number, b: number) => { const q = db.from("muc_tieu_doanh_so").select("chi_nhanh_id, nhan_vien_id, muc_tieu").eq("nam", a).eq("thang", b); const q2 = laNv ? q.eq("chi_nhanh_id", cn).not("nhan_vien_id", "is", null) : q.is("nhan_vien_id", null); return q2; };
    const [{ data: nay }, { data: truoc }] = await Promise.all([sel(nam, thang), sel(tn, tt)]);
    const co = new Set((nay ?? []).map((x) => `${x.chi_nhanh_id}|${x.nhan_vien_id ?? ""}`));
    let ds = (truoc ?? []).filter((x) => !co.has(`${x.chi_nhanh_id}|${x.nhan_vien_id ?? ""}`));
    const pbNv = new Map<string, string | null>();
    if (laNv && ds.length) {
      const { data: nvs } = await db.from("nhan_vien").select("id, phong_ban_id, hoat_dong").in("id", ds.map((x) => x.nhan_vien_id as string));
      for (const x of nvs ?? []) if (x.hoat_dong) pbNv.set(x.id, x.phong_ban_id);
      ds = ds.filter((x) => pbNv.has(x.nhan_vien_id as string) && (!pb || pbNv.get(x.nhan_vien_id as string) === pb));
    }
    const duoc = ds.filter((x) => duocSuaNut(v, cap, { cnId: x.chi_nhanh_id, pbId: laNv ? pbNv.get(x.nhan_vien_id as string) ?? null : null }));
    tuChoi = ds.length - duoc.length;
    if (duoc.length) { const { error } = await db.from("muc_tieu_doanh_so").insert(duoc.map((x) => ({ chi_nhanh_id: x.chi_nhanh_id, nam, thang, nhan_vien_id: x.nhan_vien_id, muc_tieu: x.muc_tieu, ghi_chu, sua_boi: nd.nhanVienId, sua_luc: luc }))); if (error) return { loi: thongBaoLoi(error) }; }
    for (const x of duoc) ls.push({ cap, chi_nhanh_id: x.chi_nhanh_id, phong_ban_id: laNv ? pbNv.get(x.nhan_vien_id as string) ?? null : null, nhan_vien_id: x.nhan_vien_id, nam, thang, cu: null, moi: Number(x.muc_tieu), ghi_chu });
    soDong = duoc.length;
  }
  if (!soDong) return { loi: tuChoi > 0 ? "Bạn không có quyền giao các nút cần sao chép." : `Không có gì để sao chép từ tháng ${tt}/${tn} (đã có đủ hoặc tháng trước chưa giao).` };
  await ghiLichSu(nd.nhanVienId, ls);
  lamMoi();
  return { ok: true, soDong };
}

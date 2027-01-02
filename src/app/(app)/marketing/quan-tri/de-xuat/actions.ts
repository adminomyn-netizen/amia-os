"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { capHieuLuc, chuanLink, duocGanDeXuat, kiemChuyenDeXuat, laCapDuyetDeXuat, laLoaiDeXuat, suaDuocDeXuat } from "@/lib/mkt-quan-tri";
import { layNguongChuDuyet, maKe, nguoiThaoTac, thieuBang, xemTienMkt } from "@/lib/mkt-quan-tri-db";

// Đề xuất & phê duyệt (0490, đặc tả 11). Duyệt theo luật quyền 0486, không tự duyệt. Sau duyệt chỉ GẮN khoản ngân sách / việc có sẵn: không tạo phiếu chi.
type KQ = { ok?: true; loi?: string };
const LOI_CHUA_BAT_DX = "Chưa có dữ liệu: bảng Đề xuất chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0490).";
const lamMoi = () => revalidatePath("/marketing/quan-tri/de-xuat");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT_DX : thongBaoLoi(e) });
const LA_UUID = /^[0-9a-f-]{36}$/i;
type DeXuat = { id: string; trang_thai: string; nguoi_gui_id: string; cap_duyet: string; duyet_boi: string | null; chi_phi: number | null; ns_khoan_id: string | null };

async function nguoi(quyen: "mkt.xem" | "mkt.sua" = "mkt.xem") {
  const nd = await kiemQuyen(quyen);
  if (!nd) return null;
  const ng = await nguoiThaoTac(nd);
  return { nd, ng, xemTien: xemTienMkt(nd, ng) };
}
async function tai(id: string) {
  if (!LA_UUID.test(id)) return { dx: null, error: null };
  const { data, error } = await sb().from("mkt_de_xuat").select("id, trang_thai, nguoi_gui_id, cap_duyet, duyet_boi, chi_phi, ns_khoan_id").eq("id", id).maybeSingle();
  return { dx: data as DeXuat | null, error };
}
const ghiLichSu = (id: string, tu: string | null, den: string | null, ghiChu: string | null, nguoiId: string) =>
  sb().from("mkt_de_xuat_lich_su").insert({ de_xuat_id: id, tu_trang_thai: tu, den_trang_thai: den, ghi_chu: ghiChu, nguoi_id: nguoiId });

/** Tạo / sửa đề xuất (người có "mkt.sua"; sửa khi còn Nháp / Cần bổ sung và là người gửi). `gui=1` ⇒ lưu xong gửi duyệt luôn. */
export async function luuDeXuat(fd: FormData): Promise<KQ> {
  const q = await nguoi("mkt.sua");
  if (!q) return { loi: KHONG_DU_QUYEN };
  const loai = chuoi(fd, "loai"), tieuDe = chuoi(fd, "tieu_de"), cap = chuoi(fd, "cap_duyet") || "quan_ly";
  if (!laLoaiDeXuat(loai)) return { loi: "Chọn loại đề xuất." };
  if (!tieuDe || tieuDe.length > 200) return { loi: "Nhập tiêu đề (tối đa 200 ký tự)." };
  if (!laCapDuyetDeXuat(cap)) return { loi: "Cấp duyệt không hợp lệ." };
  const cpRaw = chuoi(fd, "chi_phi"), chiPhi = cpRaw === "" ? null : Math.max(0, Math.round(so(fd, "chi_phi")));
  if ((loai === "chi_phi" || loai === "booking") && chiPhi == null) return { loi: "Đề xuất chi phí / booking: nhập số tiền dự kiến." };
  const ctRaw = chuoi(fd, "chung_tu"), chungTu = ctRaw ? (/^https?:/i.test(ctRaw) ? chuanLink(ctRaw) : ctRaw.slice(0, 500)) : null;
  if (ctRaw && !chungTu) return { loi: "Link chứng từ không hợp lệ." };
  // Chi phí trên ngưỡng (mặc định 0 đ) ⇒ tự nâng lên cấp Sếp duyệt.
  const { nguong } = await layNguongChuDuyet();
  const row = {
    loai, tieu_de: tieuDe, noi_dung: chuoiHoacNull(fd, "noi_dung"), chi_phi: chiPhi, ly_do: chuoiHoacNull(fd, "ly_do"), chung_tu: chungTu, cap_duyet: capHieuLuc(cap, chiPhi, nguong),
    chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"), ke_hoach_id: chuoiHoacNull(fd, "ke_hoach_id"), sua_luc: new Date().toISOString(),
  };
  const gui = chuoi(fd, "gui") === "1", bay = new Date().toISOString(), id = chuoi(fd, "id");
  if (!id) {
    const { data, error } = await sb().from("mkt_de_xuat").insert({ ...row, ma: await maKe("mkt_de_xuat", "DX", 4), nguoi_gui_id: q.nd.nhanVienId, ...(gui ? { trang_thai: "da_gui", gui_luc: bay } : {}) }).select("id").single();
    if (error) return loi(error);
    await ghiLichSu(data.id, null, gui ? "da_gui" : "nhap", null, q.nd.nhanVienId);
    lamMoi();
    return { ok: true };
  }
  const { dx, error: e0 } = await tai(id);
  if (e0) return loi(e0);
  if (!dx || dx.nguoi_gui_id !== q.nd.nhanVienId) return { loi: "Chỉ người gửi sửa đề xuất của mình." };
  if (!suaDuocDeXuat(dx.trang_thai)) return { loi: "Đề xuất đang chờ duyệt / đã có quyết định: không sửa." };
  const { data, error } = await sb().from("mkt_de_xuat").update({ ...row, ...(gui ? { trang_thai: "da_gui", gui_luc: bay } : {}) }).eq("id", id).eq("trang_thai", dx.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Đề xuất vừa được đổi, tải lại trang." };
  await ghiLichSu(id, dx.trang_thai, gui ? "da_gui" : dx.trang_thai, gui ? "Gửi lại sau khi sửa" : "Sửa nội dung", q.nd.nhanVienId);
  lamMoi();
  return { ok: true };
}

/** Gửi / duyệt / từ chối / yêu cầu bổ sung / huỷ. Chống ghi đè: chỉ đổi khi trạng thái còn như lúc bấm. */
export async function chuyenDeXuat(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { dx, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!dx) return { loi: "Đề xuất không tồn tại." };
  const den = chuoi(fd, "den"), ghiChu = chuoi(fd, "ghi_chu").slice(0, 2000);
  const { nguong } = await layNguongChuDuyet(), cap = capHieuLuc(dx.cap_duyet, dx.chi_phi == null ? null : Number(dx.chi_phi), nguong);
  const r = kiemChuyenDeXuat(dx.trang_thai, den, { ng: q.ng, laNguoiGui: dx.nguoi_gui_id === q.nd.nhanVienId, cap, ghiChu });
  if ("loi" in r) return r;
  const tuDuyet = "tuDuyet" in r && !!r.tuDuyet;
  const bay = new Date().toISOString(), quyetDinh = ["da_duyet", "tu_choi", "can_bo_sung"].includes(den);
  const { data, error } = await sb().from("mkt_de_xuat").update({
    trang_thai: den, sua_luc: bay, ...(den === "da_gui" ? { gui_luc: bay } : {}), ...(quyetDinh ? { quyet_dinh: ghiChu || null } : {}),
    ...(den === "da_duyet" || den === "tu_choi" ? { duyet_boi: q.nd.nhanVienId, duyet_luc: bay, cap_duyet: cap, tu_duyet: tuDuyet } : {}),
  }).eq("id", dx.id).eq("trang_thai", dx.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Đề xuất vừa được người khác đổi, tải lại trang." };
  await ghiLichSu(dx.id, dx.trang_thai, den, tuDuyet ? `Tự duyệt (Sếp duyệt đề xuất cấp Sếp do chính mình gửi)${ghiChu ? ` · ${ghiChu}` : ""}` : ghiChu || null, q.nd.nhanVienId);
  lamMoi();
  return { ok: true };
}

/** Gắn khoản ngân sách / việc có sẵn vào đề xuất đã duyệt (người đã duyệt hoặc quản trị). Chỉ lưu liên kết, không đổi số ngân sách, không tạo phiếu chi. */
export async function ganDeXuat(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { dx, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!dx) return { loi: "Đề xuất không tồn tại." };
  if (!duocGanDeXuat(dx, q.ng)) return { loi: "Chỉ người đã duyệt hoặc quản trị phòng gắn liên kết cho đề xuất đã duyệt." };
  // Không xem được chi phí ⇒ không thấy / không đổi ô khoản ngân sách: giữ nguyên liên kết cũ.
  const ns = q.xemTien ? chuoiHoacNull(fd, "ns_khoan_id") : dx.ns_khoan_id, viec = chuoiHoacNull(fd, "viec_id");
  if ((ns && !LA_UUID.test(ns)) || (viec && !LA_UUID.test(viec))) return { loi: "Liên kết không hợp lệ." };
  const db = sb();
  if (ns && ns !== dx.ns_khoan_id) { const { data } = await db.from("mkt_ns_khoan").select("id").eq("id", ns).maybeSingle(); if (!data) return { loi: "Khoản ngân sách không tồn tại (hoặc chưa bật migration 0487)." }; }
  if (viec) { const { data } = await db.from("mkt_viec").select("id").eq("id", viec).maybeSingle(); if (!data) return { loi: "Việc không tồn tại." }; }
  const { error } = await db.from("mkt_de_xuat").update({ ns_khoan_id: ns, viec_id: viec, sua_luc: new Date().toISOString() }).eq("id", dx.id).eq("trang_thai", "da_duyet");
  if (error) return loi(error);
  await ghiLichSu(dx.id, "da_duyet", "da_duyet", `Gắn liên kết: ${ns ? "khoản ngân sách" : ""}${ns && viec ? " + " : ""}${viec ? "việc" : ""}${!ns && !viec ? "bỏ liên kết" : ""}`, q.nd.nhanVienId);
  lamMoi();
  return { ok: true };
}

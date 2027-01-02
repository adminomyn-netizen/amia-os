"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull } from "@/lib/form";
import { cong, docBuocSop, dungViecTuSop, kiemChuyenSop, laLoaiViec, laQuanTriPhong, type BuocSop, type VaiTroSop } from "@/lib/mkt-quan-tri";
import { maKe, nguoiThaoTac, nhanSuMkt, thieuBang } from "@/lib/mkt-quan-tri-db";

// Quy trình & SOP (0489, đặc tả 11). Soạn: người có "mkt.sua" hoặc quản trị; duyệt: quản trị phòng, không tự duyệt bản mình soạn.
type KQ = { ok?: true; loi?: string };
const LOI_CHUA_BAT_SOP = "Chưa có dữ liệu: bảng SOP chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0489).";
const lamMoi = () => revalidatePath("/marketing", "layout");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT_SOP : e.code === "23505" ? "SOP này đã có một phiên bản đang soạn / chờ duyệt." : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const LA_UUID = /^[0-9a-f-]{36}$/i;

async function nguoi(quyen: "mkt.xem" | "mkt.sua" = "mkt.xem") {
  const nd = await kiemQuyen(quyen);
  if (!nd) return null;
  return { nd, ng: await nguoiThaoTac(nd) };
}
async function taiPhienBan(id: string) {
  if (!LA_UUID.test(id)) return { pb: null, error: null };
  const { data, error } = await sb().from("mkt_sop_phien_ban").select("id, sop_id, phien_ban, buoc, trang_thai, tao_boi").eq("id", id).maybeSingle();
  return { pb: data as { id: string; sop_id: string; phien_ban: number; buoc: BuocSop[]; trang_thai: string; tao_boi: string | null } | null, error };
}

/** Tạo SOP mới + phiên bản 1 (Nháp). */
export async function taoSop(fd: FormData): Promise<KQ> {
  const q = await nguoi("mkt.sua");
  if (!q) return { loi: KHONG_DU_QUYEN };
  const ten = chuoi(fd, "ten"), lv = chuoi(fd, "loai_viec"), b = docBuocSop(chuoi(fd, "buoc"));
  if (!ten || ten.length > 200) return { loi: "Nhập tên quy trình (tối đa 200 ký tự)." };
  if (lv && !laLoaiViec(lv)) return { loi: "Loại việc không hợp lệ." };
  if ("loi" in b) return b;
  const db = sb();
  const { data, error } = await db.from("mkt_sop").insert({ ma: await maKe("mkt_sop", "SOP", 3), ten, mo_ta: chuoiHoacNull(fd, "mo_ta"), loai_viec: lv || null, nguoi_duyet_id: chuoiHoacNull(fd, "nguoi_duyet_id"), tao_boi: q.nd.nhanVienId }).select("id").single();
  if (error) return loi(error);
  const { error: e1 } = await db.from("mkt_sop_phien_ban").insert({ sop_id: data.id, phien_ban: 1, buoc: b.buoc, ghi_chu: chuoiHoacNull(fd, "ghi_chu"), tao_boi: q.nd.nhanVienId });
  if (e1) return loi(e1);
  lamMoi();
  return { ok: true };
}
/** Sửa thông tin SOP (tên, mô tả, loại việc, người duyệt, dùng / ngừng): người tạo hoặc quản trị. */
export async function suaSop(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id");
  const { data: s, error: e0 } = LA_UUID.test(id) ? await sb().from("mkt_sop").select("id, tao_boi").eq("id", id).maybeSingle() : { data: null, error: null };
  if (e0) return loi(e0);
  if (!s || !(laQuanTriPhong(q.ng) || s.tao_boi === q.nd.nhanVienId)) return { loi: "Chỉ người tạo SOP hoặc quản trị phòng sửa." };
  const ten = chuoi(fd, "ten"), lv = chuoi(fd, "loai_viec"), tt = chuoi(fd, "trang_thai") || "dang_dung";
  if (!ten || ten.length > 200) return { loi: "Nhập tên quy trình." };
  if ((lv && !laLoaiViec(lv)) || !["dang_dung", "ngung"].includes(tt)) return { loi: "Dữ liệu không hợp lệ." };
  const { error } = await sb().from("mkt_sop").update({ ten, mo_ta: chuoiHoacNull(fd, "mo_ta"), loai_viec: lv || null, nguoi_duyet_id: chuoiHoacNull(fd, "nguoi_duyet_id"), trang_thai: tt, sua_luc: new Date().toISOString() }).eq("id", id);
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
/** Sửa bước của bản Nháp (người soạn hoặc quản trị). */
export async function suaBuoc(fd: FormData): Promise<KQ> {
  const q = await nguoi("mkt.sua");
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { pb, error: e0 } = await taiPhienBan(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!pb) return { loi: "Phiên bản không tồn tại." };
  if (pb.trang_thai !== "nhap") return { loi: "Chỉ sửa bước khi phiên bản còn Nháp. Đã duyệt thì tạo phiên bản mới." };
  if (!(laQuanTriPhong(q.ng) || pb.tao_boi === q.nd.nhanVienId)) return { loi: "Chỉ người soạn hoặc quản trị phòng sửa bản nháp." };
  const b = docBuocSop(chuoi(fd, "buoc"));
  if ("loi" in b) return b;
  const { data, error } = await sb().from("mkt_sop_phien_ban").update({ buoc: b.buoc, ghi_chu: chuoiHoacNull(fd, "ghi_chu") }).eq("id", pb.id).eq("trang_thai", "nhap").select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Phiên bản vừa được gửi duyệt." };
  lamMoi();
  return { ok: true };
}
/** Phiên bản mới từ bản mới nhất (chép bước sang Nháp). */
export async function phienBanMoi(fd: FormData): Promise<KQ> {
  const q = await nguoi("mkt.sua");
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { pb, error: e0 } = await taiPhienBan(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!pb) return { loi: "Phiên bản không tồn tại." };
  const { data: ds } = await sb().from("mkt_sop_phien_ban").select("phien_ban").eq("sop_id", pb.sop_id).limit(1000);
  const { error } = await sb().from("mkt_sop_phien_ban").insert({ sop_id: pb.sop_id, phien_ban: Math.max(0, ...(ds ?? []).map((x) => x.phien_ban)) + 1, buoc: pb.buoc, tao_boi: q.nd.nhanVienId });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
/** Gửi duyệt / duyệt / trả về phiên bản. */
export async function chuyenSop(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { pb, error: e0 } = await taiPhienBan(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!pb) return { loi: "Phiên bản không tồn tại." };
  const den = chuoi(fd, "den"), lyDo = chuoi(fd, "ly_do").slice(0, 500);
  const r = kiemChuyenSop(pb.trang_thai, den, { ng: q.ng, laNguoiSoan: pb.tao_boi === q.nd.nhanVienId, lyDo });
  if ("loi" in r) return r;
  if (den === "hieu_luc") {
    const { error } = await sb().rpc("mkt_sop_duyet", { p_phien_ban: pb.id, p_nguoi: q.nd.nhanVienId });
    if (error) return loi(error);
  } else {
    const { data, error } = await sb().from("mkt_sop_phien_ban").update({ trang_thai: den, ly_do_cuoi: lyDo || null, ...(den === "cho_duyet" ? { gui_luc: new Date().toISOString() } : {}) }).eq("id", pb.id).eq("trang_thai", pb.trang_thai).select("id");
    if (error) return loi(error);
    if (!data?.length) return { loi: "Phiên bản vừa được người khác đổi, tải lại trang." };
  }
  lamMoi();
  return { ok: true };
}
/** Tạo việc từ phiên bản đang hiệu lực: việc gốc + việc từng bước (phụ thuộc tuần tự), lưu phiên bản áp dụng. `khoa` sinh ở biểu mẫu: bấm lại không tạo trùng. */
export async function taoViecTuSop(fd: FormData): Promise<KQ> {
  const q = await nguoi("mkt.sua");
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { pb, error: e0 } = await taiPhienBan(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!pb) return { loi: "Phiên bản không tồn tại." };
  if (pb.trang_thai !== "hieu_luc") return { loi: "Chỉ tạo việc từ phiên bản SOP đang hiệu lực (đã duyệt)." };
  const { data: sop } = await sb().from("mkt_sop").select("ma, ten, loai_viec, nguoi_duyet_id, trang_thai").eq("id", pb.sop_id).maybeSingle();
  if (!sop || sop.trang_thai !== "dang_dung") return { loi: "SOP đã ngừng dùng." };
  const khoa = chuoi(fd, "khoa"), tieuDe = chuoi(fd, "tieu_de"), batDau = chuoi(fd, "bat_dau");
  if (!LA_UUID.test(khoa)) return { loi: "Biểu mẫu đã cũ, mở lại." };
  if (!tieuDe) return { loi: "Nhập tiêu đề việc." };
  if (!NGAY.test(batDau)) return { loi: "Chọn ngày bắt đầu." };
  const ns = new Set((await nhanSuMkt()).map((n) => n.id)), vai: Partial<Record<VaiTroSop, string | null>> = {};
  for (const v of ["content", "design", "editor"] as const) {
    const id = chuoiHoacNull(fd, `nguoi_${v}`);
    if (id && !ns.has(id)) return { loi: "Người làm phải là nhân sự Marketing đang làm." };
    vai[v] = id;
  }
  // Hạn theo ngày làm việc: bỏ T7, CN và ngày nghỉ trong bảng ngay_le có sẵn (đọc được thì trừ, lỗi đọc thì chỉ bỏ cuối tuần).
  const { data: le } = await sb().from("ngay_le").select("ngay").gte("ngay", batDau).lte("ngay", cong(batDau, 400)).limit(500);
  const ngayLe = new Set((le ?? []).map((x) => String(x.ngay).slice(0, 10)));
  const dong = dungViecTuSop({ sop, phienBan: pb.phien_ban, buoc: pb.buoc, tieuDe, batDau, brief: chuoiHoacNull(fd, "brief"), chienDichId: chuoiHoacNull(fd, "chien_dich_id"), nguoiTheoVai: vai, ngayLe });
  const coMa = [];
  for (const d of dong) coMa.push({ ...d, ma: await maKe("mkt_viec", "MV") });
  const { error } = await sb().rpc("mkt_tao_viec_tu_sop", { p_khoa: khoa, p_phien_ban: pb.id, p_viec: coMa, p_nguoi: q.nd.nhanVienId });
  if (error && error.code !== "23505") return loi(error); // 23505: lần bấm trùng vừa ghi xong
  lamMoi();
  return { ok: true };
}

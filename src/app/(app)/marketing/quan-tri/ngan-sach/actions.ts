"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { docThang, kiemChuyenNganSach, kiemDaoChi, laLoaiChi, laQuanTriPhong, nguonThucChi, suaDuocCamKet, suaDuocKhoan, trungNguonKhoan } from "@/lib/mkt-quan-tri";
import { layNguongChuDuyet, maKe, nguoiThaoTac, thieuBang, xemTienMkt } from "@/lib/mkt-quan-tri-db";

// Ngân sách MKT (0487, đặc tả 9). Chỉ là SỐ KẾ HOẠCH: không tạo phiếu chi, không ghi sổ quỹ / thanh toán / công nợ.
// Thực chi Ads / Outsource đọc từ nguồn có sẵn; ở đây chỉ ghi đợt chi cho loại không có nguồn tự động.
type KQ = { ok?: true; loi?: string };
const LOI_CHUA_BAT_NS = "Chưa có dữ liệu: bảng Ngân sách Marketing chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0487).";
const lamMoi = () => revalidatePath("/marketing/quan-tri/ngan-sach");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT_NS : e.code === "23505" ? "Đã có khoản còn hiệu lực cùng nguồn (cùng chiến dịch + tháng cho Ads, cùng hợp đồng cho Outsource)." : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const tien = (fd: FormData, k: string) => (chuoi(fd, k) === "" ? null : Math.max(0, Math.round(so(fd, k))));
const COT = "id, ma, ten, thang, loai_chi, chien_dich_id, doi_tac_id, hop_dong_id, du_toan, cam_ket, trang_thai, de_xuat_boi";
type Khoan = { id: string; ma: string; ten: string; thang: string; loai_chi: string; chien_dich_id: string | null; doi_tac_id: string | null; hop_dong_id: string | null; du_toan: number; cam_ket: number | null; trang_thai: string; de_xuat_boi: string | null };

async function nguoi() {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return null;
  const ng = await nguoiThaoTac(nd);
  return { nd, ng, xemTien: xemTienMkt(nd, ng) };
}
async function taiKhoan(id: string) {
  const { data, error } = await sb().from("mkt_ns_khoan").select(COT).eq("id", id).maybeSingle();
  return { k: data as Khoan | null, error };
}
const ghiLichSu = (khoanId: string, tu: string | null, den: string | null, nguoiId: string, o: { truoc?: unknown; sau?: unknown; lyDo?: string | null } = {}) =>
  sb().from("mkt_ns_lich_su").insert({ khoan_id: khoanId, tu_trang_thai: tu, den_trang_thai: den, truoc: (o.truoc ?? null) as never, sau: (o.sau ?? null) as never, ly_do: o.lyDo || null, nguoi_id: nguoiId });

/** Tạo / sửa khoản (chỉ khi còn Nháp). Tạo: người có "mkt.sua" và xem được tiền, hoặc quản trị phòng. */
export async function luuKhoan(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const qt = laQuanTriPhong(q.ng);
  if (!qt && !(q.ng.sua && q.xemTien)) return { loi: "Chỉ quản trị phòng hoặc người có quyền sửa Marketing và xem chi phí lập khoản ngân sách." };
  const ten = chuoi(fd, "ten"), loai = chuoi(fd, "loai_chi"), thang = docThang(chuoi(fd, "thang")), duToan = tien(fd, "du_toan"), ngay = chuoiHoacNull(fd, "ngay");
  if (!ten || ten.length > 200) return { loi: "Nhập tên khoản (tối đa 200 ký tự)." };
  if (!laLoaiChi(loai)) return { loi: "Chọn loại chi." };
  if (!thang) return { loi: "Chọn tháng (YYYY-MM)." };
  if (duToan == null) return { loi: "Nhập dự toán (0 nếu chưa có số)." };
  if (ngay && !NGAY.test(ngay)) return { loi: "Ngày không hợp lệ." };
  const row = {
    ten, loai_chi: loai, thang, du_toan: duToan, chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"), doi_tac_id: chuoiHoacNull(fd, "doi_tac_id"), hop_dong_id: loai === "outsource" ? chuoiHoacNull(fd, "hop_dong_id") : null,
    ngay, chung_tu: chuoiHoacNull(fd, "chung_tu"), ghi_chu: chuoiHoacNull(fd, "ghi_chu"), sua_luc: new Date().toISOString(),
  };
  if (loai === "ads" && !row.chien_dich_id) return { loi: "Khoản Ads phải gắn chiến dịch (để lấy chi phí quảng cáo thật)." };
  if (loai === "outsource" && !row.hop_dong_id) return { loi: "Khoản Outsource phải gắn hợp đồng (thực chi lấy từ thanh toán outsource, không nhập lại)." };
  if (row.hop_dong_id) {
    const { data: hd } = await sb().from("mkt_os_hop_dong").select("doi_tac_id").eq("id", row.hop_dong_id).maybeSingle();
    if (!hd) return { loi: "Hợp đồng không tồn tại." };
    row.doi_tac_id = hd.doi_tac_id;
  }
  const id = chuoi(fd, "id");
  if (nguonThucChi(loai) !== "ghi_nhan") {
    let q2 = sb().from("mkt_ns_khoan").select("id, loai_chi, chien_dich_id, hop_dong_id, thang, trang_thai").eq("loai_chi", loai).limit(2000);
    q2 = loai === "ads" ? q2.eq("chien_dich_id", row.chien_dich_id!) : q2.eq("hop_dong_id", row.hop_dong_id!);
    const { data: ds, error } = await q2;
    if (error) return loi(error);
    if (trungNguonKhoan({ ...row, id: id || undefined }, ds ?? [])) return loi({ code: "23505" });
  }
  if (!id) {
    const { data, error } = await sb().from("mkt_ns_khoan").insert({ ...row, ma: await maKe("mkt_ns_khoan", "NS", 4), de_xuat_boi: q.nd.nhanVienId }).select("id").single();
    if (error) return loi(error);
    await ghiLichSu(data.id, null, "nhap", q.nd.nhanVienId, { sau: row });
    lamMoi();
    return { ok: true };
  }
  const { k, error: e0 } = await taiKhoan(id);
  if (e0) return loi(e0);
  if (!k) return { loi: "Khoản không tồn tại." };
  if (!suaDuocKhoan(k.trang_thai)) return { loi: "Khoản đã gửi duyệt: không sửa nội dung / dự toán (trả về Nháp trước, hoặc lập đề xuất thay đổi)." };
  if (!qt && k.de_xuat_boi !== q.nd.nhanVienId) return { loi: "Chỉ người đề xuất hoặc quản trị phòng sửa khoản." };
  const { data, error } = await sb().from("mkt_ns_khoan").update(row).eq("id", id).eq("trang_thai", "nhap").select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Khoản vừa được người khác đổi trạng thái." };
  await ghiLichSu(id, "nhap", "nhap", q.nd.nhanVienId, { truoc: k, sau: row });
  lamMoi();
  return { ok: true };
}

/** Đổi trạng thái (gửi / duyệt / từ chối / trả về / cam kết / đóng / huỷ). Chống ghi đè: chỉ cập nhật khi trạng thái còn như lúc bấm. */
export async function chuyenKhoan(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { k, error: e0 } = await taiKhoan(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!k) return { loi: "Khoản không tồn tại." };
  const den = chuoi(fd, "den"), lyDo = chuoi(fd, "ly_do").slice(0, 500);
  const camKet = den === "da_cam_ket" ? (tien(fd, "cam_ket") ?? k.cam_ket) : k.cam_ket;
  const { nguong } = await layNguongChuDuyet();
  const r = kiemChuyenNganSach(k.trang_thai, den, { ng: q.ng, laNguoiDeXuat: k.de_xuat_boi === q.nd.nhanVienId, camKet: camKet == null ? null : Number(camKet), lyDo, duToan: Number(k.du_toan), nguong });
  if ("loi" in r) return r;
  const tuDuyet = "tuDuyet" in r && !!r.tuDuyet;
  const bay = new Date().toISOString();
  const doi = {
    trang_thai: den, ly_do_cuoi: lyDo || null, sua_luc: bay, ...(den === "da_gui" ? { gui_luc: bay } : {}), ...(den === "da_duyet" ? { duyet_boi: q.nd.nhanVienId, duyet_luc: bay, tu_duyet: tuDuyet } : {}),
    ...(den === "da_cam_ket" ? { cam_ket: camKet } : {}),
  };
  const { data, error } = await sb().from("mkt_ns_khoan").update(doi).eq("id", k.id).eq("trang_thai", k.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Khoản vừa được người khác đổi, tải lại trang." };
  await ghiLichSu(k.id, k.trang_thai, den, q.nd.nhanVienId, { lyDo: tuDuyet ? `Tự duyệt (Sếp duyệt khoản mình đề xuất, dự toán trên ngưỡng ${nguong.toLocaleString("vi-VN")} đ)${lyDo ? ` · ${lyDo}` : ""}` : lyDo, ...(den === "da_cam_ket" ? { truoc: { cam_ket: k.cam_ket }, sau: { cam_ket: camKet } } : {}) });
  lamMoi();
  return { ok: true };
}

/** Sửa số cam kết khi đã duyệt / đã cam kết (quản trị phòng; lưu trước / sau). */
export async function suaCamKet(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q || !laQuanTriPhong(q.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng sửa cam kết." };
  const { k, error: e0 } = await taiKhoan(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!k) return { loi: "Khoản không tồn tại." };
  if (!suaDuocCamKet(k.trang_thai)) return { loi: "Chỉ sửa cam kết khi khoản đã duyệt / đã cam kết." };
  const ck = tien(fd, "cam_ket"), lyDo = chuoi(fd, "ly_do").slice(0, 500);
  if (!lyDo) return { loi: "Ghi lý do sửa cam kết." };
  if (k.trang_thai === "da_cam_ket" && !(ck != null && ck > 0)) return { loi: "Khoản đã cam kết: số cam kết lớn hơn 0." };
  const { data, error } = await sb().from("mkt_ns_khoan").update({ cam_ket: ck, ly_do_cuoi: lyDo, sua_luc: new Date().toISOString() }).eq("id", k.id).eq("trang_thai", k.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Khoản vừa được người khác đổi, tải lại trang." };
  await ghiLichSu(k.id, k.trang_thai, k.trang_thai, q.nd.nhanVienId, { truoc: { cam_ket: k.cam_ket }, sau: { cam_ket: ck }, lyDo });
  lamMoi();
  return { ok: true };
}

/** Ghi một đợt đã chi (chỉ loại không có nguồn tự động, khoản đã duyệt). `ma` sinh sẵn ở biểu mẫu: bấm trùng không ghi hai lần. */
export async function ghiDotChi(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q || !laQuanTriPhong(q.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng ghi nhận đợt chi." };
  const { k, error: e0 } = await taiKhoan(chuoi(fd, "khoan_id"));
  if (e0) return loi(e0);
  if (!k) return { loi: "Khoản không tồn tại." };
  if (nguonThucChi(k.loai_chi) !== "ghi_nhan") return { loi: "Thực chi của khoản này lấy tự động (quảng cáo / thanh toán outsource), không nhập lại." };
  if (!["da_duyet", "da_cam_ket"].includes(k.trang_thai)) return { loi: "Chỉ ghi đợt chi cho khoản đã duyệt / đã cam kết." };
  const ma = chuoi(fd, "ma"), st = tien(fd, "so_tien"), ngay = chuoi(fd, "ngay");
  if (!/^[A-Za-z0-9-]{8,60}$/.test(ma)) return { loi: "Mã đợt chi không hợp lệ, mở lại biểu mẫu." };
  if (!st) return { loi: "Số tiền lớn hơn 0." };
  if (!NGAY.test(ngay)) return { loi: "Chọn ngày." };
  const { error } = await sb().from("mkt_ns_chi").insert({ ma, khoan_id: k.id, loai: "ghi", so_tien: st, ngay, chung_tu: chuoiHoacNull(fd, "chung_tu"), ghi_chu: chuoiHoacNull(fd, "ghi_chu"), nguoi_id: q.nd.nhanVienId });
  if (error) return error.code === "23505" ? { ok: true } : loi(error);
  lamMoi();
  return { ok: true };
}
/** Đảo một đợt chi ghi nhầm: thêm dòng 'dao' (không xoá). */
export async function daoDotChi(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q || !laQuanTriPhong(q.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng đảo đợt chi." };
  const id = Number(chuoi(fd, "id")), lyDo = chuoi(fd, "ly_do").slice(0, 500);
  const { data: d, error: e0 } = await sb().from("mkt_ns_chi").select("id, khoan_id, loai, so_tien, ngay").eq("id", id).maybeSingle();
  if (e0) return loi(e0);
  const { data: dao } = d ? await sb().from("mkt_ns_chi").select("dao_cua_id").eq("dao_cua_id", d.id).limit(1) : { data: [] };
  const r = kiemDaoChi(d, new Set((dao ?? []).map((x) => Number(x.dao_cua_id))), lyDo);
  if ("loi" in r) return r;
  const { error } = await sb().from("mkt_ns_chi").insert({ ma: `DAO-${d!.id}`, khoan_id: d!.khoan_id, loai: "dao", dao_cua_id: d!.id, so_tien: d!.so_tien, ngay: d!.ngay, ghi_chu: lyDo, nguoi_id: q.nd.nhanVienId });
  if (error) return error.code === "23505" ? { loi: "Đợt chi này đã được đảo." } : loi(error);
  lamMoi();
  return { ok: true };
}

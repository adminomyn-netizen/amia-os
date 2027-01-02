"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { canPhienBan, docSoTrong, dongChuaCoViec, khoangKy, kiemChuyenKeHoach, kyKe, laKyKeHoach, laLoaiViec, laQuanTriPhong, maDongKe, saoChepDong, suaDuocKeHoach } from "@/lib/mkt-quan-tri";
import { LOI_CHUA_BAT, maKe, nguoiThaoTac, thieuBang } from "@/lib/mkt-quan-tri-db";

// Kế hoạch Marketing (0486, đặc tả 5). Kế hoạch đã duyệt / đang chạy: mọi điều chỉnh chụp phiên bản cũ + lý do trước khi sửa.
type KQ = { ok?: true; loi?: string; id?: string };
const lamMoi = () => revalidatePath("/marketing/quan-tri", "layout");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const COT_KH = "id, ma, ten, ky_loai, tu, den, muc_tieu, owner_id, kenh, dich_vu, chi_nhanh_id, san_luong_muc_tieu, ngan_sach_du_kien, trang_thai, phien_ban, tao_boi";
const COT_DONG = "id, ke_hoach_id, ma, tieu_de, loai, kenh, dich_vu, nguoi_lam_id, chien_dich_id, ngay, so_luong, don_vi, ngan_sach, ghi_chu";
const tien = (fd: FormData, k: string) => (chuoi(fd, k) === "" ? null : Math.max(0, Math.round(so(fd, k))));

async function tai(fd: FormData, khoa = "ke_hoach_id") {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN } as const;
  const ng = await nguoiThaoTac(nd);
  const { data, error } = await sb().from("mkt_ke_hoach").select(COT_KH).eq("id", chuoi(fd, khoa)).maybeSingle();
  if (error) return loi(error) as { loi: string };
  if (!data) return { loi: "Kế hoạch không tồn tại." } as const;
  return { nd, ng, kh: data };
}
/** Người được sửa nội dung kế hoạch: người lập / chủ sở hữu (có quyền sửa MKT) hoặc quản trị phòng. */
const duocSua = (t: { nd: { nhanVienId: string }; ng: Parameters<typeof laQuanTriPhong>[0] & { sua: boolean }; kh: { tao_boi: string | null; owner_id: string | null } }) =>
  laQuanTriPhong(t.ng) || (t.ng.sua && (t.kh.tao_boi === t.nd.nhanVienId || t.kh.owner_id === t.nd.nhanVienId));
/** Trước khi sửa kế hoạch đã duyệt / đang chạy: chụp bản hiện tại (kế hoạch + dòng) + lý do, tăng phiên bản. */
async function chupPhienBan(kh: { id: string; trang_thai: string; phien_ban: number }, lyDo: string, nguoi: string): Promise<KQ | null> {
  if (!canPhienBan(kh.trang_thai)) return null;
  if (!lyDo.trim()) return { loi: "Kế hoạch đã duyệt: điều chỉnh phải ghi lý do (lưu phiên bản cũ)." };
  const db = sb();
  const [{ data: k }, { data: d }] = await Promise.all([db.from("mkt_ke_hoach").select(COT_KH).eq("id", kh.id).single(), db.from("mkt_ke_hoach_dong").select(COT_DONG).eq("ke_hoach_id", kh.id)]);
  const { error } = await db.from("mkt_ke_hoach_phien_ban").insert({ ke_hoach_id: kh.id, phien_ban: kh.phien_ban, ban_chup: { ke_hoach: k, dong: d ?? [] }, ly_do: lyDo.trim().slice(0, 1000), nguoi_id: nguoi });
  if (error) return error.code === "23505" ? { loi: "Có người vừa điều chỉnh kế hoạch này, tải lại trang." } : loi(error);
  const { data, error: e2 } = await db.from("mkt_ke_hoach").update({ phien_ban: kh.phien_ban + 1, sua_luc: new Date().toISOString() }).eq("id", kh.id).eq("phien_ban", kh.phien_ban).select("id");
  if (e2) return loi(e2);
  if (!data?.length) return { loi: "Có người vừa điều chỉnh kế hoạch này, tải lại trang." };
  return null;
}

export async function luuKeHoach(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ten = chuoi(fd, "ten"), ky = chuoi(fd, "ky_loai"), ngay = chuoi(fd, "ngay_trong_ky");
  if (!ten) return { loi: "Nhập tên kế hoạch." };
  if (!laKyKeHoach(ky)) return { loi: "Chọn kỳ: tuần, tháng, quý hoặc năm." };
  let tu = chuoi(fd, "tu"), den = chuoi(fd, "den");
  if (!tu || !den) { if (!NGAY.test(ngay)) return { loi: "Chọn một ngày trong kỳ (hoặc nhập từ / đến)." }; ({ tu, den } = khoangKy(ky, ngay)); }
  if (!NGAY.test(tu) || !NGAY.test(den) || den < tu) return { loi: "Khoảng ngày không hợp lệ." };
  const sl = docSoTrong(chuoi(fd, "san_luong_muc_tieu"), 100000);
  if (sl === undefined) return { loi: "Sản lượng mục tiêu không hợp lệ." };
  const row = { ten, ky_loai: ky, tu, den, muc_tieu: chuoiHoacNull(fd, "muc_tieu"), owner_id: chuoiHoacNull(fd, "owner_id") ?? nd.nhanVienId, kenh: chuoiHoacNull(fd, "kenh"), dich_vu: chuoiHoacNull(fd, "dich_vu"), chi_nhanh_id: chuoiHoacNull(fd, "chi_nhanh_id"), san_luong_muc_tieu: sl, ngan_sach_du_kien: tien(fd, "ngan_sach_du_kien") };
  const id = chuoi(fd, "id");
  if (!id) {
    const { data, error } = await sb().from("mkt_ke_hoach").insert({ ...row, ma: await maKe("mkt_ke_hoach", "KH", 4), tao_boi: nd.nhanVienId }).select("id").single();
    if (error) return loi(error);
    lamMoi();
    return { ok: true, id: data.id };
  }
  const t = await tai(fd, "id");
  if ("loi" in t) return { loi: t.loi };
  if (!duocSua(t)) return { loi: KHONG_DU_QUYEN };
  if (!suaDuocKeHoach(t.kh.trang_thai) || t.kh.trang_thai === "da_gui") return { loi: t.kh.trang_thai === "da_gui" ? "Kế hoạch đang chờ duyệt: trả về nháp rồi sửa." : "Kế hoạch đã đóng." };
  const pb = await chupPhienBan(t.kh, chuoi(fd, "ly_do"), nd.nhanVienId);
  if (pb) return pb;
  const { error } = await sb().from("mkt_ke_hoach").update({ ...row, sua_luc: new Date().toISOString() }).eq("id", id);
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}

/** Thêm / sửa một dòng kế hoạch. Mã dòng (D01, D02...) tự sinh, duy nhất trong kế hoạch. */
export async function luuDong(fd: FormData): Promise<KQ> {
  const t = await tai(fd);
  if ("loi" in t) return { loi: t.loi };
  if (!duocSua(t)) return { loi: KHONG_DU_QUYEN };
  if (!suaDuocKeHoach(t.kh.trang_thai) || t.kh.trang_thai === "da_gui") return { loi: t.kh.trang_thai === "da_gui" ? "Kế hoạch đang chờ duyệt: trả về nháp rồi sửa." : "Kế hoạch đã đóng." };
  const tieuDe = chuoi(fd, "tieu_de"), loai = chuoi(fd, "loai") || "content", ngay = chuoiHoacNull(fd, "ngay");
  if (!tieuDe) return { loi: "Nhập nội dung dòng kế hoạch." };
  if (!laLoaiViec(loai)) return { loi: "Loại không hợp lệ." };
  if (ngay && (!NGAY.test(ngay) || ngay < t.kh.tu || ngay > t.kh.den)) return { loi: "Ngày phải nằm trong kỳ kế hoạch." };
  const sl = docSoTrong(chuoi(fd, "so_luong"), 100000);
  if (sl === undefined || sl === 0) return { loi: "Số lượng lớn hơn 0, hoặc để trống (= 1)." };
  const pb = await chupPhienBan(t.kh, chuoi(fd, "ly_do"), t.nd.nhanVienId);
  if (pb) return pb;
  const row = { tieu_de: tieuDe, loai, kenh: chuoiHoacNull(fd, "kenh"), dich_vu: chuoiHoacNull(fd, "dich_vu"), nguoi_lam_id: chuoiHoacNull(fd, "nguoi_lam_id"), chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"), ngay, so_luong: sl, don_vi: chuoiHoacNull(fd, "don_vi"), ngan_sach: tien(fd, "ngan_sach"), ghi_chu: chuoiHoacNull(fd, "ghi_chu") };
  const db = sb(), id = chuoi(fd, "id");
  if (id) {
    const { error } = await db.from("mkt_ke_hoach_dong").update(row).eq("id", id).eq("ke_hoach_id", t.kh.id);
    if (error) return loi(error);
  } else {
    for (let thu = 0; ; thu++) {
      const { data: ds } = await db.from("mkt_ke_hoach_dong").select("ma").eq("ke_hoach_id", t.kh.id);
      const { error } = await db.from("mkt_ke_hoach_dong").insert({ ...row, ke_hoach_id: t.kh.id, ma: maDongKe(ds ?? []) });
      if (!error) break;
      if (error.code !== "23505" || thu >= 2) return loi(error);
    }
  }
  lamMoi();
  return { ok: true };
}
export async function xoaDong(fd: FormData): Promise<KQ> {
  const t = await tai(fd);
  if ("loi" in t) return { loi: t.loi };
  if (!duocSua(t)) return { loi: KHONG_DU_QUYEN };
  if (!suaDuocKeHoach(t.kh.trang_thai) || t.kh.trang_thai === "da_gui") return { loi: "Kế hoạch không ở trạng thái sửa được." };
  const db = sb(), id = chuoi(fd, "id");
  const { count } = await db.from("mkt_viec").select("id", { count: "exact", head: true }).eq("ke_hoach_dong_id", id);
  if (count) return { loi: "Dòng này đã sinh việc, không xoá được (huỷ việc nếu không làm nữa)." };
  const pb = await chupPhienBan(t.kh, chuoi(fd, "ly_do"), t.nd.nhanVienId);
  if (pb) return pb;
  const { error } = await db.from("mkt_ke_hoach_dong").delete().eq("id", id).eq("ke_hoach_id", t.kh.id);
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}

export async function chuyenKeHoach(fd: FormData): Promise<KQ> {
  const t = await tai(fd);
  if ("loi" in t) return { loi: t.loi };
  const den = chuoi(fd, "den"), db = sb();
  const { count } = await db.from("mkt_ke_hoach_dong").select("id", { count: "exact", head: true }).eq("ke_hoach_id", t.kh.id);
  const k = kiemChuyenKeHoach(t.kh.trang_thai, den, { ng: t.ng, laNguoiLap: t.kh.tao_boi === t.nd.nhanVienId, soDong: count ?? 0 });
  if ("loi" in k) return k;
  const bay = new Date().toISOString();
  const them = den === "da_gui" ? { gui_boi: t.nd.nhanVienId, gui_luc: bay } : den === "da_duyet" ? { duyet_boi: t.nd.nhanVienId, duyet_luc: bay } : {};
  const { data, error } = await db.from("mkt_ke_hoach").update({ trang_thai: den, sua_luc: bay, ...them }).eq("id", t.kh.id).eq("trang_thai", t.kh.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Kế hoạch vừa được người khác đổi trạng thái." };
  lamMoi();
  return { ok: true };
}

/** Sao chép sang kỳ kế tiếp: kế hoạch mới ở Nháp, dòng dời ngày theo kỳ mới; KHÔNG mang việc đã tạo. */
export async function saoChepKyKe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const t = await tai(fd);
  if ("loi" in t) return { loi: t.loi };
  const kh = t.kh, db = sb();
  if (!laKyKeHoach(kh.ky_loai)) return { loi: "Kỳ không hợp lệ." };
  const moi = kyKe(kh.ky_loai, kh.den);
  const { data: dong, error: e0 } = await db.from("mkt_ke_hoach_dong").select(COT_DONG).eq("ke_hoach_id", kh.id).order("ma");
  if (e0) return loi(e0);
  const { data: m, error } = await db.from("mkt_ke_hoach").insert({
    ma: await maKe("mkt_ke_hoach", "KH", 4), ten: `${kh.ten} (kỳ ${moi.tu.split("-").reverse().join("/")})`, ky_loai: kh.ky_loai, tu: moi.tu, den: moi.den, muc_tieu: kh.muc_tieu, owner_id: kh.owner_id,
    kenh: kh.kenh, dich_vu: kh.dich_vu, chi_nhanh_id: kh.chi_nhanh_id, san_luong_muc_tieu: kh.san_luong_muc_tieu, ngan_sach_du_kien: kh.ngan_sach_du_kien, sao_tu_id: kh.id, tao_boi: nd.nhanVienId,
  }).select("id").single();
  if (error) return loi(error);
  const moiDong = saoChepDong(dong ?? [], kh, moi).map((d) => ({ ma: d.ma, tieu_de: d.tieu_de, loai: d.loai, kenh: d.kenh, dich_vu: d.dich_vu, nguoi_lam_id: d.nguoi_lam_id, chien_dich_id: d.chien_dich_id, ngay: d.ngay, so_luong: d.so_luong, don_vi: d.don_vi, ngan_sach: d.ngan_sach, ghi_chu: d.ghi_chu, ke_hoach_id: m.id }));
  if (moiDong.length) {
    const { error: e2 } = await db.from("mkt_ke_hoach_dong").insert(moiDong);
    if (e2) return loi(e2);
  }
  lamMoi();
  return { ok: true, id: m.id };
}

/** Tạo hàng loạt việc từ các dòng chưa có việc (U12: bấm lại không tạo trùng — lọc trước + unique ke_hoach_dong_id ở DB, upsert bỏ qua trùng).
 *  Chỉ khi kế hoạch đã duyệt / đang chạy. Việc mới ở Nháp (cần brief trước khi giao). */
export async function taoViecTuKeHoach(fd: FormData): Promise<KQ> {
  const t = await tai(fd);
  if ("loi" in t) return { loi: t.loi };
  if (!t.ng.sua && !laQuanTriPhong(t.ng)) return { loi: KHONG_DU_QUYEN };
  if (!["da_duyet", "dang_chay"].includes(t.kh.trang_thai)) return { loi: "Kế hoạch phải được duyệt trước khi tạo việc." };
  const db = sb();
  const { data: dong, error } = await db.from("mkt_ke_hoach_dong").select(COT_DONG).eq("ke_hoach_id", t.kh.id);
  if (error) return loi(error);
  const ids = (dong ?? []).map((d) => d.id);
  const { data: co } = ids.length ? await db.from("mkt_viec").select("ke_hoach_dong_id").in("ke_hoach_dong_id", ids) : { data: [] };
  const can = dongChuaCoViec(dong ?? [], new Set((co ?? []).map((x) => x.ke_hoach_dong_id as string)));
  if (!can.length) return { loi: "Mọi dòng đã có việc, không tạo thêm." };
  const rows = [];
  for (const d of can) rows.push({
    ma: await maKe("mkt_viec", "MV"), tieu_de: d.tieu_de, brief: d.ghi_chu, loai: d.loai, kenh: d.kenh, dich_vu: d.dich_vu, chien_dich_id: d.chien_dich_id, ke_hoach_dong_id: d.id,
    nguoi_lam_id: d.nguoi_lam_id, nguoi_tao_id: t.nd.nhanVienId, han: d.ngay, han_goc: d.ngay, so_luong: d.so_luong, don_vi: d.don_vi, chi_nhanh_id: t.kh.chi_nhanh_id, sua_boi: t.nd.nhanVienId,
  });
  const { error: e2 } = await db.from("mkt_viec").upsert(rows, { onConflict: "ke_hoach_dong_id", ignoreDuplicates: true });
  if (e2) return loi(e2);
  lamMoi();
  return { ok: true };
}

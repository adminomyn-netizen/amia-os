"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull } from "@/lib/form";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  KHO_MKT_TAI_NGUYEN, chuanLink, docThe, duocSuaTaiNguyen, duocTaiLenTaiNguyen, kiemTraTepTaiNguyen, laLoaiTaiNguyen, laQuyenTaiNguyen, loaiTepTaiNguyen, nhomTaiNguyen, quyenHieuLucTaiNguyen,
} from "@/lib/mkt-quan-tri";
import { maKe, nguoiThaoTac, thieuBang } from "@/lib/mkt-quan-tri-db";

// Kho tài nguyên MKT (0488, đặc tả 11). Tệp ở kho riêng tư 'mkt-tai-nguyen' (như lead-tep): tải thẳng bằng link ký, máy chủ kiểm lại rồi mới ghi.
type KQ = { ok?: true; loi?: string };
const LOI_CHUA_BAT_TN = "Chưa có dữ liệu: bảng Kho tài nguyên chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0488).";
const lamMoi = () => revalidatePath("/marketing/quan-tri/tai-nguyen");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT_TN : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const LA_UUID = /^[0-9a-f-]{36}$/i;
const COT = "id, ma, goc_id, phien_ban, ten, loai, the, dich_vu, chien_dich_id, link, duong_dan, ten_tep, mime, kich_thuoc, chu_so_huu_id, quyen, tu_lieu_khach, han_quyen_su_dung, trang_thai, ghi_chu, tao_boi";
type TaiNguyen = {
  id: string; ma: string; goc_id: string | null; phien_ban: number; ten: string; loai: string; the: string[]; dich_vu: string | null; chien_dich_id: string | null; link: string | null;
  duong_dan: string | null; ten_tep: string | null; mime: string | null; kich_thuoc: number | null; chu_so_huu_id: string | null; quyen: string; tu_lieu_khach: boolean;
  han_quyen_su_dung: string | null; trang_thai: string; ghi_chu: string | null; tao_boi: string | null;
};

async function nguoi() {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return null;
  return { nd, ng: await nguoiThaoTac(nd) };
}
/** Tải tài nguyên lên (thêm, phiên bản mới, tải tệp): cờ "mkt.tai_tai_nguyen", Chủ / quản trị phòng luôn được. */
async function nguoiTaiLen() {
  const q = await nguoi();
  return q && duocTaiLenTaiNguyen(q.ng) ? q : null;
}
const LOI_TAI_LEN = "Cần quyền \"Tải tài nguyên lên\" (Sếp cấp ở màn Phân quyền) hoặc là quản trị phòng Marketing.";
async function tai(id: string) {
  if (!LA_UUID.test(id)) return { t: null, error: null };
  const { data, error } = await sb().from("mkt_tai_nguyen").select(COT).eq("id", id).maybeSingle();
  return { t: data as TaiNguyen | null, error };
}
/** Đọc các ô thông tin chung của biểu mẫu tài nguyên. */
type ThongTin = {
  ten: string; loai: string; the: string[]; dich_vu: string | null; chien_dich_id: string | null; link: string | null; chu_so_huu_id: string | null; quyen: string; tu_lieu_khach: boolean;
  han_quyen_su_dung: string | null; ghi_chu: string | null;
};
function docThongTin(fd: FormData): { row: ThongTin } | { loi: string } {
  const ten = chuoi(fd, "ten"), loai = chuoi(fd, "loai"), quyen = chuoi(fd, "quyen") || "phong", han = chuoiHoacNull(fd, "han_quyen_su_dung");
  const tuLieuKhach = chuoi(fd, "tu_lieu_khach") === "1";
  if (!ten || ten.length > 200) return { loi: "Nhập tên (tối đa 200 ký tự)." };
  if (!laLoaiTaiNguyen(loai)) return { loi: "Chọn loại tài nguyên." };
  if (!laQuyenTaiNguyen(quyen)) return { loi: "Quyền truy cập không hợp lệ." };
  if (han && !NGAY.test(han)) return { loi: "Hạn quyền sử dụng không hợp lệ." };
  const linkRaw = chuoi(fd, "link"), link = linkRaw ? chuanLink(linkRaw) : null;
  if (linkRaw && !link) return { loi: "Link cần bắt đầu bằng http hoặc https (tối đa 500 ký tự)." };
  return {
    row: {
      ten, loai, the: docThe(chuoi(fd, "the")), dich_vu: chuoiHoacNull(fd, "dich_vu"), chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"), link,
      chu_so_huu_id: chuoiHoacNull(fd, "chu_so_huu_id"), quyen: quyenHieuLucTaiNguyen(quyen, tuLieuKhach), tu_lieu_khach: tuLieuKhach, han_quyen_su_dung: han, ghi_chu: chuoiHoacNull(fd, "ghi_chu"),
    },
  };
}

/** Thêm tài nguyên (người có "mkt.sua"). Tệp tải sau bằng nút "Tải tệp" trên dòng. */
export async function themTaiNguyen(fd: FormData): Promise<KQ> {
  const q = await nguoiTaiLen();
  if (!q) return { loi: LOI_TAI_LEN };
  const r = docThongTin(fd);
  if ("loi" in r) return r;
  const { error } = await sb().from("mkt_tai_nguyen").insert({ ...r.row, chu_so_huu_id: r.row.chu_so_huu_id ?? q.nd.nhanVienId, ma: await maKe("mkt_tai_nguyen", "TN", 5), tao_boi: q.nd.nhanVienId });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
/** Sửa thông tin (không đổi tệp / link đã gắn của phiên bản: muốn đổi thì thêm phiên bản mới). */
export async function suaTaiNguyen(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { t, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!t || !duocSuaTaiNguyen(t, q.ng)) return { loi: "Chỉ chủ sở hữu hoặc quản trị phòng sửa tài nguyên." };
  const r = docThongTin(fd);
  if ("loi" in r) return r;
  // Thông tin + quyền áp cho cả nhóm phiên bản (bản cũ không lộ khi bản mới bị siết quyền). Link chỉ đặt cho bản chưa có nội dung.
  const { link, ...con } = r.row, goc = nhomTaiNguyen(t), bay = new Date().toISOString();
  const { error } = await sb().from("mkt_tai_nguyen").update({ ...con, sua_luc: bay }).or(`id.eq.${goc},goc_id.eq.${goc}`);
  if (error) return loi(error);
  if (link && !t.link && !t.duong_dan) {
    const { error: e1 } = await sb().from("mkt_tai_nguyen").update({ link, sua_luc: bay }).eq("id", t.id);
    if (e1) return loi(e1);
  }
  lamMoi();
  return { ok: true };
}
/** Phiên bản mới: dòng mới cùng nhóm, chép thông tin, link mới (nếu có); tệp tải sau. Bản cũ giữ nguyên. */
export async function themPhienBan(fd: FormData): Promise<KQ> {
  const q = await nguoiTaiLen();
  if (!q) return { loi: LOI_TAI_LEN };
  const { t, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!t || !duocSuaTaiNguyen(t, q.ng)) return { loi: "Chỉ chủ sở hữu hoặc quản trị phòng thêm phiên bản." };
  const linkRaw = chuoi(fd, "link"), link = linkRaw ? chuanLink(linkRaw) : null;
  if (linkRaw && !link) return { loi: "Link cần bắt đầu bằng http hoặc https." };
  const goc = nhomTaiNguyen(t), db = sb();
  for (let thu = 0; thu < 3; thu++) {
    const { data: ds } = await db.from("mkt_tai_nguyen").select("phien_ban").or(`id.eq.${goc},goc_id.eq.${goc}`).limit(1000);
    const pb = Math.max(0, ...(ds ?? []).map((x) => x.phien_ban)) + 1;
    const { error } = await db.from("mkt_tai_nguyen").insert({
      ma: await maKe("mkt_tai_nguyen", "TN", 5), goc_id: goc, phien_ban: pb, ten: t.ten, loai: t.loai, the: t.the, dich_vu: t.dich_vu, chien_dich_id: t.chien_dich_id, link,
      chu_so_huu_id: t.chu_so_huu_id, quyen: t.quyen, tu_lieu_khach: t.tu_lieu_khach, han_quyen_su_dung: t.han_quyen_su_dung, ghi_chu: chuoiHoacNull(fd, "ghi_chu"), tao_boi: q.nd.nhanVienId,
    });
    if (!error) { lamMoi(); return { ok: true }; }
    if (error.code !== "23505") return loi(error);
  }
  return { loi: "Có người vừa thêm phiên bản cùng lúc, thử lại." };
}
/** Lưu trữ / dùng lại (không xoá hẳn). */
export async function doiTrangThaiTaiNguyen(fd: FormData): Promise<KQ> {
  const q = await nguoi();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const { t, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!t || !duocSuaTaiNguyen(t, q.ng)) return { loi: "Chỉ chủ sở hữu hoặc quản trị phòng lưu trữ tài nguyên." };
  const den = chuoi(fd, "den");
  if (!["dang_dung", "luu_tru"].includes(den)) return { loi: "Trạng thái không hợp lệ." };
  const goc = nhomTaiNguyen(t);
  const { error } = await sb().from("mkt_tai_nguyen").update({ trang_thai: den, sua_luc: new Date().toISOString() }).or(`id.eq.${goc},goc_id.eq.${goc}`);
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}

// ─── Tệp: xin link ký → trình duyệt tải thẳng lên kho → máy chủ kiểm tệp có thật + kích thước rồi mới ghi ─
export async function xinLinkTepTaiNguyen(fd: FormData): Promise<KQ & { duongDan?: string; token?: string }> {
  const q = await nguoiTaiLen();
  if (!q) return { loi: LOI_TAI_LEN };
  const { t, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!t || !duocSuaTaiNguyen(t, q.ng)) return { loi: "Chỉ chủ sở hữu hoặc quản trị phòng tải tệp." };
  if (t.duong_dan) return { loi: "Phiên bản này đã có tệp. Thêm phiên bản mới để thay tệp." };
  const ten = chuoi(fd, "ten_tep"), sai = kiemTraTepTaiNguyen(ten, Number(chuoi(fd, "kich_thuoc")));
  if (sai) return { loi: sai };
  const duongDan = `${nhomTaiNguyen(t)}/${t.id}-${randomUUID()}.${loaiTepTaiNguyen(ten)!.duoi}`;
  const { data, error } = await createAdminClient().storage.from(KHO_MKT_TAI_NGUYEN).createSignedUploadUrl(duongDan);
  if (error || !data) return { loi: "Chưa mở được kho tệp (kho 'mkt-tai-nguyen' chờ bật ở migration 0488). Thử lại sau." };
  return { ok: true, duongDan, token: data.token };
}
export async function xacNhanTepTaiNguyen(fd: FormData): Promise<KQ> {
  const q = await nguoiTaiLen();
  if (!q) return { loi: LOI_TAI_LEN };
  const { t, error: e0 } = await tai(chuoi(fd, "id"));
  if (e0) return loi(e0);
  if (!t || !duocSuaTaiNguyen(t, q.ng)) return { loi: "Chỉ chủ sở hữu hoặc quản trị phòng tải tệp." };
  const duongDan = chuoi(fd, "duong_dan"), tenTep = chuoi(fd, "ten_tep").slice(0, 200) || "tep", thuMuc = nhomTaiNguyen(t);
  if (!duongDan.startsWith(`${thuMuc}/${t.id}-`) || duongDan.includes("..")) return { loi: "Dữ liệu không hợp lệ." };
  const kho = createAdminClient().storage.from(KHO_MKT_TAI_NGUYEN), ten = duongDan.slice(thuMuc.length + 1);
  const { data: ds } = await kho.list(thuMuc, { search: ten, limit: 5 });
  const tep = (ds ?? []).find((x) => x.name === ten);
  if (!tep) return { loi: "Chưa thấy tệp trong kho. Thử tải lại." };
  const kichThuoc = Number((tep.metadata as { size?: number } | undefined)?.size ?? 0), sai = kiemTraTepTaiNguyen(tenTep, kichThuoc);
  if (sai) { await kho.remove([duongDan]); return { loi: sai }; }
  const { data, error } = await sb().from("mkt_tai_nguyen").update({ duong_dan: duongDan, ten_tep: tenTep, mime: loaiTepTaiNguyen(tenTep)?.mime ?? null, kich_thuoc: kichThuoc, sua_luc: new Date().toISOString() }).eq("id", t.id).is("duong_dan", null).select("id");
  if (error || !data?.length) { await kho.remove([duongDan]); return error ? loi(error) : { loi: "Phiên bản này vừa được gắn tệp khác." }; }
  lamMoi();
  return { ok: true };
}

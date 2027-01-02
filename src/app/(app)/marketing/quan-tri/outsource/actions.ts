"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull, so } from "@/lib/form";
import { chuanLink, chuyenThanhToan, docSoTrong, duocNghiemThuBanGiao, duocNhapBanGiao, kiemNghiemThuBanGiao, laQuanTriPhong, laTtHopDong, phienBanKe } from "@/lib/mkt-quan-tri";
import { LOI_CHUA_BAT, maKe, nguoiThaoTac, thieuBang } from "@/lib/mkt-quan-tri-db";

// Outsource MKT (0486, đặc tả 8). Nhân sự nội bộ nhập hộ; đối tác chưa có tài khoản. Thanh toán KHÔNG ghi sang sổ quỹ / kế toán.
type KQ = { ok?: true; loi?: string };
const lamMoi = () => revalidatePath("/marketing/quan-tri/outsource");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const tien = (fd: FormData, k: string) => (chuoi(fd, k) === "" ? null : Math.max(0, Math.round(so(fd, k))));
async function quanTri() {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return null;
  const ng = await nguoiThaoTac(nd);
  return { nd, ng };
}

export async function luuDoiTac(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q || !laQuanTriPhong(q.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing thêm / sửa đối tác." };
  const ten = chuoi(fd, "ten"), tt = chuoi(fd, "trang_thai") || "hoat_dong";
  if (!ten) return { loi: "Nhập tên đối tác." };
  if (!["hoat_dong", "tam_dung", "ngung"].includes(tt)) return { loi: "Trạng thái không hợp lệ." };
  const row = { ten, lien_he: chuoiHoacNull(fd, "lien_he"), loai_dich_vu: chuoiHoacNull(fd, "loai_dich_vu"), quan_ly_id: chuoiHoacNull(fd, "quan_ly_id"), trang_thai: tt };
  const id = chuoi(fd, "id");
  const { error } = id ? await sb().from("mkt_os_doi_tac").update(row).eq("id", id) : await sb().from("mkt_os_doi_tac").insert({ ...row, tao_boi: q.nd.nhanVienId });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
export async function luuHopDong(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q || !laQuanTriPhong(q.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing quản hợp đồng outsource." };
  const ten = chuoi(fd, "ten"), dt = chuoi(fd, "doi_tac_id"), tt = chuoi(fd, "trang_thai") || "hieu_luc", bd = chuoiHoacNull(fd, "bat_dau"), kt = chuoiHoacNull(fd, "ket_thuc");
  if (!ten || !dt) return { loi: "Nhập tên hợp đồng và chọn đối tác." };
  if (!laTtHopDong(tt)) return { loi: "Trạng thái không hợp lệ." };
  if ((bd && !NGAY.test(bd)) || (kt && !NGAY.test(kt)) || (bd && kt && kt < bd)) return { loi: "Ngày không hợp lệ (kết thúc sau bắt đầu)." };
  const linkRaw = chuoi(fd, "link_file"), link = linkRaw ? chuanLink(linkRaw) : null;
  if (linkRaw && !link) return { loi: "Link file cần bắt đầu bằng http hoặc https." };
  const row = { ten, doi_tac_id: dt, bat_dau: bd, ket_thuc: kt, gia_tri: tien(fd, "gia_tri"), dieu_khoan: chuoiHoacNull(fd, "dieu_khoan"), link_file: link, phu_trach_id: chuoiHoacNull(fd, "phu_trach_id"), chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"), trang_thai: tt, sua_luc: new Date().toISOString() };
  const id = chuoi(fd, "id");
  const { error } = id ? await sb().from("mkt_os_hop_dong").update(row).eq("id", id) : await sb().from("mkt_os_hop_dong").insert({ ...row, ma: await maKe("mkt_os_hop_dong", "OS", 4), tao_boi: q.nd.nhanVienId });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
export async function themHangMucOs(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q || !laQuanTriPhong(q.ng)) return { loi: KHONG_DU_QUYEN };
  const sl = docSoTrong(chuoi(fd, "so_luong_cam_ket"), 100000), loai = chuoi(fd, "loai"), dv = chuoi(fd, "don_vi"), han = chuoiHoacNull(fd, "han");
  if (!loai || !dv || !sl) return { loi: "Nhập loại, đơn vị và số lượng cam kết (> 0)." };
  if (han && !NGAY.test(han)) return { loi: "Hạn không hợp lệ." };
  const { error } = await sb().from("mkt_os_hang_muc").insert({ hop_dong_id: chuoi(fd, "hop_dong_id"), loai, don_vi: dv, so_luong_cam_ket: sl, don_gia: tien(fd, "don_gia"), han, ghi_chu: chuoiHoacNull(fd, "ghi_chu"), tao_boi: q.nd.nhanVienId });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
/** Ghi bàn giao (nhập hộ đối tác): người phụ trách hợp đồng hoặc quản trị phòng. */
export async function ghiBanGiaoOs(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const db = sb(), hm = chuoi(fd, "hang_muc_id");
  const { data: h, error: e0 } = await db.from("mkt_os_hang_muc").select("id, hop_dong_id").eq("id", hm).maybeSingle();
  if (e0) return loi(e0);
  const { data: hd } = h ? await db.from("mkt_os_hop_dong").select("phu_trach_id, trang_thai").eq("id", h.hop_dong_id).maybeSingle() : { data: null };
  if (!hd) return { loi: "Hạng mục không tồn tại." };
  if (!duocNhapBanGiao(hd, q.ng)) return { loi: "Chỉ người phụ trách hợp đồng hoặc quản trị phòng ghi bàn giao." };
  if (hd.trang_thai !== "hieu_luc") return { loi: "Hợp đồng không còn hiệu lực." };
  const sl = docSoTrong(chuoi(fd, "so_luong"), 100000), ngay = chuoi(fd, "ngay_giao"), linkRaw = chuoi(fd, "link"), link = linkRaw ? chuanLink(linkRaw) : null;
  if (!sl) return { loi: "Số lượng bàn giao lớn hơn 0." };
  if (!NGAY.test(ngay)) return { loi: "Chọn ngày giao." };
  if (linkRaw && !link) return { loi: "Link cần bắt đầu bằng http hoặc https." };
  for (let thu = 0; thu < 3; thu++) {
    const { data } = await db.from("mkt_os_ban_giao").select("phien_ban").eq("hang_muc_id", hm).limit(1000);
    const { error } = await db.from("mkt_os_ban_giao").insert({ hang_muc_id: hm, phien_ban: phienBanKe(data ?? []), so_luong: sl, link, ngay_giao: ngay, ghi_chu: chuoiHoacNull(fd, "ghi_chu"), nguon: "noi_bo_nhap_ho", nhap_boi: q.nd.nhanVienId, viec_id: chuoiHoacNull(fd, "viec_id") });
    if (!error) { lamMoi(); return { ok: true }; }
    if (error.code !== "23505") return loi(error);
  }
  return { loi: "Có người vừa ghi bàn giao cùng lúc, thử lại." };
}
/** Nghiệm thu từng phần: số nghiệm thu không vượt số bàn giao (DB cũng chặn). Chỉ quản trị phòng. */
export async function nghiemThuBanGiaoOs(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q || !duocNghiemThuBanGiao(q.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng nghiệm thu bàn giao outsource." };
  const db = sb(), id = chuoi(fd, "id");
  const { data: b, error: e0 } = await db.from("mkt_os_ban_giao").select("id, so_luong, ket_qua").eq("id", id).maybeSingle();
  if (e0) return loi(e0);
  if (!b) return { loi: "Bàn giao không tồn tại." };
  if (b.ket_qua !== "cho") return { loi: "Lần bàn giao này đã có kết quả." };
  const sn = docSoTrong(chuoi(fd, "so_luong_nghiem_thu"), 100000);
  const r = kiemNghiemThuBanGiao(Number(b.so_luong), chuoi(fd, "ket_qua"), sn ?? null);
  if ("loi" in r) return r;
  const { data, error } = await db.from("mkt_os_ban_giao").update({ ket_qua: r.kq, so_luong_nghiem_thu: r.so, gop_y: chuoiHoacNull(fd, "gop_y"), nghiem_thu_boi: q.nd.nhanVienId, nghiem_thu_luc: new Date().toISOString() }).eq("id", id).eq("ket_qua", "cho").select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Lần bàn giao này vừa được người khác nghiệm thu." };
  lamMoi();
  return { ok: true };
}
/** Đề nghị thanh toán: `ma` sinh sẵn ở biểu mẫu (chống bấm trùng, U11). */
export async function deNghiThanhToan(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q || !(laQuanTriPhong(q.ng) || q.ng.sua)) return { loi: KHONG_DU_QUYEN };
  const ma = chuoi(fd, "ma"), st = tien(fd, "so_tien"), ngay = chuoi(fd, "ngay");
  if (!/^[A-Za-z0-9-]{8,60}$/.test(ma)) return { loi: "Mã đề nghị không hợp lệ, mở lại biểu mẫu." };
  if (!st) return { loi: "Số tiền lớn hơn 0." };
  if (!NGAY.test(ngay)) return { loi: "Chọn ngày." };
  const { error } = await sb().from("mkt_os_thanh_toan").insert({ ma, hop_dong_id: chuoi(fd, "hop_dong_id"), so_tien: st, ngay, chung_tu: chuoiHoacNull(fd, "chung_tu"), ghi_chu: chuoiHoacNull(fd, "ghi_chu"), de_nghi_boi: q.nd.nhanVienId });
  if (error) return error.code === "23505" ? { ok: true } : loi(error); // bấm trùng cùng mã: coi như đã ghi
  lamMoi();
  return { ok: true };
}
export async function doiThanhToan(fd: FormData): Promise<KQ> {
  const q = await quanTri();
  if (!q) return { loi: KHONG_DU_QUYEN };
  const db = sb(), id = chuoi(fd, "id"), den = chuoi(fd, "den");
  const { data: t } = await db.from("mkt_os_thanh_toan").select("id, trang_thai, de_nghi_boi").eq("id", id).maybeSingle();
  if (!t) return { loi: "Đề nghị không tồn tại." };
  const k = chuyenThanhToan(t.trang_thai, den, { laNguoiDuyet: laQuanTriPhong(q.ng), laNguoiDeNghi: t.de_nghi_boi === q.nd.nhanVienId });
  if ("loi" in k) return k;
  const { data, error } = await db.from("mkt_os_thanh_toan").update({ trang_thai: den, ...(den === "da_duyet" ? { duyet_boi: q.nd.nhanVienId, duyet_luc: new Date().toISOString() } : {}), sua_luc: new Date().toISOString() }).eq("id", id).eq("trang_thai", t.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Đề nghị vừa được người khác đổi." };
  lamMoi();
  return { ok: true };
}

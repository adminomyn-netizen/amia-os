"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { coQuyen, duocTruBuoiTrucTiep } from "@/lib/quyen";
import { sb, thongBaoLoi, tuyChon } from "@/lib/db";
import { chuoi, so } from "@/lib/form";
import { homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { timKhachMaSdt } from "@/lib/tim-khach-ma-sdt";
import { tinhHanThe } from "@/lib/danh-muc";
import { dvThucCuaThe } from "@/lib/dich-vu-theo-the";
import { docHenKeTiep, docNguoiBuoi, docThamSo, ghiHenKeTiep, taoPhieuBuoi, theTrongPhamVi, type PhieuBuoi } from "@/lib/buoi-thuc-hien";
import { dauVet } from "@/lib/nhat-ky-sua-may-chu";

type KQ = { ok?: true; loi?: string; canhBao?: string };
/** Kết quả trừ buổi: kèm phiếu vật tư vừa tạo cho buổi (nếu có) để giao diện hiện "Mở phiếu vật tư". */
export type KQBuoi = KQ & { phieuId?: string; phieuMa?: string; xemPhieu?: boolean; /** Lịch đã có phiếu bác sĩ chỉ định nên không ra phiếu theo buổi. */ phieuBacSi?: boolean };
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const lamMoi = (id?: string) => { revalidatePath("/the"); if (id) revalidatePath(`/the/${id}`); };
const LOI_TRU_TRUC_TIEP = "Không trừ buổi trực tiếp được. Bấm \"Gửi chuyên viên làm\": chuyên viên trị liệu bấm Kết thúc mới trừ 1 buổi.";
export async function thucHienBuoi(fd: FormData): Promise<KQBuoi> {
  // Trừ buổi TRỰC TIẾP (bỏ qua hàng Chờ làm) chỉ để Chủ / Kỹ thuật chỉnh sửa, ghi bù (chị Lâm 11/11/2026).
  // Thu ngân / lễ tân / chuyên viên trị liệu: "Gửi chuyên viên làm" (chuyenTriLieu) → chuyên viên bấm Kết thúc mới trừ buổi.
  const nd = (await kiemQuyen("the.thuchien")) ?? (await kiemQuyen("ban.tao"));
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!duocTruBuoiTrucTiep(nd)) return { loi: LOI_TRU_TRUC_TIEP };
  const theId = chuoi(fd, "the_id");
  if (!(await theTrongPhamVi(nd, theId))) return { loi: "Không tìm thấy thẻ." };
  const nguoi = docNguoiBuoi(fd);
  if ("loi" in nguoi) return { loi: nguoi.loi };
  const dvThuc = await dvThucCuaThe(nd, theId, chuoi(fd, "dich_vu_id"));
  if ("loi" in dvThuc) return { loi: dvThuc.loi };
  fd.set("dich_vu_id", dvThuc.dvId); // thẻ chưa gắn dịch vụ: "goi:<id gói>" → dịch vụ mang tên gói
  const ngayLam = chuoi(fd, "ngay") || homNayHCM();
  const hen = docHenKeTiep(fd, ngayLam);
  if ("loi" in hen) return { loi: hen.loi };
  const { data: buoiId, error } = await sb().rpc("thuc_hien_buoi", {
    p_the: theId, p_dich_vu: dvThuc.dvId, p_nv: nguoi.nv[0], p_bac_si: tuyChon(chuoi(fd, "bac_si_id")), p_lich: tuyChon(chuoi(fd, "lich_id")),
    p_ngay: ngayLam, p_tham_so: docThamSo(fd), p_ghi_chu: tuyChon(chuoi(fd, "ghi_chu")), p_nguoi: nd.nhanVienId,
  });
  lamMoi(theId); revalidatePath("/lich-hen");
  if (error) return { loi: thongBaoLoi(error) };
  // Buổi đã trừ xong. Từ đây lỗi nào cũng CHỈ cảnh báo (đừng báo lỗi: người dùng bấm lại sẽ trừ buổi lần nữa).
  const canhBao: string[] = [];
  const buoi = typeof buoiId === "string" ? buoiId : null;
  if (buoi) {
    // Người làm (nhiều người) + người tư vấn + phiếu tư vấn của buổi (0321). Người chính vẫn là nv_thuc_hien_id.
    const { error: eNg } = await sb().rpc("ghi_nguoi_buoi", { p_buoi: buoi, p_nv: nguoi.nv, p_tu_van: nguoi.tuVan, p_tinh_trang: tuyChon(nguoi.tinhTrang), p_de_xuat: tuyChon(nguoi.deXuat), p_nguoi: nd.nhanVienId });
    if (eNg) canhBao.push(`CHƯA lưu được danh sách người làm / tư vấn (${thongBaoLoi(eNg)}). Đừng làm lại buổi; báo quản lý.`);
  }
  if (hen.co) {
    const r = await ghiHenKeTiep(nd, theId, buoi, hen.ngay, hen.noiDung);
    if (r.loi) canhBao.push(`CHƯA lưu được hẹn buổi kế tiếp (${r.loi}). Đừng làm lại buổi; vào hồ sơ thẻ bấm "Hẹn buổi kế tiếp" để ghi.`);
  }
  let phieu: PhieuBuoi | undefined;
  if (buoi) {
    const r = await taoPhieuBuoi(nd, buoi);
    phieu = r.phieu;
    if (r.canhBao) canhBao.push(r.canhBao);
  }
  return { ok: true, ...(phieu ? { ...phieu, xemPhieu: coQuyen(nd, "phieu.xem") } : {}), ...(canhBao.length ? { canhBao: `Đã trừ buổi, nhưng ${canhBao.join(" ")}` } : {}) };
}

/** Hẹn buổi kế tiếp ở hồ sơ thẻ (không trừ buổi). Dùng khi quên ghi lúc trừ buổi. */
export async function henBuoiKeTiep(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.thuchien");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const theId = chuoi(fd, "the_id");
  if (!(await theTrongPhamVi(nd, theId))) return { loi: "Không tìm thấy thẻ." };
  const hen = docHenKeTiep(fd, homNayHCM());
  if ("loi" in hen) return { loi: hen.loi };
  if (!hen.co) return { loi: "Chọn ngày hẹn buổi kế tiếp." };
  const r = await ghiHenKeTiep(nd, theId, null, hen.ngay, hen.noiDung);
  lamMoi(theId);
  return r.loi ? { loi: r.loi } : { ok: true };
}

export async function huyBuoi(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const { data: b } = await sb().from("buoi_thuc_hien").select("the_id").eq("id", chuoi(fd, "buoi_id")).maybeSingle();
  if (!b?.the_id || !(await theTrongPhamVi(nd, b.the_id))) return { loi: "Không tìm thấy buổi." };
  const { error } = await sb().rpc("huy_buoi", { p_buoi: chuoi(fd, "buoi_id"), p_ly_do: chuoi(fd, "ly_do"), p_nguoi: nd.nhanVienId });
  lamMoi(chuoi(fd, "the_id"));
  return error ? { loi: thongBaoLoi(error) } : { ok: true };
}

export async function dieuChinhThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const theId = chuoi(fd, "the_id");
  const buoi = Math.trunc(so(fd, "so_buoi"));
  const tien = so(fd, "so_tien");
  const lyDo = chuoi(fd, "ly_do");
  if (!lyDo) return { loi: "Điều chỉnh thẻ phải ghi lý do." };
  if (!buoi && !tien) return { loi: "Nhập số buổi hoặc số tiền cần cộng/trừ." };
  if (!(await theTrongPhamVi(nd, theId))) return { loi: "Không tìm thấy thẻ." };
  const { data: v } = await sb().from("v_the_khach").select("so_buoi_con, so_du_tien, loai").eq("id", theId).maybeSingle();
  if (!v) return { loi: "Không tìm thấy thẻ." };
  if ((v.so_buoi_con ?? 0) + buoi < 0 || Number(v.so_du_tien ?? 0) + tien < 0) return { loi: "Điều chỉnh làm số dư âm." };
  const { error } = await sb().from("the_so_cai").insert({ the_id: theId, loai: "dieu_chinh", so_buoi: v.loai === "lan" ? buoi : 0, so_tien: v.loai === "tien" ? tien : 0, ghi_chu: lyDo, nguoi_id: nd.nhanVienId });
  lamMoi(theId);
  return error ? { loi: thongBaoLoi(error) } : { ok: true };
}

/** Khoá / mở khoá thẻ: BẮT BUỘC có lý do; ghi một dòng sổ cái (0 buổi, 0 tiền) để biết ai làm, lúc nào, vì sao (migration 0188). */
export async function doiTrangThaiThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const tt = chuoi(fd, "trang_thai");
  if (!["hoat_dong", "khoa"].includes(tt)) return { loi: "Trạng thái không hợp lệ." };
  const lyDo = chuoi(fd, "ly_do");
  if (lyDo.length < 3) return { loi: tt === "khoa" ? "Nhập lý do khoá thẻ (ít nhất 3 ký tự)." : "Nhập lý do mở khoá thẻ (ít nhất 3 ký tự)." };
  if (lyDo.length > 500) return { loi: "Lý do dài quá (tối đa 500 ký tự)." };
  const theId = chuoi(fd, "the_id");
  const db = sb();
  const { data: the } = await db.from("the_khach").select("trang_thai, chi_nhanh_id").eq("id", theId).maybeSingle();
  if (!the || (nd.chiNhanhId && the.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy thẻ." };
  if (the.trang_thai === "thu_hoi") return { loi: "Thẻ đã thu hồi, không khoá hay mở khoá được." };
  if (the.trang_thai === tt) return { loi: tt === "khoa" ? "Thẻ đang khoá rồi." : "Thẻ đang dùng được, không cần mở khoá." };
  const { error } = await db.from("the_khach").update({ trang_thai: tt }).eq("id", theId).neq("trang_thai", "thu_hoi").setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
  if (error) return { loi: thongBaoLoi(error) };
  const { error: eSc } = await db.from("the_so_cai").insert({ the_id: theId, loai: tt === "khoa" ? "khoa" : "mo_khoa", so_buoi: 0, so_tien: 0, ghi_chu: lyDo, nguoi_id: nd.nhanVienId });
  lamMoi(theId);
  return eSc ? { loi: thongBaoLoi(eSc) } : { ok: true };
}

/** Sửa thẻ (SalonHero "Sửa thẻ", quyền memberCards.update → the.dieuchinh): hạn dùng, chủ thẻ, giá 1 buổi làm dịch vụ, ghi chú.
 *  Hàm Postgres sua_the khoá dòng thẻ, chỉ đổi mục có khác, ghi 1 dòng sổ cái "Sửa thẻ" (0 buổi, 0 tiền) kèm cũ → mới. Không đụng số buổi / số dư. */
export async function suaThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const theId = chuoi(fd, "the_id");
  const db = sb();
  const { data: t } = await db.from("the_khach").select("id, khach_id, chi_nhanh_id, loai, han_dung, gia_tri_buoi, ghi_chu, trang_thai").eq("id", theId).maybeSingle();
  if (!t || (nd.chiNhanhId && t.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy thẻ." };
  if (t.trang_thai === "thu_hoi") return { loi: "Thẻ đã thu hồi, không sửa được." };
  const han = chuoi(fd, "han_dung");
  if (han && !NGAY.test(han)) return { loi: "Hạn thẻ không hợp lệ." };
  let khachMoi: string | null = null;
  const nhapKhach = chuoi(fd, "khach");
  if (nhapKhach) {
    const r = await timKhachMaSdt(nhapKhach);
    if (!r.k) return { loi: r.loi };
    if (r.k.chi_nhanh_id !== t.chi_nhanh_id) return { loi: "Chủ thẻ mới phải là khách cùng chi nhánh với thẻ." };
    khachMoi = r.k.id;
  }
  const doiGia = t.loai === "lan" && chuoi(fd, "gia_tri_buoi") !== "";
  const gia = doiGia ? so(fd, "gia_tri_buoi") : null;
  if (doiGia && (gia === null || !Number.isInteger(gia) || gia < 0)) return { loi: "Giá 1 buổi phải là số tiền không âm." };
  const ghiChu = chuoi(fd, "ghi_chu").slice(0, 500), lyDo = chuoi(fd, "ly_do").slice(0, 300);
  const { error } = await db.rpc("sua_the", {
    p_the: theId, p_nguoi: nd.nhanVienId,
    p_doi_han: han !== (t.han_dung ?? ""), p_han: han || undefined,
    p_doi_chu: !!khachMoi && khachMoi !== t.khach_id, p_khach: khachMoi ?? undefined,
    p_doi_gia: doiGia && gia !== Number(t.gia_tri_buoi ?? 0), p_gia: gia ?? undefined,
    p_doi_ghi_chu: ghiChu !== (t.ghi_chu ?? ""), p_ghi_chu: ghiChu,
    p_ly_do: lyDo || undefined,
  }).setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
  lamMoi(theId); revalidatePath("/khach-hang/dung-the");
  if (khachMoi && khachMoi !== t.khach_id) { revalidatePath(`/khach-hang/${t.khach_id}`); revalidatePath(`/khach-hang/${khachMoi}`); }
  return error ? { loi: thongBaoLoi(error) } : { ok: true };
}

/** Thu hồi thẻ (SalonHero: khoá vĩnh viễn + lý do, KHÔNG hoàn tiền, không đụng quỹ / hoá đơn; thẻ thu hồi không cấp lại được, chỉ cấp thẻ mới).
 *  Nếu có trả tiền cho khách thì ghi phiếu CHI ở Sổ quỹ riêng (như SalonHero phải làm tay). */
export async function thuHoiThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const theId = chuoi(fd, "the_id"), lyDo = chuoi(fd, "ly_do");
  if (lyDo.length < 3) return { loi: "Nhập lý do thu hồi thẻ (ít nhất 3 ký tự)." };
  if (lyDo.length > 500) return { loi: "Lý do dài quá (tối đa 500 ký tự)." };
  const { data: t } = await sb().from("the_khach").select("chi_nhanh_id").eq("id", theId).maybeSingle();
  if (!t || (nd.chiNhanhId && t.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy thẻ." };
  const { error } = await sb().rpc("thu_hoi_the", { p_the: theId, p_ly_do: lyDo, p_nguoi: nd.nhanVienId }).setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
  lamMoi(theId); revalidatePath("/khach-hang/dung-the");
  return error ? { loi: thongBaoLoi(error) } : { ok: true };
}

/** Hạn thẻ khi cấp, như SalonHero: ngày cấp (hoặc ngày tạo, tuỳ loại thẻ) + số tháng + số ngày của loại thẻ. Null = không hạn. */
function hanTheKhiCap(g: { han_dung_thang: number | null; han_dung_ngay: number | null; han_tinh_tu: string }, ngayCap: string): string | null {
  return tinhHanThe(g.han_dung_thang, g.han_dung_ngay, g.han_tinh_tu === "ngay_tao" ? homNayHCM() : ngayCap);
}

/** Dòng "Thời hạn thẻ" tính sẵn trong hộp Cấp thẻ (SalonHero hiện hạn ngay khi chọn loại thẻ + ngày cấp). Chỉ đọc. */
export async function duKienHanThe(fd: FormData): Promise<{ dong?: { chu: string; kieu?: "tot" | "cho" | "loi" }[] }> {
  if (!(await kiemQuyen("the.dieuchinh"))) return {};
  const goiId = chuoi(fd, "goi_id");
  if (!goiId) return {};
  const { data: g } = await sb().from("goi_the").select("han_dung_thang, han_dung_ngay, han_tinh_tu").eq("id", goiId).maybeSingle();
  if (!g) return {};
  const ngayCap = NGAY.test(chuoi(fd, "ngay_cap")) ? chuoi(fd, "ngay_cap") : homNayHCM();
  const han = hanTheKhiCap(g, ngayCap);
  const tay = chuoi(fd, "han_dung");
  return { dong: [{ chu: tay && NGAY.test(tay) ? `Thời hạn thẻ: ${ngayVN(tay)} (nhập tay; theo loại thẻ là ${han ? ngayVN(han) : "không hạn"})` : `Thời hạn thẻ: ${han ? ngayVN(han) : "không giới hạn"}` }] };
}

/** Cấp thẻ tay (SalonHero "Cấp thẻ mới", quyền memberCards.create = the.dieuchinh): tặng, chuyển thẻ từ phần mềm cũ. Không thu tiền, không tạo hoá đơn nên KHÔNG tính doanh thu.
 *  Như SalonHero: số lần / số tiền trong thẻ + đã dùng ban đầu, NGÀY CẤP (hạn tự tính theo tháng + ngày của loại thẻ, sửa tay được), SỐ LƯỢNG CẤP, TẠI CHI NHÁNH, ghi chú.
 *  Bán thẻ có thu tiền vẫn qua Thu ngân. */
export async function capTheTay(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const r = await timKhachMaSdt(chuoi(fd, "khach"));
  if (!r.k || (nd.chiNhanhId && r.k.chi_nhanh_id !== nd.chiNhanhId)) return { loi: r.loi ?? "Không tìm thấy khách theo mã hoặc số điện thoại đó." };
  const k = r.k;
  // Tại chi nhánh: mặc định chi nhánh của khách; người bị giới hạn chi nhánh chỉ cấp tại chi nhánh của mình.
  const cnId = chuoi(fd, "chi_nhanh_id") || k.chi_nhanh_id || nd.chiNhanhId || "";
  if (!cnId) return { loi: "Chọn chi nhánh cấp thẻ (khách này chưa gắn chi nhánh)." };
  if (nd.chiNhanhId && cnId !== nd.chiNhanhId) return { loi: "Chỉ được cấp thẻ tại chi nhánh của mình." };
  const { data: cn } = await db.from("chi_nhanh").select("id").eq("id", cnId).eq("hoat_dong", true).maybeSingle();
  if (!cn) return { loi: "Chi nhánh cấp thẻ không còn hoạt động." };
  const { data: g } = await db.from("goi_the").select("*").eq("id", chuoi(fd, "goi_id")).maybeSingle();
  if (!g) return { loi: "Chọn gói thẻ." };
  const soBuoi = g.loai === "lan" ? Math.trunc(so(fd, "so_buoi")) || g.so_buoi || 0 : null;
  const soTien = g.loai === "tien" ? so(fd, "so_tien") || g.gia_tri_the || 0 : null;
  if (g.loai === "lan" && !soBuoi) return { loi: "Nhập số lần." };
  if (g.loai === "tien" && !soTien) return { loi: "Nhập số tiền trong thẻ." };
  if ((soBuoi ?? 0) < 0 || (soTien ?? 0) < 0) return { loi: "Số lần / số tiền không được âm." };
  const daDung = g.loai === "lan" ? Math.trunc(so(fd, "da_dung_buoi")) : so(fd, "da_dung_tien");
  if (daDung < 0) return { loi: "Số đã dùng ban đầu không được âm." };
  if (g.loai === "lan" && daDung > (soBuoi ?? 0)) return { loi: "Số lần đã dùng ban đầu lớn hơn số lần của thẻ." };
  if (g.loai === "tien" && daDung > (soTien ?? 0)) return { loi: "Số tiền đã dùng ban đầu lớn hơn số tiền trong thẻ." };
  const homNay = homNayHCM();
  const ngayCap = chuoi(fd, "ngay_cap") || homNay;
  if (!NGAY.test(ngayCap)) return { loi: "Ngày cấp không hợp lệ." };
  if (ngayCap > homNay) return { loi: "Ngày cấp không được sau hôm nay." };
  const hanTay = chuoi(fd, "han_dung");
  if (hanTay && !NGAY.test(hanTay)) return { loi: "Hạn dùng không hợp lệ." };
  const han = hanTay || hanTheKhiCap(g, ngayCap);
  if (han && han < ngayCap) return { loi: "Hạn dùng phải từ ngày cấp trở đi." };
  const soLuong = chuoi(fd, "so_luong") ? Math.trunc(so(fd, "so_luong")) : 1;
  if (soLuong < 1 || soLuong > 20) return { loi: "Số lượng cấp từ 1 đến 20 thẻ mỗi lần." };
  const lyDo = chuoi(fd, "ly_do").slice(0, 300);
  const ma: string[] = [];
  for (let i = 0; i < soLuong; i++) ma.push("TH" + String(Number((await db.rpc("so_tiep_theo", { p_khoa: "the" })).data ?? 0)).padStart(6, "0"));
  const { data: ds, error } = await db.from("the_khach").insert(ma.map((m) => ({
    ma: m, khach_id: k.id, goi_id: g.id, chi_nhanh_id: cnId, loai: g.loai, so_buoi_tong: soBuoi, tong_tien: soTien, gia_tri_buoi: 0, cap_tay: true,
    ngay_cap: ngayCap, han_dung: han || null, ghi_chu: lyDo || null,
  }))).select("id, ma");
  if (error || !ds?.length) return { loi: thongBaoLoi(error) };
  const dong = ds.flatMap((t) => {
    const d = [{ the_id: t.id, loai: g.loai === "lan" ? "cap" : "nap", so_buoi: soBuoi ?? 0, so_tien: soTien ?? 0, nguoi_id: nd.nhanVienId, ghi_chu: `Cấp tay: ${lyDo || "không ghi lý do"}` }];
    if (daDung > 0) d.push({ the_id: t.id, loai: "dieu_chinh", so_buoi: g.loai === "lan" ? -daDung : 0, so_tien: g.loai === "tien" ? -daDung : 0, nguoi_id: nd.nhanVienId, ghi_chu: `Đã dùng ban đầu khi cấp tay (${g.loai === "lan" ? `${daDung} lần` : `${daDung.toLocaleString("vi-VN")} đ`})` });
    return d;
  });
  const { error: eSc } = await db.from("the_so_cai").insert(dong);
  if (eSc) return { loi: `Đã tạo thẻ ${ds.map((t) => t.ma).join(", ")} nhưng chưa ghi được sổ thẻ (${thongBaoLoi(eSc)}). Báo Kỹ thuật, đừng cấp lại.` };
  await db.from("nhat_ky_truy_cap").insert(ds.map((t) => ({ nguoi_id: nd.nhanVienId, hanh_dong: "cap_the_tay", doi_tuong: "the_khach", doi_tuong_id: t.id, chi_tiet: { khach_id: k.id, goi_id: g.id, so_buoi: soBuoi, so_tien: soTien, da_dung: daDung, ngay_cap: ngayCap, han_dung: han, chi_nhanh_id: cnId, so_luong: soLuong } })));
  lamMoi(); revalidatePath("/khach-hang/dung-the");
  return { ok: true };
}

/** Gia hạn hàng loạt (SalonHero #/membercards: tích chọn nhiều thẻ → "Gia hạn thẻ" → nhập ngày hết hạn mới, updateMultipleMembercards).
 *  Chỉ đổi hạn thẻ (qua sua_the, mỗi thẻ ghi 1 dòng Lịch sử thẻ); không đụng số buổi / số dư / tiền. Bỏ qua thẻ đã thu hồi hoặc ngoài chi nhánh. */
export async function giaHanNhieuThe(fd: FormData): Promise<KQ & { soThe?: number }> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ids = [...new Set(fd.getAll("ids").map(String).filter(Boolean))].slice(0, 200);
  if (!ids.length) return { loi: "Bạn chưa tích chọn thẻ nào." };
  const han = chuoi(fd, "han_moi");
  if (!NGAY.test(han)) return { loi: "Chọn ngày hết hạn mới." };
  const db = sb();
  let q = db.from("the_khach").select("id, chi_nhanh_id, han_dung, trang_thai").in("id", ids);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data: ds, error: e0 } = await q;
  if (e0) return { loi: thongBaoLoi(e0) };
  const lyDo = (chuoi(fd, "ly_do") || "Gia hạn hàng loạt").slice(0, 300);
  let soThe = 0;
  for (const t of ds ?? []) {
    if (t.trang_thai === "thu_hoi" || t.han_dung === han) continue;
    const { error } = await db.rpc("sua_the", { p_the: t.id, p_nguoi: nd.nhanVienId, p_doi_han: true, p_han: han, p_doi_chu: false, p_doi_gia: false, p_doi_ghi_chu: false, p_ly_do: lyDo }).setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
    if (error) return { loi: `Đã gia hạn ${soThe} thẻ, lỗi ở thẻ tiếp theo: ${thongBaoLoi(error)}` };
    soThe++; revalidatePath(`/the/${t.id}`);
  }
  revalidatePath("/the"); revalidatePath("/khach-hang/dung-the");
  return { ok: true, soThe };
}

/** Khoá / Mở khoá HÀNG LOẠT (SalonHero "Khách hàng dùng thẻ" › Khoá thẻ / Mở khoá thẻ): như doiTrangThaiThe cho từng thẻ đã tích, bắt buộc lý do; mỗi thẻ ghi 1 dòng sổ cái (0 buổi, 0 tiền). Bỏ qua thẻ thu hồi hoặc đã đúng trạng thái. */
export async function khoaNhieuThe(fd: FormData): Promise<KQ & { soThe?: number }> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ids = [...new Set(fd.getAll("ids").map(String).filter(Boolean))].slice(0, 200);
  if (!ids.length) return { loi: "Bạn chưa tích chọn thẻ nào." };
  const tt = chuoi(fd, "trang_thai");
  if (!["hoat_dong", "khoa"].includes(tt)) return { loi: "Trạng thái không hợp lệ." };
  const lyDo = chuoi(fd, "ly_do");
  if (lyDo.length < 3) return { loi: tt === "khoa" ? "Nhập lý do khoá thẻ (ít nhất 3 ký tự)." : "Nhập lý do mở khoá thẻ (ít nhất 3 ký tự)." };
  if (lyDo.length > 500) return { loi: "Lý do dài quá (tối đa 500 ký tự)." };
  const db = sb();
  let q = db.from("the_khach").select("id, chi_nhanh_id, trang_thai").in("id", ids);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data: ds, error: e0 } = await q;
  if (e0) return { loi: thongBaoLoi(e0) };
  let soThe = 0;
  for (const t of ds ?? []) {
    if (t.trang_thai === "thu_hoi" || t.trang_thai === tt) continue;
    const { error } = await db.from("the_khach").update({ trang_thai: tt }).eq("id", t.id).neq("trang_thai", "thu_hoi").setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
    if (error) return { loi: `Đã xử lý ${soThe} thẻ, lỗi ở thẻ tiếp theo: ${thongBaoLoi(error)}` };
    const { error: eSc } = await db.from("the_so_cai").insert({ the_id: t.id, loai: tt === "khoa" ? "khoa" : "mo_khoa", so_buoi: 0, so_tien: 0, ghi_chu: lyDo, nguoi_id: nd.nhanVienId });
    if (eSc) return { loi: `Đã xử lý ${soThe} thẻ, lỗi ghi sổ thẻ: ${thongBaoLoi(eSc)}` };
    soThe++; revalidatePath(`/the/${t.id}`);
  }
  revalidatePath("/the"); revalidatePath("/khach-hang/dung-the");
  return { ok: true, soThe };
}

/** Bảo lưu liệu trình (đặc tả CRM 02/12/2026, mục E): còn trên 50% buổi chưa dùng, mỗi thẻ 1 lần, phải có lý do; tối đa the.bao_luu_ngay (90) ngày.
 *  Thẻ chuyển "khoá" bằng cơ chế khoá thẻ có sẵn (ghi sổ cái). Không tự huỷ khi quá hạn: chuông nhắc 14 và 7 ngày trước, quản lý quyết định. */
export async function baoLuuThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const theId = chuoi(fd, "the_id"), lyDo = chuoi(fd, "ly_do").trim();
  if (lyDo.length < 5) return { loi: "Ghi lý do chính đáng (sức khoẻ, công tác dài hạn, bất khả kháng…), ít nhất 5 ký tự." };
  if (lyDo.length > 500) return { loi: "Lý do dài quá (tối đa 500 ký tự)." };
  const db = sb();
  const { data: the } = await db.from("the_khach").select("id, loai, trang_thai, chi_nhanh_id, khach_id, so_buoi_tong").eq("id", theId).maybeSingle();
  if (!the || (nd.chiNhanhId && the.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy thẻ." };
  if (the.loai !== "lan") return { loi: "Chỉ bảo lưu thẻ liệu trình (theo buổi). Cọc bảo lưu ở Phiếu cọc." };
  if (the.trang_thai !== "hoat_dong") return { loi: "Thẻ đang khoá hoặc đã thu hồi, không bảo lưu được." };
  const { data: da } = await db.from("the_bao_luu").select("id").eq("the_id", theId).maybeSingle();
  if (da) return { loi: "Thẻ này đã bảo lưu một lần (mỗi dịch vụ chỉ bảo lưu 1 lần)." };
  const { data: v } = await db.from("v_the_khach").select("so_buoi_con, so_buoi_tong").eq("id", theId).maybeSingle();
  const con = Number(v?.so_buoi_con ?? 0), tong = Number(v?.so_buoi_tong ?? the.so_buoi_tong ?? 0);
  if (tong <= 0 || con * 2 <= tong) return { loi: `Chỉ bảo lưu khi còn trên 50% liệu trình chưa dùng (thẻ còn ${con}/${tong} buổi).` };
  const { data: ch } = await db.from("cau_hinh").select("gia_tri").eq("khoa", "the.bao_luu_ngay").maybeSingle();
  const ngay = Number(ch?.gia_tri ?? 90) || 90, tu = homNayHCM(), het = new Date(Date.parse(`${tu}T00:00:00Z`) + ngay * 86400000).toISOString().slice(0, 10);
  const { error } = await db.from("the_bao_luu").insert({ the_id: theId, khach_id: the.khach_id, chi_nhanh_id: the.chi_nhanh_id, tu_ngay: tu, het_han: het, ly_do: lyDo, buoi_con_luc_bao_luu: con, buoi_tong: tong, nguoi_id: nd.nhanVienId });
  if (error) return { loi: thongBaoLoi(error) };
  const { error: e2 } = await db.from("the_khach").update({ trang_thai: "khoa" }).eq("id", theId).eq("trang_thai", "hoat_dong").setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
  if (!e2) await db.from("the_so_cai").insert({ the_id: theId, loai: "khoa", so_buoi: 0, so_tien: 0, ghi_chu: `Bảo lưu liệu trình ${ngay} ngày (đến ${het}): ${lyDo}`, nguoi_id: nd.nhanVienId });
  lamMoi(theId); revalidatePath(`/khach-hang/${the.khach_id}`);
  return e2 ? { loi: thongBaoLoi(e2) } : { ok: true };
}

/** Kết thúc bảo lưu (khách quay lại): mở khoá thẻ. */
export async function ketThucBaoLuuThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const theId = chuoi(fd, "the_id"), lyDo = chuoi(fd, "ly_do").trim() || "Khách quay lại dùng liệu trình";
  const db = sb();
  const { data: bl } = await db.from("the_bao_luu").select("id, chi_nhanh_id, khach_id, ket_thuc_luc").eq("the_id", theId).maybeSingle();
  if (!bl || (nd.chiNhanhId && bl.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Thẻ này chưa bảo lưu." };
  if (bl.ket_thuc_luc) return { loi: "Bảo lưu đã kết thúc rồi." };
  const { error } = await db.from("the_bao_luu").update({ ket_thuc_luc: new Date().toISOString(), ket_thuc_ly_do: lyDo.slice(0, 300) }).eq("id", bl.id);
  if (error) return { loi: thongBaoLoi(error) };
  const { error: e2 } = await db.from("the_khach").update({ trang_thai: "hoat_dong" }).eq("id", theId).eq("trang_thai", "khoa").setHeader(...(await dauVet(nd.nhanVienId, lyDo)));
  if (!e2) await db.from("the_so_cai").insert({ the_id: theId, loai: "mo_khoa", so_buoi: 0, so_tien: 0, ghi_chu: `Hết bảo lưu: ${lyDo}`, nguoi_id: nd.nhanVienId });
  lamMoi(theId); revalidatePath(`/khach-hang/${bl.khach_id}`);
  return e2 ? { loi: thongBaoLoi(e2) } : { ok: true };
}

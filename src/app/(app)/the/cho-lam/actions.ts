"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN, type NguoiDung } from "@/lib/auth";
import { coQuyen, duocKetThucBuoi } from "@/lib/quyen";
import { sb, thongBaoLoi, tuyChon } from "@/lib/db";
import { bat, chuoi, so } from "@/lib/form";
import { homNayHCM } from "@/lib/dinh-dang";
import { docQuyDinh, duocBoQuaChan } from "@/lib/quy-dinh";
import { docAnhChuKy, noiDungCamKet } from "@/lib/cam-ket";
import { linkAnh, luuAnh, xoaAnh } from "@/lib/kho-anh";
import { quyetThaiKy, thaiKyCua } from "@/lib/y-khoa";
import { docBuoiCho, docQuyTrinh, type BuoiCho, type QuyTrinhKhach } from "@/lib/buoi-cho-lam";
import { docHenKeTiep, docNguoiBuoi, docThamSo, ghiHenKeTiep, taoPhieuBuoi, theTrongPhamVi, type PhieuBuoi } from "@/lib/buoi-thuc-hien";
import { guiChoNhanVien } from "@/lib/push";
import { tenGonNv } from "@/lib/ten-nv";
import { nhacBuocTiep, tienDoBuoc, tinKetQuaLuot, type TienDoBuoc } from "@/lib/quy-trinh-buoc";
import { docDongGui, goiCuaDv, kiemBuoiThe, nguoiLamDong, soLuongDong, TOI_DA_SO_LUONG_DONG, type DongGuiCv } from "@/lib/don-nhieu-dich-vu";
import { dvThucCuaThe } from "@/lib/dich-vu-theo-the";

// Luồng thu ngân → chuyên viên trị liệu (0321). Chuyển / Bắt đầu / Trả lại / Huỷ CHỈ đổi bảng buoi_cho_lam (không sổ cái, không doanh thu, không phiếu).
// Chỉ "Đã làm xong" mới trừ buổi: hàm xong_buoi_cho gọi đúng thuc_hien_buoi có sẵn, khoá lượt chờ để bấm hai lần không trừ hai buổi.

type KQ = { ok?: true; loi?: string; canhBao?: string };
export type KQChuyen = KQ & { chuyenCho?: string; /** id lượt chờ vừa tạo, để in phiếu làm dịch vụ. */ luotId?: string };
export type KQXong = KQ & Partial<PhieuBuoi> & { xemPhieu?: boolean };

const lamMoi = (theId?: string | null) => {
  revalidatePath("/the/cho-lam"); revalidatePath("/trang-chu"); revalidatePath("/the");
  if (theId) revalidatePath(`/the/${theId}`);
};
const nguoiThaoTac = async () => (await kiemQuyen("the.thuchien")) ?? (await kiemQuyen("ban.tao"));

/** Lượt chờ trong phạm vi chi nhánh của người dùng. */
async function docLuot(nd: NguoiDung, id: string) {
  if (!id) return null;
  const { data } = await sb().from("buoi_cho_lam").select("*").eq("id", id).maybeSingle();
  return data && (!nd.chiNhanhId || data.chi_nhanh_id === nd.chiNhanhId) ? data : null;
}
type Luot = NonNullable<Awaited<ReturnType<typeof docLuot>>>;

/** Tiến độ quy trình hôm nay của khách (gộp các lượt đang mở). Lỗi đọc thì null: chỉ dùng để nhắc / báo, không chặn thao tác. */
async function tienDoKhach(chiNhanhId: string | null, khachId: string): Promise<TienDoBuoc | null> {
  try {
    const ngay = homNayHCM();
    const qt = (await docQuyTrinh(await docBuoiCho({ chiNhanhId, ngay, khachId, gioiHan: 30 }), ngay))[khachId];
    return qt ? tienDoBuoc(qt.buoc) : null;
  } catch { return null; }
}
const tenKhachDv = async (l: Luot) => {
  const db = sb();
  const [{ data: kh }, { data: dv }] = await Promise.all([db.from("khach_hang").select("ho_ten").eq("id", l.khach_id).maybeSingle(), db.from("dich_vu").select("ten").eq("id", l.dich_vu_id).maybeSingle()]);
  return { khach: kh?.ho_ten ?? "Khách", dichVu: dv?.ten ?? "Dịch vụ" };
};
/** Báo lại thu ngân đã lên đơn (người chuyển) khi lượt đóng: xong / trả lại / khách không làm (chị Lâm 11/11/2026).
 *  Người chuyển tự bấm thì không báo. Lỗi gửi không làm hỏng thao tác. */
async function baoThuNgan(nd: NguoiDung, l: Luot, trangThai: "xong" | "tra_lai" | "huy", td: TienDoBuoc | null, lyDo?: string) {
  if (!l.chuyen_boi || l.chuyen_boi === nd.nhanVienId) return;
  try {
    const ten = await tenKhachDv(l);
    const phut = l.bat_dau_luc ? Math.max(0, Math.round((Date.now() - new Date(l.bat_dau_luc).getTime()) / 60000)) : null;
    await guiChoNhanVien([l.chuyen_boi], { tieuDe: trangThai === "xong" ? "Khách đã làm xong" : "Lượt dịch vụ trả về thu ngân", noiDung: tinKetQuaLuot({ trangThai, ...ten, td, phut, lyDo, nguoi: tenGonNv(nd.hoTen) }), url: "/ban-hang", tag: `luot-${l.id}` });
  } catch { /* chỉ là thông báo */ }
}
/** Nhắc chuyên viên được giao bước cần làm tiếp — chỉ khi NGƯỜI KHÁC thao tác (chuyên viên tự bấm thì màn hình đã hiện "Bước tiếp theo").
 *  Một tag mỗi khách: thông báo mới thay thông báo cũ, không dồn hàng loạt. */
async function nhacChuyenVien(nd: NguoiDung, nvIds: string[], khachId: string, khachTen: string, td: TienDoBuoc | null, dau: string) {
  const nhan = [...new Set(nvIds)].filter((x) => x !== nd.nhanVienId);
  if (!nhan.length) return;
  await guiChoNhanVien(nhan, { tieuDe: `${dau} · ${khachTen}`, noiDung: td ? nhacBuocTiep(td) : "Làm theo quy trình, trả khách thì bấm Kết thúc.", url: "/the/cho-lam", tag: `buoc-${khachId}` }).catch(() => null);
}
/** Chuyên viên được giao, người đã chuyển, thu ngân (ban.tao) hoặc người được điều chỉnh thẻ thì thao tác được lượt này. */
const duocThaoTac = (nd: NguoiDung, l: Luot) => l.nv_ids.includes(nd.nhanVienId) || l.chuyen_boi === nd.nhanVienId || coQuyen(nd, "ban.tao") || coQuyen(nd, "the.dieuchinh");

/** Số BUỔI đang giữ bởi các lượt chờ / đang làm của từng thẻ (mọi ngày, khớp chỉ mục một-lượt-mở). Mỗi lượt Kết thúc trừ so_luong buổi (0333) nên phải chừa buổi cho chúng. */
async function luotMoCuaThe(theIds: string[]): Promise<Map<string, number>> {
  const m = new Map<string, number>();
  if (!theIds.length) return m;
  const { data } = await sb().from("buoi_cho_lam").select("the_id, so_luong").in("the_id", theIds).in("trang_thai", ["cho_lam", "dang_lam"]);
  for (const r of data ?? []) if (r.the_id) m.set(r.the_id, (m.get(r.the_id) ?? 0) + Math.max(1, r.so_luong ?? 1));
  return m;
}

/** Kiểm đủ một lượt chuyển (thẻ, dịch vụ trong thẻ, người làm, lịch hẹn) và dựng dòng ghi — CHƯA ghi gì. */
async function chuanBiLuot(nd: NguoiDung, fd: FormData) {
  const theId = chuoi(fd, "the_id"), dvId = chuoi(fd, "dich_vu_id");
  if (!(await theTrongPhamVi(nd, theId))) return { loi: "Không tìm thấy thẻ." };
  if (!dvId) return { loi: "Chọn dịch vụ khách làm hôm nay." };
  const nguoi = docNguoiBuoi(fd);
  if ("loi" in nguoi) return { loi: nguoi.loi };
  const hen = docHenKeTiep(fd, homNayHCM());
  if ("loi" in hen) return { loi: hen.loi };
  const db = sb();
  const [{ data: t }, { data: dv }, { data: nv }] = await Promise.all([
    db.from("v_the_khach").select("id, khach_id, chi_nhanh_id, goi_id, loai, so_buoi_con, tinh_trang, trang_thai").eq("id", theId).maybeSingle(),
    db.from("dich_vu").select("id, ten").eq("id", dvId).maybeSingle(),
    db.from("nhan_vien").select("id, ho_ten, hoat_dong").in("id", [...nguoi.nv, ...nguoi.tuVan]),
  ]);
  if (!t?.khach_id || !t.chi_nhanh_id) return { loi: "Không tìm thấy thẻ." };
  if (t.loai !== "lan") return { loi: "Chỉ thẻ liệu trình (thẻ lần) mới chuyển làm buổi." };
  if (t.trang_thai !== "hoat_dong") return { loi: "Thẻ đang bị khoá hoặc đã thu hồi." };
  if ((t.so_buoi_con ?? 0) < 1) return { loi: "Thẻ đã hết buổi." };
  // Số buổi trừ của lượt (nhiều người cùng làm một dịch vụ trên một thẻ, quản lý cơ sở 15/11/2026).
  const soLuong = soLuongDong(chuoi(fd, "so_luong") || 1);
  if (soLuong > (t.so_buoi_con ?? 0)) return { loi: `Thẻ chỉ còn ${t.so_buoi_con ?? 0} buổi, không trừ ${soLuong} buổi được.` };
  if (!dv) return { loi: "Không tìm thấy dịch vụ." };
  if (t.goi_id) {
    const { data: lk } = await db.from("goi_the_dich_vu").select("dich_vu_id").eq("goi_id", t.goi_id);
    if ((lk ?? []).length && !(lk ?? []).some((x) => x.dich_vu_id === dvId)) return { loi: `${dv.ten}: dịch vụ này không nằm trong thẻ.` };
  }
  if ((nv ?? []).length !== new Set([...nguoi.nv, ...nguoi.tuVan]).size) return { loi: "Có người thực hiện / tư vấn không còn trong danh sách nhân viên." };
  const lichId = chuoi(fd, "lich_id");
  let phong = "";
  if (lichId) {
    const { data: l } = await db.from("lich_hen").select("khach_id, trang_thai, phong").eq("id", lichId).maybeSingle();
    phong = l?.phong ?? "";
    if (!l || l.khach_id !== t.khach_id) return { loi: "Lịch hẹn không thuộc khách của thẻ." };
    if (["huy", "khong_den", "hoan_thanh"].includes(l.trang_thai)) return { loi: "Lịch hẹn đã huỷ / khách không đến / đã hoàn thành." };
  }
  const dong = {
    the_id: theId, khach_id: t.khach_id, chi_nhanh_id: t.chi_nhanh_id, dich_vu_id: dvId, nv_ids: nguoi.nv, bac_si_id: tuyChon(chuoi(fd, "bac_si_id")), lich_hen_id: tuyChon(lichId),
    ngay: homNayHCM(), tham_so: docThamSo(fd), ghi_chu: chuoi(fd, "ghi_chu").slice(0, 1000) || null, tu_van_ids: nguoi.tuVan, tu_van_tinh_trang: nguoi.tinhTrang, tu_van_de_xuat: nguoi.deXuat,
    ke_tiep_ngay: hen.co ? hen.ngay : null, ke_tiep_noi_dung: hen.co ? hen.noiDung : null, chuyen_boi: nd.nhanVienId, so_luong: soLuong,
  };
  return { dong, buoiCon: Number(t.so_buoi_con ?? 0), dvTen: dv.ten as string, phong, tenNv: new Map((nv ?? []).map((n) => [n.id as string, tenGonNv(n.ho_ten)])) };
}
const LOI_TRUNG = "Khách này đã được chuyển làm dịch vụ này và đang chờ chuyên viên trị liệu. Xem ở mục Khách chờ làm.";

/** Thu ngân / lễ tân chuyển khách cho chuyên viên trị liệu: tạo lượt "Chờ làm". Chưa trừ buổi, chưa ghi doanh thu, chưa ra phiếu vật tư. */
export async function chuyenTriLieu(fd: FormData): Promise<KQChuyen> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  // Thẻ chưa gắn dịch vụ: hộp gửi "chính thẻ" (goi:<id gói>) → dịch vụ mang tên gói, như đơn nhiều dịch vụ.
  const dv = await dvThucCuaThe(nd, chuoi(fd, "the_id"), chuoi(fd, "dich_vu_id"));
  if ("loi" in dv) return { loi: dv.loi };
  fd.set("dich_vu_id", dv.dvId);
  const p = await chuanBiLuot(nd, fd);
  if ("loi" in p) return { loi: p.loi };
  // Thẻ còn N buổi mà đã có N lượt đang chờ / đang làm thì gửi thêm sẽ không Kết thúc được.
  const mo = (await luotMoCuaThe([p.dong.the_id])).get(p.dong.the_id) ?? 0;
  if (mo + p.dong.so_luong > p.buoiCon) return { loi: `Thẻ còn ${p.buoiCon} buổi và đã có ${mo} buổi đang chờ / đang làm. Không đủ buổi để gửi thêm ${p.dong.so_luong} buổi.` };
  const db = sb();
  const { data: moi, error } = await db.from("buoi_cho_lam").insert(p.dong).select("id").maybeSingle();
  if (error) return { loi: error.code === "23505" ? LOI_TRUNG : thongBaoLoi(error) };
  lamMoi(p.dong.the_id);
  const chuyenCho = p.dong.nv_ids.map((x) => p.tenNv.get(x) ?? "").filter(Boolean).join(", ");
  const { data: kh } = await db.from("khach_hang").select("ho_ten").eq("id", p.dong.khach_id).maybeSingle();
  // Báo đẩy tới điện thoại chuyên viên (chuông trong app tự cập nhật qua canh-bao). Lỗi đẩy không làm hỏng việc chuyển.
  await guiChoNhanVien(p.dong.nv_ids, { tieuDe: "Khách chờ làm", noiDung: `${kh?.ho_ten ?? "Khách"} · ${p.dvTen}${p.phong ? ` · ${p.phong}` : ""}${nd.hoTen ? ` (${tenGonNv(nd.hoTen)} chuyển)` : ""}. Bấm Bắt đầu làm.`, url: "/the/cho-lam", tag: "buoi-cho-lam" }).catch(() => null);
  return { ok: true, chuyenCho, luotId: moi?.id };
}

/** Dòng "chính thẻ" (goi:<id gói>, thẻ của gói chưa gắn dịch vụ) → dịch vụ mang tên gói (dichVuCuaGoi, tạo một lần nếu chưa có).
 *  Gói phải đúng gói của thẻ. Có thể tạo một dịch vụ trong danh mục TRƯỚC khi lệnh gửi chạy: vô hại, lần sau dùng lại đúng dịch vụ đó. */
async function doiDongTheoGoi(nd: NguoiDung, dong: DongGuiCv[]): Promise<{ dong: DongGuiCv[] } | { loi: string }> {
  if (!dong.some((d) => goiCuaDv(d.dvId))) return { dong };
  const ra: DongGuiCv[] = [];
  for (const d of dong) {
    const r = await dvThucCuaThe(nd, d.theId, d.dvId);
    if ("loi" in r) return { loi: r.loi };
    ra.push({ ...d, dvId: r.dvId });
  }
  // Thu ngân tick cả dòng chính thẻ lẫn đúng dịch vụ đó trong danh mục: gộp thành một dòng (cộng số buổi).
  const gop: DongGuiCv[] = [];
  for (const d of ra) {
    const o = gop.find((x) => x.theId === d.theId && x.dvId === d.dvId);
    if (o) o.soLuong = soLuongDong((o.soLuong ?? 1) + (d.soLuong ?? 1)); else gop.push({ ...d });
  }
  return { dong: gop };
}

/** Một đơn làm dịch vụ gửi NHIỀU dịch vụ cho chuyên viên trị liệu MỘT lần (chị Thuý / chị Lâm 11/11/2026).
 *  Ô `dong` = JSON [{ theId, dvId, nvIds? }] (thẻ gồm nhiều dịch vụ thì mỗi dịch vụ một dòng); người làm / bác sĩ / tư vấn chung ở các ô thường,
 *  dòng có nvIds thì dùng người làm riêng. Kiểm HẾT các dòng trước (kể cả số buổi còn của từng thẻ trừ lượt đang mở), rồi ghi tất cả trong MỘT lệnh:
 *  có dòng lỗi thì không dòng nào được gửi. Chưa trừ buổi — chuyên viên Kết thúc từng dòng mới trừ.
 *  Khách làm CÙNG dịch vụ nhiều lần trong ngày (chi nhánh Vinh 18/11/2026): mỗi lần = 1 buổi, nằm ở so_luong của lượt (Kết thúc trừ so_luong buổi, 0333);
 *  lần trước còn mở thì dòng mang luotId + slCu và được CỘNG vào lượt đó (chỉ mục một-lượt-mở (the_id, dich_vu_id) giữ nguyên). */
export async function chuyenNhieuDichVu(fd: FormData): Promise<KQChuyen & { soDong?: number }> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const doc = docDongGui(chuoi(fd, "dong"));
  if ("loi" in doc) return { loi: doc.loi };
  // Dòng có luotId = khách làm thêm lần cùng dịch vụ khi lần trước còn đang chờ / đang làm: cộng số buổi vào lượt đó (chi nhánh Vinh 18/11/2026).
  const them = doc.dong.filter((d) => d.luotId), moiDong = doc.dong.filter((d) => !d.luotId);
  const chung = [...new Set([...fd.getAll("nv_ids").map(String).filter(Boolean)])];
  if (moiDong.some((d) => !nguoiLamDong(d, chung).length)) return { loi: "Chọn người làm (chuyên viên trị liệu) chung, hoặc người làm riêng cho từng dịch vụ." };
  const doi = await doiDongTheoGoi(nd, moiDong);
  if ("loi" in doi) return { loi: `Chưa gửi dịch vụ nào:\n${doi.loi}` };
  const chuanBi = await Promise.all(doi.dong.map((d) => {
    const f = new FormData();
    for (const [k, v] of fd.entries()) if (!["dong", "the_id", "dich_vu_id", "nv_ids", "nv_id", "so_luong", "bac_si_id"].includes(k)) f.append(k, v);
    f.set("bac_si_id", d.bsId ?? chuoi(fd, "bac_si_id")); // bác sĩ riêng từng dịch vụ (chị Dung 4/12/2026), đơn cũ không ghi thì theo bác sĩ chung
    f.set("the_id", d.theId); f.set("dich_vu_id", d.dvId); f.set("so_luong", String(soLuongDong(d.soLuong ?? 1)));
    for (const id of nguoiLamDong(d, chung)) f.append("nv_ids", id);
    return chuanBiLuot(nd, f);
  }));
  const loi = chuanBi.flatMap((p) => ("loi" in p ? [p.loi] : []));
  // Lượt đang mở được cộng thêm lần: phải còn mở, đúng thẻ + dịch vụ, số buổi chưa bị ai đổi từ lúc chọn.
  const db = sb();
  const luotThem = await Promise.all(them.map((d) => docLuot(nd, d.luotId!)));
  const theThem = [...new Set(them.map((d) => d.theId))];
  const { data: theTT } = theThem.length ? await db.from("v_the_khach").select("id, so_buoi_con, trang_thai").in("id", theThem) : { data: [] as { id: string; so_buoi_con: number | null; trang_thai: string | null }[] };
  const ttThe = new Map((theTT ?? []).map((t) => [t.id as string, t]));
  them.forEach((d, i) => {
    const l = luotThem[i];
    if (!l || l.the_id !== d.theId || l.dich_vu_id !== d.dvId || !["cho_lam", "dang_lam"].includes(l.trang_thai) || Math.max(1, l.so_luong ?? 1) !== d.slCu)
      return void loi.push("Lượt đang chờ của dịch vụ này vừa thay đổi (đã Kết thúc / trả lại / sửa). Tải lại rồi chọn lại.");
    if (!duocThaoTac(nd, l)) return void loi.push(KHONG_DU_QUYEN);
    if (ttThe.get(d.theId)?.trang_thai !== "hoat_dong") return void loi.push("Thẻ đang bị khoá hoặc đã thu hồi.");
    if (d.slCu! + soLuongDong(d.soLuong ?? 1) > TOI_DA_SO_LUONG_DONG) loi.push(`Một lượt tối đa ${TOI_DA_SO_LUONG_DONG} buổi.`);
  });
  if (loi.length) return { loi: `Chưa gửi dịch vụ nào:\n${[...new Set(loi)].join("\n")}` };
  const ok = chuanBi.filter((p): p is Exclude<typeof p, { loi: string }> => !("loi" in p));
  const khachIds = new Set([...ok.map((p) => p.dong.khach_id), ...luotThem.map((l) => l!.khach_id)]);
  if (khachIds.size > 1) return { loi: "Các thẻ phải cùng một khách." };
  // Kiểm số buổi trên MÁY CHỦ: buổi đang giữ bởi lượt mở (gồm cả lượt được cộng thêm) + buổi mới ≤ số buổi còn của thẻ.
  const mo = await luotMoCuaThe([...new Set([...ok.map((p) => p.dong.the_id), ...theThem])]);
  const tenThe = (theId: string) => chuoi(fd, `ten__${theId}`) || "Thẻ";
  const theKiem = new Map<string, { ten: string; buoiCon: number; dangMo: number }>();
  for (const p of ok) theKiem.set(p.dong.the_id, { ten: tenThe(p.dong.the_id), buoiCon: p.buoiCon, dangMo: mo.get(p.dong.the_id) ?? 0 });
  for (const id of theThem) if (!theKiem.has(id)) theKiem.set(id, { ten: tenThe(id), buoiCon: Number(ttThe.get(id)?.so_buoi_con ?? 0), dangMo: mo.get(id) ?? 0 });
  const loiBuoi = kiemBuoiThe([...ok.map((p) => ({ theId: p.dong.the_id, soLuong: p.dong.so_luong })), ...them.map((d) => ({ theId: d.theId, soLuong: d.soLuong }))], theKiem);
  if (loiBuoi.length) return { loi: `Chưa gửi dịch vụ nào:\n${loiBuoi.join("\n")}` };
  // Một lệnh insert nhiều dòng = một giao dịch: trùng / lỗi ở bất kỳ dòng nào thì không dòng nào được ghi.
  if (ok.length) {
    const { error } = await db.from("buoi_cho_lam").insert(ok.map((p) => p.dong));
    if (error) return { loi: error.code === "23505" ? `Chưa gửi dịch vụ nào: có dịch vụ vừa được gửi cho chuyên viên trị liệu. Tải lại rồi chọn lại (dịch vụ "đang chờ" thì tick để thêm lần vào lượt đó).` : thongBaoLoi(error) };
  }
  // Cộng lần vào lượt đang mở: chỉ ghi khi số buổi vẫn đúng như lúc chọn (bấm gửi hai lần không cộng hai lần). Chưa trừ buổi, không sổ cái.
  const chuaThem: string[] = [];
  const daThem: { l: Luot; sl: number }[] = [];
  for (const [i, d] of them.entries()) {
    const l = luotThem[i]!, sl = d.slCu! + soLuongDong(d.soLuong ?? 1);
    const { data: r, error } = await db.from("buoi_cho_lam").update({ so_luong: sl, cap_nhat_luc: new Date().toISOString() })
      .eq("id", l.id).eq("so_luong", d.slCu!).in("trang_thai", ["cho_lam", "dang_lam"]).select("id");
    if (error || !r?.length) chuaThem.push((await tenKhachDv(l)).dichVu); else daThem.push({ l, sl });
  }
  if (!ok.length && !daThem.length) return { loi: "Lượt đang chờ vừa thay đổi, chưa thêm lần nào. Tải lại rồi chọn lại." };
  for (const id of new Set([...ok.map((p) => p.dong.the_id), ...daThem.map((x) => x.l.the_id)])) lamMoi(id);
  const tenNv = new Map(ok.flatMap((p) => [...p.tenNv]));
  const { data: kh } = await db.from("khach_hang").select("ho_ten").eq("id", [...khachIds][0]).maybeSingle();
  // Mỗi chuyên viên một báo đẩy gom các dịch vụ của mình.
  const theoNv = new Map<string, string[]>();
  for (const p of ok) for (const id of p.dong.nv_ids) theoNv.set(id, [...(theoNv.get(id) ?? []), p.dong.so_luong > 1 ? `${p.dvTen} × ${p.dong.so_luong}` : p.dvTen]);
  for (const x of daThem) { const dv = (await tenKhachDv(x.l)).dichVu; for (const id of x.l.nv_ids) theoNv.set(id, [...(theoNv.get(id) ?? []), `${dv} thêm lần, nay × ${x.sl}`]); }
  const phong = ok.find((p) => p.phong)?.phong ?? "";
  await Promise.all([...theoNv].map(([id, dv]) => guiChoNhanVien([id], { tieuDe: "Khách chờ làm", noiDung: `${kh?.ho_ten ?? "Khách"} · ${dv.join(", ")}${phong ? ` · ${phong}` : ""}${nd.hoTen ? ` (${tenGonNv(nd.hoTen)} chuyển)` : ""}. Bấm Bắt đầu làm.`, url: "/the/cho-lam", tag: "buoi-cho-lam" }).catch(() => null)));
  const chuyenCho = [...new Set(ok.flatMap((p) => p.dong.nv_ids))].map((x) => tenNv.get(x) ?? "").filter(Boolean).join(", ");
  return { ok: true, chuyenCho, soDong: ok.length + daThem.length, ...(chuaThem.length ? { canhBao: `Chưa thêm lần được cho: ${chuaThem.join(", ")} (lượt vừa thay đổi). Tải lại rồi chọn lại.` } : {}) };
}

/** Một lần chuyển NHIỀU thẻ của cùng khách cho chuyên viên trị liệu (chị Diệu Thuý 10/11 mục 8: một hoá đơn làm dịch vụ chọn được nhiều thẻ).
 *  Ô `dv__<theId>` = dịch vụ làm hôm nay của thẻ đó (để trống = không làm thẻ này); người làm / bác sĩ / tư vấn dùng chung.
 *  Mỗi thẻ vẫn là một lượt chờ riêng (chuyenTriLieu, đủ mọi kiểm tra), chưa trừ buổi. Thẻ nào lỗi thì báo, thẻ khác vẫn chuyển. */
export async function chuyenNhieuThe(fd: FormData): Promise<KQChuyen> {
  const chon = [...fd.entries()].filter(([k, v]) => k.startsWith("dv__") && String(v).trim()).map(([k, v]) => ({ theId: k.slice(4), dvId: String(v).trim() }));
  if (!chon.length) return { loi: "Chọn dịch vụ cho ít nhất một thẻ." };
  if (chon.length > 10) return { loi: "Mỗi lần chuyển tối đa 10 thẻ." };
  const ok: string[] = [], loi: string[] = [];
  let nguoi = "";
  for (const c of chon) {
    const f = new FormData();
    for (const [k, v] of fd.entries()) if (!k.startsWith("dv__") && k !== "the_id" && k !== "dich_vu_id") f.append(k, v);
    f.set("the_id", c.theId); f.set("dich_vu_id", c.dvId);
    const r = await chuyenTriLieu(f);
    const ten = chuoi(fd, `ten__${c.theId}`) || "Thẻ";
    if (r.ok) { ok.push(ten); nguoi = r.chuyenCho ?? nguoi; } else loi.push(`${ten}: ${r.loi ?? "lỗi"}`);
  }
  if (!ok.length) return { loi: loi.join("\n") };
  return { ok: true, chuyenCho: nguoi, ...(loi.length ? { canhBao: `Đã chuyển ${ok.length} thẻ. Chưa chuyển được:\n${loi.join("\n")}` } : {}) };
}

/** Hoá đơn dịch vụ ở Thu ngân (chị Lâm 11/11/2026): các lượt làm dịch vụ hôm nay của MỘT khách (chờ làm / đang làm / đã xong / trả lại)
 *  + quy trình bước. CHỈ ĐỌC. `thaoTacIds` = lượt người đang xem bấm được (Bắt đầu, tích bước, Sửa, Kết thúc). */
export async function luotDvCuaKhach(khachId: string): Promise<{ ds: BuoiCho[]; quyTrinh: Record<string, QuyTrinhKhach>; thaoTacIds: string[]; /** Người đang xem bấm được Kết thúc (chỉ chuyên viên trị liệu / Chủ). */ ketThuc: boolean } | null> {
  const nd = await nguoiThaoTac();
  if (!nd || !khachId) return null;
  const ngay = homNayHCM();
  const ds = await docBuoiCho({ chiNhanhId: nd.chiNhanhId, ngay, khachId, gioiHan: 30 });
  const quyTrinh = await docQuyTrinh(ds, ngay);
  const chung = coQuyen(nd, "ban.tao") || coQuyen(nd, "the.dieuchinh");
  return { ds, quyTrinh, thaoTacIds: ds.filter((r) => chung || r.nvIds.includes(nd.nhanVienId) || r.chuyenBoi === nd.nhanVienId).map((r) => r.id), ketThuc: duocKetThucBuoi(nd) };
}

/** Thẻ thay cho thẻ đã thu hồi của một lượt (0383: chốt lại đơn không tự ghép được). Chỉ thu ngân / người điều chỉnh thẻ được chọn thẻ bị trừ. */
async function kiemTheThayThe(nd: NguoiDung, l: Luot, theMoi: string): Promise<{ loi: string } | { goiId: string | null }> {
  if (!coQuyen(nd, "ban.tao") && !coQuyen(nd, "the.dieuchinh")) return { loi: "Chỉ thu ngân hoặc quản lý được chọn lại thẻ cho lượt." };
  if (!l.the_id) return { loi: "Lượt theo hoá đơn không trừ thẻ nên không chọn thẻ được." };
  const db = sb();
  const { data: cu } = await db.from("v_the_khach").select("trang_thai").eq("id", l.the_id).maybeSingle();
  if (cu?.trang_thai !== "thu_hoi") return { loi: "Thẻ của lượt này vẫn còn dùng được, không đổi thẻ." };
  if (!(await theTrongPhamVi(nd, theMoi))) return { loi: "Không tìm thấy thẻ thay thế." };
  const { data: t } = await db.from("v_the_khach").select("khach_id, chi_nhanh_id, goi_id, loai, tinh_trang, so_buoi_con").eq("id", theMoi).maybeSingle();
  if (!t) return { loi: "Không tìm thấy thẻ thay thế." };
  if (t.khach_id !== l.khach_id) return { loi: "Thẻ thay thế không phải của khách này." };
  if (t.chi_nhanh_id !== l.chi_nhanh_id) return { loi: "Thẻ thay thế thuộc chi nhánh khác." };
  if (t.loai !== "lan") return { loi: "Chỉ chọn được thẻ liệu trình (thẻ lần)." };
  if (t.tinh_trang !== "hoat_dong" && t.tinh_trang !== "sap_het") return { loi: "Thẻ thay thế đã hết hạn, hết buổi hoặc bị khoá / thu hồi." };
  const con = (t.so_buoi_con ?? 0) - ((await luotMoCuaThe([theMoi])).get(theMoi) ?? 0);
  if (con < Math.max(1, l.so_luong ?? 1)) return { loi: "Thẻ thay thế không đủ buổi (đã trừ phần các lượt đang chờ / đang làm giữ)." };
  return { goiId: t.goi_id };
}

/** Sửa dòng của hoá đơn dịch vụ TRƯỚC khi Kết thúc: đổi dịch vụ (trong thẻ), người làm, bác sĩ; thẻ cũ đã thu hồi thì chọn được thẻ thay thế.
 *  Chỉ đổi bảng buoi_cho_lam (chưa trừ buổi, không sổ cái, không tiền). Kết thúc sau đó trừ buổi đúng thẻ / dịch vụ / người làm mới. */
export async function suaLuotCho(fd: FormData): Promise<KQ> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const l = await docLuot(nd, chuoi(fd, "id"));
  if (!l) return { loi: "Không tìm thấy lượt chờ làm." };
  if (!duocThaoTac(nd, l)) return { loi: KHONG_DU_QUYEN };
  if (!["cho_lam", "dang_lam"].includes(l.trang_thai)) return { loi: "Lượt này đã kết thúc hoặc đã trả lại, không sửa được." };
  const dvId = chuoi(fd, "dich_vu_id");
  if (!dvId) return { loi: "Chọn dịch vụ." };
  // Lượt từ hoá đơn dịch vụ: dịch vụ đã thu tiền theo hoá đơn, chỉ đổi người làm / bác sĩ.
  if (!l.the_id && dvId !== l.dich_vu_id) return { loi: "Lượt từ hoá đơn: dịch vụ theo hoá đơn, muốn đổi dịch vụ thì sửa hoá đơn." };
  const nguoi = docNguoiBuoi(fd);
  if ("loi" in nguoi) return { loi: nguoi.loi };
  const db = sb();
  // Bỏ trống ô "Thẻ thay thế" = giữ thẻ đang có.
  const theMoi = chuoi(fd, "the_id");
  const doiThe = !!theMoi && theMoi !== l.the_id;
  const thayThe = doiThe ? await kiemTheThayThe(nd, l, theMoi) : null;
  if (thayThe && "loi" in thayThe) return { loi: thayThe.loi };
  const [{ data: t }, { data: dv }, { data: nv }] = await Promise.all([
    thayThe ? Promise.resolve({ data: { goi_id: thayThe.goiId } })
      : l.the_id ? db.from("v_the_khach").select("goi_id").eq("id", l.the_id).maybeSingle() : Promise.resolve({ data: null as { goi_id: string | null } | null }),
    db.from("dich_vu").select("id, ten").eq("id", dvId).maybeSingle(),
    db.from("nhan_vien").select("id, ho_ten").in("id", nguoi.nv),
  ]);
  if (!dv) return { loi: "Không tìm thấy dịch vụ." };
  if (t?.goi_id) {
    const { data: lk } = await db.from("goi_the_dich_vu").select("dich_vu_id").eq("goi_id", t.goi_id);
    if ((lk ?? []).length && !(lk ?? []).some((x) => x.dich_vu_id === dvId)) return { loi: "Dịch vụ này không nằm trong thẻ." };
  }
  if ((nv ?? []).length !== nguoi.nv.length) return { loi: "Có người làm không còn trong danh sách nhân viên." };
  let sua = db.from("buoi_cho_lam").update({ dich_vu_id: dvId, nv_ids: nguoi.nv, bac_si_id: tuyChon(chuoi(fd, "bac_si_id")), cap_nhat_luc: new Date().toISOString(), ...(doiThe ? { the_id: theMoi } : {}) })
    .eq("id", l.id).in("trang_thai", ["cho_lam", "dang_lam"]);
  // Đổi thẻ: không đè lượt vừa được chốt đơn tự chuyển sang thẻ khác.
  if (doiThe) sua = sua.eq("the_id", l.the_id!);
  const { data: doi, error } = await sua.select("id");
  if (error) return { loi: error.code === "23505" ? "Thẻ này đã có một lượt đang chờ làm đúng dịch vụ đó." : thongBaoLoi(error) };
  if (!doi?.length) return { loi: "Lượt này đã xử lý rồi." };
  lamMoi(l.the_id);
  if (doiThe) lamMoi(theMoi);
  const moi = nguoi.nv.filter((x) => !l.nv_ids.includes(x));
  if (moi.length) {
    const { data: kh } = await db.from("khach_hang").select("ho_ten").eq("id", l.khach_id).maybeSingle();
    await guiChoNhanVien(moi, { tieuDe: "Khách chờ làm", noiDung: `${kh?.ho_ten ?? "Khách"} · ${dv.ten}. Bấm Bắt đầu làm.`, url: "/the/cho-lam", tag: "buoi-cho-lam" }).catch(() => null);
  }
  return { ok: true };
}

/** Chống chỉ định thai kỳ cho một lượt (việc 5, rà soát 24/12/2026): khách mang thai / cho con bú + dịch vụ có cờ dich_vu.chong_chi_dinh_thai.
 *  Công tắc suc_khoe.chan_thai_ky bật thì chặn; Quản lý / Chủ (duocBoQuaChan) qua được khi ghi lý do. Công tắc tắt: chỉ cảnh báo đỏ trên màn. */
async function kiemThaiKyLuot(nd: NguoiDung, l: { khach_id: string; dich_vu_id: string }, lyDoTho: string): Promise<{ loi: string } | { boQua: { thai: string; dv: string[]; lyDo: string } | null }> {
  const db = sb();
  const { data: sk } = await db.from("khach_suc_khoe").select("thai_ky, di_ung").eq("khach_id", l.khach_id).maybeSingle();
  if (!thaiKyCua(sk)) return { boQua: null };
  const { data: cc } = await db.from("dich_vu").select("ten").eq("id", l.dich_vu_id).eq("chong_chi_dinh_thai", true);
  const tenCc = (cc ?? []).map((x) => x.ten);
  if (!tenCc.length) return { boQua: null };
  const lyDo = lyDoTho.trim();
  const q = quyetThaiKy({ sk, dvChongChiDinh: tenCc, chan: (await docQuyDinh()).chanThaiKy, boQua: duocBoQuaChan(nd), lyDo });
  if (!q.ok) return { loi: q.loi };
  return { boQua: q.ghiNhatKy ? { thai: sk!.thai_ky!, dv: tenCc, lyDo: lyDo.slice(0, 500) } : null };
}

/** Chuyên viên bấm Bắt đầu làm: ghi giờ bắt đầu; lượt gắn lịch hẹn thì mở ca ("Đang phục vụ") để chuông quá giờ đếm đúng. */
export async function batDauLam(fd: FormData): Promise<KQ> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const l = await docLuot(nd, chuoi(fd, "id"));
  if (!l) return { loi: "Không tìm thấy lượt chờ làm." };
  if (!duocThaoTac(nd, l)) return { loi: KHONG_DU_QUYEN };
  if (l.trang_thai !== "cho_lam") return { loi: "Lượt này không còn ở trạng thái Chờ làm." };
  // Quy trình chị Lâm chốt 17/11/2026: vật tư cấp TRƯỚC khi làm — chưa tích "Đã nhận đủ vật tư" thì không bắt đầu được (0339).
  if (!bat(fd, "da_nhan_vat_tu")) return { loi: "Tích \"Đã nhận đủ vật tư\" trước khi bắt đầu làm (vật tư phải cấp trước khi làm)." };
  const db = sb(), bayGio = new Date().toISOString();
  // Dịch vụ xâm lấn (0425): khách phải ký phiếu cam kết thủ thuật cho lượt này trước. Quản lý / Chủ bỏ qua được nếu ghi lý do (ghi nhật ký). DB cũng chặn (chan_lam_thieu_cam_ket).
  let boQuaCamKet: string | null = null;
  const { data: dvXL } = await db.from("dich_vu").select("xam_lan").eq("id", l.dich_vu_id).maybeSingle();
  if (dvXL?.xam_lan) {
    const { count } = await db.from("phieu_cam_ket").select("id", { count: "exact", head: true }).eq("luot_id", l.id).eq("dich_vu_id", l.dich_vu_id);
    if (!count) {
      const lyDo = (chuoi(fd, "ly_do_bo_qua") || chuoi(fd, "ly_do_bo_qua_cam_ket")).trim().slice(0, 300); // ô "Lý do bỏ qua" gộp chung với thai kỳ (việc 5); mỗi loại vẫn ghi nhật ký riêng
      if (!duocBoQuaChan(nd)) return { loi: "Dịch vụ xâm lấn: khách chưa ký phiếu cam kết thủ thuật cho buổi này. Bấm \"Ký cam kết\" trước khi bắt đầu làm." };
      if (lyDo.length < 3) return { loi: "Khách chưa ký cam kết thủ thuật. Quản lý muốn vẫn làm thì ghi lý do bỏ qua." };
      boQuaCamKet = lyDo;
    }
  }
  // Chống chỉ định thai kỳ (việc 5): chặn khi công tắc bật; Quản lý / Chủ ghi lý do thì qua (ghi nhật ký sau khi bắt đầu).
  const thai = await kiemThaiKyLuot(nd, l, chuoi(fd, "ly_do_bo_qua") || chuoi(fd, "ly_do_y_khoa"));
  if ("loi" in thai) return { loi: thai.loi };
  const boQuaThai = thai.boQua;
  // Số vật tư chuyên viên sửa trong hộp (0412): chỉ lưu dòng khác định mức; dòng cố định (0411) bỏ qua dù trình duyệt gửi gì. Ô trống = theo định mức.
  const vatTuSua: Record<string, number> = {};
  if (l.the_id) {
    const { data: dm } = await db.from("dinh_muc").select("san_pham_id, so_luong, co_dinh").eq("dich_vu_id", l.dich_vu_id).gt("so_luong", 0);
    for (const d of dm ?? []) {
      const k = `vt_${d.san_pham_id}`;
      if (d.co_dinh || !chuoi(fd, k).trim()) continue;
      const v = so(fd, k);
      if (!Number.isFinite(v) || v < 0) return { loi: "Số lượng vật tư phải là số từ 0 trở lên." };
      if (v !== Number(d.so_luong)) vatTuSua[d.san_pham_id] = v;
    }
  }
  const { data: doi, error } = await db.from("buoi_cho_lam").update({ trang_thai: "dang_lam", bat_dau_luc: bayGio, bat_dau_boi: nd.nhanVienId, vat_tu_luc: bayGio, cap_nhat_luc: bayGio, vat_tu_sua: Object.keys(vatTuSua).length ? vatTuSua : null,
    ...(boQuaCamKet ? { bo_qua_cam_ket_ly_do: boQuaCamKet, bo_qua_cam_ket_boi: nd.nhanVienId } : {}) })
    .eq("id", l.id).eq("trang_thai", "cho_lam").select("id");
  if (error) return { loi: thongBaoLoi(error) };
  if (!doi?.length) return { loi: "Lượt này vừa được người khác xử lý." };
  if (boQuaCamKet) await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "bo_qua_cam_ket_thu_thuat", doi_tuong: "buoi_cho_lam", doi_tuong_id: l.id, chi_tiet: { ly_do: boQuaCamKet, dich_vu_id: l.dich_vu_id, khach_id: l.khach_id } });
  if (boQuaThai) await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "bo_qua_chong_chi_dinh_thai", doi_tuong: "buoi_cho_lam", doi_tuong_id: l.id, chi_tiet: { khach_id: l.khach_id, thai_ky: boQuaThai.thai, dich_vu: boQuaThai.dv, ly_do: boQuaThai.lyDo } });
  if (l.lich_hen_id) {
    // Đi đúng đường trạng thái lịch: Đã xác nhận → Chờ phục vụ (ghi giờ đến) → Đang phục vụ (0319 tự ghi mốc bắt đầu).
    const { data: lh } = await db.from("lich_hen").select("trang_thai, checkin_luc").eq("id", l.lich_hen_id).maybeSingle();
    if (lh?.trang_thai === "da_xac_nhan") await db.from("lich_hen").update({ trang_thai: "cho_phuc_vu", checkin_luc: lh.checkin_luc ?? bayGio, cap_nhat_luc: bayGio, sua_boi: nd.nhanVienId }).eq("id", l.lich_hen_id).eq("trang_thai", "da_xac_nhan");
    if (lh && ["da_xac_nhan", "cho_phuc_vu"].includes(lh.trang_thai)) await db.from("lich_hen").update({ trang_thai: "dang_phuc_vu", cap_nhat_luc: bayGio, sua_boi: nd.nhanVienId }).eq("id", l.lich_hen_id).eq("trang_thai", "cho_phuc_vu");
    revalidatePath("/lich-hen");
  }
  lamMoi(l.the_id);
  if (l.nv_ids.some((x: string) => x !== nd.nhanVienId)) {
    const [td, ten] = await Promise.all([tienDoKhach(l.chi_nhanh_id, l.khach_id), tenKhachDv(l)]);
    await nhacChuyenVien(nd, l.nv_ids, l.khach_id, ten.khach, td, "Đã bắt đầu làm");
  }
  return { ok: true };
}

/** Chuyên viên bấm Đã làm xong (CHỈ chuyên viên trị liệu, Chủ/Kỹ thuật gỡ kẹt — duocKetThucBuoi): lúc này mới trừ 1 buổi + ghi doanh thu buổi (thuc_hien_buoi) + người làm/tư vấn, rồi ra phiếu vật tư theo định mức. */
/** Bọc lại: lỗi bất ngờ trả về thông báo trong hộp, không ném lên trình duyệt (ném thì cả trang nhảy ra màn hình lỗi, chị Thuý 21/11/2026). */
export async function xongBuoiCho(fd: FormData): Promise<KQXong> {
  try { return await xongBuoiChoLoi(fd); }
  catch (e) {
    console.error("xongBuoiCho:", e);
    return { loi: "Máy chủ báo lỗi khi Kết thúc. Tải lại trang xem lượt đã sang \"Đã xử lý hôm nay\" chưa; chưa thì bấm Kết thúc lại một lần. Vẫn lỗi thì chụp màn hình gửi anh Nam." };
  }
}
async function xongBuoiChoLoi(fd: FormData): Promise<KQXong> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const l = await docLuot(nd, chuoi(fd, "id"));
  if (!l) return { loi: "Không tìm thấy lượt chờ làm." };
  if (!duocThaoTac(nd, l)) return { loi: KHONG_DU_QUYEN };
  if (!duocKetThucBuoi(nd)) return { loi: "Chỉ chuyên viên trị liệu bấm Kết thúc khi trả khách." };
  if (!["cho_lam", "dang_lam"].includes(l.trang_thai)) return { loi: "Lượt này đã xử lý rồi." };
  // Kết thúc thẳng từ Chờ làm (chưa qua Bắt đầu làm): kiểm chống chỉ định thai kỳ như Bắt đầu làm (việc 5). Lượt đã bắt đầu (có thể đã ghi lý do bỏ qua) thì không kiểm lại.
  if (l.trang_thai === "cho_lam") {
    const thai = await kiemThaiKyLuot(nd, l, chuoi(fd, "ly_do_bo_qua") || chuoi(fd, "ly_do_y_khoa"));
    if ("loi" in thai) return { loi: `${thai.loi} Bấm Bắt đầu làm trước (Quản lý / Chủ ghi lý do ở đó).` };
  }
  const nguoi = docNguoiBuoi(fd);
  if ("loi" in nguoi) return { loi: nguoi.loi };
  const hen = docHenKeTiep(fd, homNayHCM());
  if ("loi" in hen) return { loi: hen.loi };
  const db = sb();
  // Đặc tả CRM 02/12/2026 (bước 7): check-out phải có ảnh buổi hôm nay và lịch buổi kế. Công tắc buoi.chan_ket_thuc_thieu_anh_lich (mặc định 0 = không chặn).
  // Khi bật: thiếu một trong hai thì phải ghi lý do trong ô Ghi chú (từ 10 ký tự); lý do được lưu cùng buổi để quản lý xem lại.
  if ((await docQuyDinh()).chanKetThucThieuAnhLich && chuoi(fd, "ghi_chu").trim().length < 10) {
    const hom = homNayHCM();
    const [{ count: soAnh }, { count: soLich }] = await Promise.all([
      db.from("khach_anh").select("id", { count: "exact", head: true }).eq("khach_id", l.khach_id).eq("ngay_chup", hom),
      hen.co ? Promise.resolve({ count: 1 }) : db.from("lich_hen").select("id", { count: "exact", head: true }).eq("khach_id", l.khach_id).gte("bat_dau", new Date().toISOString()).is("huy_luc", null).eq("la_lich_su", false),
    ]);
    const thieuGi = [(soAnh ?? 0) === 0 ? "ảnh buổi hôm nay" : "", (soLich ?? 0) === 0 ? "lịch hẹn buổi kế tiếp" : ""].filter(Boolean);
    if (thieuGi.length) return { loi: `Khách chưa có ${thieuGi.join(" và ")}. Bổ sung rồi bấm Kết thúc lại; nếu thật sự chưa có thì ghi lý do vào ô Ghi chú (từ 10 ký tự).` };
  }
  // Tiến độ bước đọc TRƯỚC khi đóng lượt (sau đó lượt không còn mở) — chỉ khi cần báo thu ngân.
  // Tiến độ bước luôn đọc (trước đây chỉ khi báo thu ngân): ghi lại để quản lý kiểm ai Kết thúc mà chưa tích đủ bước/vật tư (0339).
  const td = await tienDoKhach(l.chi_nhanh_id, l.khach_id);
  const thieu = td && td.tong > 0 && td.xong < td.tong ? `Bạn mới tích ${td.xong}/${td.tong} bước quy trình (kèm vật tư) của khách hôm nay — quản lý sẽ thấy lượt này "Thiếu bước". Lần sau tích từng bước ngay khi làm, trước khi bấm Kết thúc.` : null;
  const ghiBuoc = async () => { if (td && td.tong > 0) await db.from("buoi_cho_lam").update({ buoc_xong: td.xong, buoc_tong: td.tong }).eq("id", l.id); };
  if (!l.the_id) {
    // Lượt từ hoá đơn dịch vụ (0333): chuyên viên xác nhận đã làm; không trừ thẻ, không sổ cái, không buổi.
    const { error: eHd } = await db.rpc("xong_buoi_cho", {
      p_id: l.id, p_nv: nguoi.nv, p_bac_si: tuyChon(chuoi(fd, "bac_si_id")), p_tham_so: docThamSo(fd), p_ghi_chu: tuyChon(chuoi(fd, "ghi_chu").slice(0, 1000)),
      p_tu_van: nguoi.tuVan, p_tinh_trang: tuyChon(nguoi.tinhTrang), p_de_xuat: tuyChon(nguoi.deXuat), p_nguoi: nd.nhanVienId,
    });
    lamMoi(); revalidatePath("/lich-hen");
    if (eHd) return { loi: thongBaoLoi(eHd) };
    await ghiBuoc();
    await baoThuNgan(nd, l, "xong", td);
    const cbHd = [hen.co ? "Lượt theo hoá đơn không gắn thẻ nên CHƯA lưu hẹn buổi kế tiếp: đặt lịch hẹn cho khách ở Lịch hẹn." : "", thieu ?? ""].filter(Boolean);
    return { ok: true, ...(cbHd.length ? { canhBao: `Đã xác nhận làm xong. ${cbHd.join(" ")}` } : {}) };
  }
  // Thẻ đã bị trừ buổi qua đồng bộ SalonHero SAU lúc thu ngân chuyển lượt này (thu ngân trừ song song trên SalonHero, 14–16/11/2026):
  // buổi đó đã trừ rồi, bấm Kết thúc nữa là trừ đôi. Chặn, cho trả lại thu ngân.
  if (l.chuyen_luc) {
    const { data: shTru } = await db.from("the_so_cai").select("tao_luc").eq("the_id", l.the_id).eq("loai", "dieu_chinh").lt("so_buoi", 0).like("nhap_dot", "SH-DB-%").gt("tao_luc", l.chuyen_luc).limit(1);
    if (shTru?.length) return { loi: "Buổi này đã trừ trên SalonHero (đồng bộ sang app) sau lúc thu ngân chuyển, nên không trừ thêm lần nữa. Bấm \"Trả lại thu ngân\" để đóng lượt." };
  }
  // Ngày làm chỉ gửi lên khi lượt gửi từ hôm trước (ô Ngày làm); bỏ trống = ngày gửi khách. Hàm trong CSDL chặn ngày ngoài khoảng gửi → hôm nay (0379).
  const ngayLam = chuoi(fd, "ngay");
  const { data: buoiId, error } = await db.rpc("xong_buoi_cho", {
    p_id: l.id, p_nv: nguoi.nv, p_bac_si: tuyChon(chuoi(fd, "bac_si_id")), p_tham_so: docThamSo(fd), p_ghi_chu: tuyChon(chuoi(fd, "ghi_chu").slice(0, 1000)),
    p_tu_van: nguoi.tuVan, p_tinh_trang: tuyChon(nguoi.tinhTrang), p_de_xuat: tuyChon(nguoi.deXuat), p_nguoi: nd.nhanVienId,
    ...(/^\d{4}-\d{2}-\d{2}$/.test(ngayLam) ? { p_ngay: ngayLam } : {}),
  });
  lamMoi(l.the_id); revalidatePath("/lich-hen");
  if (error) return { loi: thongBaoLoi(error) };
  await ghiBuoc();
  await baoThuNgan(nd, l, "xong", td);
  // Buổi đã trừ. Từ đây lỗi nào cũng chỉ cảnh báo (bấm lại cũng không trừ thêm vì lượt đã "xong").
  const canhBao: string[] = [];
  const buoi = typeof buoiId === "string" ? buoiId : null;
  if (hen.co) {
    const r = await ghiHenKeTiep(nd, l.the_id, buoi, hen.ngay, hen.noiDung);
    if (r.loi) canhBao.push(`CHƯA lưu được hẹn buổi kế tiếp (${r.loi}). Vào hồ sơ thẻ bấm "Hẹn buổi kế tiếp" để ghi.`);
  }
  let phieu: PhieuBuoi | undefined;
  // Số vật tư chuyên viên sửa lúc Bắt đầu làm (0412) áp vào phiếu của buổi trước khi xác nhận + trừ kho.
  const vatTuSua = l.vat_tu_sua && typeof l.vat_tu_sua === "object" && !Array.isArray(l.vat_tu_sua) ? (l.vat_tu_sua as Record<string, number>) : null;
  if (buoi) { const r = await taoPhieuBuoi(nd, buoi, true, vatTuSua); phieu = r.phieu; if (r.canhBao) canhBao.push(r.canhBao); }
  // Lượt nhiều buổi (0333): mỗi buổi thêm một phiếu vật tư theo định mức (mỗi người làm dùng vật tư riêng).
  if (thieu) canhBao.push(thieu);
  if (buoi && (l.so_luong ?? 1) > 1) {
    const { data: lx } = await db.from("buoi_cho_lam").select("buoi_ids").eq("id", l.id).maybeSingle();
    for (const b of (lx?.buoi_ids ?? []).filter((x) => x !== buoi)) { const r = await taoPhieuBuoi(nd, b, true, vatTuSua); if (r.canhBao) canhBao.push(r.canhBao); }
  }
  return { ok: true, ...(phieu ? { ...phieu, xemPhieu: coQuyen(nd, "phieu.xem") } : {}), ...(canhBao.length ? { canhBao: `Đã trừ buổi, nhưng ${canhBao.join(" ")}` } : {}) };
}

/** Trả lại thu ngân (vd khách đổi dịch vụ) hoặc Huỷ (khách không làm): chỉ đóng lượt chờ, không đụng thẻ/sổ cái. Ca đang mở thì đưa lịch về Chờ phục vụ. */
async function dongLuot(fd: FormData, trangThai: "tra_lai" | "huy"): Promise<KQ> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const l = await docLuot(nd, chuoi(fd, "id"));
  if (!l) return { loi: "Không tìm thấy lượt chờ làm." };
  if (!duocThaoTac(nd, l)) return { loi: KHONG_DU_QUYEN };
  const lyDo = chuoi(fd, "ly_do").slice(0, 300);
  if (!lyDo) return { loi: "Ghi lý do." };
  const db = sb(), bayGio = new Date().toISOString();
  const td = l.chuyen_boi && l.chuyen_boi !== nd.nhanVienId ? await tienDoKhach(l.chi_nhanh_id, l.khach_id) : null;
  const { data: doi, error } = await db.from("buoi_cho_lam").update({ trang_thai: trangThai, ly_do: lyDo, xu_ly_boi: nd.nhanVienId, cap_nhat_luc: bayGio })
    .eq("id", l.id).in("trang_thai", ["cho_lam", "dang_lam"]).select("id");
  if (error) return { loi: thongBaoLoi(error) };
  if (!doi?.length) return { loi: "Lượt này đã xử lý rồi." };
  if (l.lich_hen_id && l.trang_thai === "dang_lam") {
    await db.from("lich_hen").update({ trang_thai: "cho_phuc_vu", cap_nhat_luc: bayGio, sua_boi: nd.nhanVienId }).eq("id", l.lich_hen_id).eq("trang_thai", "dang_phuc_vu");
    revalidatePath("/lich-hen");
  }
  lamMoi(l.the_id);
  await baoThuNgan(nd, l, trangThai, td, lyDo);
  return { ok: true };
}
export async function traLaiThuNgan(fd: FormData): Promise<KQ> { return dongLuot(fd, "tra_lai"); }
export async function huyLuotCho(fd: FormData): Promise<KQ> { return dongLuot(fd, "huy"); }

/** Chuyên viên tích / bỏ tích một bước quy trình của khách hôm nay (0322). Chỉ ghi bảng luot_buoc: không trừ buổi, không tiền, không kho.
 *  Khách phải đang có lượt chờ / đang làm hôm nay trong phạm vi chi nhánh, và người bấm phải thao tác được lượt đó. */
export async function tichBuoc(fd: FormData): Promise<KQ> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const khachId = chuoi(fd, "khach_id"), buocId = chuoi(fd, "buoc_id"), bo = chuoi(fd, "bo") === "1";
  if (!khachId || !buocId) return { loi: "Thiếu khách hoặc bước." };
  const db = sb();
  let q = db.from("buoi_cho_lam").select("*").eq("khach_id", khachId).in("trang_thai", ["cho_lam", "dang_lam"]);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data: luot } = await q;
  const cuaToi = (luot ?? []).filter((l) => duocThaoTac(nd, l));
  if (!cuaToi.length) return { loi: "Khách không còn lượt đang làm (đã kết thúc hoặc không thuộc bạn)." };
  const ngay = homNayHCM();
  if (bo) {
    const { error } = await db.from("luot_buoc").delete().eq("khach_id", khachId).eq("ngay", ngay).eq("buoc_id", buocId);
    if (error) return { loi: thongBaoLoi(error) };
  } else {
    const { error } = await db.from("luot_buoc").upsert({ khach_id: khachId, chi_nhanh_id: cuaToi[0].chi_nhanh_id, ngay, buoc_id: buocId, luot_ids: cuaToi.map((l) => l.id), xong_boi: nd.nhanVienId, xong_luc: new Date().toISOString() }, { onConflict: "khach_id,ngay,buoc_id" });
    if (error) return { loi: thongBaoLoi(error) };
  }
  revalidatePath("/the/cho-lam");
  if (!bo) {
    const nv = cuaToi.flatMap((l) => l.nv_ids as string[]);
    if (nv.some((x) => x !== nd.nhanVienId)) {
      const [td, ten] = await Promise.all([tienDoKhach(cuaToi[0].chi_nhanh_id, khachId), tenKhachDv(cuaToi[0])]);
      await nhacChuyenVien(nd, nv, khachId, ten.khach, td, "Xong một bước");
    }
  }
  return { ok: true };
}

/** Nội dung phiếu cam kết thủ thuật cho một lượt (0425): mẫu riêng của dịch vụ hoặc mẫu chung, kèm phiên bản và các phiếu đã ký của lượt. */
export async function docCamKetLuot(luotId: string): Promise<{ loi?: string; noiDung?: string; phienBan?: number; dichVu?: string; khach?: string; daKy?: { kyLuc: string; nguoiLamChung: string; anh: string | null }[] }> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const l = await docLuot(nd, luotId);
  if (!l) return { loi: "Không tìm thấy lượt chờ làm." };
  if (!duocThaoTac(nd, l)) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const [{ data: dv }, { data: kh }, { data: ck }] = await Promise.all([
    db.from("dich_vu").select("ten, xam_lan, cam_ket_noi_dung, cam_ket_phien_ban").eq("id", l.dich_vu_id).maybeSingle(),
    db.from("khach_hang").select("ho_ten").eq("id", l.khach_id).maybeSingle(),
    db.from("phieu_cam_ket").select("ky_luc, nguoi_lam_chung_id, anh_chu_ky").eq("luot_id", l.id).eq("dich_vu_id", l.dich_vu_id).order("ky_luc"),
  ]);
  if (!dv) return { loi: "Không tìm thấy dịch vụ của lượt." };
  const { noiDung, phienBan } = noiDungCamKet(dv);
  const idsNv = [...new Set((ck ?? []).map((c) => c.nguoi_lam_chung_id))];
  const { data: nv } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] as { id: string; ho_ten: string }[] };
  const link = (ck ?? []).length ? await linkAnh((ck ?? []).map((c) => c.anh_chu_ky), 600) : new Map<string, string>();
  return {
    noiDung, phienBan, dichVu: dv.ten, khach: kh?.ho_ten ?? "Khách",
    daKy: (ck ?? []).map((c) => ({ kyLuc: c.ky_luc, nguoiLamChung: nv?.find((n) => n.id === c.nguoi_lam_chung_id)?.ho_ten ?? "", anh: link.get(c.anh_chu_ky) ?? null })),
  };
}

/** Khách ký phiếu cam kết thủ thuật trên màn hình (0425). Lưu bản chụp nội dung + phiên bản đang hiện cho khách, ảnh chữ ký (kho ảnh khách, riêng tư),
 *  người làm chứng, giờ ký (DB đặt). Ký rồi không sửa / xoá được; ký lại = thêm phiếu mới. */
export async function kyCamKet(fd: FormData): Promise<KQ> {
  const nd = await nguoiThaoTac();
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const l = await docLuot(nd, chuoi(fd, "id"));
  if (!l) return { loi: "Không tìm thấy lượt chờ làm." };
  if (!duocThaoTac(nd, l)) return { loi: KHONG_DU_QUYEN };
  if (!["cho_lam", "dang_lam"].includes(l.trang_thai)) return { loi: "Lượt này đã kết thúc, không ký cam kết thêm được." };
  const anh = docAnhChuKy(chuoi(fd, "chu_ky"));
  if (typeof anh === "string") return { loi: anh };
  const lamChung = chuoi(fd, "nguoi_lam_chung_id");
  if (!/^[0-9a-f-]{36}$/i.test(lamChung)) return { loi: "Chọn người làm chứng." };
  const db = sb();
  const [{ data: dv }, { data: nvLc }] = await Promise.all([
    db.from("dich_vu").select("ten, xam_lan, cam_ket_noi_dung, cam_ket_phien_ban").eq("id", l.dich_vu_id).maybeSingle(),
    db.from("nhan_vien").select("id").eq("id", lamChung).eq("hoat_dong", true).maybeSingle(),
  ]);
  if (!dv) return { loi: "Không tìm thấy dịch vụ của lượt." };
  if (!nvLc) return { loi: "Người làm chứng không còn trong danh sách nhân viên." };
  const { noiDung, phienBan } = noiDungCamKet(dv);
  // Khách phải ký đúng bản đang hiện: mẫu vừa đổi trong lúc mở hộp thì báo mở lại.
  if (String(phienBan) !== chuoi(fd, "phien_ban")) return { loi: "Nội dung cam kết vừa được cập nhật. Đóng hộp, mở lại để khách đọc bản mới rồi ký." };
  const duong = `cam-ket/${l.khach_id}/${l.id}-${crypto.randomUUID()}.png`;
  if (!(await luuAnh(duong, anh, "image/png"))) return { loi: "Chưa lưu được ảnh chữ ký. Thử lại." };
  const { error } = await db.from("phieu_cam_ket").insert({ luot_id: l.id, noi_dung: noiDung, phien_ban: phienBan, anh_chu_ky: duong, nguoi_lam_chung_id: lamChung, tao_boi: nd.nhanVienId });
  if (error) { await xoaAnh(duong); return { loi: thongBaoLoi(error) }; }
  lamMoi(l.the_id);
  return { ok: true };
}

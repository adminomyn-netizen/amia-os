"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi, chuoiHoacNull } from "@/lib/form";
import {
  TT_PHU_THUOC_XONG, chuanLink, docChiTieu, docSoTrong, docThang, doiCapDuoc, duocKhoaThang, keHoachMoLai, keHoachNghiemThu, kiemChan, kiemChuyen,
  kiemDoiHan, kiemSuaChiTieu, laCapNghiemThu, laDoPhucTap, laLoaiViec, laQuanTriPhong, laUuTien, lienQuan, phienBanKe, taoVong, thangDaKhoa, thangVN, xemCaPhong,
} from "@/lib/mkt-quan-tri";
import { COT_VIEC, LOI_CHUA_BAT, layKhoa, laySo, maKe, mocBanGiaoCuoi, nguoiThaoTac, nhanSuMkt, thieuBang, type Viec } from "@/lib/mkt-quan-tri-db";

// Thao tác việc MKT (0486). Server Action là điểm POST công khai: mọi kiểm tra quyền làm lại ở đây, không dựa vào nút ẩn.
type KQ = { ok?: true; loi?: string };
const lamMoi = () => revalidatePath("/marketing", "layout");
const loi = (e: { code?: string; message?: string }): KQ => ({ loi: thieuBang(e) ? LOI_CHUA_BAT : thongBaoLoi(e) });
const NGAY = /^\d{4}-\d{2}-\d{2}$/;

async function taiViec(fd: FormData) {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN } as const;
  const ng = await nguoiThaoTac(nd);
  const { data, error } = await sb().from("mkt_viec").select(COT_VIEC).eq("id", chuoi(fd, "id")).maybeSingle();
  if (error) return loi(error) as { loi: string };
  const v = data as unknown as Viec | null;
  if (!v || (!xemCaPhong(ng) && !lienQuan(v, ng.nhanVienId))) return { loi: "Việc không tồn tại hoặc bạn không xem được." } as const;
  return { nd, ng, v: { ...v, so_luong: v.so_luong == null ? null : Number(v.so_luong) } };
}

/** Tạo / sửa việc. Tạo cần "mkt.sua"; sửa: người tạo hoặc quản trị phòng (người làm chỉ sửa được khi việc còn Nháp do mình tạo). */
export async function luuViec(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ng = await nguoiThaoTac(nd), db = sb(), id = chuoi(fd, "id");
  const tieuDe = chuoi(fd, "tieu_de"), loai = chuoi(fd, "loai") || "content", uu = chuoi(fd, "uu_tien") || "thuong";
  const bd = chuoiHoacNull(fd, "bat_dau"), han = chuoiHoacNull(fd, "han");
  if (!tieuDe || tieuDe.length > 300) return { loi: "Nhập tiêu đề (tối đa 300 ký tự)." };
  if (!laLoaiViec(loai) || !laUuTien(uu)) return { loi: "Loại việc / ưu tiên không hợp lệ." };
  if ((bd && !NGAY.test(bd)) || (han && !NGAY.test(han))) return { loi: "Ngày không hợp lệ." };
  if (bd && han && han < bd) return { loi: "Hạn không được trước ngày bắt đầu." };
  const dpt = chuoi(fd, "do_phuc_tap"), cap = chuoi(fd, "cap_nghiem_thu") || "quan_ly";
  if (dpt && !laDoPhucTap(dpt)) return { loi: "Độ phức tạp chọn S, M, L hoặc XL." };
  if (!laCapNghiemThu(cap)) return { loi: "Cấp nghiệm thu không hợp lệ." };
  const sl = docSoTrong(chuoi(fd, "so_luong"), 10000), gio = docSoTrong(chuoi(fd, "gio_du_kien"), 1000);
  if (sl === undefined || sl === 0) return { loi: "Số lượng lớn hơn 0, hoặc để trống (= 1)." };
  if (gio === undefined) return { loi: "Giờ dự kiến từ 0 đến 1000." };
  const nguoiLam = chuoiHoacNull(fd, "nguoi_lam_id");
  if (nguoiLam && !(await nhanSuMkt()).some((n) => n.id === nguoiLam)) return { loi: "Người phụ trách phải là nhân sự Marketing đang làm." };
  const cha = chuoiHoacNull(fd, "viec_cha_id");
  const row = {
    tieu_de: tieuDe, brief: chuoiHoacNull(fd, "brief"), loai, kenh: chuoiHoacNull(fd, "kenh"), dich_vu: chuoiHoacNull(fd, "dich_vu"), chien_dich_id: chuoiHoacNull(fd, "chien_dich_id"),
    hang_muc_id: chuoiHoacNull(fd, "hang_muc_id"), viec_cha_id: cha, noi_dung_id: chuoiHoacNull(fd, "noi_dung_id"), doi_tac_id: chuoiHoacNull(fd, "doi_tac_id"),
    nguoi_lam_id: nguoiLam, nguoi_duyet_id: chuoiHoacNull(fd, "nguoi_duyet_id"), uu_tien: uu, bat_dau: bd, gio_du_kien: gio, do_phuc_tap: dpt || null, so_luong: sl,
    don_vi: chuoiHoacNull(fd, "don_vi"), bat_buoc: chuoi(fd, "bat_buoc") !== "0", chi_nhanh_id: chuoiHoacNull(fd, "chi_nhanh_id"), sua_boi: nd.nhanVienId,
  };
  if (!id) {
    if (cap === "chu" && !laQuanTriPhong(ng)) return { loi: "Chỉ quản trị phòng đặt hạng mục cấp cuối." };
    const { error } = await db.from("mkt_viec").insert({ ...row, han, han_goc: han, cap_nghiem_thu: cap, ma: await maKe("mkt_viec", "MV"), nguoi_tao_id: nd.nhanVienId });
    if (error) return loi(error);
    lamMoi();
    return { ok: true };
  }
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const v = t.v;
  if (["hoan_thanh", "huy"].includes(v.trang_thai)) return { loi: "Việc đã kết thúc, không sửa." };
  if (!(v.nguoi_tao_id === nd.nhanVienId || laQuanTriPhong(ng))) return { loi: "Chỉ người tạo việc hoặc quản trị phòng sửa việc." };
  if (cap !== v.cap_nghiem_thu && !doiCapDuoc(v.cap_nghiem_thu, cap, ng)) return { loi: "Hạng mục cấp cuối: chỉ Sếp đổi cấp nghiệm thu." };
  if (cha) {
    const { data: ds } = await db.from("mkt_viec").select("id, viec_cha_id").limit(5000);
    const m = new Map((ds ?? []).map((x) => [x.id, x.viec_cha_id as string | null]));
    if (taoVong(v.id, cha, (x) => m.get(x) ?? null)) return { loi: "Việc cha tạo vòng lặp." };
  }
  // Hạn đổi qua nút "Đổi hạn" (bắt buộc lý do, lưu hạn cũ); ở đây chỉ đặt hạn khi việc chưa có hạn.
  const { error } = await db.from("mkt_viec").update({ ...row, cap_nghiem_thu: cap, ...(v.han ? {} : { han, han_goc: han }) }).eq("id", v.id);
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}

/** Chuyển trạng thái theo đặc tả 4.3 (không gồm nghiệm thu / mở lại). Chống ghi đè: chỉ cập nhật khi trạng thái còn đúng như lúc bấm. */
export async function chuyenTrangThai(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t, den = chuoi(fd, "den"), db = sb();
  const [{ data: bg }, { data: pt }, { data: gy }] = await Promise.all([
    db.from("mkt_ban_giao").select("id, luc").eq("viec_id", v.id).order("luc", { ascending: false }).limit(50),
    db.from("mkt_viec_phu_thuoc").select("can_truoc_id").eq("viec_id", v.id).limit(100),
    db.from("mkt_viec_lich_su").select("luc").eq("viec_id", v.id).eq("den_trang_thai", "can_sua").order("luc", { ascending: false }).limit(1).maybeSingle(),
  ]);
  let phuThuocXong = true;
  if (pt?.length) {
    const { data: truoc } = await db.from("mkt_viec").select("trang_thai").in("id", pt.map((p) => p.can_truoc_id));
    phuThuocXong = (truoc ?? []).every((x) => TT_PHU_THUOC_XONG.includes(x.trang_thai));
  }
  const gopY = chuoi(fd, "gop_y"), lyDo = chuoi(fd, "ly_do");
  const sauSua = !!bg?.length && (!gy?.luc || Date.parse(bg[0].luc) > Date.parse(gy.luc));
  const k = kiemChuyen(v, den, ng, { coBanGiao: !!bg?.length, coBanGiaoSauYeuCauSua: sauSua, phuThuocXong, lyDo, gopY });
  if ("loi" in k) return k;
  if (gopY.length > 1000 || lyDo.length > 500) return { loi: "Góp ý tối đa 1000 ký tự, lý do tối đa 500 ký tự." };
  const bay = new Date().toISOString();
  const them: Record<string, unknown> = den === "cho_duyet" ? { nop_luc: bay } : den === "da_duyet" ? { duyet_luc: bay } : {};
  const { data, error } = await db.from("mkt_viec").update({ trang_thai: den, sua_boi: nd.nhanVienId, ly_do_cuoi: lyDo || gopY || null, ...them }).eq("id", v.id).eq("trang_thai", v.trang_thai).select("id");
  if (error) return loi(error);
  if (!data?.length) return { loi: "Việc vừa được người khác đổi trạng thái. Tải lại trang." };
  // Yêu cầu sửa: góp ý chính thức gắn vào phiên bản mới nhất (đếm vòng sửa).
  if (den === "can_sua" && bg?.length) await db.from("mkt_ban_giao_gop_y").insert({ ban_giao_id: bg[0].id, nguoi_id: nd.nhanVienId, noi_dung: gopY, yeu_cau_sua: true });
  lamMoi();
  return { ok: true };
}
export async function doiHan(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t, hanMoi = chuoi(fd, "han"), lyDo = chuoi(fd, "ly_do");
  if (!(v.nguoi_tao_id === nd.nhanVienId || laQuanTriPhong(ng))) return { loi: "Chỉ người giao việc hoặc quản trị phòng đổi hạn." };
  const k = kiemDoiHan(v, hanMoi, lyDo);
  if ("loi" in k) return k;
  const { error } = await sb().from("mkt_viec").update({ han: hanMoi, ...(v.han_goc ? {} : { han_goc: hanMoi }), ly_do_cuoi: lyDo || null, sua_boi: nd.nhanVienId }).eq("id", v.id);
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}

/** NGHIỆM THU: chỉ việc đã Duyệt; đổi trạng thái + ghi đúng một dòng sổ KPI trong cùng giao dịch (hàm mkt_nghiem_thu, unique (viec_id, lan)). */
export async function nghiemThuViec(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t;
  const cl = docSoTrong(chuoi(fd, "chat_luong"), 10);
  if (cl === undefined) return { loi: "Điểm chất lượng từ 0 đến 10, hoặc để trống." };
  const luc = new Date().toISOString();
  const [{ coBang, so }, khoa] = await Promise.all([laySo({ viecIds: [v.id] }), layKhoa([thangVN(luc)])]);
  if (!coBang) return { loi: LOI_CHUA_BAT };
  const kh = keHoachNghiemThu({ viec: v, so, ng, luc, mocBanGiao: await mocBanGiaoCuoi(v.id, v.nop_luc ?? null), chatLuong: cl, khoa: (x) => thangDaKhoa(khoa, x) });
  if ("loi" in kh) return kh;
  const { error } = await sb().rpc("mkt_nghiem_thu", { p_viec: v.id, p_dong: kh.dong, p_nguoi: nd.nhanVienId });
  if (error) return error.code === "23505" ? { loi: "Việc vừa được người khác nghiệm thu, không ghi KPI lần nữa." } : loi(error);
  lamMoi();
  return { ok: true };
}
/** MỞ LẠI nghiệm thu: bắt buộc lý do; thêm dòng đảo (không xoá dòng cũ), việc về Đang làm. */
export async function moLaiNghiemThu(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t;
  const [{ coBang, so }, khoa] = await Promise.all([laySo({ viecIds: [v.id] }), layKhoa()]);
  if (!coBang) return { loi: LOI_CHUA_BAT };
  const kh = keHoachMoLai({ viec: v, so, ng, lyDo: chuoi(fd, "ly_do"), khoa: (x) => thangDaKhoa(khoa, x) });
  if ("loi" in kh) return kh;
  const { error } = await sb().rpc("mkt_mo_lai_nghiem_thu", { p_viec: v.id, p_dong: kh.dong, p_nguoi: nd.nhanVienId, p_ly_do: kh.dong.ly_do ?? "" });
  if (error) return error.code === "23505" ? { loi: "Nghiệm thu này vừa được người khác mở lại." } : loi(error);
  lamMoi();
  return { ok: true };
}

/** Báo / gỡ "bị chặn": người liên quan hoặc quản trị phòng. Không đổi trạng thái gốc. */
export async function datChan(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t;
  if (!lienQuan(v, ng.nhanVienId) && !laQuanTriPhong(ng)) return { loi: KHONG_DU_QUYEN };
  const bat = chuoi(fd, "bat") === "1", r = kiemChan(bat, chuoi(fd, "ly_do"));
  if ("loi" in r) return r;
  const { error } = await sb().from("mkt_viec_chan").insert({ viec_id: v.id, bat, ly_do: r.lyDo, nguoi_id: nd.nhanVienId });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
/** Bàn giao một phiên bản (V1, V2...): link và / hoặc ghi chú. Không đổi trạng thái, không ghi KPI. */
export async function banGiaoPhienBan(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t;
  if (!lienQuan(v, ng.nhanVienId) && !laQuanTriPhong(ng)) return { loi: KHONG_DU_QUYEN };
  if (["hoan_thanh", "huy"].includes(v.trang_thai)) return { loi: "Việc đã kết thúc." };
  const raw = chuoi(fd, "link"), ghiChu = chuoi(fd, "ghi_chu").replace(/\r\n/g, "\n"), link = raw ? chuanLink(raw) : null;
  if (raw && !link) return { loi: "Link cần bắt đầu bằng http hoặc https, không có khoảng trắng." };
  if (!link && !ghiChu) return { loi: "Dán link bàn giao hoặc ghi chú." };
  if (ghiChu.length > 1000) return { loi: "Ghi chú tối đa 1000 ký tự." };
  const db = sb();
  for (let thu = 0; thu < 3; thu++) {
    const { data, error: e1 } = await db.from("mkt_ban_giao").select("phien_ban").eq("viec_id", v.id).limit(1000);
    if (e1) return loi(e1);
    const { error } = await db.from("mkt_ban_giao").insert({ viec_id: v.id, phien_ban: phienBanKe(data ?? []), link, ghi_chu: ghiChu || null, nguoi_nop_id: nd.nhanVienId });
    if (!error) { lamMoi(); return { ok: true }; }
    if (error.code !== "23505") return loi(error);
  }
  return { loi: "Có người vừa bàn giao cùng lúc, thử lại." };
}
export async function gopYPhienBan(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t;
  if (!lienQuan(v, ng.nhanVienId) && !xemCaPhong(ng)) return { loi: KHONG_DU_QUYEN };
  const bg = chuoi(fd, "ban_giao_id"), nd2 = chuoi(fd, "noi_dung").replace(/\r\n/g, "\n");
  if (!nd2 || nd2.length > 1000) return { loi: "Góp ý cần 1 đến 1000 ký tự." };
  const { data } = await sb().from("mkt_ban_giao").select("id").eq("id", bg).eq("viec_id", v.id).maybeSingle();
  if (!data) return { loi: "Phiên bản không tồn tại." };
  const { error } = await sb().from("mkt_ban_giao_gop_y").insert({ ban_giao_id: bg, nguoi_id: nd.nhanVienId, noi_dung: nd2 });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}
/** Thêm việc phải xong trước (phụ thuộc). Người giao việc hoặc quản trị phòng. */
export async function themPhuThuoc(fd: FormData): Promise<KQ> {
  const t = await taiViec(fd);
  if ("loi" in t) return { loi: t.loi };
  const { nd, ng, v } = t, truoc = chuoi(fd, "can_truoc_id");
  if (!(v.nguoi_tao_id === nd.nhanVienId || laQuanTriPhong(ng))) return { loi: KHONG_DU_QUYEN };
  if (!truoc || truoc === v.id) return { loi: "Chọn việc phải xong trước." };
  const { error } = await sb().from("mkt_viec_phu_thuoc").insert({ viec_id: v.id, can_truoc_id: truoc });
  if (error) return error.code === "23505" ? { loi: "Đã có phụ thuộc này." } : loi(error);
  lamMoi();
  return { ok: true };
}

/** KPI tháng của một người: quản trị phòng (không tự giao cho mình). Ô trống = chưa giao (null). */
export async function luuKpiThang(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ng = await nguoiThaoTac(nd), nguoi = chuoi(fd, "nguoi_id"), thang = docThang(chuoi(fd, "thang"));
  if (!thang) return { loi: "Tháng không hợp lệ." };
  if (!(await nhanSuMkt()).some((n) => n.id === nguoi)) return { loi: "Chỉ giao KPI cho nhân sự Marketing đang làm." };
  const kt = kiemSuaChiTieu(ng, nguoi, thang, thangDaKhoa(await layKhoa([thang]), thang));
  if ("loi" in kt) return kt;
  const r = docChiTieu((x) => chuoi(fd, x));
  if ("loi" in r) return r;
  const ghiChu = chuoi(fd, "ghi_chu");
  if (ghiChu.length > 1000) return { loi: "Ghi chú tối đa 1000 ký tự." };
  const bay = new Date().toISOString(), db = sb();
  const { data: cu, error: e0 } = await db.from("mkt_kpi_thang").select("id").eq("nguoi_id", nguoi).eq("thang", thang).maybeSingle();
  if (e0) return loi(e0);
  const cot = { ...r.ct, ghi_chu: ghiChu || null, sua_boi: nd.nhanVienId, sua_luc: bay };
  const { error } = cu
    ? await db.from("mkt_kpi_thang").update(cot).eq("id", cu.id)
    : await db.from("mkt_kpi_thang").insert({ ...cot, nguoi_id: nguoi, thang, giao_boi: nd.nhanVienId, giao_luc: bay });
  if (error) return error.code === "23505" ? { loi: "KPI tháng này vừa được người khác tạo, tải lại rồi sửa." } : loi(error);
  lamMoi();
  return { ok: true };
}
/** Khoá / mở khoá sổ KPI một tháng: Chủ hoặc quản trị phòng. Mở khoá bắt buộc lý do. */
export async function khoaThang(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const ng = await nguoiThaoTac(nd);
  if (!duocKhoaThang(ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing khoá / mở khoá sổ KPI." };
  const thang = docThang(chuoi(fd, "thang")), khoa = chuoi(fd, "khoa") === "1", lyDo = chuoi(fd, "ly_do");
  if (!thang) return { loi: "Tháng không hợp lệ." };
  if (!khoa && !lyDo) return { loi: "Mở khoá sổ phải ghi lý do." };
  if (lyDo.length > 500) return { loi: "Lý do tối đa 500 ký tự." };
  if (thangDaKhoa(await layKhoa([thang]), thang) === khoa) return { loi: khoa ? "Tháng này đã khoá." : "Tháng này đang mở." };
  const { error } = await sb().from("mkt_kpi_khoa_thang").insert({ thang, khoa, nguoi_id: nd.nhanVienId, ly_do: lyDo || null });
  if (error) return loi(error);
  lamMoi();
  return { ok: true };
}

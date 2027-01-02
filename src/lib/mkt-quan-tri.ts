// Quản trị Marketing (đặc tả AMIA_Marketing_SRS mục 3–8, 10; migration 0486) — hàm THUẦN, không đụng DB, không đọc đồng hồ (thời điểm truyền vào).
// Chuyển từ bản noibo đợt 2, đổi bảng việc sang `mkt_viec` và người sang `nhan_vien`. Luật chính (trưởng phòng MKT chốt 29/12/2026):
//  - DUYỆT = bản bàn giao đạt để qua bước sau (trạng thái 'da_duyet'). Duyệt KHÔNG ghi KPI.
//  - NGHIỆM THU = thành phẩm cuối đúng brief, chỉ khi việc đã Duyệt. Sổ KPI CHỈ ghi ở đây, mỗi lần nghiệm thu đúng một dòng 'ghi'.
//    Mở lại = thêm dòng 'dao' (không xoá); nghiệm thu lại = dòng 'ghi' lần mới.
//  - Chỉ tiêu KPI chưa giao để TRỐNG (null): không có giá trị mặc định; mục tiêu 0 hiện N/A, không chia cho 0.
//  - Tiền outsource (giá trị hợp đồng, đơn giá, thanh toán) chỉ người xem được tiền thấy.
//  - Ánh xạ quyền AMIA: "Sếp" = vai Chủ; "trưởng phòng / quản lý trực tiếp" = trưởng phòng Tiếp thị (phong_ban.truong_phong_id) HOẶC người được tích
//    quyền riêng "mkt.quan_tri" ở màn Phân quyền. AMIA không có cột quản lý trực tiếp nên người có cờ quản trị được cả phòng (không theo từng cấp dưới).
import type { VaiTro } from "@/lib/quyen";

// ---------- Danh mục ----------
export const LOAI_VIEC = { content: "Content", design: "Design", video: "Video", posm: "POSM", ads: "Ads", koc: "KOC", event: "Event", khac: "Khác" } as const;
export type LoaiViec = keyof typeof LOAI_VIEC;
export const laLoaiViec = (v: unknown): v is LoaiViec => typeof v === "string" && v in LOAI_VIEC;
export const UU_TIEN = { gap: "Gấp", cao: "Cao", thuong: "Thường", thap: "Thấp" } as const;
export type UuTien = keyof typeof UU_TIEN;
export const laUuTien = (v: unknown): v is UuTien => typeof v === "string" && v in UU_TIEN;
export const DO_PHUC_TAP = ["S", "M", "L", "XL"] as const;
export type DoPhucTap = (typeof DO_PHUC_TAP)[number];
export const laDoPhucTap = (v: unknown): v is DoPhucTap => typeof v === "string" && (DO_PHUC_TAP as readonly string[]).includes(v);
export type CapNghiemThu = "quan_ly" | "chu";
export const TEN_CAP_NGHIEM_THU: Record<CapNghiemThu, string> = { quan_ly: "Quản lý nghiệm thu", chu: "Sếp nghiệm thu (cấp cuối)" };
export const laCapNghiemThu = (v: unknown): v is CapNghiemThu => v === "quan_ly" || v === "chu";

type Kieu = "tot" | "cho" | "loi" | "tram";
/** Trạng thái việc (đặc tả 4.3): Draft → Assigned → In progress → In review ⇄ Revision → Approved → Completed; Cancelled. */
export const TT_VIEC: Record<string, { ten: string; kieu: Kieu }> = {
  nhap: { ten: "Nháp", kieu: "tram" }, da_giao: { ten: "Đã giao", kieu: "cho" }, dang_lam: { ten: "Đang làm", kieu: "cho" }, cho_duyet: { ten: "Chờ duyệt", kieu: "cho" },
  can_sua: { ten: "Cần sửa", kieu: "loi" }, da_duyet: { ten: "Đã duyệt, chờ nghiệm thu", kieu: "tot" }, hoan_thanh: { ten: "Đã nghiệm thu", kieu: "tot" }, huy: { ten: "Đã huỷ", kieu: "tram" },
};
export type TrangThaiViec = "nhap" | "da_giao" | "dang_lam" | "cho_duyet" | "can_sua" | "da_duyet" | "hoan_thanh" | "huy";
/** Chưa kết thúc (còn phải làm / duyệt / nghiệm thu). */
export const TT_MO: readonly TrangThaiViec[] = ["nhap", "da_giao", "dang_lam", "cho_duyet", "can_sua", "da_duyet"];
/** Còn phải LÀM (tính quá hạn, giờ còn lại): chưa tới bước Duyệt. */
export const TT_CON_LAM: readonly TrangThaiViec[] = ["nhap", "da_giao", "dang_lam", "cho_duyet", "can_sua"];
export const laTrangThaiViec = (v: unknown): v is TrangThaiViec => typeof v === "string" && v in TT_VIEC;

// ---------- Người thao tác ----------
/** `quanTri` = trưởng phòng Tiếp thị hoặc có cờ "mkt.quan_tri"; `duyet` = quyền "mkt.duyet"; `sua` = quyền "mkt.sua". */
export type NguoiThaoTac = { nhanVienId: string; vaiTro: VaiTro; quanTri: boolean; duyet: boolean; sua: boolean; taiLen?: boolean };
/** Tải tài nguyên lên Kho MKT: cờ riêng "mkt.tai_tai_nguyen" (taiLen); Chủ / quản trị phòng luôn được. */
export const duocTaiLenTaiNguyen = (ng: NguoiThaoTac) => laQuanTriPhong(ng) || !!ng.taiLen;
/** Chủ (Sếp) hoặc người quản trị phòng: khoá sổ, duyệt kế hoạch, quản hợp đồng / nghiệm thu / duyệt thanh toán outsource, nghiệm thu việc. */
export const laQuanTriPhong = (ng: Pick<NguoiThaoTac, "vaiTro" | "quanTri">) => ng.vaiTro === "chu" || ng.quanTri;
/** Thấy cả phòng (bảng điều phối, tổng quan, báo cáo đầy đủ): quản trị phòng, Chủ, hoặc người duyệt MKT. Người khác chỉ thấy việc của mình. */
export const xemCaPhong = (ng: Pick<NguoiThaoTac, "vaiTro" | "quanTri" | "duyet">) => laQuanTriPhong(ng) || ng.duyet;

export type ViecGon = {
  id: string; trang_thai: string; nguoi_lam_id: string | null; nguoi_tao_id: string | null; nguoi_duyet_id: string | null; viec_cha_id: string | null;
  han: string | null; bat_dau?: string | null; nop_luc?: string | null; duyet_luc?: string | null; hoan_thanh_luc?: string | null; cap_nghiem_thu: string;
  do_phuc_tap: string | null; so_luong: number | null; gio_du_kien?: number | null; brief?: string | null;
};
/** Người liên quan trực tiếp tới việc (người làm, người tạo, người duyệt được chỉ định). */
export const lienQuan = (v: Pick<ViecGon, "nguoi_lam_id" | "nguoi_tao_id" | "nguoi_duyet_id">, id: string) => v.nguoi_lam_id === id || v.nguoi_tao_id === id || v.nguoi_duyet_id === id;

/** Ai nghiệm thu / mở lại được: không tự nghiệm thu việc của mình; cấp cuối chỉ Chủ (Sếp); còn lại Chủ hoặc quản trị phòng. */
export function quyenNghiemThu(v: Pick<ViecGon, "nguoi_lam_id" | "cap_nghiem_thu">, ng: NguoiThaoTac): { ok: true } | { loi: string } {
  if (v.nguoi_lam_id === ng.nhanVienId) return { loi: "Không tự nghiệm thu việc của chính mình." };
  if (v.cap_nghiem_thu === "chu") return ng.vaiTro === "chu" ? { ok: true } : { loi: "Hạng mục cấp cuối: chỉ Sếp nghiệm thu." };
  return laQuanTriPhong(ng) ? { ok: true } : { loi: "Chỉ Sếp, trưởng phòng hoặc quản lý trực tiếp (quyền Quản trị phòng Marketing) được nghiệm thu." };
}
/** Đổi cấp nghiệm thu: quản trị phòng được NÂNG lên cấp cuối; cấp cuối chỉ Chủ hạ được (không tự hạ rồi tự nghiệm thu). */
export function doiCapDuoc(cu: string, moi: CapNghiemThu, ng: NguoiThaoTac): boolean {
  if (!laQuanTriPhong(ng)) return false;
  if (cu === "chu" && moi !== "chu") return ng.vaiTro === "chu";
  return true;
}

// ---------- Chuyển trạng thái việc ----------
export type BoiCanh = { coBanGiao: boolean; coBanGiaoSauYeuCauSua: boolean; phuThuocXong: boolean; lyDo: string; gopY: string };
const LOI_TU_DUYET = "Không tự duyệt việc của chính mình.";
/** Kiểm một bước chuyển (không gồm nghiệm thu / mở lại: hai bước đó có hàm riêng và ghi sổ KPI trong cùng giao dịch). */
export function kiemChuyen(v: ViecGon, den: string, ng: NguoiThaoTac, bc: BoiCanh): { ok: true } | { loi: string } {
  const tu = v.trang_thai;
  const laLam = v.nguoi_lam_id === ng.nhanVienId;
  const laGiao = v.nguoi_tao_id === ng.nhanVienId || laQuanTriPhong(ng) || ng.sua;
  const laDuyet = !laLam && (v.nguoi_duyet_id === ng.nhanVienId || ng.duyet || laQuanTriPhong(ng));
  if (den === "hoan_thanh" || (tu === "hoan_thanh" && den === "dang_lam")) return { loi: "Nghiệm thu / mở lại nghiệm thu dùng nút riêng (ghi sổ KPI)." };
  if (tu === "hoan_thanh") return { loi: "Việc đã nghiệm thu (đã tính KPI). Mở lại nghiệm thu trước (kèm lý do)." };
  if (tu === "huy") return { loi: "Việc đã huỷ." };
  switch (`${tu}>${den}`) {
    case "nhap>da_giao":
      if (!laGiao) return { loi: "Chỉ người tạo việc hoặc người có quyền sửa Marketing giao việc." };
      if (!v.nguoi_lam_id || !v.han || !(v.brief ?? "").trim()) return { loi: "Giao việc cần đủ người phụ trách, hạn và brief." };
      return { ok: true };
    case "da_giao>dang_lam":
      if (!laLam && !laQuanTriPhong(ng)) return { loi: "Chỉ người phụ trách tiếp nhận việc." };
      if (!bc.phuThuocXong) return { loi: "Việc phụ thuộc chưa được Duyệt / nghiệm thu: chưa bắt đầu được." };
      return { ok: true };
    case "dang_lam>cho_duyet":
    case "can_sua>cho_duyet":
      if (!laLam) return { loi: "Chỉ người phụ trách gửi duyệt." };
      if (!bc.coBanGiao) return { loi: "Bàn giao ít nhất một phiên bản (link hoặc ghi chú) trước khi gửi duyệt." };
      if (tu === "can_sua" && !bc.coBanGiaoSauYeuCauSua) return { loi: "Nộp phiên bản mới sau yêu cầu sửa rồi mới gửi duyệt lại." };
      return { ok: true };
    case "cho_duyet>can_sua":
      if (!laDuyet) return { loi: laLam ? LOI_TU_DUYET : "Chỉ người duyệt yêu cầu sửa." };
      if (!bc.gopY.trim()) return { loi: "Yêu cầu sửa phải ghi góp ý." };
      return { ok: true };
    case "cho_duyet>da_duyet":
      if (!laDuyet) return { loi: laLam ? LOI_TU_DUYET : "Chỉ người duyệt được Duyệt." };
      return { ok: true };
    default:
      if (den === "huy") {
        if (!(v.nguoi_tao_id === ng.nhanVienId || laQuanTriPhong(ng))) return { loi: "Chỉ người tạo việc hoặc quản trị phòng huỷ việc." };
        if (!bc.lyDo.trim()) return { loi: "Huỷ việc phải ghi lý do." };
        return { ok: true };
      }
      return { loi: "Không chuyển được sang trạng thái này." };
  }
}
/** Nút chuyển trạng thái gợi ý cho một việc (giao diện; máy chủ kiểm lại bằng kiemChuyen). */
export const BUOC_TIEP: Record<string, { den: TrangThaiViec; nhan: string }[]> = {
  nhap: [{ den: "da_giao", nhan: "Giao việc" }], da_giao: [{ den: "dang_lam", nhan: "Tiếp nhận" }], dang_lam: [{ den: "cho_duyet", nhan: "Gửi duyệt" }],
  can_sua: [{ den: "cho_duyet", nhan: "Gửi duyệt lại" }], cho_duyet: [{ den: "da_duyet", nhan: "Duyệt" }, { den: "can_sua", nhan: "Yêu cầu sửa" }],
};
/** Đổi hạn: hạn không trước ngày bắt đầu, bắt buộc lý do khi đã có hạn (lịch sử giữ hạn cũ / mới / người đổi). */
export function kiemDoiHan(v: Pick<ViecGon, "han" | "bat_dau" | "trang_thai">, hanMoi: string, lyDo: string): { ok: true } | { loi: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hanMoi)) return { loi: "Chọn hạn mới." };
  if (v.trang_thai === "hoan_thanh" || v.trang_thai === "huy") return { loi: "Việc đã kết thúc, không đổi hạn." };
  if (v.bat_dau && hanMoi < v.bat_dau) return { loi: "Hạn không được trước ngày bắt đầu." };
  if (v.han && !lyDo.trim()) return { loi: "Đổi hạn phải ghi lý do." };
  return { ok: true };
}
/** Việc cha không tạo vòng lặp: đi ngược từ cha mới lên, không được gặp lại chính việc. */
export function taoVong(id: string, chaMoi: string | null, chaCua: (x: string) => string | null): boolean {
  let x = chaMoi;
  for (let i = 0; x && i < 100; i++) { if (x === id) return true; x = chaCua(x); }
  return false;
}
export const TT_PHU_THUOC_XONG: readonly string[] = ["da_duyet", "hoan_thanh"];

// ---------- Thời gian ----------
const cuoiNgay = (ngay: string) => Date.parse(`${ngay}T23:59:59+07:00`);
/** Ngày đầu tháng (giờ Việt Nam) của một thời điểm ISO. */
export function thangVN(iso: string): string {
  const d = new Date(Date.parse(iso) + 7 * 3_600_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}
/** Chuỗi "YYYY-MM" hoặc "YYYY-MM-01" hợp lệ → ngày đầu tháng; sai → null. */
export function docThang(raw: string | null | undefined): string | null {
  const m = /^(\d{4})-(\d{2})(?:-01)?$/.exec((raw ?? "").trim());
  if (!m) return null;
  const nam = Number(m[1]), th = Number(m[2]);
  return nam >= 2024 && nam <= 2100 && th >= 1 && th <= 12 ? `${m[1]}-${m[2]}-01` : null;
}
export const cuoiThang = (thang: string) => { const [y, m] = thang.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
/** Đúng hạn: lần bàn giao cuối không sau cuối ngày hạn (giờ VN). Không có hạn / chưa bàn giao → null (không tính vào tỷ lệ). */
export function tinhDungHan(han: string | null, mocBanGiao: string | null): boolean | null {
  if (!han || !mocBanGiao) return null;
  return Date.parse(mocBanGiao) <= cuoiNgay(han.slice(0, 10));
}
/** Quá hạn: còn phải làm và đã qua cuối ngày hạn. Tự tính, không phải trạng thái chỉnh tay. */
export const quaHan = (v: Pick<ViecGon, "trang_thai" | "han">, bay: number) => TT_CON_LAM.includes(v.trang_thai as TrangThaiViec) && !!v.han && cuoiNgay(v.han.slice(0, 10)) < bay;
/** Đến hạn trong 24 giờ tới (chưa quá hạn). */
export const denHan24h = (v: Pick<ViecGon, "trang_thai" | "han">, bay: number) => TT_CON_LAM.includes(v.trang_thai as TrangThaiViec) && !!v.han && cuoiNgay(v.han.slice(0, 10)) >= bay && cuoiNgay(v.han.slice(0, 10)) - bay <= 86_400_000;
/** SLA chờ duyệt mặc định 24 giờ (đặc tả 14, mặc định đề xuất; tính giờ lịch, chưa trừ ngày nghỉ). */
export const SLA_DUYET_GIO = 24;
export const choDuyetQuaSla = (v: Pick<ViecGon, "trang_thai" | "nop_luc">, bay: number, gio = SLA_DUYET_GIO) => v.trang_thai === "cho_duyet" && !!v.nop_luc && bay - Date.parse(v.nop_luc) > gio * 3_600_000;

// ---------- Sổ KPI ----------
export type DongSo = {
  id: number; viec_id: string; viec_goc_id: string; nguoi_id: string; thang: string; lan: number; loai: "ghi" | "dao"; dao_cua_id: number | null;
  so_luong: number; do_phuc_tap: string | null; dung_han: boolean | null; chat_luong: number | null;
};
export type DongGhiMoi = Omit<DongSo, "id"> & { ly_do: string | null };
/** Dòng 'ghi' còn hiệu lực (chưa bị đảo) của một việc, hoặc null. */
export function nghiemThuHieuLuc(so: readonly DongSo[], viecId: string): DongSo | null {
  const cua = so.filter((d) => d.viec_id === viecId);
  const daDao = new Set(cua.filter((d) => d.loai === "dao").map((d) => d.dao_cua_id));
  return cua.filter((d) => d.loai === "ghi" && !daDao.has(d.id)).sort((a, b) => b.lan - a.lan)[0] ?? null;
}
/** Các dòng 'ghi' còn hiệu lực (dòng đảo trừ đúng dòng gốc). */
export function dongHieuLuc(so: readonly DongSo[]): DongSo[] {
  const daDao = new Set(so.filter((d) => d.loai === "dao").map((d) => d.dao_cua_id));
  return so.filter((d) => d.loai === "ghi" && !daDao.has(d.id));
}
export const loiThangKhoa = (thang: string) => `Sổ KPI tháng ${thang.slice(5, 7)}/${thang.slice(0, 4)} đã khoá. Trưởng phòng hoặc Sếp mở khoá tháng đó trước.`;

/** Kế hoạch ghi sổ khi NGHIỆM THU. Việc chưa Duyệt → lỗi (Duyệt ≠ Nghiệm thu). Đã có nghiệm thu hiệu lực → lỗi (không ghi trùng). */
export function keHoachNghiemThu(o: {
  viec: ViecGon; so: readonly DongSo[]; ng: NguoiThaoTac; luc: string; mocBanGiao: string | null; chatLuong: number | null; khoa: (thang: string) => boolean;
}): { dong: DongGhiMoi } | { loi: string } {
  const { viec: v, so } = o;
  if (v.trang_thai !== "da_duyet") return { loi: "Việc chưa được Duyệt. Duyệt xong mới nghiệm thu thành phẩm." };
  if (!v.nguoi_lam_id) return { loi: "Việc chưa có người phụ trách." };
  const q = quyenNghiemThu(v, o.ng);
  if ("loi" in q) return q;
  if (nghiemThuHieuLuc(so, v.id)) return { loi: "Việc đã được nghiệm thu, không ghi KPI lần nữa." };
  if (o.chatLuong != null && !(o.chatLuong >= 0 && o.chatLuong <= 10)) return { loi: "Điểm chất lượng từ 0 đến 10." };
  const thang = thangVN(o.luc);
  if (o.khoa(thang)) return { loi: loiThangKhoa(thang) };
  const lan = Math.max(0, ...so.filter((d) => d.viec_id === v.id && d.loai === "ghi").map((d) => d.lan)) + 1;
  return {
    dong: {
      viec_id: v.id, viec_goc_id: v.viec_cha_id ?? v.id, nguoi_id: v.nguoi_lam_id, thang, lan, loai: "ghi", dao_cua_id: null,
      so_luong: v.so_luong ?? 1, do_phuc_tap: v.do_phuc_tap, dung_han: tinhDungHan(v.han, o.mocBanGiao), chat_luong: o.chatLuong, ly_do: null,
    },
  };
}
/** Kế hoạch ghi sổ khi MỞ LẠI nghiệm thu: dòng đảo đúng dòng hiệu lực, bắt buộc lý do. Tháng của dòng gốc đã khoá ⇒ CHẶN HẲN. */
export function keHoachMoLai(o: { viec: ViecGon; so: readonly DongSo[]; ng: NguoiThaoTac; lyDo: string; khoa: (thang: string) => boolean }): { dong: DongGhiMoi } | { loi: string } {
  const lyDo = o.lyDo.trim();
  if (!lyDo) return { loi: "Mở lại nghiệm thu phải ghi lý do." };
  if (lyDo.length > 500) return { loi: "Lý do tối đa 500 ký tự." };
  const q = quyenNghiemThu(o.viec, o.ng);
  if ("loi" in q) return q;
  const goc = nghiemThuHieuLuc(o.so, o.viec.id);
  if (!goc) return { loi: "Việc chưa được nghiệm thu nên không có gì để mở lại." };
  if (o.khoa(goc.thang)) return { loi: loiThangKhoa(goc.thang) };
  const { id, ...giu } = goc;
  return { dong: { ...giu, loai: "dao", dao_cua_id: id, ly_do: lyDo } };
}

// ---------- Khoá sổ KPI theo tháng ----------
export type SuKienKhoa = { id: number; thang: string; khoa: boolean; nguoi_id: string | null; luc: string };
export function khoaHienTai(ds: readonly SuKienKhoa[], thang: string): SuKienKhoa | null {
  const cua = ds.filter((d) => d.thang === thang).sort((a, b) => Date.parse(a.luc) - Date.parse(b.luc) || a.id - b.id);
  const moi = cua[cua.length - 1];
  return moi && moi.khoa ? moi : null;
}
export const thangDaKhoa = (ds: readonly SuKienKhoa[], thang: string) => !!khoaHienTai(ds, thang);
export const duocKhoaThang = laQuanTriPhong;

// ---------- KPI tháng ----------
export type ChiTieuThang = {
  san_luong: number | null; trong_so_s: number | null; trong_so_m: number | null; trong_so_l: number | null; trong_so_xl: number | null;
  ty_le_dung_han: number | null; chat_luong: number | null; gio_kha_dung: number | null;
};
export const COT_CHI_TIEU = ["san_luong", "trong_so_s", "trong_so_m", "trong_so_l", "trong_so_xl", "ty_le_dung_han", "chat_luong", "gio_kha_dung"] as const;
export const TEN_CHI_TIEU: Record<(typeof COT_CHI_TIEU)[number], string> = {
  san_luong: "Sản lượng (số sản phẩm)", trong_so_s: "Trọng số S", trong_so_m: "Trọng số M", trong_so_l: "Trọng số L", trong_so_xl: "Trọng số XL",
  ty_le_dung_han: "Tỷ lệ đúng hạn (%)", chat_luong: "Chất lượng (0–10)", gio_kha_dung: "Giờ khả dụng trong tháng",
};
const TRAN: Record<(typeof COT_CHI_TIEU)[number], number> = { san_luong: 100000, trong_so_s: 100, trong_so_m: 100, trong_so_l: 100, trong_so_xl: 100, ty_le_dung_han: 100, chat_luong: 10, gio_kha_dung: 1000 };
export const CHI_TIEU_TRONG: ChiTieuThang = { san_luong: null, trong_so_s: null, trong_so_m: null, trong_so_l: null, trong_so_xl: null, ty_le_dung_han: null, chat_luong: null, gio_kha_dung: null };
/** Đọc một ô số: trống → null (KHÔNG thành 0); sai → undefined. Nhận dấu phẩy thập phân. */
export function docSoTrong(raw: string | null | undefined, tran: number): number | null | undefined {
  const s = (raw ?? "").trim().replace(",", ".");
  if (!s) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return undefined;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n <= tran ? n : undefined;
}
export function docChiTieu(lay: (k: string) => string | null | undefined): { ct: ChiTieuThang } | { loi: string } {
  const ct = { ...CHI_TIEU_TRONG };
  for (const k of COT_CHI_TIEU) {
    const v = docSoTrong(lay(k), TRAN[k]);
    if (v === undefined) return { loi: `${TEN_CHI_TIEU[k]}: nhập số từ 0 đến ${TRAN[k]} (tối đa 2 số lẻ) hoặc để trống.` };
    ct[k] = v;
  }
  return { ct };
}
/** Ai giao / sửa KPI tháng: CHỈ người quản trị phòng (trưởng phòng / quản lý trực tiếp qua cờ "mkt.quan_tri"); không tự giao cho mình.
 *  Giữ đúng bản noibo: Chủ chỉ nghiệm thu, không nằm trong nhóm giao KPI (trừ khi được tích cờ). Kỹ thuật không được. */
export function duocGiaoKpi(nguoiGiao: Pick<NguoiThaoTac, "nhanVienId" | "quanTri">, nguoiNhanId: string): boolean {
  return nguoiGiao.nhanVienId !== nguoiNhanId && nguoiGiao.quanTri;
}
export function kiemSuaChiTieu(nguoiGiao: Pick<NguoiThaoTac, "nhanVienId" | "quanTri">, nguoiNhanId: string, thang: string, daKhoa: boolean): { ok: true } | { loi: string } {
  if (!duocGiaoKpi(nguoiGiao, nguoiNhanId)) return { loi: "Chỉ trưởng phòng hoặc quản lý trực tiếp giao KPI, không tự giao cho mình." };
  if (daKhoa) return { loi: loiThangKhoa(thang).replace("đã khoá.", "đã khoá: không thêm/sửa chỉ tiêu.") };
  return { ok: true };
}
export type PhanTram = number | "chua_giao" | "na";
/** % đạt: chưa giao (null) → "chua_giao"; mục tiêu 0 → "na"; còn lại phần trăm làm tròn 1 số lẻ. */
export function phanTramDat(thucTe: number | null, mucTieu: number | null): PhanTram {
  if (mucTieu == null) return "chua_giao";
  if (mucTieu === 0) return "na";
  if (thucTe == null) return 0;
  return Math.round((thucTe / mucTieu) * 1000) / 10;
}
export const chuPhanTram = (p: PhanTram) => (p === "chua_giao" ? "Chưa giao" : p === "na" ? "N/A" : `${p.toLocaleString("vi-VN")}%`);
const trongSoCua = (ct: ChiTieuThang, dpt: string | null): number | null =>
  dpt === "S" ? ct.trong_so_s : dpt === "M" ? ct.trong_so_m : dpt === "L" ? ct.trong_so_l : dpt === "XL" ? ct.trong_so_xl : null;
export type ThucTeThang = { sanLuong: number; soViec: number; diem: number | null; thieuTrongSo: number; dungHan: number | null; chatLuong: number | null };
/** Thực tế tháng của MỘT người từ sổ KPI: chỉ các dòng 'ghi' còn hiệu lực trong tháng. */
export function thucTeThang(so: readonly DongSo[], nguoiId: string, thang: string, ct: ChiTieuThang): ThucTeThang {
  const hieuLuc = dongHieuLuc(so.filter((d) => d.nguoi_id === nguoiId && d.thang === thang));
  let diem = 0, thieu = 0, coHan = 0, dung = 0, coCl = 0, tongCl = 0, sl = 0;
  for (const d of hieuLuc) {
    sl += Number(d.so_luong);
    const w = trongSoCua(ct, d.do_phuc_tap);
    if (w == null) thieu++; else diem += Number(d.so_luong) * w;
    if (d.dung_han != null) { coHan++; if (d.dung_han) dung++; }
    if (d.chat_luong != null) { coCl++; tongCl += Number(d.chat_luong); }
  }
  return {
    sanLuong: Math.round(sl * 100) / 100, soViec: hieuLuc.length,
    diem: hieuLuc.length === 0 ? null : thieu > 0 ? null : Math.round(diem * 100) / 100, thieuTrongSo: thieu,
    dungHan: coHan ? Math.round((dung / coHan) * 1000) / 10 : null, chatLuong: coCl ? Math.round((tongCl / coCl) * 10) / 10 : null,
  };
}
/** Tổng phòng: đếm VIỆC GỐC duy nhất đã nghiệm thu (bài viết + thiết kế của cùng một bài chỉ tính một). */
export function soViecGocPhong(so: readonly DongSo[], thang?: string): number {
  return new Set(dongHieuLuc(thang ? so.filter((d) => d.thang === thang) : so).map((d) => d.viec_goc_id)).size;
}
/** Tải công việc = giờ dự kiến còn lại / giờ khả dụng × 100. Chưa có giờ khả dụng → null (N/A). */
export const taiCongViec = (gioConLai: number, gioKhaDung: number | null) => (gioKhaDung == null || gioKhaDung === 0 ? null : Math.round((gioConLai / gioKhaDung) * 1000) / 10);

// ---------- Bị chặn ----------
export type SuKienChan = { viec_id: string; bat: boolean; ly_do: string | null; luc: string };
/** Trạng thái chặn hiện tại của mỗi việc = sự kiện mới nhất. */
export function dangBiChan(ds: readonly SuKienChan[]): Map<string, SuKienChan> {
  const moi = new Map<string, SuKienChan>();
  for (const s of ds) { const c = moi.get(s.viec_id); if (!c || Date.parse(s.luc) >= Date.parse(c.luc)) moi.set(s.viec_id, s); }
  for (const [k, v] of moi) if (!v.bat) moi.delete(k);
  return moi;
}
export function kiemChan(bat: boolean, lyDo: string): { ok: true; lyDo: string | null } | { loi: string } {
  const l = lyDo.trim();
  if (bat && !l) return { loi: "Báo bị chặn phải ghi lý do (đang chờ ai / cái gì)." };
  if (l.length > 500) return { loi: "Lý do tối đa 500 ký tự." };
  return { ok: true, lyDo: l || null };
}
/** Phiên bản kế tiếp (V1, V2...). */
export const phienBanKe = (ds: readonly { phien_ban: number }[]) => Math.max(0, ...ds.map((d) => d.phien_ban)) + 1;
/** Link bàn giao: chỉ http(s), không khoảng trắng. */
export const chuanLink = (raw: string) => { const s = raw.trim(); return /^https?:\/\/\S+$/i.test(s) && s.length <= 500 ? s : null; };

// ---------- Tổng quan (dashboard) ----------
export const THE_VIEC = {
  tong: "Tổng việc", chua_bat_dau: "Chưa bắt đầu", dang_lam: "Đang làm", cho_duyet: "Chờ duyệt", can_sua: "Cần sửa", hoan_thanh: "Hoàn thành", qua_han: "Quá hạn", bi_chan: "Bị chặn",
} as const;
export type MaThe = keyof typeof THE_VIEC;
export const laMaThe = (v: unknown): v is MaThe => typeof v === "string" && v in THE_VIEC;
/** Lọc đúng danh sách tạo ra số của một thẻ (drill-down). "Hoàn thành" = đã Duyệt hoặc đã nghiệm thu. Quá hạn / bị chặn giao nhau với trạng thái. */
export function locThe<T extends Pick<ViecGon, "id" | "trang_thai" | "han">>(ds: readonly T[], the: MaThe, bay: number, chan: ReadonlySet<string> | Map<string, unknown>): T[] {
  switch (the) {
    case "tong": return ds.filter((v) => v.trang_thai !== "huy");
    case "chua_bat_dau": return ds.filter((v) => v.trang_thai === "nhap" || v.trang_thai === "da_giao");
    case "dang_lam": return ds.filter((v) => v.trang_thai === "dang_lam");
    case "cho_duyet": return ds.filter((v) => v.trang_thai === "cho_duyet");
    case "can_sua": return ds.filter((v) => v.trang_thai === "can_sua");
    case "hoan_thanh": return ds.filter((v) => v.trang_thai === "hoan_thanh" || v.trang_thai === "da_duyet");
    case "qua_han": return ds.filter((v) => quaHan(v, bay));
    case "bi_chan": return ds.filter((v) => v.trang_thai !== "huy" && chan.has(v.id));
  }
}
export type DongNhanSu = { nguoiId: string; duocGiao: number; hoanThanh: number; quaHan: number; gioConLai: number; gioKhaDung: number | null; conTrong: number | null; kpiThucTe: number | null; kpiMucTieu: number | null };
/** Bảng nhân sự: việc được giao (không tính huỷ), hoàn thành (Duyệt / nghiệm thu), quá hạn, giờ dự kiến còn lại, năng lực còn trống, KPI sản lượng thực tế / mục tiêu. */
export function bangNhanSu(ds: readonly ViecGon[], bay: number, ct: (nguoiId: string) => ChiTieuThang | null, thucTe: (nguoiId: string) => number | null): DongNhanSu[] {
  const theo = new Map<string, ViecGon[]>();
  for (const v of ds) if (v.nguoi_lam_id && v.trang_thai !== "huy") theo.set(v.nguoi_lam_id, [...(theo.get(v.nguoi_lam_id) ?? []), v]);
  return [...theo.entries()].map(([nguoiId, vs]) => {
    const gio = Math.round(vs.filter((v) => TT_CON_LAM.includes(v.trang_thai as TrangThaiViec)).reduce((s, v) => s + Number(v.gio_du_kien ?? 0), 0) * 100) / 100;
    const c = ct(nguoiId);
    const kd = c?.gio_kha_dung ?? null;
    return {
      nguoiId, duocGiao: vs.length, hoanThanh: vs.filter((v) => v.trang_thai === "hoan_thanh" || v.trang_thai === "da_duyet").length, quaHan: vs.filter((v) => quaHan(v, bay)).length,
      gioConLai: gio, gioKhaDung: kd, conTrong: kd == null ? null : Math.round((kd - gio) * 100) / 100, kpiThucTe: thucTe(nguoiId), kpiMucTieu: c?.san_luong ?? null,
    };
  });
}
/** Tỷ lệ đúng hạn trên các dòng sổ KPI hiệu lực có hạn (%). Không có dòng có hạn → null. */
export function tyLeDungHan(so: readonly DongSo[]): number | null {
  const co = dongHieuLuc(so).filter((d) => d.dung_han != null);
  return co.length ? Math.round((co.filter((d) => d.dung_han).length / co.length) * 1000) / 10 : null;
}
/** Sản lượng nghiệm thu theo ngày (giờ VN) từ các dòng ghi còn hiệu lực. `ngayCua` trả ngày của dòng (tao_luc). */
export function sanLuongTheoNgay(so: readonly (DongSo & { tao_luc: string })[], tu: string, den: string): { ngay: string; so: number }[] {
  const m = new Map<string, number>();
  for (const d of dongHieuLuc(so) as (DongSo & { tao_luc: string })[]) {
    const ngay = new Date(Date.parse(d.tao_luc) + 7 * 3_600_000).toISOString().slice(0, 10);
    if (ngay >= tu && ngay <= den) m.set(ngay, (m.get(ngay) ?? 0) + Number(d.so_luong));
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([ngay, so]) => ({ ngay, so: Math.round(so * 100) / 100 }));
}

// ---------- Chiến dịch: hạng mục + tiến độ (đặc tả mục 6) ----------
export const LOAI_HANG_MUC = {
  branding: "Branding", content: "Content", ads: "Ads", design_posm: "Design / POSM", video: "Video", koc_kol: "KOC / KOL", bao_chi: "Báo chí", hoi_nhom: "Hội nhóm", event_livestream: "Event / Livestream",
} as const;
export type LoaiHangMuc = keyof typeof LOAI_HANG_MUC;
export const laLoaiHangMuc = (v: unknown): v is LoaiHangMuc => typeof v === "string" && v in LOAI_HANG_MUC;
type ViecTienDo = Pick<ViecGon, "id" | "trang_thai" | "viec_cha_id"> & { hang_muc_id: string | null; bat_buoc: boolean };
/** Việc được tính vào tiến độ: bắt buộc, không huỷ, và là việc LÁ (việc có việc con thì chỉ đếm việc con) — không đếm cả cha lẫn con. */
export function viecTinhTienDo<T extends ViecTienDo>(ds: readonly T[]): T[] {
  const coCon = new Set(ds.filter((v) => v.trang_thai !== "huy" && v.viec_cha_id).map((v) => v.viec_cha_id));
  return ds.filter((v) => v.bat_buoc && v.trang_thai !== "huy" && !coCon.has(v.id));
}
/** Tỷ lệ hoàn thành hạng mục = việc bắt buộc đã nghiệm thu / tổng việc bắt buộc (0..1). Chưa có việc → null. */
export function tyLeHangMuc(ds: readonly ViecTienDo[]): number | null {
  const tinh = viecTinhTienDo(ds);
  return tinh.length ? tinh.filter((v) => v.trang_thai === "hoan_thanh").length / tinh.length : null;
}
/** Tiến độ chiến dịch = Σ(trọng số × tỷ lệ hạng mục) / Σ trọng số; trọng số chưa đặt = 1. Hạng mục chưa có việc tính 0. Không có hạng mục → null. */
export function tienDoChienDich(hangMuc: readonly { id: string; trong_so: number | null }[], viec: readonly ViecTienDo[]): number | null {
  if (!hangMuc.length) return null;
  let tu = 0, mau = 0;
  for (const h of hangMuc) {
    const w = h.trong_so != null && h.trong_so > 0 ? Number(h.trong_so) : 1;
    tu += w * (tyLeHangMuc(viec.filter((v) => v.hang_muc_id === h.id)) ?? 0);
    mau += w;
  }
  return Math.round((tu / mau) * 1000) / 10;
}
/** Cảnh báo chiến dịch: chưa có việc, chưa có KPI, hạng mục chưa có việc, vượt ngân sách. */
export function canhBaoChienDich(o: { soViec: number; coKpi: boolean; hangMucTrong: number; nganSach: number; daChi: number; coBang: boolean }): string[] {
  const ra: string[] = [];
  if (!o.coKpi) ra.push("Chưa có KPI");
  if (o.coBang && o.soViec === 0) ra.push("Chưa có việc");
  if (o.coBang && o.hangMucTrong > 0) ra.push(`${o.hangMucTrong} hạng mục chưa có việc`);
  if (o.nganSach > 0 && o.daChi > o.nganSach) ra.push("Vượt ngân sách");
  return ra;
}

// ---------- Kế hoạch (đặc tả mục 5) ----------
export const KY_KE_HOACH = { tuan: "Tuần", thang: "Tháng", quy: "Quý", nam: "Năm" } as const;
export type KyKeHoach = keyof typeof KY_KE_HOACH;
export const laKyKeHoach = (v: unknown): v is KyKeHoach => typeof v === "string" && v in KY_KE_HOACH;
export const TT_KE_HOACH: Record<string, { ten: string; kieu: Kieu }> = {
  nhap: { ten: "Nháp", kieu: "tram" }, da_gui: { ten: "Đã gửi duyệt", kieu: "cho" }, da_duyet: { ten: "Đã duyệt", kieu: "tot" }, dang_chay: { ten: "Đang chạy", kieu: "tot" }, da_dong: { ten: "Đã đóng", kieu: "tram" },
};
const ngayUTC = (s: string) => new Date(`${s}T00:00:00Z`);
const isoNgay = (d: Date) => d.toISOString().slice(0, 10);
export const cong = (s: string, n: number) => { const d = ngayUTC(s); d.setUTCDate(d.getUTCDate() + n); return isoNgay(d); };
const soNgay = (a: string, b: string) => Math.round((ngayUTC(b).getTime() - ngayUTC(a).getTime()) / 86_400_000);
/** Khoảng của kỳ chứa ngày `ngay`: tuần (thứ Hai–Chủ nhật), tháng, quý, năm. */
export function khoangKy(ky: KyKeHoach, ngay: string): { tu: string; den: string } {
  const d = ngayUTC(ngay), y = d.getUTCFullYear(), m = d.getUTCMonth();
  if (ky === "tuan") { const lui = (d.getUTCDay() + 6) % 7; const tu = cong(ngay, -lui); return { tu, den: cong(tu, 6) }; }
  if (ky === "thang") return { tu: isoNgay(new Date(Date.UTC(y, m, 1))), den: isoNgay(new Date(Date.UTC(y, m + 1, 0))) };
  if (ky === "quy") { const q = Math.floor(m / 3) * 3; return { tu: isoNgay(new Date(Date.UTC(y, q, 1))), den: isoNgay(new Date(Date.UTC(y, q + 3, 0))) }; }
  return { tu: `${y}-01-01`, den: `${y}-12-31` };
}
/** Kỳ kế tiếp của một kế hoạch (để "sao chép kỳ trước" sang kỳ mới). */
export const kyKe = (ky: KyKeHoach, den: string) => khoangKy(ky, cong(den, 1));
/** Sao chép dòng kế hoạch sang kỳ mới: giữ nội dung, dời ngày theo độ lệch đầu kỳ, kẹp trong kỳ mới; không mang việc đã tạo (ke_hoach_dong_id là dòng mới). */
export function saoChepDong<T extends { ngay: string | null }>(dong: readonly T[], cu: { tu: string }, moi: { tu: string; den: string }): T[] {
  const lech = soNgay(cu.tu, moi.tu);
  return dong.map((d) => {
    if (!d.ngay) return { ...d };
    let n = cong(d.ngay, lech);
    if (n < moi.tu) n = moi.tu; if (n > moi.den) n = moi.den;
    return { ...d, ngay: n };
  });
}
/** Mã dòng kế tiếp trong kế hoạch: D01, D02... */
export const maDongKe = (ds: readonly { ma: string }[]) => `D${String(Math.max(0, ...ds.map((d) => Number(/^D(\d+)$/.exec(d.ma)?.[1] ?? 0))) + 1).padStart(2, "0")}`;
/** Chuyển trạng thái kế hoạch. Duyệt / trả về: chỉ quản trị phòng và không tự duyệt kế hoạch mình lập. */
export function kiemChuyenKeHoach(tu: string, den: string, o: { ng: NguoiThaoTac; laNguoiLap: boolean; soDong: number }): { ok: true } | { loi: string } {
  const duoc: Record<string, string[]> = { nhap: ["da_gui"], da_gui: ["da_duyet", "nhap"], da_duyet: ["dang_chay", "da_dong"], dang_chay: ["da_dong"] };
  if (!(duoc[tu] ?? []).includes(den)) return { loi: "Không chuyển được sang trạng thái này." };
  if (den === "da_gui") { if (!o.laNguoiLap && !o.ng.sua && !laQuanTriPhong(o.ng)) return { loi: "Chỉ người lập hoặc người có quyền sửa Marketing gửi duyệt." }; if (!o.soDong) return { loi: "Kế hoạch chưa có dòng nào." }; return { ok: true }; }
  if (tu === "da_gui") {
    if (!laQuanTriPhong(o.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing duyệt / trả về kế hoạch." };
    if (den === "da_duyet" && o.laNguoiLap) return { loi: "Không tự duyệt kế hoạch mình lập." };
    return { ok: true };
  }
  return laQuanTriPhong(o.ng) || o.laNguoiLap ? { ok: true } : { loi: "Chỉ người lập hoặc quản trị phòng đổi trạng thái kế hoạch." };
}
/** Kế hoạch đã duyệt / đang chạy: sửa phải lưu phiên bản + lý do. Đã đóng: không sửa. */
export const canPhienBan = (tt: string) => tt === "da_duyet" || tt === "dang_chay";
export const suaDuocKeHoach = (tt: string) => tt !== "da_dong";
/** Dòng chưa sinh việc (chống tạo trùng khi bấm lại; DB còn unique ke_hoach_dong_id). */
export const dongChuaCoViec = <T extends { id: string }>(dong: readonly T[], daCo: ReadonlySet<string>) => dong.filter((d) => !daCo.has(d.id));
export type SoSanhDong = { dongId: string; mucTieu: number; nghiemThu: number; daDang: number | null; coViec: boolean };
/** So kế hoạch với thực tế: mục tiêu (số lượng dòng, trống = 1) vs số lượng đã nghiệm thu của việc sinh từ dòng; số đã đăng nếu việc gắn nội dung có ngày đăng. */
export function soSanhKeHoach(dong: readonly { id: string; so_luong: number | null }[], viec: readonly { ke_hoach_dong_id: string | null; trang_thai: string; so_luong: number | null; da_dang: boolean | null }[]): SoSanhDong[] {
  return dong.map((d) => {
    const vs = viec.filter((v) => v.ke_hoach_dong_id === d.id);
    const dang = vs.filter((v) => v.da_dang != null);
    return {
      dongId: d.id, mucTieu: Number(d.so_luong ?? 1), coViec: vs.length > 0,
      nghiemThu: vs.filter((v) => v.trang_thai === "hoan_thanh").reduce((s, v) => s + Number(v.so_luong ?? 1), 0),
      daDang: dang.length ? dang.filter((v) => v.da_dang).reduce((s, v) => s + Number(v.so_luong ?? 1), 0) : null,
    };
  });
}

// ---------- Outsource ----------
export const TT_DOI_TAC = { hoat_dong: "Hoạt động", tam_dung: "Tạm dừng", ngung: "Ngừng" } as const;
export const TT_HOP_DONG = { hieu_luc: "Hiệu lực", tam_dung: "Tạm dừng", ket_thuc: "Kết thúc", huy: "Huỷ" } as const;
export type TtHopDong = keyof typeof TT_HOP_DONG;
export const laTtHopDong = (v: unknown): v is TtHopDong => typeof v === "string" && v in TT_HOP_DONG;
export const KQ_BAN_GIAO = { cho: "Chờ nghiệm thu", dat: "Đạt", dat_mot_phan: "Đạt một phần", sua: "Cần sửa", tu_choi: "Từ chối" } as const;
export type KqBanGiao = keyof typeof KQ_BAN_GIAO;
export const TT_THANH_TOAN = { de_nghi: "Đề nghị", da_duyet: "Đã duyệt", da_tra: "Đã trả", huy: "Huỷ" } as const;
export const conThieu = (camKet: number, nghiemThu: number) => Math.max(Math.round((camKet - nghiemThu) * 100) / 100, 0);
export type BanGiaoOs = { so_luong: number; so_luong_nghiem_thu: number | null; ket_qua: string };
/** Còn thiếu = max(cam kết − nghiệm thu, 0), tính riêng từng hạng mục. Bàn giao bị từ chối không tính đã giao. */
export function tongHangMuc(camKet: number, bg: readonly BanGiaoOs[]): { daGiao: number; daNghiemThu: number; choNghiemThu: number; conThieu: number } {
  let daGiao = 0, daNt = 0, cho = 0;
  for (const b of bg) {
    if (b.ket_qua === "tu_choi") continue;
    daGiao += Number(b.so_luong);
    if (b.ket_qua === "cho") cho += Number(b.so_luong);
    daNt += Number(b.so_luong_nghiem_thu ?? 0);
  }
  return { daGiao, daNghiemThu: daNt, choNghiemThu: cho, conThieu: conThieu(camKet, daNt) };
}
/** Kết quả nghiệm thu một lần bàn giao: số nghiệm thu không vượt số đã giao; Đạt = đủ, Đạt một phần = ít hơn, Sửa / Từ chối = 0. */
export function kiemNghiemThuBanGiao(soGiao: number, kq: string, soNghiemThu: number | null): { kq: KqBanGiao; so: number } | { loi: string } {
  if (!(kq in KQ_BAN_GIAO) || kq === "cho") return { loi: "Chọn kết quả nghiệm thu." };
  if (kq === "sua" || kq === "tu_choi") return { kq, so: 0 };
  if (kq === "dat") return { kq, so: soGiao };
  if (soNghiemThu == null || soNghiemThu <= 0) return { loi: "Đạt một phần: nhập số lượng đạt." };
  if (soNghiemThu >= soGiao) return soNghiemThu === soGiao ? { kq: "dat", so: soGiao } : { loi: "Số nghiệm thu không được vượt số đã bàn giao." };
  return { kq: "dat_mot_phan", so: soNghiemThu };
}
/** Công nợ = giá trị hợp đồng − thanh toán ĐÃ TRẢ (nghiệm thu không tự coi là đã trả). Chưa có giá trị → null. */
export function congNo(giaTri: number | null, tt: readonly { so_tien: number; trang_thai: string }[]): { daTra: number; cho: number; conNo: number | null } {
  const daTra = tt.filter((t) => t.trang_thai === "da_tra").reduce((s, t) => s + Number(t.so_tien), 0);
  const cho = tt.filter((t) => t.trang_thai === "de_nghi" || t.trang_thai === "da_duyet").reduce((s, t) => s + Number(t.so_tien), 0);
  return { daTra, cho, conNo: giaTri == null ? null : giaTri - daTra };
}
/** Chuyển trạng thái thanh toán: đề nghị → đã duyệt / huỷ; đã duyệt → đã trả / huỷ. Chỉ quản trị phòng; không tự duyệt đề nghị của mình. */
export function chuyenThanhToan(tu: string, den: string, o: { laNguoiDuyet: boolean; laNguoiDeNghi: boolean }): { ok: true } | { loi: string } {
  if (!o.laNguoiDuyet) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing duyệt thanh toán." };
  const duoc: Record<string, string[]> = { de_nghi: ["da_duyet", "huy"], da_duyet: ["da_tra", "huy"] };
  if (!(duoc[tu] ?? []).includes(den)) return { loi: "Không đổi được sang trạng thái này." };
  if (den === "da_duyet" && o.laNguoiDeNghi) return { loi: "Không tự duyệt đề nghị thanh toán của chính mình." };
  return { ok: true };
}
export type CoTien = { gia_tri?: number | null; don_gia?: number | null; dieu_khoan?: string | null; link_file?: string | null };
/** Bỏ tiền khỏi dòng khi người xem không có quyền xem tiền. Điều khoản (lịch thanh toán) và file báo giá có thể chứa số tiền nên bỏ cùng. */
export function anTien<T extends CoTien>(x: T, xemTien: boolean): T {
  if (xemTien) return x;
  const y = { ...x };
  for (const k of ["gia_tri", "don_gia", "dieu_khoan", "link_file"] as const) if (k in y) y[k] = null;
  return y;
}
/** Ghi bàn giao (nhập hộ): người phụ trách hợp đồng hoặc quản trị phòng. Nghiệm thu bàn giao outsource: quản trị phòng. */
export const duocNhapBanGiao = (hd: { phu_trach_id: string | null }, ng: NguoiThaoTac) => laQuanTriPhong(ng) || hd.phu_trach_id === ng.nhanVienId;
export const duocNghiemThuBanGiao = (ng: NguoiThaoTac) => laQuanTriPhong(ng);

// ---------- Báo cáo: xuất CSV ----------
/** Một ô CSV (RFC 4180): bọc ngoặc kép khi có dấu phẩy / ngoặc kép / xuống dòng; chặn công thức Excel ở đầu ô. */
export function oCsv(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** Tệp CSV UTF-8 có BOM (Excel mở đúng tiếng Việt). */
export function taoCsv(cot: readonly { nhan: string; khoa: string }[], dong: readonly Record<string, unknown>[]): string {
  return "\uFEFF" + [cot.map((c) => oCsv(c.nhan)).join(","), ...dong.map((r) => cot.map((c) => oCsv(r[c.khoa])).join(","))].join("\r\n");
}

// ---------- Ngân sách (đặc tả 9; migration 0487) ----------
// Số KẾ HOẠCH của phòng MKT: dự toán / cam kết / thực chi tách riêng để không cộng trùng. Không tạo phiếu chi, không ghi sổ quỹ / kế toán.
export const LOAI_CHI = { ads: "Ads", koc: "KOC", pr: "PR", posm: "POSM", event: "Event", outsource: "Outsource", khac: "Khác" } as const;
export type LoaiChi = keyof typeof LOAI_CHI;
export const laLoaiChi = (v: unknown): v is LoaiChi => typeof v === "string" && v in LOAI_CHI;
/** Draft → Submitted → Approved / Rejected → Committed → Closed (Paid hiện theo số: thực chi ≥ cam kết). */
export const TT_NGAN_SACH: Record<string, { ten: string; kieu: Kieu }> = {
  nhap: { ten: "Nháp", kieu: "tram" }, da_gui: { ten: "Chờ duyệt", kieu: "cho" }, da_duyet: { ten: "Đã duyệt", kieu: "tot" }, tu_choi: { ten: "Từ chối", kieu: "loi" },
  da_cam_ket: { ten: "Đã cam kết", kieu: "tot" }, da_dong: { ten: "Đã đóng", kieu: "tram" }, huy: { ten: "Huỷ", kieu: "tram" },
};
/** Trạng thái đã có dự toán duyệt (tính vào "còn ngân sách"). */
export const TT_NS_DA_DUYET: readonly string[] = ["da_duyet", "da_cam_ket", "da_dong"];
/** Thực chi lấy từ đâu: Ads = chi phí quảng cáo theo ngày của chiến dịch; Outsource = thanh toán outsource đã trả; loại khác = đợt MKT ghi nhận. */
export const nguonThucChi = (loai: string): "quang_cao" | "outsource" | "ghi_nhan" => (loai === "ads" ? "quang_cao" : loai === "outsource" ? "outsource" : "ghi_nhan");
export const TEN_NGUON_THUC_CHI = { quang_cao: "Chi phí quảng cáo theo ngày (tự động)", outsource: "Thanh toán outsource đã trả (tự động)", ghi_nhan: "Đợt chi MKT ghi nhận" } as const;

// Ngưỡng bắt buộc Sếp (vai Chủ) duyệt — cài đặt cau_hinh "mkt.nguong_chu_duyet". MẶC ĐỊNH 0 đ: mọi khoản / đề xuất có tiền (> 0) đều Chủ duyệt, tới khi Chủ đặt số khác.
export const KHOA_NGUONG_CHU_DUYET = "mkt.nguong_chu_duyet";
export const NGUONG_CHU_DUYET_MAC_DINH = 0;
/** Đọc ngưỡng từ cài đặt; trống / sai ⇒ mặc định 0. */
export const docNguong = (raw: string | null | undefined) => { const n = Number(String(raw ?? "").replace(/[^\d]/g, "")); return raw != null && /\d/.test(raw) && Number.isFinite(n) ? n : NGUONG_CHU_DUYET_MAC_DINH; };
/** Số tiền vượt ngưỡng (> ngưỡng) ⇒ cần Chủ duyệt. Không có tiền (null) ⇒ không. */
export const canChuDuyet = (soTien: number | null | undefined, nguong: number) => soTien != null && Number(soTien) > nguong;
const LOI_CHU_DUYET = (nguong: number) => `Số tiền trên ngưỡng ${nguong.toLocaleString("vi-VN")} đ: chỉ Sếp duyệt (ngưỡng mặc định 0 đ, chỉnh được trong Cài đặt Quản trị Marketing).`;

/** Chuyển trạng thái khoản ngân sách. Duyệt / từ chối / trả về: dự toán trên ngưỡng ⇒ chỉ Chủ; còn lại quản trị phòng. Không tự duyệt khoản mình đề xuất,
 *  TRỪ Chủ khi khoản cần Chủ duyệt (không còn ai cao hơn) ⇒ `tuDuyet: true`, máy chủ ghi lịch sử "tự duyệt". Từ chối / trả về / huỷ khoản đã duyệt cần lý do. */
export function kiemChuyenNganSach(tu: string, den: string, o: { ng: NguoiThaoTac; laNguoiDeXuat: boolean; camKet: number | null; lyDo: string; duToan?: number; nguong?: number }): { ok: true; tuDuyet?: true } | { loi: string } {
  const duoc: Record<string, string[]> = { nhap: ["da_gui", "huy"], da_gui: ["da_duyet", "tu_choi", "nhap"], da_duyet: ["da_cam_ket", "da_dong", "huy"], da_cam_ket: ["da_dong"] };
  if (!(duoc[tu] ?? []).includes(den)) return { loi: "Không chuyển được sang trạng thái này." };
  const qt = laQuanTriPhong(o.ng), lyDo = o.lyDo.trim(), nguong = o.nguong ?? NGUONG_CHU_DUYET_MAC_DINH;
  if (tu === "nhap") return qt || o.laNguoiDeXuat ? { ok: true } : { loi: "Chỉ người đề xuất hoặc quản trị phòng gửi duyệt / huỷ khoản nháp." };
  if (!qt) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing duyệt / đổi khoản ngân sách." };
  if (tu === "da_gui") {
    const canChu = canChuDuyet(o.duToan, nguong);
    if (canChu && o.ng.vaiTro !== "chu") return { loi: LOI_CHU_DUYET(nguong) };
    if ((den === "tu_choi" || den === "nhap") && !lyDo) return { loi: "Ghi lý do." };
    if (den === "da_duyet" && o.laNguoiDeXuat) return canChu && o.ng.vaiTro === "chu" ? { ok: true, tuDuyet: true } : { loi: "Không tự duyệt khoản ngân sách mình đề xuất." };
    return { ok: true };
  }
  if (tu === "da_duyet" && den === "huy" && !lyDo) return { loi: "Ghi lý do." };
  if (den === "da_cam_ket" && !(o.camKet != null && o.camKet > 0)) return { loi: "Nhập số cam kết (lớn hơn 0) trước khi chuyển Đã cam kết." };
  return { ok: true };
}
/** Sửa nội dung / dự toán: chỉ khi còn Nháp (người đề xuất hoặc quản trị). Cam kết: quản trị sửa được khi đã duyệt / đã cam kết. */
export const suaDuocKhoan = (tt: string) => tt === "nhap";
export const suaDuocCamKet = (tt: string) => tt === "da_duyet" || tt === "da_cam_ket";

export type NguonQc = { ngay: string; chien_dich_id: string; chi_phi: number };
export type NguonOsTt = { hop_dong_id: string; so_tien: number; trang_thai: string };
export type NguonChiMkt = { khoan_id: string; loai: string; so_tien: number };
type KhoanNguon = { id: string; loai_chi: string; chien_dich_id: string | null; hop_dong_id: string | null; thang: string };
/** Thực chi của một khoản (đọc nguồn có sẵn, không ghi). Ads: chi phí QC của chiến dịch trong tháng của khoản. Outsource: thanh toán 'da_tra' của hợp đồng. Khác: Σ ghi − Σ đảo. */
export function thucChiKhoan(k: KhoanNguon, src: { qc: readonly NguonQc[]; osTt: readonly NguonOsTt[]; chi: readonly NguonChiMkt[] }): number {
  const nguon = nguonThucChi(k.loai_chi);
  if (nguon === "quang_cao") {
    const thang = k.thang.slice(0, 7);
    return k.chien_dich_id ? src.qc.filter((r) => r.chien_dich_id === k.chien_dich_id && r.ngay.slice(0, 7) === thang).reduce((s, r) => s + Number(r.chi_phi), 0) : 0;
  }
  if (nguon === "outsource") return k.hop_dong_id ? src.osTt.filter((t) => t.hop_dong_id === k.hop_dong_id && t.trang_thai === "da_tra").reduce((s, t) => s + Number(t.so_tien), 0) : 0;
  return src.chi.filter((c) => c.khoan_id === k.id).reduce((s, c) => s + (c.loai === "dao" ? -1 : 1) * Number(c.so_tien), 0);
}
/** Khoản còn hiệu lực trùng nguồn tự động (cùng chiến dịch + tháng cho Ads, cùng hợp đồng cho Outsource) ⇒ thực chi bị cộng hai lần. DB cũng chặn bằng unique index. */
export function trungNguonKhoan(moi: Omit<KhoanNguon, "id"> & { id?: string }, ds: readonly (KhoanNguon & { trang_thai: string })[]): boolean {
  return ds.some((k) => k.id !== moi.id && !["tu_choi", "huy"].includes(k.trang_thai) && k.loai_chi === moi.loai_chi && (
    (moi.loai_chi === "ads" && !!moi.chien_dich_id && k.chien_dich_id === moi.chien_dich_id && k.thang.slice(0, 7) === moi.thang.slice(0, 7)) ||
    (moi.loai_chi === "outsource" && !!moi.hop_dong_id && k.hop_dong_id === moi.hop_dong_id)));
}
export type SoNganSach = { duToanDuyet: number | null; thucChi: number; camKetChuaTra: number; conNganSach: number | null; conKhaDung: number | null; suDung: number | null; vuot: boolean; daTraDu: boolean };
/** Còn ngân sách = dự toán duyệt − thực chi; còn khả dụng sau cam kết = dự toán − thực chi − cam kết chưa thanh toán (cam kết chưa trả = max(cam kết − thực chi, 0)).
 *  Khoản chưa duyệt: không có "còn" (null). Dự toán 0 ⇒ % sử dụng N/A (không chia 0). */
export function tinhKhoan(k: { du_toan: number; cam_ket: number | null; trang_thai: string }, thucChi: number): SoNganSach {
  const duyet = TT_NS_DA_DUYET.includes(k.trang_thai), dt = Number(k.du_toan);
  const ck = Math.max(Number(k.cam_ket ?? 0) - thucChi, 0);
  return {
    duToanDuyet: duyet ? dt : null, thucChi, camKetChuaTra: ck, conNganSach: duyet ? dt - thucChi : null, conKhaDung: duyet ? dt - thucChi - ck : null,
    suDung: dt > 0 ? Math.round((thucChi / dt) * 1000) / 10 : null, vuot: duyet && (thucChi > dt || thucChi + ck > dt), daTraDu: k.cam_ket != null && k.cam_ket > 0 && thucChi >= k.cam_ket,
  };
}
/** Cộng nhiều khoản (theo tháng / chiến dịch / nhóm / đối tác). Chỉ khoản đã duyệt góp vào dự toán duyệt và "còn". */
export function tongNganSach(ds: readonly SoNganSach[]): { duToanDuyet: number; thucChi: number; camKetChuaTra: number; conNganSach: number; conKhaDung: number; vuot: number } {
  const duyet = ds.filter((d) => d.duToanDuyet != null);
  return {
    duToanDuyet: duyet.reduce((s, d) => s + (d.duToanDuyet ?? 0), 0), thucChi: ds.reduce((s, d) => s + d.thucChi, 0), camKetChuaTra: duyet.reduce((s, d) => s + d.camKetChuaTra, 0),
    conNganSach: duyet.reduce((s, d) => s + (d.conNganSach ?? 0), 0), conKhaDung: duyet.reduce((s, d) => s + (d.conKhaDung ?? 0), 0), vuot: ds.filter((d) => d.vuot).length,
  };
}
/** Đảo một đợt chi đã ghi: chỉ dòng 'ghi' chưa bị đảo; lý do bắt buộc. */
export function kiemDaoChi(dong: { id: number; loai: string } | null, daDao: ReadonlySet<number>, lyDo: string): { ok: true } | { loi: string } {
  if (!dong || dong.loai !== "ghi") return { loi: "Chỉ đảo được đợt chi đã ghi." };
  if (daDao.has(dong.id)) return { loi: "Đợt chi này đã được đảo." };
  return lyDo.trim() ? { ok: true } : { loi: "Ghi lý do đảo." };
}

// ---------- Kho tài nguyên (đặc tả 11; migration 0488) ----------
export const LOAI_TAI_NGUYEN = { anh: "Ảnh", video: "Video", thiet_ke: "Source thiết kế", guideline: "Guideline", mau: "Mẫu / template", tai_lieu: "Tài liệu", khac: "Khác" } as const;
export const laLoaiTaiNguyen = (v: unknown): v is keyof typeof LOAI_TAI_NGUYEN => typeof v === "string" && v in LOAI_TAI_NGUYEN;
export const QUYEN_TAI_NGUYEN = { phong: "Cả phòng Marketing", quan_tri: "Chỉ quản trị phòng", rieng: "Chủ sở hữu + quản trị" } as const;
export type QuyenTaiNguyen = keyof typeof QUYEN_TAI_NGUYEN;
export const laQuyenTaiNguyen = (v: unknown): v is QuyenTaiNguyen => typeof v === "string" && v in QUYEN_TAI_NGUYEN;
export const KHO_MKT_TAI_NGUYEN = "mkt-tai-nguyen";
export const TEP_TAI_NGUYEN_TOI_DA = 10 * 1024 * 1024;
const DUOI_TN: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", pdf: "application/pdf" };
export function loaiTepTaiNguyen(ten: string): { duoi: string; mime: string } | null {
  const duoi = (ten.split(".").pop() ?? "").toLowerCase();
  return DUOI_TN[duoi] ? { duoi, mime: DUOI_TN[duoi] } : null;
}
/** Kho chỉ nhận ảnh / PDF ≤ 10 MB; video và file nguồn nặng để dạng link. */
export function kiemTraTepTaiNguyen(ten: string, kichThuoc: number): string | null {
  if (!loaiTepTaiNguyen(ten)) return "Kho chỉ nhận ảnh JPG, PNG, WEBP, HEIC hoặc PDF. Video / file nguồn: dán link (Drive, Canva...).";
  if (!(kichThuoc > 0)) return "Tệp rỗng.";
  if (kichThuoc > TEP_TAI_NGUYEN_TOI_DA) return "Tệp quá 10 MB: dán link thay vì tải lên.";
  return null;
}
type TaiNguyenQuyen = { quyen: string; tu_lieu_khach: boolean; chu_so_huu_id: string | null; tao_boi: string | null };
/** Tư liệu khách hàng: luôn "chỉ quản trị" (trưởng marketing + Chủ), kể cả người đưa lên cũng không giữ quyền. */
export const quyenHieuLucTaiNguyen = (quyen: QuyenTaiNguyen, tuLieuKhach: boolean): QuyenTaiNguyen => (tuLieuKhach ? "quan_tri" : quyen);
const laChu = (t: Pick<TaiNguyenQuyen, "chu_so_huu_id" | "tao_boi">, id: string) => t.chu_so_huu_id === id || (!t.chu_so_huu_id && t.tao_boi === id);
/** Xem (thấy trong danh sách): cả phòng với quyền 'phong' (không phải tư liệu khách); 'quan_tri' → quản trị; 'rieng' → chủ sở hữu + quản trị. */
export function duocXemTaiNguyen(t: TaiNguyenQuyen, ng: NguoiThaoTac): boolean {
  if (laQuanTriPhong(ng)) return true;
  if (t.tu_lieu_khach) return false; // tư liệu khách: chỉ Chủ + trưởng phòng Tiếp thị / cờ mkt.quan_tri
  const q = quyenHieuLucTaiNguyen(laQuyenTaiNguyen(t.quyen) ? t.quyen : "quan_tri", t.tu_lieu_khach);
  if (q === "phong") return true;
  return q === "rieng" && laChu(t, ng.nhanVienId);
}
/** Mở / tải tệp: xem được VÀ (quản trị, chủ sở hữu, hoặc có quyền sửa Marketing); hết hạn quyền sử dụng thì chỉ quản trị. */
export function duocTaiTaiNguyen(t: TaiNguyenQuyen & { han_quyen_su_dung: string | null }, ng: NguoiThaoTac, homNay: string): boolean {
  if (!duocXemTaiNguyen(t, ng)) return false;
  if (laQuanTriPhong(ng)) return true;
  if (hetHanQuyenSuDung(t.han_quyen_su_dung, homNay)) return false;
  return laChu(t, ng.nhanVienId) || ng.sua;
}
/** Sửa thông tin / lưu trữ / thêm phiên bản: chủ sở hữu hoặc quản trị. */
export const duocSuaTaiNguyen = (t: Pick<TaiNguyenQuyen, "chu_so_huu_id" | "tao_boi"> & { tu_lieu_khach?: boolean }, ng: NguoiThaoTac) => laQuanTriPhong(ng) || (!t.tu_lieu_khach && laChu(t, ng.nhanVienId));
export const hetHanQuyenSuDung = (han: string | null, homNay: string) => !!han && han.slice(0, 10) < homNay;
/** Nhóm phiên bản: bản đầu là chính nó. */
export const nhomTaiNguyen = (t: { id: string; goc_id: string | null }) => t.goc_id ?? t.id;
/** Bản mới nhất của mỗi nhóm + danh sách bản cũ (mới → cũ). */
export function banMoiNhat<T extends { id: string; goc_id: string | null; phien_ban: number }>(ds: readonly T[]): { moi: T; cu: T[] }[] {
  const m = new Map<string, T[]>();
  for (const t of ds) m.set(nhomTaiNguyen(t), [...(m.get(nhomTaiNguyen(t)) ?? []), t]);
  return [...m.values()].map((vs) => { const s = [...vs].sort((a, b) => b.phien_ban - a.phien_ban); return { moi: s[0], cu: s.slice(1) }; });
}
/** Thẻ (tag) từ chuỗi "a, b, #c": bỏ trống, bỏ #, chữ thường, không trùng, tối đa 20 thẻ × 40 ký tự. */
export const docThe = (raw: string) => [...new Set(raw.split(/[,;\n]/).map((x) => x.trim().replace(/^#/, "").toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 20);
const khongDau = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
/** Tìm theo tên / thẻ / dịch vụ / mã (không dấu, mọi từ đều phải khớp). */
export function khopTimTaiNguyen(t: { ten: string; ma: string; the: readonly string[]; dich_vu: string | null }, q: string): boolean {
  const tu = khongDau(q).split(/\s+/).filter(Boolean);
  if (!tu.length) return true;
  const chu = khongDau([t.ten, t.ma, t.dich_vu ?? "", ...t.the].join(" "));
  return tu.every((x) => chu.includes(x));
}

// ---------- Quy trình & SOP (đặc tả 11; migration 0489) ----------
export const VAI_TRO_SOP = { content: "Content", design: "Designer", editor: "Editor", quan_ly: "Quản lý", khac: "Khác" } as const;
export type VaiTroSop = keyof typeof VAI_TRO_SOP;
/** Vai trò bước → loại việc (để KPI / báo cáo theo vai trò khớp Điều phối). */
const LOAI_THEO_VAI: Record<VaiTroSop, LoaiViec> = { content: "content", design: "design", editor: "video", quan_ly: "khac", khac: "khac" };
export const TT_SOP: Record<string, { ten: string; kieu: Kieu }> = {
  nhap: { ten: "Nháp", kieu: "tram" }, cho_duyet: { ten: "Chờ duyệt", kieu: "cho" }, hieu_luc: { ten: "Đang hiệu lực", kieu: "tot" }, thay_the: { ten: "Đã thay thế", kieu: "tram" },
};
export type BuocSop = { ten: string; vai_tro: VaiTroSop; sla_gio: number | null; checklist: string[] };
/** Đọc bước SOP từ ô nhiều dòng: mỗi dòng "Tên bước | vai trò | SLA giờ | mục 1; mục 2". Vai trò: content, design, editor, quan_ly, khac (hoặc tên tiếng Việt). */
export function docBuocSop(raw: string): { buoc: BuocSop[] } | { loi: string } {
  const dong = raw.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
  if (!dong.length) return { loi: "Nhập ít nhất một bước." };
  if (dong.length > 30) return { loi: "Tối đa 30 bước." };
  const vai = (s: string): VaiTroSop | null => {
    const k = s.trim().toLowerCase();
    if (!k) return "khac";
    const hit = (Object.entries(VAI_TRO_SOP) as [VaiTroSop, string][]).find(([ma, ten]) => ma === k || ten.toLowerCase() === k);
    return hit ? hit[0] : null;
  };
  const buoc: BuocSop[] = [];
  for (const [i, d] of dong.entries()) {
    const [ten = "", v = "", sla = "", ck = ""] = d.split("|").map((x) => x.trim());
    if (!ten || ten.length > 200) return { loi: `Dòng ${i + 1}: nhập tên bước (tối đa 200 ký tự).` };
    const vt = vai(v);
    if (!vt) return { loi: `Dòng ${i + 1}: vai trò "${v}" không hợp lệ (content, design, editor, quan_ly, khac).` };
    const gio = sla === "" ? null : Number(sla.replace(",", "."));
    if (gio != null && !(Number.isFinite(gio) && gio > 0 && gio <= 1000)) return { loi: `Dòng ${i + 1}: SLA là số giờ từ 0 đến 1000 (trống = không đặt).` };
    const checklist = ck.split(";").map((x) => x.trim().slice(0, 200)).filter(Boolean).slice(0, 30);
    buoc.push({ ten, vai_tro: vt, sla_gio: gio, checklist });
  }
  return { buoc };
}
/** Bước SOP → chữ để sửa lại trong ô nhiều dòng (ngược của docBuocSop). */
export const chuBuocSop = (buoc: readonly BuocSop[]) => buoc.map((b) => [b.ten, b.vai_tro, b.sla_gio ?? "", b.checklist.join("; ")].join(" | ")).join("\n");
/** Chuyển trạng thái phiên bản SOP: soạn → gửi duyệt (người soạn / quản trị); duyệt / trả về: quản trị, không tự duyệt bản mình soạn; trả về cần lý do. */
export function kiemChuyenSop(tu: string, den: string, o: { ng: NguoiThaoTac; laNguoiSoan: boolean; lyDo: string }): { ok: true } | { loi: string } {
  const duoc: Record<string, string[]> = { nhap: ["cho_duyet"], cho_duyet: ["hieu_luc", "nhap"] };
  if (!(duoc[tu] ?? []).includes(den)) return { loi: "Không chuyển được sang trạng thái này." };
  if (tu === "nhap") return o.laNguoiSoan || laQuanTriPhong(o.ng) ? { ok: true } : { loi: "Chỉ người soạn hoặc quản trị phòng gửi duyệt SOP." };
  if (!laQuanTriPhong(o.ng)) return { loi: "Chỉ Sếp hoặc quản trị phòng Marketing duyệt / trả về SOP." };
  if (den === "hieu_luc" && o.laNguoiSoan) return { loi: "Không tự duyệt phiên bản SOP mình soạn." };
  if (den === "nhap" && !o.lyDo.trim()) return { loi: "Ghi lý do trả về." };
  return { ok: true };
}
/** Ngày làm việc: bỏ thứ Bảy, Chủ nhật và ngày lễ (bảng ngay_le). */
export const laNgayLamViec = (ngay: string, ngayLe: ReadonlySet<string> = new Set()) => { const t = new Date(`${ngay}T00:00:00Z`).getUTCDay(); return t !== 0 && t !== 6 && !ngayLe.has(ngay); };
/** Cộng n ngày làm việc (n = 0 ⇒ chính ngày đó, hoặc ngày làm việc kế tiếp nếu rơi vào nghỉ). */
export function congNgayLamViec(ngay: string, n: number, ngayLe: ReadonlySet<string> = new Set()): string {
  let d = ngay, con = n;
  while (!laNgayLamViec(d, ngayLe)) d = cong(d, 1);
  while (con > 0) { d = cong(d, 1); if (laNgayLamViec(d, ngayLe)) con--; }
  return d;
}
/** Hạn từng bước = ngày bắt đầu + số NGÀY LÀM VIỆC cộng dồn theo SLA (mặc định 8 giờ làm việc / ngày, làm tròn lên; bỏ T7, CN, ngày lễ). Bước không SLA lấy hạn bước trước. */
export function hanCacBuoc(batDau: string, buoc: readonly Pick<BuocSop, "sla_gio">[], ngayLe: ReadonlySet<string> = new Set(), gioMotNgay = 8): string[] {
  let gio = 0;
  return buoc.map((b) => { gio += b.sla_gio ?? 0; return congNgayLamViec(batDau, Math.ceil(gio / gioMotNgay), ngayLe); });
}
export type DongViecSop = { tieu_de: string; brief: string | null; loai: string; chien_dich_id: string | null; nguoi_lam_id: string | null; nguoi_duyet_id: string | null; bat_dau: string; han: string; gio_du_kien: number | null; bat_buoc: boolean };
/** Dựng việc gốc + việc từng bước (checklist + phiên bản vào brief). Người làm theo vai trò; vai "Quản lý" / "Khác" để trống cho quản lý giao. */
export function dungViecTuSop(o: {
  sop: { ma: string; ten: string; loai_viec: string | null; nguoi_duyet_id: string | null }; phienBan: number; buoc: readonly BuocSop[]; tieuDe: string; batDau: string; brief: string | null;
  chienDichId: string | null; nguoiTheoVai: Partial<Record<VaiTroSop, string | null>>; ngayLe?: ReadonlySet<string>;
}): DongViecSop[] {
  const han = hanCacBuoc(o.batDau, o.buoc, o.ngayLe), nhan = `SOP ${o.sop.ma} · ${o.sop.ten} · phiên bản V${o.phienBan}`;
  const goc: DongViecSop = {
    tieu_de: o.tieuDe.slice(0, 300), brief: [o.brief, `Theo ${nhan}. Việc con là từng bước, bước sau chờ bước trước Duyệt.`].filter(Boolean).join("\n\n").slice(0, 5000), loai: o.sop.loai_viec ?? "khac",
    chien_dich_id: o.chienDichId, nguoi_lam_id: null, nguoi_duyet_id: o.sop.nguoi_duyet_id, bat_dau: congNgayLamViec(o.batDau, 0, o.ngayLe), han: han[han.length - 1] ?? o.batDau, gio_du_kien: null, bat_buoc: false,
  };
  return [goc, ...o.buoc.map((b, i) => ({
    tieu_de: `${o.tieuDe.slice(0, 200)} · B${i + 1} ${b.ten}`.slice(0, 300),
    brief: [`${nhan} · bước ${i + 1}/${o.buoc.length} · vai trò ${VAI_TRO_SOP[b.vai_tro]}${b.sla_gio ? ` · SLA ${b.sla_gio} giờ` : ""}`, b.checklist.length ? `Checklist:\n${b.checklist.map((c) => `- [ ] ${c}`).join("\n")}` : ""].filter(Boolean).join("\n\n").slice(0, 5000),
    loai: LOAI_THEO_VAI[b.vai_tro], chien_dich_id: o.chienDichId, nguoi_lam_id: o.nguoiTheoVai[b.vai_tro] ?? null, nguoi_duyet_id: o.sop.nguoi_duyet_id,
    bat_dau: i === 0 ? congNgayLamViec(o.batDau, 0, o.ngayLe) : han[i - 1], han: han[i], gio_du_kien: b.sla_gio, bat_buoc: true,
  }))];
}

// ---------- Đề xuất & phê duyệt (đặc tả 11, 12; migration 0490) ----------
export const LOAI_DE_XUAT = { chi_phi: "Chi phí", booking: "Booking (KOC / báo / địa điểm)", thay_doi_ke_hoach: "Thay đổi kế hoạch", khac: "Khác" } as const;
export const laLoaiDeXuat = (v: unknown): v is keyof typeof LOAI_DE_XUAT => typeof v === "string" && v in LOAI_DE_XUAT;
export const CAP_DUYET_DE_XUAT = { quan_ly: "Quản lý Marketing duyệt", chu: "Sếp duyệt (cấp cuối)" } as const;
export type CapDuyetDeXuat = keyof typeof CAP_DUYET_DE_XUAT;
export const laCapDuyetDeXuat = (v: unknown): v is CapDuyetDeXuat => v === "quan_ly" || v === "chu";
export const TT_DE_XUAT: Record<string, { ten: string; kieu: Kieu }> = {
  nhap: { ten: "Nháp", kieu: "tram" }, da_gui: { ten: "Chờ duyệt", kieu: "cho" }, can_bo_sung: { ten: "Cần bổ sung", kieu: "loi" }, da_duyet: { ten: "Đã duyệt", kieu: "tot" },
  tu_choi: { ten: "Từ chối", kieu: "loi" }, huy: { ten: "Đã huỷ", kieu: "tram" },
};
/** Cấp duyệt thực tế: cấp người gửi chọn, nâng lên "Sếp duyệt" khi chi phí trên ngưỡng (mặc định 0 đ ⇒ có tiền là Sếp duyệt). */
export const capHieuLuc = (cap: string, chiPhi: number | null | undefined, nguong: number): CapDuyetDeXuat => (cap === "chu" || canChuDuyet(chiPhi, nguong) ? "chu" : "quan_ly");
/** Người duyệt theo luật quyền 0486: cấp quản lý = Sếp hoặc quản trị phòng, không tự duyệt; cấp Sếp = chỉ vai Chủ — Chủ được tự duyệt đề xuất của chính mình (ghi nhật ký "tự duyệt"). */
export function duocDuyetDeXuat(cap: string, ng: Pick<NguoiThaoTac, "vaiTro" | "quanTri">, laNguoiGui: boolean): boolean {
  if (cap === "chu") return ng.vaiTro === "chu";
  return !laNguoiGui && laQuanTriPhong(ng);
}
/** Nháp → Chờ duyệt → Đã duyệt / Từ chối / Cần bổ sung; Cần bổ sung → gửi lại; Nháp / Cần bổ sung → Huỷ (người gửi). Từ chối / yêu cầu bổ sung phải ghi lý do.
 *  `cap` là cấp thực tế (capHieuLuc). Chủ duyệt đề xuất cấp Sếp do chính mình gửi ⇒ `tuDuyet: true`. */
export function kiemChuyenDeXuat(tu: string, den: string, o: { ng: NguoiThaoTac; laNguoiGui: boolean; cap: string; ghiChu: string }): { ok: true; tuDuyet?: true } | { loi: string } {
  const duoc: Record<string, string[]> = { nhap: ["da_gui", "huy"], da_gui: ["da_duyet", "tu_choi", "can_bo_sung"], can_bo_sung: ["da_gui", "huy"] };
  if (!(duoc[tu] ?? []).includes(den)) return { loi: "Không chuyển được sang trạng thái này." };
  if (tu !== "da_gui") return o.laNguoiGui ? { ok: true } : { loi: "Chỉ người gửi gửi / huỷ đề xuất của mình." };
  if (!duocDuyetDeXuat(o.cap, o.ng, o.laNguoiGui)) {
    if (o.laNguoiGui) return { loi: "Không tự duyệt đề xuất của chính mình." };
    return { loi: o.cap === "chu" ? "Đề xuất cấp Sếp (hoặc chi phí trên ngưỡng, mặc định 0 đ): chỉ Sếp duyệt." : "Chỉ Sếp hoặc quản trị phòng Marketing duyệt đề xuất." };
  }
  if ((den === "tu_choi" || den === "can_bo_sung") && !o.ghiChu.trim()) return { loi: den === "tu_choi" ? "Ghi lý do từ chối." : "Ghi cần bổ sung gì." };
  return o.laNguoiGui && den === "da_duyet" ? { ok: true, tuDuyet: true } : { ok: true };
}
/** Người gửi sửa nội dung khi còn Nháp hoặc Cần bổ sung. */
export const suaDuocDeXuat = (tt: string) => tt === "nhap" || tt === "can_bo_sung";
/** Gắn khoản ngân sách / việc có sẵn sau khi duyệt: người đã duyệt hoặc quản trị phòng. Chỉ gắn, không đổi số ngân sách. */
export const duocGanDeXuat = (dx: { trang_thai: string; duyet_boi: string | null }, ng: NguoiThaoTac) => dx.trang_thai === "da_duyet" && (dx.duyet_boi === ng.nhanVienId || laQuanTriPhong(ng));
/** Ai thấy đề xuất: người gửi, người xem cả phòng (quản trị / Sếp / có quyền duyệt MKT). */
export const xemDuocDeXuat = (dx: { nguoi_gui_id: string }, ng: NguoiThaoTac) => dx.nguoi_gui_id === ng.nhanVienId || xemCaPhong(ng);
/** Chi phí chỉ hiện cho người gửi và người xem được chi phí Marketing. */
export const anChiPhiDeXuat = <T extends { chi_phi: number | null; nguoi_gui_id: string }>(dx: T, nhanVienId: string, xemTien: boolean): T => (xemTien || dx.nguoi_gui_id === nhanVienId ? dx : { ...dx, chi_phi: null });

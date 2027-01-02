import "server-only";
import { cache } from "react";
import { sb } from "@/lib/db";
import { coQuyen } from "@/lib/quyen";
import type { NguoiDung } from "@/lib/auth";
import { KHOA_NGUONG_CHU_DUYET, dangBiChan, docNguong, xemCaPhong, type ChiTieuThang, type DongSo, type NguoiThaoTac, type SuKienChan, type SuKienKhoa, type ViecGon } from "@/lib/mkt-quan-tri";

// Đọc dữ liệu Quản trị MKT (migration 0486). Bảng / cột chưa có (chưa chạy 0486) ⇒ `coBang: false` để trang hiện trạng thái trống, KHÔNG làm vỡ trang.
// Mọi nơi gọi đã phải qua yeuCauQuyen("mkt.xem") / kiemQuyen và tự lọc phạm vi người xem.

export const LOI_CHUA_BAT = "Chưa có dữ liệu: phân hệ Quản trị Marketing chưa bật trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0486).";
export const thieuBang = (e: { code?: string; message?: string } | null | undefined) =>
  !!e && (["42P01", "PGRST205", "42703", "PGRST204", "42883", "PGRST202"].includes(e.code ?? "") || /does not exist|schema cache|could not find/i.test(e.message ?? ""));
export const loiDocGhi = (e: { code?: string; message?: string }) => (thieuBang(e) ? LOI_CHUA_BAT : null);

/** Trưởng phòng Tiếp thị (phong_ban.truong_phong_id của phòng tên "Tiếp thị"); chưa đặt ⇒ null. */
export const truongPhongTiepThiId = cache(async (): Promise<string | null> => {
  const { data } = await sb().from("phong_ban").select("truong_phong_id").eq("ten", "Tiếp thị").eq("hoat_dong", true).maybeSingle();
  return (data?.truong_phong_id as string | null) ?? null;
});
export const phongTiepThiId = cache(async (): Promise<string | null> => {
  const { data } = await sb().from("phong_ban").select("id").eq("ten", "Tiếp thị").eq("hoat_dong", true).maybeSingle();
  return (data?.id as string | null) ?? null;
});

/** Người thao tác cho luật Quản trị: cờ quản trị = tích "mkt.quan_tri" hoặc là trưởng phòng Tiếp thị. */
export async function nguoiThaoTac(nd: Pick<NguoiDung, "nhanVienId" | "vaiTro" | "quyen">): Promise<NguoiThaoTac> {
  const tp = await truongPhongTiepThiId();
  return { nhanVienId: nd.nhanVienId, vaiTro: nd.vaiTro, quanTri: coQuyen(nd, "mkt.quan_tri") || (!!tp && tp === nd.nhanVienId), duyet: coQuyen(nd, "mkt.duyet"), sua: coQuyen(nd, "mkt.sua"), taiLen: coQuyen(nd, "mkt.tai_tai_nguyen") };
}
/** Quyền xem tiền outsource: Chủ, quản trị phòng, hoặc người có "baocao.tien". */
export const xemTienMkt = (nd: Pick<NguoiDung, "vaiTro" | "quyen">, ng: NguoiThaoTac) => nd.vaiTro === "chu" || ng.quanTri || coQuyen(nd, "baocao.tien");

export const COT_VIEC = "id, ma, tieu_de, brief, loai, kenh, dich_vu, chi_nhanh_id, chien_dich_id, hang_muc_id, ke_hoach_dong_id, viec_cha_id, noi_dung_id, doi_tac_id, nguoi_tao_id, nguoi_lam_id, nguoi_duyet_id, uu_tien, bat_dau, han, han_goc, gio_du_kien, do_phuc_tap, so_luong, don_vi, bat_buoc, cap_nghiem_thu, trang_thai, nop_luc, duyet_luc, hoan_thanh_luc, luu_tru, tao_luc";
export type Viec = ViecGon & {
  ma: string; tieu_de: string; loai: string; kenh: string | null; dich_vu: string | null; chi_nhanh_id: string | null; chien_dich_id: string | null; hang_muc_id: string | null;
  ke_hoach_dong_id: string | null; noi_dung_id: string | null; doi_tac_id: string | null; uu_tien: string; han_goc: string | null; don_vi: string | null; bat_buoc: boolean; luu_tru: boolean; tao_luc: string;
};
const so = (x: unknown) => (x == null ? null : Number(x));
const chuanViec = (d: Record<string, unknown>): Viec => ({ ...(d as Viec), so_luong: so(d.so_luong), gio_du_kien: so(d.gio_du_kien) });

export type LocViec = { nguoi?: string; chienDich?: string; loai?: string; chiNhanh?: string; nguon?: "noi_bo" | "outsource"; ids?: string[] };
/** Việc MKT người này xem được (cả phòng nếu xemCaPhong, không thì việc mình làm / tạo / duyệt). Tối đa 5000 việc chưa lưu trữ. */
export async function layViec(ng: NguoiThaoTac, loc: LocViec = {}): Promise<{ coBang: boolean; ds: Viec[] }> {
  const ra: Viec[] = [];
  for (let tu = 0; tu < 5000; tu += 1000) {
    let q = sb().from("mkt_viec").select(COT_VIEC).eq("luu_tru", false).order("han", { ascending: true, nullsFirst: false }).range(tu, tu + 999);
    if (!xemCaPhong(ng)) q = q.or(`nguoi_lam_id.eq.${ng.nhanVienId},nguoi_tao_id.eq.${ng.nhanVienId},nguoi_duyet_id.eq.${ng.nhanVienId}`);
    if (loc.nguoi) q = q.eq("nguoi_lam_id", loc.nguoi);
    if (loc.chienDich) q = q.eq("chien_dich_id", loc.chienDich);
    if (loc.loai) q = q.eq("loai", loc.loai);
    if (loc.chiNhanh) q = q.or(`chi_nhanh_id.eq.${loc.chiNhanh},chi_nhanh_id.is.null`); // việc không gắn cơ sở = dùng chung mọi cơ sở
    if (loc.nguon === "outsource") q = q.not("doi_tac_id", "is", null);
    if (loc.nguon === "noi_bo") q = q.is("doi_tac_id", null);
    if (loc.ids) q = q.in("id", loc.ids.length ? loc.ids : ["00000000-0000-0000-0000-000000000000"]);
    const { data, error } = await q;
    if (thieuBang(error)) return { coBang: false, ds: [] };
    if (error) throw new Error("Không đọc được việc Marketing. Tải lại trang sau ít phút.");
    ra.push(...((data ?? []) as unknown as Record<string, unknown>[]).map(chuanViec));
    if ((data ?? []).length < 1000) break;
  }
  return { coBang: true, ds: ra };
}
/** Việc thuộc kỳ [tu, den]: hạn trong kỳ; không hạn thì tạo trong kỳ; hoặc còn mở mà hạn trước kỳ (tồn đọng mang sang). */
export const trongKy = (v: Viec, tu: string, den: string) => {
  const han = v.han?.slice(0, 10);
  if (han) return (han >= tu && han <= den) || (han < tu && !["hoan_thanh", "huy"].includes(v.trang_thai));
  const tao = new Date(Date.parse(v.tao_luc) + 7 * 3_600_000).toISOString().slice(0, 10);
  return tao >= tu && tao <= den;
};

export type DongSoLuc = DongSo & { tao_luc: string };
const COT_SO = "id, viec_id, viec_goc_id, nguoi_id, thang, lan, loai, dao_cua_id, so_luong, do_phuc_tap, dung_han, chat_luong, tao_luc";
/** Sổ KPI theo việc hoặc theo khoảng tháng. */
export async function laySo(o: { viecIds?: string[]; tuThang?: string; denThang?: string }): Promise<{ coBang: boolean; so: DongSoLuc[] }> {
  const ra: DongSoLuc[] = [];
  const nhom = o.viecIds ? Array.from({ length: Math.ceil(o.viecIds.length / 100) }, (_, i) => o.viecIds!.slice(i * 100, i * 100 + 100)) : [null];
  for (const ids of nhom) {
    for (let tu = 0; tu < 50_000; tu += 1000) {
      let q = sb().from("mkt_kpi_so").select(COT_SO).order("id").range(tu, tu + 999);
      if (ids) q = q.in("viec_id", ids);
      if (o.tuThang) q = q.gte("thang", o.tuThang);
      if (o.denThang) q = q.lte("thang", o.denThang);
      const { data, error } = await q;
      if (thieuBang(error)) return { coBang: false, so: [] };
      if (error) throw new Error("Không đọc được sổ KPI. Tải lại trang sau ít phút.");
      ra.push(...((data ?? []) as unknown as DongSoLuc[]).map((d) => ({ ...d, so_luong: Number(d.so_luong), chat_luong: d.chat_luong == null ? null : Number(d.chat_luong) })));
      if ((data ?? []).length < 1000) break;
    }
  }
  return { coBang: true, so: ra };
}
export async function layChan(ids: string[]): Promise<Map<string, SuKienChan>> {
  const ra: SuKienChan[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await sb().from("mkt_viec_chan").select("viec_id, bat, ly_do, luc").in("viec_id", ids.slice(i, i + 100)).order("luc").limit(5000);
    if (error) break;
    ra.push(...((data ?? []) as SuKienChan[]));
  }
  return dangBiChan(ra);
}
/** Sự kiện khoá / mở khoá sổ KPI. Bảng chưa có ⇒ rỗng. Lỗi khác ⇒ ném lỗi (không coi như đang mở). */
export async function layKhoa(thang?: string[]): Promise<SuKienKhoa[]> {
  let q = sb().from("mkt_kpi_khoa_thang").select("id, thang, khoa, nguoi_id, luc").order("luc").order("id").limit(5000);
  if (thang?.length) q = q.in("thang", thang);
  const { data, error } = await q;
  if (thieuBang(error)) return [];
  if (error) throw new Error("Không đọc được trạng thái khoá sổ KPI. Tải lại trang sau ít phút.");
  return (data ?? []) as SuKienKhoa[];
}
export type KpiThangDong = ChiTieuThang & { id: string; nguoi_id: string; thang: string; ghi_chu: string | null };
export async function layKpiThang(thang: string): Promise<{ coBang: boolean; ds: KpiThangDong[] }> {
  const { data, error } = await sb().from("mkt_kpi_thang").select("id, nguoi_id, thang, san_luong, trong_so_s, trong_so_m, trong_so_l, trong_so_xl, ty_le_dung_han, chat_luong, gio_kha_dung, ghi_chu").eq("thang", thang).limit(500);
  if (thieuBang(error)) return { coBang: false, ds: [] };
  if (error) throw new Error("Không đọc được KPI tháng.");
  const n = (x: unknown) => (x == null ? null : Number(x));
  return { coBang: true, ds: (data ?? []).map((d) => ({ ...d, san_luong: n(d.san_luong), trong_so_s: n(d.trong_so_s), trong_so_m: n(d.trong_so_m), trong_so_l: n(d.trong_so_l), trong_so_xl: n(d.trong_so_xl), ty_le_dung_han: n(d.ty_le_dung_han), chat_luong: n(d.chat_luong), gio_kha_dung: n(d.gio_kha_dung) })) };
}
/** Mốc bàn giao cuối để tính đúng hạn: phiên bản bàn giao mới nhất hoặc lúc gửi duyệt (cái nào sau hơn). */
export async function mocBanGiaoCuoi(viecId: string, nopLuc: string | null): Promise<string | null> {
  const { data } = await sb().from("mkt_ban_giao").select("luc").eq("viec_id", viecId).order("luc", { ascending: false }).limit(1).maybeSingle();
  const ds = [data?.luc as string | undefined, nopLuc ?? undefined].filter((x): x is string => !!x);
  return ds.length ? ds.reduce((x, y) => (Date.parse(y) > Date.parse(x) ? y : x)) : null;
}
/** Nhân sự Marketing đang làm: vai Marketing hoặc thuộc phòng Tiếp thị. */
export const nhanSuMkt = cache(async (): Promise<{ id: string; ho_ten: string }[]> => {
  const pb = await phongTiepThiId();
  let q = sb().from("nhan_vien").select("id, ho_ten").eq("hoat_dong", true).order("ho_ten").limit(300);
  q = pb ? q.or(`vai_tro.eq.marketing,phong_ban_id.eq.${pb}`) : q.eq("vai_tro", "marketing");
  const { data } = await q;
  return (data ?? []) as { id: string; ho_ten: string }[];
});
/** Tên người theo id (kể cả đã nghỉ, để không mất tên trên việc cũ). */
export async function tenNguoi(ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const duy = [...new Set(ids.filter((x): x is string => !!x))], m = new Map<string, string>();
  for (let i = 0; i < duy.length; i += 150) {
    const { data } = await sb().from("nhan_vien").select("id, ho_ten").in("id", duy.slice(i, i + 150));
    for (const n of data ?? []) m.set(n.id, n.ho_ten);
  }
  return m;
}
/** Số kế tiếp cho mã (dùng bộ đếm so_tiep_theo có sẵn). */
export const maKe = async (khoa: string, tien: string, n = 5) => `${tien}${String(Number((await sb().rpc("so_tiep_theo", { p_khoa: khoa })).data ?? 0)).padStart(n, "0")}`;
/** Thời điểm hiện tại cho trang máy chủ (gọi qua hàm để trang không gọi Date.now trực tiếp lúc dựng). */
export const bayGio = () => Date.now();
/** Chiến dịch đã có cột mới của 0486 (insight, đối tượng, thông điệp, key visual, KPI)? Chưa có ⇒ biểu mẫu / lưu chiến dịch giữ như cũ. */
export async function coCotChienDichMoi(): Promise<boolean> {
  const { error } = await sb().from("chien_dich").select("insight").limit(1);
  return !error;
}
/** Ngưỡng bắt buộc Sếp duyệt (cau_hinh "mkt.nguong_chu_duyet"). Chưa có dòng / lỗi đọc ⇒ mặc định 0 đ (mọi khoản có tiền Chủ duyệt). */
export async function layNguongChuDuyet(): Promise<{ nguong: number; macDinh: boolean; ghiChu: string | null }> {
  const { data } = await sb().from("cau_hinh").select("gia_tri, ghi_chu").eq("khoa", KHOA_NGUONG_CHU_DUYET).maybeSingle();
  return { nguong: docNguong(data?.gia_tri), macDinh: !data, ghiChu: data?.ghi_chu ?? null };
}

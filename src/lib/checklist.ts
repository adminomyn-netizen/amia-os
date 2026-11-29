import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { layDuLieuNgay } from "@/lib/goi-data";
import { doTuDong, laVaiJd, tinhChecklist, vaiChecklistCua, vaiJdCuaNv, type DoTuDong, type KetQuaMuc, type MucChecklist, type TanSuat, type TomTatChecklist, type VaiJd } from "@/lib/jd-checklist-tinh";

/**
 * Dữ liệu checklist công việc ngày (máy chủ). Mẫu theo (chi nhánh, vai) nhớ đệm 60 giây (tag "checklist-mau": mọi thao tác sửa mẫu xoá tag này); phần theo NGÀY × NGƯỜI luôn đọc tươi.
 * Vai của nhân viên suy từ hồ sơ (nhom_hh, vai_tro, chức danh) bằng vaiJdCuaNv, không có thì không có checklist. Chỉ ĐỌC từ phần mềm, không gửi tin ra ngoài.
 */
const bo = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");

export type MauDong = MucChecklist & { vai: string; nguon: string | null; tuDoSoLieu: boolean };
export const docMauChecklist = unstable_cache(async (cnId: string): Promise<MauDong[]> => {
  const { data, error } = await sb().from("checklist_mau").select("id, vai, thu_tu, gio, han_gio, noi_dung, bat_buoc, tan_suat, tu_do_so_lieu, do_bang, nguon").eq("chi_nhanh_id", cnId).eq("hoat_dong", true).order("thu_tu").limit(2000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((x) => ({ id: x.id, vai: x.vai, thuTu: x.thu_tu, gio: x.gio, hanGio: x.han_gio, noiDung: x.noi_dung, batBuoc: x.bat_buoc, tanSuat: x.tan_suat as TanSuat, doBang: x.do_bang, nguon: x.nguon, tuDoSoLieu: x.tu_do_so_lieu }));
}, ["checklist-mau-v1"], { revalidate: 60, tags: ["checklist-mau"] });

export type NguoiCl = { id: string; ten: string; chucDanh: string; vai: VaiJd; vaiCl: VaiJd; pbId: string | null; pb: string; cnId: string | null };

type HoSoNv = { id: string; ho_ten: string; vai_tro: string; nhom_hh: string | null; chuc_danh: string | null; phong_ban_id: string | null; chi_nhanh_id: string | null };
const CHON = "id, ho_ten, vai_tro, nhom_hh, chuc_danh, phong_ban_id, chi_nhanh_id";
async function dungNguoi(ds: HoSoNv[], kemPhong = true): Promise<NguoiCl[]> {
  const { data: pbs } = kemPhong ? await sb().from("phong_ban").select("id, ten") : { data: [] as { id: string; ten: string }[] };
  const pb = new Map((pbs ?? []).map((p) => [p.id, p.ten]));
  const ra: NguoiCl[] = [];
  for (const x of ds) {
    const vai = vaiJdCuaNv({ nhomHh: x.nhom_hh, vaiTro: x.vai_tro, chucDanh: x.chuc_danh }), vaiCl = vaiChecklistCua(vai);
    if (!vai || !vaiCl) continue;
    ra.push({ id: x.id, ten: bo(x.ho_ten), chucDanh: x.chuc_danh ?? "", vai, vaiCl, pbId: x.phong_ban_id, pb: x.phong_ban_id ? pb.get(x.phong_ban_id) ?? "Chưa xếp phòng" : "Chưa xếp phòng", cnId: x.chi_nhanh_id });
  }
  return ra;
}
/** Một người (theo id) kèm vai; null nếu không có vai nào trong phạm vi kinh doanh. Đọc tươi từ hồ sơ. */
export async function layNguoiCl(id: string, kemPhong = true): Promise<NguoiCl | null> {
  const { data } = await sb().from("nhan_vien").select(CHON).eq("id", id).eq("hoat_dong", true).maybeSingle();
  return data ? (await dungNguoi([data as HoSoNv], kemPhong))[0] ?? null : null;
}
/** Mọi người đang hoạt động của một chi nhánh có vai trong phạm vi kinh doanh (CHƯA lọc theo quyền xem: trang phải lọc bằng duocXemChecklistNguoi). */
export async function layNguoiClChiNhanh(cnId: string): Promise<NguoiCl[]> {
  const { data } = await sb().from("nhan_vien").select(CHON).eq("chi_nhanh_id", cnId).eq("hoat_dong", true).limit(2000);
  return dungNguoi((data ?? []) as HoSoNv[]);
}

export type ChecklistNguoi = { nguoi: NguoiCl; muc: (MauDong & KetQuaMuc)[]; tomTat: TomTatChecklist };
/** Checklist của nhiều người trong một ngày (một lượt truy vấn cho cả nhóm). `phutHienTai` null = không xét quá giờ (ngày đã qua). */
export async function layChecklistNhieuNguoi(cnId: string, ngay: string, nguoi: NguoiCl[], phutHienTai: number | null): Promise<Map<string, ChecklistNguoi>> {
  const ra = new Map<string, ChecklistNguoi>();
  if (!nguoi.length) return ra;
  const ids = nguoi.map((x) => x.id);
  const [mau, dl, tk] = await Promise.all([
    docMauChecklist(cnId),
    layDuLieuNgay(cnId, ngay, ids),
    sb().from("checklist_tick").select("nhan_vien_id, muc_id, luc_tick").eq("ngay", ngay).in("nhan_vien_id", ids),
  ]);
  if (tk.error) throw new Error(tk.error.message);
  const tick = new Map<string, Map<string, string>>();
  for (const t of tk.data ?? []) { const m = tick.get(t.nhan_vien_id) ?? new Map<string, string>(); m.set(t.muc_id, t.luc_tick); tick.set(t.nhan_vien_id, m); }
  for (const x of nguoi) {
    const muc = mau.filter((m) => m.vai === x.vaiCl);
    const tuDo = new Map<string, DoTuDong>();
    for (const m of muc) { const d = doTuDong(m.doBang, { id: x.id, vai: x.vai }, dl); if (d) tuDo.set(m.id, d); }
    const kq = tinhChecklist(muc, { ngay, phutHienTai, tick: tick.get(x.id) ?? new Map(), tuDo });
    const theoId = new Map(kq.muc.map((k) => [k.id, k]));
    ra.set(x.id, { nguoi: x, muc: [...muc].sort((a, b) => a.thuTu - b.thuTu).map((m) => ({ ...m, ...theoId.get(m.id)! })), tomTat: kq.tomTat });
  }
  return ra;
}

export type JdDong = { id: string; chiNhanhId: string; ma: string; chucDanh: string; mucDich: string | null; nhiemVu: string[]; quyenHan: string[]; kpi: string[]; baoCaoCho: string | null; nguon: string | null; trangThai: string; hoatDong: boolean; suaLuc: string; suaBoi: string | null };
const mangChu = (x: unknown): string[] => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
const CHON_JD = "id, chi_nhanh_id, ma, chuc_danh, muc_dich, nhiem_vu, quyen_han, kpi, bao_cao_cho, nguon, trang_thai, hoat_dong, sua_luc, sua_boi";
const doiJd = (x: { id: string; chi_nhanh_id: string; ma: string; chuc_danh: string; muc_dich: string | null; nhiem_vu: unknown; quyen_han: unknown; kpi: unknown; bao_cao_cho: string | null; nguon: string | null; trang_thai: string; hoat_dong: boolean; sua_luc: string; sua_boi: string | null }): JdDong =>
  ({ id: x.id, chiNhanhId: x.chi_nhanh_id, ma: x.ma, chucDanh: x.chuc_danh, mucDich: x.muc_dich, nhiemVu: mangChu(x.nhiem_vu), quyenHan: mangChu(x.quyen_han), kpi: mangChu(x.kpi), baoCaoCho: x.bao_cao_cho, nguon: x.nguon, trangThai: x.trang_thai, hoatDong: x.hoat_dong, suaLuc: x.sua_luc, suaBoi: x.sua_boi });
/** JD của MỘT vai ở một chi nhánh (đang hoạt động, không phải bản chỉ đối chiếu). */
export async function layJdCuaVai(cnId: string, vai: VaiJd): Promise<JdDong | null> {
  const { data } = await sb().from("mo_ta_cong_viec").select(CHON_JD).eq("chi_nhanh_id", cnId).eq("ma", vai).eq("hoat_dong", true).neq("trang_thai", "chi_doi_chieu").maybeSingle();
  return data ? doiJd(data) : null;
}
/** Mọi JD của chi nhánh (trang quản lý, kể cả bản chỉ đối chiếu và bản đã tắt). */
export async function layJdChiNhanh(cnId: string): Promise<JdDong[]> {
  const { data } = await sb().from("mo_ta_cong_viec").select(CHON_JD).eq("chi_nhanh_id", cnId).limit(100);
  return (data ?? []).filter((x) => laVaiJd(x.ma)).map(doiJd);
}

/** Chi nhánh đang xem: người làm ở MỘT chi nhánh thì luôn chi nhánh đó (bỏ qua tham số); Chủ/Kỹ thuật (mọi chi nhánh) chọn bằng ?cn=, mặc định chi nhánh đầu tiên đã có bộ checklist. `ds` = các chi nhánh để chọn. */
export async function chonChiNhanhCl(nd: { chiNhanhId: string | null }, param?: string): Promise<{ cn: string | null; ds: { id: string; ten: string }[] }> {
  const hoatDong = await chiNhanhHoatDong();
  if (nd.chiNhanhId) return { cn: nd.chiNhanhId, ds: hoatDong.filter((c) => c.id === nd.chiNhanhId).map((c) => ({ id: c.id, ten: c.ten })) };
  const { data } = await sb().from("checklist_mau").select("chi_nhanh_id").limit(5000);
  const co = new Set((data ?? []).map((x) => x.chi_nhanh_id));
  const ds = hoatDong.filter((c) => co.has(c.id)).map((c) => ({ id: c.id, ten: c.ten }));
  return { cn: ds.find((c) => c.id === param)?.id ?? ds[0]?.id ?? hoatDong[0]?.id ?? null, ds };
}

/** Tóm tắt checklist HÔM NAY của chính người này cho dải đầu trang (tính riêng từng người, KHÔNG nằm trong bản nhớ đệm 60 giây của chi nhánh). Không có vai/checklist/mục bắt buộc thì null. */
export type ChipChecklist = { pct: number | null; batBuoc: number; xong: number; mau: TomTatChecklist["mau"]; treVang: number; treDo: number; href: string };
export async function layChipChecklist(nvId: string, cnLamViec: string | null, ngay: string, phutHienTai: number): Promise<ChipChecklist | null> {
  const nguoi = await layNguoiCl(nvId, false);
  const cn = cnLamViec ?? nguoi?.cnId ?? null;
  if (!nguoi || !cn) return null;
  const cl = (await layChecklistNhieuNguoi(cn, ngay, [nguoi], phutHienTai)).get(nvId);
  if (!cl || cl.tomTat.batBuoc === 0) return null;
  const t = cl.tomTat;
  return { pct: t.pct, batBuoc: t.batBuoc, xong: t.batBuocXong, mau: t.mau, treVang: t.treVang, treDo: t.treDo, href: "/noi-lam-viec/checklist" };
}

import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { GIO_DONG_MAC_DINH, GIO_MO_MAC_DINH, tinhChiTieu, tinhTrongSoGio, type KetQuaChiTieu, type MucTieuThang, type TrongSoGio } from "@/lib/kpi-chi-tieu-tinh";

/**
 * Dữ liệu cho màn kiểm soát chỉ tiêu Năm / Quý / Tháng / Ngày / Giờ, dải "Số liệu hôm nay" và trang "Số liệu của tôi".
 * Gom truy vấn theo kỳ, không gọi từng người: doanh số 12 tháng tới HÔM QUA một lần (nhớ đệm, tag "kpi-muc-tieu" như KPI tháng),
 * thực thu HÔM NAY theo giờ một lần (tươi, không nhớ đệm), tỉ trọng giờ 3 tháng gần nhất một lần (nhớ đệm 1 giờ).
 * Phần tính ghép nằm ở kpi-chi-tieu-tinh.ts (có test).
 */
const n = (x: unknown) => Number(x ?? 0) || 0;

/** Giờ:phút hiện tại theo giờ Việt Nam. */
export function gioPhutVN(d = new Date()) {
  const [h, m] = d.toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hour12: false }).split(":");
  return { gio: Number(h) % 24, phut: Number(m) || 0 };
}

export const dsDenHomQuaNho = unstable_cache(async (nam: number, cn: string, den: string): Promise<Record<number, Record<string, number>>> => {
  const { data, error } = await sb().rpc("kpi_ds_nguoi_thang", { p_nam: nam, p_cn: cn, p_den: den });
  if (error) throw new Error(error.message);
  const ra: Record<number, Record<string, number>> = {};
  for (const r of data ?? []) (ra[r.thang] ??= {})[r.nhan_vien_id ?? "cn"] = Math.round(n(r.doanh_so));
  return ra;
}, ["kpi-nam-v1"], { revalidate: 600, tags: ["kpi-muc-tieu"] });

const trongSoNho = unstable_cache(async (cn: string, tu: string, den: string, gioMo: number, gioDong: number): Promise<TrongSoGio> => {
  const { data, error } = await sb().rpc("kpi_ty_trong_gio", { p_cn: cn, p_tu: tu, p_den: den });
  if (error) throw new Error(error.message);
  return tinhTrongSoGio((data ?? []).map((r) => ({ gio: r.gio, tien: n(r.tien), so_hd: r.so_hd })), gioMo, gioDong);
}, ["kpi-gio-v1"], { revalidate: 3600, tags: ["kpi-muc-tieu"] });

const gioLam = (s: unknown, mac: number) => { const m = /^(\d{1,2}):/.exec(String(s ?? "")); return m ? Number(m[1]) : mac; };

export type DuLieuChiTieu = {
  cn: string; hom: string; gioVN: number; phutVN: number; nam: number; thang: number;
  kq: KetQuaChiTieu; trongSo: TrongSoGio;
  mtThang: Record<number, MucTieuThang>; mtNam: MucTieuThang;
  tenNguoi: Record<string, string>;
  /** Id người có chỉ tiêu tháng này > 0 (đối tượng bắt buộc xem số liệu mỗi ngày). */
  coChiTieuThang: string[];
};

/** Toàn bộ chỉ tiêu của một chi nhánh tại thời điểm hiện tại (giờ Việt Nam). */
export async function layChiTieu(cnId: string): Promise<DuLieuChiTieu> {
  const db = sb();
  const hom = homNayHCM(), { gio, phut } = gioPhutVN();
  const nam = Number(hom.slice(0, 4)), thang = Number(hom.slice(5, 7));
  const homQua = congNgay(hom, -1);
  const [mtKq, mtNamKq, nvKq, pbKq, chKq, dsThang, thuGio] = await Promise.all([
    db.from("muc_tieu_doanh_so").select("thang, nhan_vien_id, muc_tieu, so_ngay_lam").eq("chi_nhanh_id", cnId).eq("nam", nam),
    db.from("muc_tieu_nam").select("nhan_vien_id, muc_tieu").eq("chi_nhanh_id", cnId).eq("nam", nam),
    db.from("nhan_vien").select("id, ho_ten, phong_ban_id, hoat_dong, chi_nhanh_id").eq("chi_nhanh_id", cnId),
    db.from("phong_ban").select("id, ten, thu_tu").order("thu_tu"),
    db.from("cua_hang").select("gio_lam_viec").eq("id", 1).maybeSingle(),
    dsDenHomQuaNho(nam, cnId, homQua),
    db.rpc("kpi_thu_theo_gio", { p_ngay: hom, p_cn: cnId }),
  ]);
  for (const k of [mtKq, mtNamKq, nvKq, pbKq]) if (k.error) throw new Error(k.error.message);
  if (thuGio.error) throw new Error(thuGio.error.message);
  const gl = (chKq.data?.gio_lam_viec ?? {}) as { mo?: string; dong?: string };
  const trongSo = await trongSoNho(cnId, congNgay(hom, -91), homQua, gioLam(gl.mo, GIO_MO_MAC_DINH), gioLam(gl.dong, GIO_DONG_MAC_DINH));

  const mtThang: Record<number, MucTieuThang> = {};
  let soNgayLam: number | null = null;
  for (const x of mtKq.data ?? []) {
    const m = (mtThang[x.thang] ??= { cn: null, nv: {} });
    if (x.nhan_vien_id) m.nv[x.nhan_vien_id] = n(x.muc_tieu); else { m.cn = n(x.muc_tieu); if (x.thang === thang) soNgayLam = x.so_ngay_lam; }
  }
  const mtNam: MucTieuThang = { cn: null, nv: {} };
  for (const x of mtNamKq.data ?? []) { if (x.nhan_vien_id) mtNam.nv[x.nhan_vien_id] = n(x.muc_tieu); else mtNam.cn = n(x.muc_tieu); }

  // Danh sách người: có chỉ tiêu (tháng/năm) hoặc có doanh số trong năm / hôm nay.
  const coSo = new Set<string>();
  for (const m of Object.values(mtThang)) for (const [id, v] of Object.entries(m.nv)) if (v > 0) coSo.add(id);
  for (const [id, v] of Object.entries(mtNam.nv)) if (v > 0) coSo.add(id);
  for (const m of Object.values(dsThang)) for (const [id, v] of Object.entries(m)) if (id !== "cn" && v !== 0) coSo.add(id);
  for (const x of thuGio.data ?? []) if (x.nhan_vien_id) coSo.add(x.nhan_vien_id);
  const ten = new Map((nvKq.data ?? []).map((x) => [x.id, x]));
  const la = [...coSo].filter((id) => !ten.has(id));
  const ngoai = la.length ? (await db.from("nhan_vien").select("id, ho_ten, phong_ban_id, hoat_dong, chi_nhanh_id").in("id", la)).data ?? [] : [];
  for (const x of ngoai) ten.set(x.id, x);
  const pb = new Map((pbKq.data ?? []).map((p) => [p.id, p.ten])), thuTuPb = new Map((pbKq.data ?? []).map((p, i) => [p.id, i]));
  const bo = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
  const nguoi = [...coSo].filter((id) => ten.has(id)).map((id) => { const x = ten.get(id)!; return { id, ten: bo(x.ho_ten), pbId: x.phong_ban_id, pb: x.phong_ban_id ? pb.get(x.phong_ban_id) ?? "Chưa xếp phòng" : "Chưa xếp phòng", o: x.phong_ban_id ? thuTuPb.get(x.phong_ban_id) ?? 98 : 99 }; })
    .sort((a, b) => a.o - b.o || a.ten.localeCompare(b.ten, "vi")).map((x) => ({ id: x.id, ten: x.ten, pbId: x.pbId, pb: x.pb }));

  const kq = tinhChiTieu({
    hom, gioVN: gio, phutVN: phut, soNgayLam, mtThang, mtNam, dsDenHomQua: dsThang,
    thuHomNay: (thuGio.data ?? []).map((x) => ({ gio: x.gio, nv: x.nhan_vien_id, tien: Math.round(n(x.so_tien)) })), trongSo: trongSo.trongSo, nguoi,
  });
  const coChiTieuThang = Object.entries(mtThang[thang]?.nv ?? {}).filter(([, v]) => v > 0).map(([id]) => id);
  return { cn: cnId, hom, gioVN: gio, phutVN: phut, nam, thang, kq, trongSo, mtThang, mtNam, tenNguoi: Object.fromEntries(nguoi.map((x) => [x.id, x.ten])), coChiTieuThang };
}

/** Người có chỉ tiêu tháng này > 0: chi nhánh của dòng chỉ tiêu. null = không thuộc đối tượng (chưa đặt chỉ tiêu). Truy vấn rẻ, dùng cho dải ở mọi trang. */
export async function chiNhanhCoChiTieu(nvId: string, hom: string): Promise<string | null> {
  const { data } = await sb().from("muc_tieu_doanh_so").select("chi_nhanh_id").eq("nhan_vien_id", nvId).eq("nam", Number(hom.slice(0, 4))).eq("thang", Number(hom.slice(5, 7))).gt("muc_tieu", 0).limit(1);
  return data?.[0]?.chi_nhanh_id ?? null;
}

/** Bản nhớ đệm 60 giây của layChiTieu theo (chi nhánh, ngày), tag "kpi-muc-tieu" (mọi thao tác lưu chỉ tiêu xoá tag này). Dùng cho dải đầu trang, khối KPI lớn, timeline và cây giao chỉ tiêu: nhớ đệm nóng thì không tốn truy vấn nào. */
export const layChiTieuNho = unstable_cache(async (cn: string, hom: string): Promise<DuLieuChiTieu> => { void hom; return layChiTieu(cn); }, ["kpi-dai-v1"], { revalidate: 60, tags: ["kpi-muc-tieu"] });

import { sb } from "@/lib/db";
import { congNgay, ngayCuaIso } from "@/lib/dinh-dang";
import { MA_GOI, laMaGoi, type DuLieuNgay, type MaGoi } from "@/lib/jd-checklist-tinh";

/**
 * Số gọi / liên lạc data lấy từ PHẦN MỀM (không bịa nguồn) + số nhập tay (bảng goi_nhap_tay, cộng thêm, ghi rõ "nhập tay").
 *  - Liên lạc: mỗi KHÁCH (Chăm sóc khách: cham_soc_cuoc_goi) hoặc LEAD (Hộp Lead: lead_lien_he kênh gọi/Zalo/SMS) khác nhau trong ngày, theo người ghi.
 *  - Chăm sóc sau dịch vụ: cham_soc_cuoc_goi loại sau_dieu_tri.
 *  - Lịch hẹn mới: lịch có giờ hẹn trong ngày do người đó tạo (không tính huỷ, không tính lịch lịch sử SalonHero), cùng cách đếm "Lượt đặt lịch" ở KPI từng nhân viên.
 *  - Phút đàm thoại: phần mềm chưa ghi nhận, CHỈ nhập tay.
 * Chỉ ĐỌC (và đọc bảng nhập tay), không gửi tin ra ngoài.
 */
const KENH_LIEN_LAC = ["goi", "zalo", "sms"];
const dau = (ngay: string) => `${ngay}T00:00:00+07:00`;
const het = (ngay: string) => `${congNgay(ngay, 1)}T00:00:00+07:00`;
const n = (x: unknown) => Number(x ?? 0) || 0;

/** Đọc hết một truy vấn có thể quá 1.000 dòng. */
async function docTrang<T>(lay: (tu: number, den: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const ra: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await lay(i, i + 999);
    if (error) throw new Error(error.message);
    ra.push(...(data ?? []));
    if (!data || data.length < 1000) return ra;
  }
}

/** Tổng cả khoảng ngày [tu, den] theo người: mỗi (người, ngày) đếm khách/lead khác nhau, rồi cộng các ngày; cộng thêm số nhập tay. Dùng cho KPI tháng (chia cho số ngày làm đã qua ở nơi gọi). */
export async function layGoiKhoang(cnId: string, nvIds: string[], tu: string, den: string): Promise<Map<string, Record<MaGoi, number>>> {
  const ra = new Map<string, Record<MaGoi, number>>();
  if (!nvIds.length || den < tu) return ra;
  const db = sb();
  const lay = (nv: string) => { let x = ra.get(nv); if (!x) { x = { goi_cuoc: 0, goi_lich: 0, goi_cskh: 0, goi_phut: 0 }; ra.set(nv, x); } return x; };
  const [cs, ll, lich, tay] = await Promise.all([
    docTrang((a, b) => db.from("cham_soc_cuoc_goi").select("id, nguoi_id, khach_id, loai, tao_luc").in("nguoi_id", nvIds).gte("tao_luc", dau(tu)).lt("tao_luc", het(den)).order("id").range(a, b)),
    docTrang((a, b) => db.from("lead_lien_he").select("id, nguoi_id, lead_id, kenh, tao_luc").in("nguoi_id", nvIds).in("kenh", KENH_LIEN_LAC).gte("tao_luc", dau(tu)).lt("tao_luc", het(den)).order("id").range(a, b)),
    docTrang((a, b) => db.from("lich_hen").select("id, tao_boi, trang_thai").eq("chi_nhanh_id", cnId).eq("la_lich_su", false).in("tao_boi", nvIds).neq("trang_thai", "huy").gte("bat_dau", dau(tu)).lt("bat_dau", het(den)).order("id").range(a, b)),
    docTrang((a, b) => db.from("goi_nhap_tay").select("nhan_vien_id, ngay, chi_so, so_luong").in("nhan_vien_id", nvIds).gte("ngay", tu).lte("ngay", den).order("ngay").order("nhan_vien_id").order("chi_so").range(a, b)),
  ]);
  const cuoc = new Set<string>(), cskh = new Set<string>();
  for (const r of cs) {
    if (!r.nguoi_id) continue;
    const ng = ngayCuaIso(r.tao_luc), k = `${r.nguoi_id}|${ng}|k:${r.khach_id}`;
    if (!cuoc.has(k)) { cuoc.add(k); lay(r.nguoi_id).goi_cuoc++; }
    if (r.loai === "sau_dieu_tri") { if (!cskh.has(k)) { cskh.add(k); lay(r.nguoi_id).goi_cskh++; } }
  }
  for (const r of ll) {
    const k = `${r.nguoi_id}|${ngayCuaIso(r.tao_luc)}|l:${r.lead_id}`;
    if (!cuoc.has(k)) { cuoc.add(k); lay(r.nguoi_id).goi_cuoc++; }
  }
  for (const l of lich) if (l.tao_boi) lay(l.tao_boi).goi_lich++;
  for (const t of tay) if (laMaGoi(t.chi_so)) lay(t.nhan_vien_id)[t.chi_so] += n(t.so_luong);
  return ra;
}

/** Dữ liệu thô của MỘT ngày cho danh sách người (checklist ngày). Mỗi loại một truy vấn, lọc theo người. */
export async function layDuLieuNgay(cnId: string, ngay: string, nvIds: string[]): Promise<DuLieuNgay> {
  const db = sb();
  const [nam, thang] = [Number(ngay.slice(0, 4)), Number(ngay.slice(5, 7))];
  const trong = nvIds.length > 0;
  const [cs, ll, lich, bc, tay, cd] = await Promise.all([
    trong ? docTrang((a, b) => db.from("cham_soc_cuoc_goi").select("id, nguoi_id, khach_id, loai").in("nguoi_id", nvIds).gte("tao_luc", dau(ngay)).lt("tao_luc", het(ngay)).order("id").range(a, b)) : Promise.resolve([]),
    trong ? docTrang((a, b) => db.from("lead_lien_he").select("id, nguoi_id, lead_id").in("nguoi_id", nvIds).in("kenh", KENH_LIEN_LAC).gte("tao_luc", dau(ngay)).lt("tao_luc", het(ngay)).order("id").range(a, b)) : Promise.resolve([]),
    docTrang((a, b) => db.from("lich_hen").select("id, tao_boi, nhan_vien_id, trang_thai").eq("chi_nhanh_id", cnId).eq("la_lich_su", false).gte("bat_dau", dau(ngay)).lt("bat_dau", het(ngay)).order("id").range(a, b)),
    trong ? db.from("bao_cao_ngay").select("nhan_vien_id").eq("ngay", ngay).in("nhan_vien_id", nvIds) : Promise.resolve({ data: [], error: null }),
    trong ? db.from("goi_nhap_tay").select("nhan_vien_id, chi_so, so_luong").eq("ngay", ngay).in("nhan_vien_id", nvIds) : Promise.resolve({ data: [], error: null }),
    trong ? db.from("muc_tieu_chi_so_nv").select("nhan_vien_id, chi_so, gia_tri").eq("chi_nhanh_id", cnId).eq("nam", nam).eq("thang", thang).in("chi_so", [...MA_GOI]).in("nhan_vien_id", nvIds) : Promise.resolve({ data: [], error: null }),
  ]);
  for (const k of [bc, tay, cd]) if (k.error) throw new Error(k.error.message);
  return {
    lienLac: [
      ...cs.filter((r) => r.nguoi_id).map((r) => ({ nv: r.nguoi_id as string, khoa: `k:${r.khach_id}`, loai: r.loai })),
      ...ll.map((r) => ({ nv: r.nguoi_id, khoa: `l:${r.lead_id}` })),
    ],
    lich: lich.map((l) => ({ taoBoi: l.tao_boi, nvId: l.nhan_vien_id, trangThai: l.trang_thai })),
    baoCao: new Set((bc.data ?? []).map((x) => x.nhan_vien_id)),
    tay: new Map((tay.data ?? []).map((x) => [`${x.nhan_vien_id}|${x.chi_so}`, n(x.so_luong)])),
    canDat: new Map((cd.data ?? []).map((x) => [`${x.nhan_vien_id}|${x.chi_so}`, n(x.gia_tri)])),
  };
}

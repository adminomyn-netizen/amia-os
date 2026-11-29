import { sb } from "@/lib/db";
import { hanXacNhan, trangThaiXacNhan, type DaLuuXn, type TrangThaiXn } from "@/lib/kpi-xac-nhan-tinh";

/** Dấu xác nhận chỉ tiêu tháng của MỘT người (mọi chi nhánh): khoá `${chi_nhanh_id}`. Truy vấn nhỏ theo khoá chính. */
export async function layAckCuaToi(nvId: string, nam: number, thang: number): Promise<Record<string, NonNullable<DaLuuXn> & { ghiChu: string | null }>> {
  const { data } = await sb().from("kpi_xac_nhan_chi_tieu").select("chi_nhanh_id, muc_tieu, luc_xac_nhan, ghi_chu").eq("nhan_vien_id", nvId).eq("nam", nam).eq("thang", thang);
  return Object.fromEntries((data ?? []).map((x) => [x.chi_nhanh_id, { mucTieu: Number(x.muc_tieu), luc: x.luc_xac_nhan, ghiChu: x.ghi_chu }]));
}

export type XacNhanCuaToi = { cnId: string; nam: number; thang: number; mucTieu: number; trangThai: TrangThaiXn; luc: string | null; han: string };
/** Chỉ tiêu tháng của người này + trạng thái xác nhận. `chiTieu`: mỗi chi nhánh có chỉ tiêu cá nhân > 0 (lấy từ chỗ đã có, tránh truy vấn lại). */
export async function xacNhanCuaToi(nvId: string, nam: number, thang: number, chiTieu: { cnId: string; mucTieu: number }[]): Promise<XacNhanCuaToi[]> {
  const co = chiTieu.filter((x) => x.mucTieu > 0);
  if (!co.length) return [];
  const ack = await layAckCuaToi(nvId, nam, thang);
  return co.map((x) => { const a = ack[x.cnId] ?? null; return { cnId: x.cnId, nam, thang, mucTieu: x.mucTieu, trangThai: trangThaiXacNhan(x.mucTieu, a), luc: a?.luc ?? null, han: hanXacNhan(nam, thang) }; });
}

export type DongBangXn = { nvId: string; ten: string; cnId: string; pbId: string | null; pb: string; mucTieu: number; trangThai: TrangThaiXn; luc: string | null; ghiChu: string | null };
/** Bảng "ai đã / chưa xác nhận chỉ tiêu tháng" của MỌI người có chỉ tiêu (chưa lọc theo quyền xem: trang phải lọc bằng hienNguoi). Chỉ dùng ở máy chủ. */
export async function layBangXacNhan(nam: number, thang: number, cnId?: string): Promise<DongBangXn[]> {
  const db = sb();
  let q1 = db.from("muc_tieu_doanh_so").select("chi_nhanh_id, nhan_vien_id, muc_tieu").eq("nam", nam).eq("thang", thang).not("nhan_vien_id", "is", null).gt("muc_tieu", 0);
  let q2 = db.from("kpi_xac_nhan_chi_tieu").select("chi_nhanh_id, nhan_vien_id, muc_tieu, luc_xac_nhan, ghi_chu").eq("nam", nam).eq("thang", thang);
  if (cnId) { q1 = q1.eq("chi_nhanh_id", cnId); q2 = q2.eq("chi_nhanh_id", cnId); }
  const [{ data: mt }, { data: ack }, { data: pbs }] = await Promise.all([q1, q2, db.from("phong_ban").select("id, ten")]);
  const ids = [...new Set((mt ?? []).map((x) => x.nhan_vien_id as string))];
  const { data: nvs } = ids.length ? await db.from("nhan_vien").select("id, ho_ten, phong_ban_id").in("id", ids) : { data: [] as { id: string; ho_ten: string; phong_ban_id: string | null }[] };
  const nv = new Map((nvs ?? []).map((x) => [x.id, x])), pb = new Map((pbs ?? []).map((p) => [p.id, p.ten]));
  const dau = new Map((ack ?? []).map((x) => [`${x.chi_nhanh_id}|${x.nhan_vien_id}`, x]));
  const bo = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
  return (mt ?? []).map((x) => {
    const n = nv.get(x.nhan_vien_id as string), a = dau.get(`${x.chi_nhanh_id}|${x.nhan_vien_id}`) ?? null, muc = Number(x.muc_tieu);
    return { nvId: x.nhan_vien_id as string, ten: bo(n?.ho_ten ?? "?"), cnId: x.chi_nhanh_id, pbId: n?.phong_ban_id ?? null, pb: n?.phong_ban_id ? pb.get(n.phong_ban_id) ?? "Chưa xếp phòng" : "Chưa xếp phòng", mucTieu: muc,
      trangThai: trangThaiXacNhan(muc, a ? { mucTieu: Number(a.muc_tieu), luc: a.luc_xac_nhan } : null), luc: a?.luc_xac_nhan ?? null, ghiChu: a?.ghi_chu ?? null };
  }).sort((a, b) => a.pb.localeCompare(b.pb, "vi") || b.mucTieu - a.mucTieu);
}

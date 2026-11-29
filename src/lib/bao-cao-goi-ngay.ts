import { sb } from "@/lib/db";
import { congNgay, ngayCuaIso } from "@/lib/dinh-dang";
import { dongNgay, docHet, nguoiCua } from "@/lib/kpi-muc-tieu";
import { gomGoiNgay, type DongGoiNgay, type VaoGoiNgay } from "@/lib/bao-cao-goi-ngay-tinh";

const KENH_LIEN_LAC = ["goi", "zalo", "sms"];
const n = (x: unknown) => Number(x ?? 0) || 0;

/** Nạp số liệu MỘT ngày của một chi nhánh rồi gom theo người. Chỉ ĐỌC, không gửi tin ra ngoài. `nvIds` = người cần hiện dòng. */
export async function layBaoCaoGoiNgay(cnId: string, ngay: string, nvIds: string[]): Promise<DongGoiNgay[]> {
  const db = sb();
  const dau = `${ngay}T00:00:00+07:00`, het = `${congNgay(ngay, 1)}T00:00:00+07:00`;
  const [cs, ll, lichTao, lichDen, thuRows, tay, gc, tv] = await Promise.all([
    nvIds.length ? docHet((a, b) => db.from("cham_soc_cuoc_goi").select("id, nguoi_id, khach_id, trang_thai, tao_luc").in("nguoi_id", nvIds).gte("tao_luc", dau).lt("tao_luc", het).order("tao_luc").order("id").range(a, b)) : Promise.resolve([]),
    nvIds.length ? docHet((a, b) => db.from("lead_lien_he").select("id, nguoi_id, lead_id, kenh, tao_luc").in("nguoi_id", nvIds).in("kenh", KENH_LIEN_LAC).gte("tao_luc", dau).lt("tao_luc", het).order("id").range(a, b)) : Promise.resolve([]),
    docHet((a, b) => db.from("lich_hen").select("id, tao_boi, khach_id").eq("chi_nhanh_id", cnId).eq("la_lich_su", false).neq("trang_thai", "huy").not("tao_boi", "is", null).gte("tao_luc", dau).lt("tao_luc", het).order("id").range(a, b)),
    docHet((a, b) => db.from("lich_hen").select("id, tao_boi, khach_id").eq("chi_nhanh_id", cnId).eq("la_lich_su", false).eq("trang_thai", "hoan_thanh").not("tao_boi", "is", null).gte("bat_dau", dau).lt("bat_dau", het).order("id").range(a, b)),
    dongNgay(ngay, cnId),
    nvIds.length ? db.from("goi_nhap_tay").select("nhan_vien_id, so_luong").eq("ngay", ngay).eq("chi_so", "goi_cuoc").in("nhan_vien_id", nvIds) : Promise.resolve({ data: [], error: null }),
    nvIds.length ? docHet((a, b) => db.from("khach_ghi_chu").select("id, khach_id, tao_boi, nhap_dot").in("tao_boi", nvIds).gte("tao_luc", dau).lt("tao_luc", het).order("id").range(a, b)) : Promise.resolve([]),
    docHet((a, b) => db.from("phieu_tu_van").select("id, khach_id, nguoi_ghi_id, tu_van_vien_id").eq("chi_nhanh_id", cnId).eq("ngay_tu_van", ngay).order("id").range(a, b)),
  ]);
  if (tay.error) throw new Error(tay.error.message);
  const thu: VaoGoiNgay["thu"] = [];
  for (const r of thuRows) for (const p of nguoiCua(r)) thu.push({ nv: p.nv, tien: n(r.tt) * p.tl / 100 });
  const vao: VaoGoiNgay = {
    cuocGoi: cs.filter((r) => r.nguoi_id && ngayCuaIso(r.tao_luc) === ngay).map((r) => ({ nv: r.nguoi_id as string, khach: r.khach_id, trangThai: r.trang_thai })),
    lead: ll.map((r) => ({ nv: r.nguoi_id, lead: r.lead_id })),
    lichTao: lichTao.map((l) => ({ nv: l.tao_boi as string, khach: l.khach_id })),
    lichDen: lichDen.map((l) => ({ nv: l.tao_boi as string, khach: l.khach_id })),
    thu,
    // Ghi chú import (nhap_dot SH-…, ghi lúc nạp dữ liệu) không phải việc người đó làm trong ngày.
    ghiChu: gc.filter((g) => g.tao_boi && !String(g.nhap_dot ?? "").startsWith("SH-")).map((g) => ({ nv: g.tao_boi as string, khach: g.khach_id as string })),
    tuVan: tv.map((p) => ({ nv: (p.nguoi_ghi_id ?? p.tu_van_vien_id) as string, khach: p.khach_id as string })),
    tay: (tay.data ?? []).map((t) => ({ nv: t.nhan_vien_id, soLuong: n(t.so_luong) })),
  };
  return gomGoiNgay(vao, nvIds);
}

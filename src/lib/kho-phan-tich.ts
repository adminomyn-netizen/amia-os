import "server-only";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, soVN } from "@/lib/dinh-dang";
import { MOC_HAN } from "@/lib/kho";

/** Phân tích kho cho báo cáo cận hạn / tồn lâu / tổng quan (chị Lâm 19/12/2026). Chỉ đọc, tính trong ứng dụng (không cần view mới).
 *  Dữ liệu thật hiện còn thiếu nhiều (chưa có lô/hạn, ít giá nhập, phiếu theo buổi chưa chốt nên chưa xuất kho) → mọi số đều đi kèm độ phủ để không hiểu nhầm. */

/** Các loại sổ kho tính là XUẤT TIÊU HAO (bán, cấp cho ca, xuất khẩn, xuất sang kho nội bộ). Không tính trả NCC, huỷ/hao hụt, kiểm kê, điều chỉnh chung. */
export const LOAI_XUAT_TIEU_HAO = ["xuat_ban", "cap_ca", "xuat_khan", "xuat_noi_bo"] as const;
/** Số ngày nhìn lại để tính tiêu hao và "tồn lâu không xuất". */
export const NGAY_TIEU_HAO = 90;

export type SanPhamKho = { id: string; ma: string; ten: string; don_vi: string; gia: number | null; ton: number };
export type TieuHao = { xuat90: number; xuatCuoi: string | null };

async function docHet<T>(lay: (tu: number, den: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const ra: T[] = [];
  for (let tu = 0; ; tu += 1000) {
    const { data, error } = await lay(tu, tu + 999);
    if (error) throw new Error(error.message);
    ra.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return ra;
  }
}

/** Tồn từng mặt hàng (đang theo dõi kho) của một chi nhánh + giá nhập. Giá null = chưa có giá nhập (KHÔNG coi là 0đ). */
export async function layTonKho(cn: string): Promise<SanPhamKho[]> {
  const db = sb();
  const [sp, ton] = await Promise.all([
    docHet((tu, den) => db.from("san_pham").select("id, ma, ten, don_vi, gia_nhap_don_vi").eq("hoat_dong", true).eq("theo_doi_kho", true).order("id").range(tu, den)),
    docHet((tu, den) => db.from("v_ton_kho").select("san_pham_id, ton").eq("chi_nhanh_id", cn).order("san_pham_id").range(tu, den)),
  ]);
  const tonMap = new Map(ton.map((t) => [t.san_pham_id, Number(t.ton ?? 0)]));
  return sp.map((s) => ({ id: s.id, ma: s.ma, ten: s.ten, don_vi: s.don_vi, gia: s.gia_nhap_don_vi == null || Number(s.gia_nhap_don_vi) <= 0 ? null : Number(s.gia_nhap_don_vi), ton: tonMap.get(s.id) ?? 0 }));
}

/** Xuất tiêu hao ròng trong 90 ngày (trừ phần trả lại: trả kho từ ca, trả kho do huỷ / sửa hoá đơn) và lần xuất gần nhất trong 1 năm. */
export async function layTieuHao(cn: string): Promise<Map<string, TieuHao>> {
  const db = sb(), homNay = homNayHCM();
  const moc90 = new Date(`${congNgay(homNay, -NGAY_TIEU_HAO)}T00:00:00+07:00`).toISOString(), moc365 = new Date(`${congNgay(homNay, -365)}T00:00:00+07:00`).toISOString();
  const dong = await docHet((tu, den) => db.from("kho_so_cai").select("san_pham_id, loai, so_luong, hoa_don_id, tao_luc")
    .eq("chi_nhanh_id", cn).in("loai", [...LOAI_XUAT_TIEU_HAO, "tra_ca", "dieu_chinh"]).gte("tao_luc", moc365).order("id").range(tu, den));
  const ra = new Map<string, TieuHao>();
  for (const d of dong) {
    const laXuat = (LOAI_XUAT_TIEU_HAO as readonly string[]).includes(d.loai);
    const laTra = d.loai === "tra_ca" || (d.loai === "dieu_chinh" && !!d.hoa_don_id); // điều chỉnh chung (không gắn hoá đơn) không tính
    if (!laXuat && !laTra) continue;
    const g = ra.get(d.san_pham_id) ?? { xuat90: 0, xuatCuoi: null };
    const luc = Date.parse(d.tao_luc);
    if (luc >= Date.parse(moc90)) g.xuat90 -= Number(d.so_luong);
    if (laXuat && Number(d.so_luong) < 0 && (!g.xuatCuoi || luc > Date.parse(g.xuatCuoi))) g.xuatCuoi = d.tao_luc;
    ra.set(d.san_pham_id, g);
  }
  for (const g of ra.values()) g.xuat90 = Math.max(0, g.xuat90);
  return ra;
}

export type LoCanHan = { san_pham_id: string; so_lo: string; han_dung: string; con_lai: number; nhom: number; ngayCon: number };
/** Lô còn hàng có hạn dùng, xếp nhóm: 0 = đã hết hạn, 30/60/90 = hết hạn trong ≤ N ngày. Lô hạn xa hơn 90 ngày bỏ qua. */
export async function layLoCanHan(cn: string): Promise<LoCanHan[]> {
  const db = sb(), homNay = homNayHCM();
  const lo = await docHet((tu, den) => db.from("v_ton_lo").select("san_pham_id, so_lo, han_dung, con_lai").eq("chi_nhanh_id", cn).gt("con_lai", 0)
    .not("han_dung", "is", null).lte("han_dung", congNgay(homNay, MOC_HAN[MOC_HAN.length - 1])).order("han_dung").range(tu, den));
  const ngay = (d: string) => Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${homNay}T00:00:00Z`)) / 86400e3);
  return lo.filter((l) => l.san_pham_id && l.han_dung).map((l) => {
    const n = ngay(l.han_dung!);
    return { san_pham_id: l.san_pham_id!, so_lo: l.so_lo ?? "", han_dung: l.han_dung!, con_lai: Number(l.con_lai ?? 0), ngayCon: n, nhom: n < 0 ? 0 : MOC_HAN.find((m) => n <= m) ?? 999 };
  });
}

/** Mặt hàng tồn dương mà 90 ngày gần nhất không xuất tiêu hao (ròng). */
export function locTonLau(ds: SanPhamKho[], tieuHao: Map<string, TieuHao>) {
  return ds.filter((s) => s.ton > 0 && (tieuHao.get(s.id)?.xuat90 ?? 0) <= 0).map((s) => ({ ...s, xuatCuoi: tieuHao.get(s.id)?.xuatCuoi ?? null }));
}

/** Cộng giá trị theo giá nhập; mặt hàng chưa có giá thì đếm riêng (không cộng 0đ). */
export function congGiaTri<T extends { gia: number | null }>(ds: T[], soLuong: (x: T) => number) {
  let tien = 0, coGia = 0, thieuGia = 0;
  for (const x of ds) { if (x.gia == null) thieuGia++; else { coGia++; tien += Math.max(0, soLuong(x)) * x.gia; } }
  return { tien: Math.round(tien), coGia, thieuGia };
}

export const NHAN_NHOM_HAN: Record<number, string> = { 0: "Đã hết hạn", 30: "Còn ≤ 30 ngày", 60: "Còn 31–60 ngày", 90: "Còn 61–90 ngày" };

export type HangThua = SanPhamKho & { xuat90: number; tieuHaoThang: number; luongThua: number };
/** Hàng THỪA: tồn > 3 tháng tiêu hao (tiêu hao tháng = tổng xuất 90 ngày / 3, nên 3 tháng tiêu hao = xuất 90 ngày).
 *  Tồn dương mà 90 ngày không xuất cũng là thừa (cả số tồn). Lượng thừa = tồn − 3 tháng tiêu hao. Chỉ để cảnh báo, không chặn gì. */
export function locHangThua(ds: SanPhamKho[], tieuHao: Map<string, TieuHao>): HangThua[] {
  return ds.flatMap((s) => {
    const xuat90 = tieuHao.get(s.id)?.xuat90 ?? 0;
    return s.ton > 0 && s.ton > xuat90 ? [{ ...s, xuat90, tieuHaoThang: xuat90 / 3, luongThua: s.ton - xuat90 }] : [];
  });
}

/** Hàng thừa của một chi nhánh, theo mã mặt hàng (dùng cho cảnh báo ở đơn mua). Lỗi đọc thì trả rỗng: cảnh báo không được làm hỏng việc mua. */
export async function layHangThua(cn: string): Promise<Map<string, HangThua>> {
  try {
    const [ds, tieuHao] = await Promise.all([layTonKho(cn), layTieuHao(cn)]);
    return new Map(locHangThua(ds, tieuHao).map((h) => [h.id, h]));
  } catch {
    return new Map();
  }
}

/** Câu cảnh báo ngắn cho một mặt hàng đang thừa. */
export const moTaThua = (h: HangThua) =>
  h.xuat90 > 0
    ? `đang tồn ${soVN(h.ton)} ${h.don_vi}, hơn 3 tháng tiêu hao (90 ngày qua xuất ${soVN(h.xuat90)})`
    : `đang tồn ${soVN(h.ton)} ${h.don_vi} mà 90 ngày qua không xuất`;

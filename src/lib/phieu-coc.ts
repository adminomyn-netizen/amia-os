import "server-only";
import { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { docQuyDinh, type QuyDinh } from "@/lib/quy-dinh";
import { hanTatToanCoc, ngayNhacCoc, trangThaiCoc, type TrangThaiCoc } from "@/lib/quy-dinh-tinh";
import type { CanhBao } from "@/lib/canh-bao";

/** Cọc bán từ ngày này trở đi mới có hạn tất toán 14 ngày (cọc cũ SalonHero không dồn vào "chờ xử lý"). */
export const NGAY_BAT_DAU_COC = "2026-12-02";

/** Khách có lịch hẹn sắp tới (chưa huỷ / chưa xong)? Trả lịch gần nhất để gắn vào phiếu cọc. */
export async function lichSapToiCuaKhach(khachId: string): Promise<{ id: string; bat_dau: string } | null> {
  const { data } = await sb().from("lich_hen").select("id, bat_dau").eq("khach_id", khachId).gte("bat_dau", new Date(Date.now() - 3 * 3600e3).toISOString()).is("huy_luc", null).eq("la_lich_su", false)
    .in("trang_thai", ["chua_xac_nhan", "da_xac_nhan", "cho_phuc_vu", "dang_phuc_vu"]).order("bat_dau").limit(1);
  return (data?.[0] as { id: string; bat_dau: string } | undefined) ?? null;
}

type DongCoc = { dongId: string; soTien: number; tuVanId: string | null };
/** Sau khi chốt đơn: thẻ tiền thuộc gói "đặt cọc" vừa cấp → sinh phiếu cọc (lỗi chỉ ghi log, KHÔNG đụng hoá đơn / tiền). */
export async function taoPhieuCocSauChot(p: { hoaDonId: string; khachId: string; chiNhanhId: string; nguoiId: string; ngay: string; dong: DongCoc[]; qd: QuyDinh }) {
  if (!p.dong.length || p.ngay < NGAY_BAT_DAU_COC) return;
  const db = sb();
  const { data: the } = await db.from("the_khach").select("id, hoa_don_dong_id").in("hoa_don_dong_id", p.dong.map((d) => d.dongId));
  if (!the?.length) return;
  const lich = await lichSapToiCuaKhach(p.khachId);
  for (const t of the) {
    const d = p.dong.find((x) => x.dongId === t.hoa_don_dong_id);
    if (!d || d.soTien <= 0) continue;
    const { error } = await db.from("phieu_coc").insert({ khach_id: p.khachId, chi_nhanh_id: p.chiNhanhId, the_id: t.id, hoa_don_id: p.hoaDonId, lich_hen_id: lich?.id ?? null, tu_van_id: d.tuVanId ?? p.nguoiId,
      so_tien: d.soTien, ngay_coc: p.ngay, han_tat_toan: hanTatToanCoc(p.ngay, p.qd.cocTatToanNgay), tao_boi: p.nguoiId });
    if (error && error.code !== "23505") console.error("taoPhieuCoc:", error.message);
  }
}

export type PhieuCocHienThi = { id: string; soTien: number; ngayCoc: string; hanTatToan: string; baoLuuDen: string | null; tt: TrangThaiCoc; lichBatDau: string | null; soDuThe: number; conNgay: number };
/** Phiếu cọc của một khách kèm trạng thái tính lúc đọc: số dư thẻ tiền hết = đã tất toán (đã trừ vào đơn). */
export async function layPhieuCocKhach(khachId: string, hom: string): Promise<PhieuCocHienThi[]> {
  const db = sb();
  const { data } = await db.from("phieu_coc").select("id, the_id, so_tien, ngay_coc, han_tat_toan, bao_luu_den, huy_luc, lich_hen_id").eq("khach_id", khachId).order("ngay_coc", { ascending: false }).limit(20);
  if (!data?.length) return [];
  const idsThe = data.map((x) => x.the_id).filter((x): x is string => !!x), idsLich = data.map((x) => x.lich_hen_id).filter((x): x is string => !!x);
  const [{ data: vt }, { data: lh }] = await Promise.all([
    idsThe.length ? db.from("v_the_khach").select("id, so_du_tien, tinh_trang").in("id", idsThe) : Promise.resolve({ data: [] as { id: string; so_du_tien: number; tinh_trang: string }[] }),
    idsLich.length ? db.from("lich_hen").select("id, bat_dau").in("id", idsLich) : Promise.resolve({ data: [] as { id: string; bat_dau: string }[] }),
  ]);
  const the = new Map((vt ?? []).map((x) => [x.id as string, x])), lich = new Map((lh ?? []).map((x) => [x.id as string, x.bat_dau as string]));
  return data.map((x) => {
    const t = x.the_id ? the.get(x.the_id) : undefined, soDu = Number(t?.so_du_tien ?? 0);
    const daDung = !!t && (soDu <= 0 || !["hoat_dong", "sap_het"].includes(String(t.tinh_trang)));
    const tt = trangThaiCoc({ ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, daDung, baoLuuDen: x.bao_luu_den, huy: !!x.huy_luc });
    return { id: x.id, soTien: Number(x.so_tien), ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, baoLuuDen: x.bao_luu_den, tt, lichBatDau: x.lich_hen_id ? lich.get(x.lich_hen_id) ?? null : null, soDuThe: soDu, conNgay: Math.round((Date.parse(`${x.han_tat_toan}T00:00:00Z`) - Date.parse(`${hom}T00:00:00Z`)) / 86400000) };
  });
}

/** Chuông cọc: tư vấn viên phụ trách thấy phiếu đến ngày nhắc (7/12/14) và chưa gắn lịch; quản lý thấy cả chi nhánh + phiếu quá hạn (chờ xử lý). */
export async function themCanhBaoCoc(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }, ra: CanhBao[], hom: string) {
  const quanLy = nd.vaiTro === "quan_ly" || nd.vaiTro === "chu" || nd.vaiTro === "ky_thuat";
  if (!quanLy && !nd.nhanVienId) return;
  if (!quanLy && !coQuyen(nd, "khach.xem")) return;
  const db = sb();
  let q = db.from("phieu_coc").select("id, the_id, khach_id, ngay_coc, han_tat_toan, lich_hen_id, bao_luu_den, tu_van_id").is("huy_luc", null).gte("ngay_coc", NGAY_BAT_DAU_COC).limit(500);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  if (!quanLy) q = q.eq("tu_van_id", nd.nhanVienId!);
  const { data } = await q;
  if (!data?.length) return;
  const qd = await docQuyDinh();
  const idsThe = data.map((x) => x.the_id).filter((x): x is string => !!x);
  const { data: vt } = idsThe.length ? await db.from("v_the_khach").select("id, so_du_tien, tinh_trang").in("id", idsThe) : { data: [] as { id: string; so_du_tien: number; tinh_trang: string }[] };
  const dang = new Map((vt ?? []).map((x) => [x.id as string, Number(x.so_du_tien) > 0 && ["hoat_dong", "sap_het"].includes(String(x.tinh_trang))]));
  let nhac = 0, qua = 0, khongLich = 0;
  for (const x of data) {
    if (x.the_id && !dang.get(x.the_id)) continue; // đã tất toán
    const tt = trangThaiCoc({ ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, daDung: false, baoLuuDen: x.bao_luu_den });
    if (tt === "cho_xu_ly") qua++;
    if (tt === "dang_giu" && ngayNhacCoc(x.ngay_coc, hom, qd.cocNhacNgay) != null) nhac++;
    if (!x.lich_hen_id && (tt === "dang_giu" || tt === "cho_xu_ly")) khongLich++;
  }
  const vk = quanLy ? "cả chi nhánh" : "của bạn";
  if (nhac > 0) ra.push({ ma: "coc", nhan: `${nhac} phiếu cọc ${vk} đến ngày nhắc tất toán (ngày ${qd.cocNhacNgay.join("/")} kể từ ngày cọc, hạn ${qd.cocTatToanNgay} ngày)`, href: "/khach-hang/coc" });
  if (qua > 0) ra.push({ ma: "cocqua", nhan: `${qua} phiếu cọc ${vk} QUÁ hạn tất toán ${qd.cocTatToanNgay} ngày → chờ xử lý`, href: "/khach-hang/coc" });
  if (khongLich > 0) ra.push({ ma: "coclich", nhan: `${khongLich} phiếu cọc ${vk} chưa gắn lịch hẹn cụ thể (quy định: chỉ nhận cọc khi có lịch)`, href: "/khach-hang/coc" });
}

import type { sb } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { docQuyDinh, type QuyDinh } from "@/lib/quy-dinh";
import { nhomNoTheoQuaHan, type NhomNo } from "@/lib/quy-dinh-tinh";
import { docDanhGiaNo, type DanhGiaNo } from "@/lib/cong-no-danh-gia";
import { docHet } from "@/lib/xuat-excel";

/** 6 nhóm tuổi nợ và người phụ trách theo quy trình thu nợ (tuổi nợ tính từ ngày kế tiếp ngày đến hạn). */
export const NHOM_TUOI_NO = [
  { ma: "chua", ten: "Chưa đến hạn", chu: "Theo dõi", den: 0 }, { ma: "1-7", ten: "1–7 ngày", chu: "Tư vấn nhắc", den: 7 }, { ma: "8-15", ten: "8–15 ngày", chu: "Trưởng bộ phận cùng nhắc", den: 15 },
  { ma: "16-30", ten: "16–30 ngày", chu: "Giám đốc chi nhánh cam kết phương án", den: 30 }, { ma: "31-60", ten: "31–60 ngày", chu: "Kế toán trưởng kiểm soát", den: 60 }, { ma: "60+", ten: "Trên 60 ngày", chu: "Ban Giám đốc quyết định thu hồi / dự phòng", den: 99999 },
] as const;
export const TT_XU_LY: Record<string, { ten: string; kieu: "tot" | "cho" | "loi" | "tram" }> = { dang_nhac: { ten: "Đang nhắc", kieu: "cho" }, da_cam_ket: { ten: "Đã cam kết", kieu: "tot" }, tranh_chap: { ten: "Đang tranh chấp", kieu: "loi" } };

export type XuLyNo = { hoa_don_id: string; trang_thai: string; nguoi_phu_trach_id: string | null; hen_tra: string | null; ghi_chu: string | null };
export type GhiChuKt = { hoa_don_id: string; thuc_te: string | null; phuong_an: string | null };
export type NoHoaDon = {
  id: string; ma: string; khach_id: string | null; ngay_hd: string; con_no: number; tong_phai_thu: number; da_thu: number;
  denHan: string; tuoi: number; nhom: (typeof NHOM_TUOI_NO)[number]; nhom4: NhomNo; xl?: XuLyNo; dg?: DanhGiaNo; gc?: GhiChuKt;
};

/** Mọi hoá đơn hoàn thành còn nợ (hiện tại), kèm tuổi nợ, đánh giá, ghi chú kế toán, xử lý. Dùng chung cho báo cáo công nợ tổng hợp và Excel. */
export async function docNoTheoHoaDon(db: ReturnType<typeof sb>, cn?: string | null): Promise<{ dong: NoHoaDon[]; qd: QuyDinh }> {
  const hom = homNayHCM();
  const [hd, { data: xl }, qd, { data: gc }] = await Promise.all([
    docHet((a, b) => { let q = db.from("hoa_don").select("id, ma, khach_id, chi_nhanh_id, ngay_hd, con_no, tong_phai_thu, da_thu").eq("trang_thai", "hoan_thanh").gt("con_no", 0).order("ngay_hd").order("id"); if (cn) q = q.eq("chi_nhanh_id", cn); return q.range(a, b); }),
    db.from("cong_no_khach_xu_ly").select("hoa_don_id, trang_thai, nguoi_phu_trach_id, hen_tra, ghi_chu"),
    docQuyDinh(),
    db.from("cong_no_ghi_chu_kt").select("hoa_don_id, thuc_te, phuong_an"),
  ]);
  const danhGia = await docDanhGiaNo(db, hd);
  const xuLy = new Map((xl ?? []).map((x) => [x.hoa_don_id, x as XuLyNo])), ghiChu = new Map((gc ?? []).map((g) => [g.hoa_don_id, g as GhiChuKt]));
  const dong = hd.map((h) => {
    const denHan = congNgay(h.ngay_hd, qd.hanNoNgay), tuoi = hom > denHan ? Math.round((new Date(`${hom}T00:00:00Z`).getTime() - new Date(`${denHan}T00:00:00Z`).getTime()) / 86400000) : 0;
    const nhom = tuoi === 0 ? NHOM_TUOI_NO[0] : NHOM_TUOI_NO.find((n, i) => i > 0 && tuoi <= n.den) ?? NHOM_TUOI_NO[5];
    return { id: h.id, ma: h.ma, khach_id: h.khach_id, ngay_hd: h.ngay_hd, con_no: Number(h.con_no), tong_phai_thu: Number(h.tong_phai_thu), da_thu: Number(h.da_thu), denHan, tuoi, nhom, nhom4: nhomNoTheoQuaHan(tuoi, qd.mocNo), xl: xuLy.get(h.id), dg: danhGia.get(h.id), gc: ghiChu.get(h.id) };
  }).sort((a, b) => b.tuoi - a.tuoi);
  return { dong, qd };
}

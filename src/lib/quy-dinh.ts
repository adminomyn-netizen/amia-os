import "server-only";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import type { VaiTro } from "@/lib/quyen";
import { docDanhSachSo, MOC_NHOM_NO_MAC_DINH, nhomNoKhach, type MocNhomNo } from "@/lib/quy-dinh-tinh";

/** Công tắc + ngưỡng của các quy định đặc tả CRM 02/12/2026 (cau_hinh, migration 0369). Mọi công tắc chặn mặc định 0 = chỉ cảnh báo. */
export type QuyDinh = {
  hanNoNgay: number; mocNo: MocNhomNo;
  khoaLichNhom3: boolean; chanThieuTraTruoc: boolean; traTruocPct: number; noKhachDauPct: number;
  chanDuoiGiaToiThieu: boolean;
  chanChotThieuSucKhoe: boolean; chanThaiKy: boolean;
  chanKetThucThieuAnhLich: boolean;
  cocPct: number; cocTatToanNgay: number; cocNhacNgay: number[]; cocBaoLuuNgay: number; chanCocKhongLich: boolean;
  baoLuuNgay: number; baoLuuNhacNgay: number[]; nguDongNgay: number; giuLichPhut: number;
  xuatChiQuanTri: boolean;
  /** Công tắc cong_no.canh_bao_thu_ngan (0400): cảnh báo thu ngân thẻ làm quá tiền đã trả. Mặc định 0 = tắt. Chỉ cảnh báo, không chặn. */
  canhBaoThuNgan: boolean;
};
const KHOA = ["no_khach.han_ngay", "no.nhom2_tu_ngay", "no.nhom3_tu_ngay", "no.nhom4_tu_ngay", "no.khoa_dat_lich_nhom3", "no.tra_truoc_toi_thieu_pct", "no.no_toi_da_khach_dau_pct", "no.chan_chot_thieu_tra_truoc",
  "ban.chan_duoi_gia_toi_thieu", "suc_khoe.chan_chot_don_thieu", "suc_khoe.chan_thai_ky", "buoi.chan_ket_thuc_thieu_anh_lich", "coc.toi_thieu_pct", "coc.tat_toan_ngay", "coc.nhac_ngay", "coc.bao_luu_ngay", "coc.chan_khi_khong_lich",
  "the.bao_luu_ngay", "the.bao_luu_nhac_ngay", "khach.ngu_dong_ngay", "lich.giu_lich_phut", "xuat.chi_quan_tri", "cong_no.canh_bao_thu_ngan"];

export async function docQuyDinh(): Promise<QuyDinh> {
  const { data } = await sb().from("cau_hinh").select("khoa, gia_tri").in("khoa", KHOA);
  const m = new Map((data ?? []).map((r) => [r.khoa, String(r.gia_tri ?? "").trim()]));
  const so = (k: string, mac: number) => { const v = m.get(k); const n = v == null || v === "" ? NaN : Number(v); return Number.isFinite(n) ? n : mac; };
  const bat = (k: string) => m.get(k) === "1";
  return {
    hanNoNgay: so("no_khach.han_ngay", 20),
    mocNo: { nhom2: so("no.nhom2_tu_ngay", MOC_NHOM_NO_MAC_DINH.nhom2), nhom3: so("no.nhom3_tu_ngay", MOC_NHOM_NO_MAC_DINH.nhom3), nhom4: so("no.nhom4_tu_ngay", MOC_NHOM_NO_MAC_DINH.nhom4) },
    khoaLichNhom3: bat("no.khoa_dat_lich_nhom3"), chanThieuTraTruoc: bat("no.chan_chot_thieu_tra_truoc"), traTruocPct: so("no.tra_truoc_toi_thieu_pct", 30), noKhachDauPct: so("no.no_toi_da_khach_dau_pct", 50),
    chanDuoiGiaToiThieu: bat("ban.chan_duoi_gia_toi_thieu"),
    chanChotThieuSucKhoe: bat("suc_khoe.chan_chot_don_thieu"), chanThaiKy: bat("suc_khoe.chan_thai_ky"),
    chanKetThucThieuAnhLich: bat("buoi.chan_ket_thuc_thieu_anh_lich"),
    cocPct: so("coc.toi_thieu_pct", 30), cocTatToanNgay: so("coc.tat_toan_ngay", 14), cocNhacNgay: docDanhSachSo(m.get("coc.nhac_ngay"), [7, 12, 14]), cocBaoLuuNgay: so("coc.bao_luu_ngay", 30), chanCocKhongLich: bat("coc.chan_khi_khong_lich"),
    baoLuuNgay: so("the.bao_luu_ngay", 90), baoLuuNhacNgay: docDanhSachSo(m.get("the.bao_luu_nhac_ngay"), [14, 7]), nguDongNgay: so("khach.ngu_dong_ngay", 90), giuLichPhut: so("lich.giu_lich_phut", 15),
    xuatChiQuanTri: bat("xuat.chi_quan_tri"), canhBaoThuNgan: bat("cong_no.canh_bao_thu_ngan"),
  };
}

/** Ai được bỏ qua công tắc chặn (trưởng phòng / giám đốc chi nhánh duyệt, theo BẢN CHỐT: "trừ khi trưởng phòng duyệt"). */
export const BO_QUA_CHAN: readonly VaiTro[] = ["chu", "ky_thuat", "quan_ly"];
export const duocBoQuaChan = (nd: { vaiTro: VaiTro } | null | undefined) => !!nd && BO_QUA_CHAN.includes(nd.vaiTro);

/** Nhóm nợ hiện tại của một khách (null = không nợ). */
export async function nhomNoCuaKhach(khachId: string, qd?: QuyDinh) {
  const q = qd ?? (await docQuyDinh());
  const { data } = await sb().from("hoa_don").select("ngay_hd, con_no").eq("khach_id", khachId).eq("trang_thai", "hoan_thanh").gt("con_no", 0);
  return nhomNoKhach((data ?? []).map((d) => ({ ngayHd: d.ngay_hd as string, conNo: Number(d.con_no) })), q.hanNoNgay, homNayHCM(), q.mocNo);
}

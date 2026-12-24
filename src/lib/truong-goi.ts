// Biểu mẫu "Ghi kết quả" dùng chung: cuộc gọi chăm sóc (màn Chăm sóc khách + Việc gọi hôm nay) và liên hệ lead (chi tiết lead + Việc gọi hôm nay).
import type { Truong } from "@/components/ui/BieuMau";
import { CHI_TIET_GOI, TRANG_THAI_GOI } from "@/lib/cham-soc-hang-doi";
import { KENH_LIEN_HE, KET_QUA_LIEN_HE, TT_LIEN_HE } from "@/lib/marketing";

/** Kết quả gọi chăm sóc: chi tiết đổi theo kết quả đã chọn; ngày gọi lại hoặc "không cần gọi lại" (ghi vào sổ chỉ-thêm cham_soc_cuoc_goi). */
export const TRUONG_GOI: Truong[] = [
  { ten: "trang_thai", nhan: "Kết quả", loai: "chon", batBuoc: true, rong: true, luaChon: TRANG_THAI_GOI.map((t) => ({ gia_tri: t.ma, nhan: t.nhan })) },
  ...TRANG_THAI_GOI.map((t): Truong => ({ ten: `ct_${t.ma}`, nhan: "Chi tiết", loai: "chon", rong: true, hienKhi: { ten: "trang_thai", la: [t.ma] }, luaChon: [{ gia_tri: "", nhan: "Không chọn" }, ...CHI_TIET_GOI[t.ma].map((c) => ({ gia_tri: c, nhan: c }))] })),
  { ten: "noi_dung", nhan: "Nội dung trao đổi", loai: "nhieu_dong", goiY: "Khách nói gì, đã tư vấn gì..." },
  { ten: "ngay_goi_lai", nhan: "Ngày gọi lại", loai: "ngay", ghiChu: "Để trống nếu không hẹn. Đúng ngày, khách tự hiện lại ở hàng Hẹn gọi lại." },
  { ten: "khong_can_goi_lai", nhan: "Không cần gọi lại", loai: "gat", hienKhi: { ten: "trang_thai", la: ["da_lien_lac", "khong_nghe_may", "tu_choi", "da_dat_lich"] } },
];

/** 2.7 CRM Đợt 2: điểm hài lòng 1–5 (một câu hỏi) + ý kiến của khách, CHỈ khi gọi "Sau điều trị". Không bắt buộc (khách không nghe máy thì bỏ trống). */
export const DIEM_HAI_LONG = [
  { gia_tri: "5", nhan: "5 · Rất hài lòng" }, { gia_tri: "4", nhan: "4 · Hài lòng" }, { gia_tri: "3", nhan: "3 · Bình thường" },
  { gia_tri: "2", nhan: "2 · Chưa hài lòng" }, { gia_tri: "1", nhan: "1 · Rất không hài lòng" },
];
export const TRUONG_GOI_SAU_DT: Truong[] = [
  ...TRUONG_GOI.slice(0, -2),
  { ten: "diem", nhan: "Chị chấm mấy điểm cho lần điều trị này?", loai: "chon", rong: true, hienKhi: { ten: "trang_thai", la: ["da_lien_lac", "da_dat_lich"] },
    luaChon: [{ gia_tri: "", nhan: "Khách chưa chấm" }, ...DIEM_HAI_LONG], ghiChu: "Hỏi: \"Chị chấm giúp em từ 1 đến 5 điểm cho lần điều trị vừa rồi ạ?\" 1–2 điểm: báo quản lý / ghi khiếu nại nếu khách phản ánh." },
  { ten: "y_kien", nhan: "Ý kiến của khách", loai: "nhieu_dong", rong: true, hienKhi: { ten: "trang_thai", la: ["da_lien_lac", "da_dat_lich"] }, goiY: "Chị góp ý gì cho phòng khám (ghi đúng lời khách)..." },
  ...TRUONG_GOI.slice(-2),
];
/** Biểu mẫu Ghi kết quả theo loại gọi. */
export const truongGoiTheoLoai = (loai: string | null | undefined) => (loai === "sau_dieu_tri" ? TRUONG_GOI_SAU_DT : TRUONG_GOI);

/** Một lần liên hệ lead (ghi vào lead_lien_he qua ghiLienHe). */
export const TRUONG_LIEN_HE_LEAD: Truong[] = [
  { ten: "kenh", nhan: "Kênh", loai: "chon", batBuoc: true, luaChon: Object.entries(KENH_LIEN_HE).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
  { ten: "ket_qua", nhan: "Kết quả", loai: "chon", batBuoc: true, luaChon: KET_QUA_LIEN_HE.map((k) => ({ gia_tri: k, nhan: TT_LIEN_HE[k].ten })) },
  { ten: "han_tiep", nhan: "Hẹn liên hệ tiếp", loai: "ngay", ghiChu: "Tự tạo nhắc việc 08:00 ngày đó cho người phụ trách." }, { ten: "ghi_chu", nhan: "Ghi chú (bắt buộc khi kết thúc lead)", loai: "nhieu_dong", rong: true },
];

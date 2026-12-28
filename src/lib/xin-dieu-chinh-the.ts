// Xin điều chỉnh thẻ (0443, kế toán 26/12/2026): thu ngân / tuyến đầu không có the.dieuchinh gửi yêu cầu, kế toán hoặc quản lý (có the.dieuchinh) duyệt ở Trung tâm phê duyệt.
// Hàm thuần, dùng chung cho màn thẻ, Trung tâm phê duyệt và server action (kiểm thử được).
import { ngayGioVN, ngayVN } from "@/lib/dinh-dang";

export const LOAI_XIN_THE = ["gia_han", "khoa", "mo_khoa", "thu_hoi"] as const;
export type LoaiXinThe = (typeof LOAI_XIN_THE)[number];
export const NHAN_LOAI_XIN_THE: Record<LoaiXinThe, string> = { gia_han: "Gia hạn thẻ", khoa: "Khoá thẻ", mo_khoa: "Mở lại khoá", thu_hoi: "Thu hồi thẻ" };
export const TT_XIN_THE: Record<string, { ten: string; kieu: "tot" | "cho" | "loi" | "tram" }> = {
  cho_duyet: { ten: "Chờ duyệt", kieu: "cho" }, da_duyet: { ten: "Đã duyệt, đã thực hiện", kieu: "tot" }, tu_choi: { ten: "Từ chối", kieu: "loi" }, huy: { ten: "Người xin đã huỷ", kieu: "tram" },
};

/** Các việc được xin theo trạng thái thẻ hiện tại: thẻ thu hồi không xin gì được; khoá hoặc mở khoá theo trạng thái. */
export function loaiXinDuoc(trangThaiThe: string | null | undefined): LoaiXinThe[] {
  if (trangThaiThe === "hoat_dong") return ["gia_han", "khoa", "thu_hoi"];
  if (trangThaiThe === "khoa") return ["gia_han", "mo_khoa", "thu_hoi"];
  return [];
}

const NGAY = /^\d{4}-\d{2}-\d{2}$/;
/** Kiểm dữ liệu một yêu cầu trước khi ghi. Trả câu lỗi tiếng Việt hoặc null. */
export function kiemYeuCauXinThe(i: { loai: string; hanMoi: string; lyDo: string; trangThaiThe: string | null | undefined; ngayCap: string | null | undefined; hanCu: string | null | undefined }): string | null {
  const duoc = loaiXinDuoc(i.trangThaiThe);
  if (!duoc.length) return "Thẻ đã thu hồi, không xin điều chỉnh được.";
  if (!(LOAI_XIN_THE as readonly string[]).includes(i.loai)) return "Chọn việc cần xin.";
  if (!duoc.includes(i.loai as LoaiXinThe)) return i.loai === "khoa" ? "Thẻ đang khoá rồi." : i.loai === "mo_khoa" ? "Thẻ đang dùng được, không cần mở khoá." : "Việc này không áp dụng cho thẻ.";
  if (i.loai === "gia_han") {
    if (!NGAY.test(i.hanMoi)) return "Chọn ngày hết hạn mới.";
    if (i.ngayCap && i.hanMoi < i.ngayCap) return "Hạn mới không được trước ngày cấp thẻ.";
    if (i.hanCu && i.hanMoi === i.hanCu) return "Hạn mới trùng hạn đang có.";
  }
  const ly = i.lyDo.trim();
  if (ly.length < 3) return "Ghi lý do (ít nhất 3 ký tự).";
  if (ly.length > 500) return "Lý do dài quá (tối đa 500 ký tự).";
  return null;
}

/** Việc đã xin, viết gọn: "Gia hạn thẻ → 01/12/2029", "Khoá thẻ". */
export function moTaViecXin(loai: string, hanMoi: string | null | undefined): string {
  const ten = NHAN_LOAI_XIN_THE[loai as LoaiXinThe] ?? loai;
  return loai === "gia_han" && hanMoi ? `${ten} → ${ngayVN(hanMoi)}` : ten;
}

export type YcChuong = { ma: string; the_id: string; loai: string; han_moi: string | null; xin_luc: string; nguoi: string | null };
export type KqChuong = YcChuong & { trang_thai: string; duyet_luc: string | null; ly_do_tu_choi: string | null };

/** Phần "yêu cầu điều chỉnh thẻ" trong mục chuông "the" (kế toán 28/12/2026: người duyệt phải thấy ngay).
 * `cho` = yêu cầu chờ người này duyệt (mới nhất trước), `kq` = kết quả yêu cầu CỦA người này vừa được xử lý (mới nhất trước).
 * Nhãn kèm mã yêu cầu mới nhất: có yêu cầu / kết quả mới là nhãn đổi → chuông hiện lại "chưa đọc" + hộp nổi.
 * Một yêu cầu chờ → mở thẳng hồ sơ thẻ (có nút Duyệt / Từ chối); nhiều yêu cầu → Trung tâm phê duyệt, tab "Chờ tôi duyệt". */
export function phanChuongYeuCauThe(cho: YcChuong[], kq: KqChuong[]): { nhan: string; href: string } | null {
  const phan: string[] = [];
  let href: string | null = null;
  if (cho.length) {
    const m = cho[0];
    phan.push(`${cho.length} yêu cầu điều chỉnh thẻ chờ duyệt (mới nhất ${m.ma}: ${moTaViecXin(m.loai, m.han_moi)} · ${m.nguoi ?? "nhân viên"}, ${ngayGioVN(m.xin_luc)})`);
    href = cho.length === 1 ? `/the/${m.the_id}` : "/noi-lam-viec/phe-duyet?tab=cho-duyet";
  }
  if (kq.length) {
    const m = kq[0], dat = m.trang_thai === "da_duyet";
    phan.push(`Yêu cầu ${m.ma} (${moTaViecXin(m.loai, m.han_moi)}) ${dat ? "đã được duyệt" : `bị từ chối${m.ly_do_tu_choi ? `: ${m.ly_do_tu_choi}` : ""}`}${m.nguoi ? ` · ${m.nguoi}` : ""}`);
    href ??= `/the/${m.the_id}`;
  }
  return href ? { nhan: phan.join(" · "), href } : null;
}

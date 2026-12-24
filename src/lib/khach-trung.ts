// Kiểm trùng số điện thoại khi tạo / sửa khách và tìm khách ở quầy (CRM Đợt 1, việc 1.4 + 1.6, 24/12/2026). Phần THUẦN, có test.
// khach_hang.dien_thoai là duy nhất (0002) nên không thể "bỏ qua" hồ sơ trùng rồi tạo thêm: hồ sơ ẩn (an_sh_xoa, 0330) thì cho KHÔI PHỤC,
// hồ sơ chi nhánh khác thì cho TIẾP NHẬN (chỉ lộ tên + mã khi gõ đủ số), cùng chi nhánh thì báo trùng như cũ.
import { cungChiNhanh } from "@/lib/chi-nhanh-chan";

export type HoSoTrung = { id: string; ma: string; ho_ten: string; chi_nhanh_id: string | null; an_sh_xoa?: boolean | null };
export type PhanLoaiTrung =
  | { loai: "khong" }
  | { loai: "an"; id: string; ma: string; cungCn: boolean }
  | { loai: "cung_cn"; ma: string; ho_ten: string }
  | { loai: "khac_cn"; id: string; ma: string; ho_ten: string };

/** Phân loại hồ sơ đang giữ số điện thoại này so với hồ sơ đang lưu (`idDangSua`, rỗng = tạo mới) và chi nhánh của người dùng. */
export function phanLoaiTrung(trung: HoSoTrung | null | undefined, idDangSua: string, cnNguoi: string | null | undefined): PhanLoaiTrung {
  if (!trung || trung.id === idDangSua) return { loai: "khong" };
  if (trung.an_sh_xoa) return { loai: "an", id: trung.id, ma: trung.ma, cungCn: cungChiNhanh(cnNguoi, trung.chi_nhanh_id) };
  return cungChiNhanh(cnNguoi, trung.chi_nhanh_id) ? { loai: "cung_cn", ma: trung.ma, ho_ten: trung.ho_ten } : { loai: "khac_cn", id: trung.id, ma: trung.ma, ho_ten: trung.ho_ten };
}

/** Câu báo cho từng loại trùng (không lộ tên khách chi nhánh khác: việc 9 chặn xem chéo). */
export function loiTrung(p: PhanLoaiTrung): string {
  switch (p.loai) {
    case "khong": return "";
    case "an": return p.cungCn
      ? `Số này thuộc hồ sơ đang ẩn (khách đã xoá bên SalonHero, mã ${p.ma}). Khôi phục hồ sơ ẩn này để dùng lại hồ sơ cũ, giữ thẻ và hoá đơn: bấm nút Khôi phục, hoặc tích ô "Khôi phục hồ sơ ẩn" rồi lưu lại.`
      : "Số này thuộc một hồ sơ đang ẩn ở chi nhánh khác. Nhờ quản lý khôi phục, không tạo hồ sơ mới.";
    case "cung_cn": return `Số này đã có khách: ${p.ho_ten} (${p.ma}).`;
    case "khac_cn": return "Số này đã có khách ở chi nhánh khác. Gõ đủ 10 số ở ô tìm khách (Thu ngân / Lịch hẹn) rồi bấm \"Tiếp nhận khách tại chi nhánh này\".";
  }
}

/** Tên tạm của hồ sơ dựng lại từ SalonHero (".", "..", rỗng): khôi phục thì thay bằng tên vừa nhập. */
export const laTenTam = (t: string | null | undefined) => !t || !/[\p{L}\p{N}]/u.test(t);

/** Ô tìm ở quầy chỉ "nhìn sang" chi nhánh khác khi người dùng gõ ĐỦ một số di động 10 số (0 + 9 số), không phải một phần số. */
export const duSoDeTimKhacCn = (sdtChuan: string) => /^0\d{9}$/.test(sdtChuan);

/** Mục gợi ý "khách ở chi nhánh khác": chỉ tên, mã, tên chi nhánh; KHÔNG id, KHÔNG số điện thoại (máy chủ tra lại theo số khi tiếp nhận). */
export type KhachKhacCn = { ma: string; ho_ten: string; chi_nhanh: string };
export const goiYKhacCn = (k: { ma: string; ho_ten: string }, tenCn: string | null | undefined): KhachKhacCn => ({ ma: k.ma, ho_ten: k.ho_ten, chi_nhanh: tenCn ?? "chi nhánh khác" });

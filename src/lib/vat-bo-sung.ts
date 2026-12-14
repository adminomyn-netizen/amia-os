// VAT của hoá đơn thuộc tháng đã khoá sổ (0388): hàm thuần dùng chung cho trang và hành động. KHÔNG chạm DB.
import { coQuyen } from "@/lib/quyen";

type CoQuyen = Parameters<typeof coQuyen>[0];

/** Ghi VAT bổ sung = đụng sổ đã khoá: quyền HĐ VAT VÀ quyền khoá kỳ (mặc định là Chủ, Kế toán, Kỹ thuật). */
export const duocGhiVatBoSung = (nd: CoQuyen) => coQuyen(nd, "hd.vat") && coQuyen(nd, "ky.khoa");

export const thangKhoaSo = (ngay: string) => `Tháng ${ngay.slice(5, 7)}/${ngay.slice(0, 4)} đã khoá sổ`;

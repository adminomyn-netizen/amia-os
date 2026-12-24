import { coQuyen, type CoQuyen } from "@/lib/quyen";

/** Chốt ca thu ngân (rà soát 10.2, 24/12/2026; bảng ca_thu_ngan, migration 0423).
 *  - Mở / chốt ca: người có "ban.tao" (thu ngân), chỉ ca của chính mình.
 *  - Xem MỌI ca (mọi thu ngân): Chủ và người có "kho.duyet" (kế toán) — cùng nhóm với màn Đối chiếu cọc. Người gắn chi nhánh vẫn chỉ thấy chi nhánh mình. */
export const KHOA_BAT_BUOC_MO_CA = "ban.bat_buoc_mo_ca";
export const duocXemMoiCa = (nd: CoQuyen | null | undefined) => !!nd && (nd.vaiTro === "chu" || coQuyen(nd, "kho.duyet"));
export const duocVaoChotCa = (nd: CoQuyen | null | undefined) => !!nd && (coQuyen(nd, "ban.tao") || duocXemMoiCa(nd));

export type SoHeThong = { tien_mat: number; chuyen_khoan: number; quet_the: number; vi_dien_tu: number; ship_cod: number; hoan_tien_mat: number; hoan_khac: number; so_giao_dich: number };

/** Tiền mặt trong két theo hệ thống = đầu ca + thu tiền mặt − hoàn tiền mặt (giống trigger 0423). */
export const tienMatLyThuyet = (tienDauCa: number, s: Pick<SoHeThong, "tien_mat" | "hoan_tien_mat">) => Number(tienDauCa) + Number(s.tien_mat) - Number(s.hoan_tien_mat);

/** Gợi ý tiền mặt đầu ca = tiền đếm thực lúc chốt của ca gần nhất ở chi nhánh (két bàn giao lại). */
export const goiYTienDauCa = (caTruoc: { tien_mat_dem: number | null } | null | undefined) => (caTruoc?.tien_mat_dem == null ? 0 : Number(caTruoc.tien_mat_dem));

/** Lệch thì bắt buộc ghi chú (DB cũng chặn). */
export function loiChotCa(chenhLech: number, ghiChu: string): string | null {
  return chenhLech !== 0 && !ghiChu.trim() ? `Tiền đếm lệch ${chenhLech.toLocaleString("vi-VN")} đ so với hệ thống, ghi chú lý do trước khi chốt.` : null;
}

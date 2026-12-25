// Kế toán đợt 2 (mục 10.2): phần thuần của "Nhật ký sửa/xoá" — header dấu vết, quyền xem, che cột giá vốn, nhãn.

export const HEADER_NHAT_KY = "x-amia-nhat-ky";
export const LY_DO_TOI_THIEU = 10;

/** Lý do sửa / huỷ chứng từ: trả câu lỗi nếu ngắn quá, null nếu được. */
export const loiLyDo = (lyDo: string, viec: string) => (lyDo.trim().length < LY_DO_TOI_THIEU ? `Ghi lý do ${viec} ít nhất ${LY_DO_TOI_THIEU} ký tự.` : null);

/** Giá trị header: base64(JSON) vì header HTTP không chở được chữ tiếng Việt. DB giải ở hàm ghi_nhat_ky_sua (0434). */
export const giaTriDauVet = (nguoi: string, lyDo?: string | null, ip?: string | null) =>
  Buffer.from(JSON.stringify({ nguoi, ly_do: lyDo?.trim().slice(0, 500) || undefined, ip: ip || undefined }), "utf8").toString("base64");

/** Chỉ Chủ và Kế toán trưởng (bảng quyền mục 0.1: xem_nhat_ky_sua_xoa). */
export const duocXemNhatKy = (vaiTro: string, nhanVienId: string, keToanTruong: string | null | undefined) => vaiTro === "chu" || (!!keToanTruong && keToanTruong === nhanVienId);

export const NHAN_BANG: Record<string, string> = {
  hoa_don: "Hoá đơn", hoa_don_dong: "Dòng hoá đơn", thanh_toan: "Phiếu thu / hoàn", so_quy: "Sổ quỹ", kho_so_cai: "Sổ kho",
  ncc_so_cai: "Công nợ nhà cung cấp", phieu_kiem_ke_dong: "Dòng kiểm kê", san_pham: "Giá sản phẩm", the_khach: "Thẻ khách", bang_luong_dong: "Dòng lương",
};
export const NHAN_HANH_DONG: Record<string, string> = { sua: "Sửa", huy: "Huỷ", xoa: "Xoá" };

export type Cot = Record<string, unknown> | null;

const laCotGiaVon = (bang: string, cot: string) =>
  cot === "gia_nhap_don_vi" || cot.startsWith("gia_von") || (cot === "don_gia" && bang === "kho_so_cai");

/** Bỏ cột giá vốn / giá nhập khỏi trước-sau khi người xem không có quyền gia_von.xem. */
export function cheGiaVon(bang: string, du: Cot, xemDuoc: boolean): Cot {
  if (!du || xemDuoc) return du;
  return Object.fromEntries(Object.entries(du).filter(([k]) => !laCotGiaVon(bang, k)));
}

const chu = (v: unknown) => (v === null || v === undefined || v === "" ? "(trống)" : typeof v === "object" ? JSON.stringify(v) : String(v));

/** Các dòng "cột: cũ thành mới" để hiện trên màn. Xoá thì chỉ có giá trị cũ. */
export function dongThayDoi(truoc: Cot, sau: Cot, xoa: boolean): { cot: string; cu: string; moi: string | null }[] {
  const khoa = Object.keys(xoa ? truoc ?? {} : sau ?? {});
  return khoa.filter((k) => k !== "id").map((k) => ({ cot: k, cu: chu(truoc?.[k]), moi: xoa ? null : chu(sau?.[k]) }));
}

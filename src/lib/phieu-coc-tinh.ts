// Phần tính thuần của phiếu cọc (0371) — không đụng DB, để test được (rà soát T02, 24/12/2026).

/** Trạng thái lịch còn "sắp tới / đang làm" — lịch được phép gắn vào phiếu cọc khi tự chọn. */
export const TT_LICH_CON_HIEU_LUC = ["chua_xac_nhan", "da_xac_nhan", "cho_phuc_vu", "dang_phuc_vu"] as const;
/** Lịch sắp tới tính từ khoảng này trước "bây giờ" (khách vừa tới, lịch đã bắt đầu vẫn tính). */
export const LUI_GIO_LICH_SAP_TOI = 3 * 3600e3;

export type LichCoc = { id: string; khach_id: string; chi_nhanh_id: string; bat_dau: string; trang_thai: string; huy_luc: string | null; la_lich_su?: boolean | null };

export type KetQuaChonLich = {
  lichId: string | null;
  /** lich_don = đúng lịch thu ngân chọn trên đơn; mot_lich = khách chỉ có đúng 1 lịch sắp tới ở cơ sở này;
   *  khong_lich = không có lịch; nhieu_lich = nhiều lịch, KHÔNG tự chọn (cần người chọn); lich_don_sai = lịch trên đơn không thuộc khách / cơ sở hoặc đã huỷ. */
  lyDo: "lich_don" | "mot_lich" | "khong_lich" | "nhieu_lich" | "lich_don_sai";
  /** Số lịch sắp tới hợp lệ của khách ở đúng cơ sở (không tính lịch trên đơn). */
  soUngVien: number;
};

const chuaHuy = (l: LichCoc) => !l.huy_luc && l.trang_thai !== "huy" && !l.la_lich_su;

/** Lịch trên đơn (thu ngân xác nhận) hợp lệ để gắn cọc: đúng khách, đúng cơ sở, chưa huỷ, không phải lịch nhập lịch sử.
 *  Không xét trạng thái "hoàn thành" vì chính lúc chốt đơn lịch được chuyển sang hoàn thành. */
export function lichDonHopLe(l: LichCoc | null | undefined, khachId: string, chiNhanhId: string): l is LichCoc {
  return !!l && l.khach_id === khachId && l.chi_nhanh_id === chiNhanhId && chuaHuy(l);
}

/** Lọc lịch ứng viên: đúng khách + đúng cơ sở, chưa huỷ, còn hiệu lực, bắt đầu từ (bây giờ - 3 giờ). */
export function locLichUngVien(ds: LichCoc[], khachId: string, chiNhanhId: string, bayGioMs: number): LichCoc[] {
  const tu = bayGioMs - LUI_GIO_LICH_SAP_TOI;
  const thay = new Set<string>();
  return ds.filter((l) => {
    if (thay.has(l.id)) return false;
    thay.add(l.id);
    return l.khach_id === khachId && l.chi_nhanh_id === chiNhanhId && chuaHuy(l)
      && (TT_LICH_CON_HIEU_LUC as readonly string[]).includes(l.trang_thai) && Date.parse(l.bat_dau) >= tu;
  });
}

/** Chọn lịch gắn vào phiếu cọc. Có lịch trên đơn thì CHỈ dùng lịch đó (sai khách / cơ sở / đã huỷ thì để trống, không tự lấy lịch khác).
 *  Không có lịch trên đơn: đúng 1 lịch ứng viên mới tự gắn; nhiều lịch thì để trống chờ người chọn. */
export function chonLichChoCoc(p: { khachId: string; chiNhanhId: string; lichDonId: string | null; lichDon: LichCoc | null; ungVien: LichCoc[]; bayGioMs: number }): KetQuaChonLich {
  const uv = locLichUngVien(p.ungVien, p.khachId, p.chiNhanhId, p.bayGioMs);
  if (p.lichDonId) {
    const ok = lichDonHopLe(p.lichDon && p.lichDon.id === p.lichDonId ? p.lichDon : null, p.khachId, p.chiNhanhId);
    return ok ? { lichId: p.lichDonId, lyDo: "lich_don", soUngVien: uv.length } : { lichId: null, lyDo: "lich_don_sai", soUngVien: uv.length };
  }
  if (uv.length === 1) return { lichId: uv[0].id, lyDo: "mot_lich", soUngVien: 1 };
  return { lichId: null, lyDo: uv.length ? "nhieu_lich" : "khong_lich", soUngVien: uv.length };
}

/** Câu ghi vào phiếu cọc / báo thu ngân khi chưa gắn được lịch. Rỗng = đã gắn lịch hoặc không cần ghi. */
export function ghiChuLichCoc(k: KetQuaChonLich): string {
  if (k.lyDo === "nhieu_lich") return `Khách có ${k.soUngVien} lịch sắp tới ở cơ sở này, chưa tự gắn lịch: cần chọn đúng lịch cho phiếu cọc.`;
  if (k.lyDo === "lich_don_sai") return "Lịch trên đơn không thuộc khách / cơ sở này hoặc đã huỷ nên phiếu cọc chưa gắn lịch.";
  return "";
}

/** Số tiền cọc của một dòng hoá đơn (giống lúc chốt đơn: đơn giá × số lượng − giảm). */
export const tienDongCoc = (d: { don_gia: number; so_luong: number; giam_gia: number }) => Number(d.don_gia) * Number(d.so_luong) - Number(d.giam_gia ?? 0);

export type DongCocDoiChieu = { dongId: string; hoaDonId: string; soTien: number };
export type CocThieu = DongCocDoiChieu & { theId: string | null; thieu: "the" | "phieu" };

/** Đối chiếu từng dòng cọc thuộc diện theo dõi với thẻ tiền đã cấp và phiếu cọc:
 *  thiếu thẻ (chốt đơn chưa cấp thẻ — tạo bù không sửa được, cần kiểm tay) hoặc có thẻ mà thiếu phiếu (tạo bù được). Dòng tiền ≤ 0 bỏ qua. */
export function doiChieuCocThieuPhieu(dong: DongCocDoiChieu[], the: { id: string; hoa_don_dong_id: string | null }[], phieu: { the_id: string | null }[]): CocThieu[] {
  const theTheoDong = new Map<string, string>();
  for (const t of the) if (t.hoa_don_dong_id) theTheoDong.set(t.hoa_don_dong_id, t.id);
  const coPhieu = new Set(phieu.map((p) => p.the_id).filter((x): x is string => !!x));
  const ra: CocThieu[] = [];
  for (const d of dong) {
    if (!(d.soTien > 0)) continue;
    const theId = theTheoDong.get(d.dongId) ?? null;
    if (!theId) ra.push({ ...d, theId: null, thieu: "the" });
    else if (!coPhieu.has(theId)) ra.push({ ...d, theId, thieu: "phieu" });
  }
  return ra;
}

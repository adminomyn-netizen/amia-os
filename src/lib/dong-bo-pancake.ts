// 2.5 CRM Đợt 2 (Sếp chốt câu 9: giữ đồng bộ Pancake trên Mac, KHÔNG chuyển máy chủ, không thuê gì): cảnh báo trên phần mềm khi đồng bộ ngừng quá 30 phút.
// Mốc lấy từ dong_bo_nhip (0429; mỗi lượt đồng bộ ghi lan_chay / lan_ok). Phần THUẦN, có test.

export const PHUT_NGUNG = 30;
export const TEN_DONG_BO: Record<string, string> = { "pancake-lead": "Pancake → Hộp Lead", "pancake-hop-thu": "Pancake → Hộp thư" };

export type NhipDongBo = { ten: string; lan_chay: string; lan_ok: string | null; loi: string | null };
export type TinhTrangDongBo = { ten: string; nhan: string; ngung: boolean; phutTuLanOk: number | null; loi: string | null; lanOk: string | null };

/** Từng luồng đồng bộ đã từng ghi mốc: ngừng = chưa có lượt chạy được, hoặc lượt được cuối đã quá PHUT_NGUNG phút. */
export function tinhTrangDongBo(ds: NhipDongBo[], bay: number, phut = PHUT_NGUNG): TinhTrangDongBo[] {
  return ds.filter((x) => x.ten in TEN_DONG_BO).map((x) => {
    const ok = x.lan_ok ? Date.parse(x.lan_ok) : NaN;
    const phutTuLanOk = Number.isFinite(ok) ? Math.max(0, Math.floor((bay - ok) / 60e3)) : null;
    return { ten: x.ten, nhan: TEN_DONG_BO[x.ten], ngung: phutTuLanOk == null || phutTuLanOk > phut, phutTuLanOk, loi: x.loi, lanOk: x.lan_ok };
  }).sort((a, b) => a.ten.localeCompare(b.ten));
}

/** "35 phút" / "2,5 giờ" / "3 ngày". */
export function thoiGianDep(phut: number): string {
  if (phut < 60) return `${phut} phút`;
  if (phut < 1440) return `${(phut / 60).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ`;
  return `${Math.floor(phut / 1440)} ngày`;
}

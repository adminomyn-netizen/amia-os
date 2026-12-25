// Cảnh báo khi việc kéo chi phí Meta Ads (cron 05:30 mỗi sáng, /api/cron/meta-ads) ngừng. Mốc ở dong_bo_nhip tên 'meta-ads' (route ghi mỗi lần chạy).
// 25/12/2026: phát hiện từ 17/11 Meta trả lỗi #200 (mất quyền ads_read) mà phần mềm không báo gì, nên chi phí QC đứng ở 06/11. Phần THUẦN, có test.
import type { NhipDongBo } from "@/lib/dong-bo-pancake";

export const GIO_NGUNG_META = 36; // cron chạy mỗi ngày một lần; quá 36 giờ chưa có lượt được là ngừng

export type TinhTrangMeta = { ngung: boolean; lanOk: string | null; gioTuLanOk: number | null; loi: string | null; goiY: string | null };

/** Chưa có mốc → null (bản cũ chưa ghi mốc, không báo nhầm). Có lỗi hoặc lượt được cuối quá GIO_NGUNG_META giờ → ngung. */
export function tinhTrangMeta(x: NhipDongBo | null | undefined, bay: number, gio = GIO_NGUNG_META): TinhTrangMeta | null {
  if (!x) return null;
  const ok = x.lan_ok ? Date.parse(x.lan_ok) : NaN;
  const gioTuLanOk = Number.isFinite(ok) ? Math.max(0, Math.floor((bay - ok) / 3600e3)) : null;
  const ngung = !!x.loi || gioTuLanOk == null || gioTuLanOk > gio;
  return { ngung, lanOk: x.lan_ok, gioTuLanOk, loi: x.loi, goiY: goiYLoiMeta(x.loi) };
}

/** Dịch lỗi Meta hay gặp ra việc cần làm. */
export function goiYLoiMeta(loi: string | null | undefined): string | null {
  if (!loi) return null;
  if (/#200|ads_read|ads_management|permission/i.test(loi)) return "Tài khoản đọc số của phần mềm đã mất quyền xem tài khoản quảng cáo. Người quản trị Meta Business cần cấp lại quyền xem hiệu quả cho người dùng hệ thống của phần mềm.";
  if (/#190|token|OAuth/i.test(loi)) return "Khoá truy cập Meta đã hết hạn hoặc bị thu hồi. Cần tạo khoá mới cho người dùng hệ thống.";
  return null;
}

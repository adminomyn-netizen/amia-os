import type { MauCanhBao, TomTatChecklist } from "@/lib/jd-checklist-tinh";

const NEN: Record<MauCanhBao, string> = { xanh: "bg-nhan", vang: "bg-canh-bao", do: "bg-loi", chua: "bg-vien" };
export const NHAN_MAU: Record<MauCanhBao, string> = { xanh: "Đúng tiến độ", vang: "Quá giờ (vàng)", do: "Quá giờ lâu (đỏ)", chua: "Chưa có mục bắt buộc" };
export const pctGon = (t: TomTatChecklist) => (t.pct == null ? "—" : `${Math.round(t.pct * 100)}%`);

/** Thanh % mục bắt buộc đã xong; màu theo cảnh báo quá giờ (xanh / vàng / đỏ). */
export function ThanhPct({ t, cao = "h-2" }: { t: TomTatChecklist; cao?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-full bg-giay-tram ${cao}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((t.pct ?? 0) * 100)} aria-label="Phần trăm mục bắt buộc đã xong">
      <div className={`h-full ${NEN[t.mau]}`} style={{ width: `${Math.round((t.pct ?? 0) * 100)}%` }} />
    </div>
  );
}

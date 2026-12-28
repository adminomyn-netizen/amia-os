"use client";

import { useEffect } from "react";
import { keuTing } from "@/lib/keu-ting";

/** Sự kiện "beforeinstallprompt" của Chrome/Edge/Android (chưa có trong kiểu chuẩn của TypeScript). */
export type SuKienCai = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
declare global { interface Window { __amiaCai?: SuKienCai | null } }
export const SU_KIEN_CO_THE_CAI = "amia-co-the-cai";

/** Đăng ký service worker (chỉ bản chạy thật): tải nhanh tài nguyên tĩnh, trang dự phòng khi mất mạng và nhận thông báo đẩy.
 *  Giữ lại lời mời "Cài ứng dụng" của trình duyệt (bắn rất sớm, trước khi menu tài khoản kịp mở) để nút Cài trong menu dùng.
 *  Thông báo đẩy tới lúc đang mở AMIA trên màn hình: kêu "ting" như chuông trong app (trừ khi người dùng đã tắt tiếng). */
export function DangKyUngDung() {
  useEffect(() => {
    const giu = (e: Event) => { e.preventDefault(); window.__amiaCai = e as SuKienCai; window.dispatchEvent(new Event(SU_KIEN_CO_THE_CAI)); };
    const daCai = () => { window.__amiaCai = null; window.dispatchEvent(new Event(SU_KIEN_CO_THE_CAI)); };
    window.addEventListener("beforeinstallprompt", giu);
    window.addEventListener("appinstalled", daCai);
    const nhanTin = (e: MessageEvent) => {
      const d = e.data as { loai?: string; imLang?: boolean } | null;
      if (d?.loai === "amia-push" && !d.imLang && document.visibilityState === "visible") keuTing();
    };
    const coSw = "serviceWorker" in navigator;
    if (coSw) navigator.serviceWorker.addEventListener("message", nhanTin);
    if (process.env.NODE_ENV === "production" && coSw) {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* trình duyệt chặn: bỏ qua, app vẫn chạy bình thường */ });
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", giu);
      window.removeEventListener("appinstalled", daCai);
      if (coSw) navigator.serviceWorker.removeEventListener("message", nhanTin);
    };
  }, []);
  return null;
}

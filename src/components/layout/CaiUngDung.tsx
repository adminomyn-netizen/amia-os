"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { SU_KIEN_CO_THE_CAI } from "./DangKyUngDung";

type Kieu = "cho" | "da-cai" | "nut" | "ios" | "tay";

/** Cài AMIA OS như một ứng dụng (biểu tượng trên màn hình chính / thanh Dock, mở riêng cửa sổ, nhận thông báo đẩy ổn định hơn).
 *  Chrome/Edge/Android: nút Cài gọi hộp cài của trình duyệt. iPhone/iPad: hướng dẫn Chia sẻ → Thêm vào MH chính (bắt buộc để nhận thông báo).
 *  Đã mở từ biểu tượng (chế độ ứng dụng) thì ẩn. */
export function CaiUngDung() {
  const [kieu, setKieu] = useState<Kieu>("cho");
  const [loi, setLoi] = useState("");

  useEffect(() => {
    const xet = () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      if (standalone) return setKieu("da-cai");
      if (window.__amiaCai) return setKieu("nut");
      setKieu(/iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? "ios" : "tay");
    };
    const t = setTimeout(xet, 0);
    window.addEventListener(SU_KIEN_CO_THE_CAI, xet);
    return () => { clearTimeout(t); window.removeEventListener(SU_KIEN_CO_THE_CAI, xet); };
  }, []);

  if (kieu === "cho" || kieu === "da-cai") return null;
  const cai = async () => {
    const e = window.__amiaCai;
    if (!e) return setKieu("tay");
    setLoi("");
    try {
      await e.prompt();
      const { outcome } = await e.userChoice;
      window.__amiaCai = null;
      if (outcome === "accepted") setKieu("da-cai"); else setKieu("tay");
    } catch { setLoi("Trình duyệt chưa mở được hộp cài. Dùng menu trình duyệt → “Cài đặt ứng dụng”."); }
  };
  const ghiChu = kieu === "nut" ? "Có biểu tượng AMIA trên màn hình, mở nhanh như app và nhận thông báo ổn định hơn."
    : kieu === "ios" ? "iPhone/iPad: bấm nút Chia sẻ (ô vuông có mũi tên lên) ở Safari → “Thêm vào MH chính” → Thêm. Mở AMIA từ biểu tượng đó để bật thông báo."
    : "Chrome/Edge: bấm biểu tượng cài (màn hình có mũi tên) ở cuối thanh địa chỉ, hoặc menu ⋮ → “Cài đặt AMIA OS”. Android: menu ⋮ → “Thêm vào màn hình chính”.";
  return (
    <div className="border-t border-vien px-5 py-3.5">
      <div className="flex items-center gap-2">
        <Download strokeWidth={1.7} className="h-4 w-4 shrink-0 text-muc-3" aria-hidden />
        <span className="nhan-muc">Cài ứng dụng AMIA</span>
      </div>
      <p className="mt-1.5 text-[12.5px] leading-snug text-muc-3">{ghiChu}</p>
      {loi && <p role="status" className="mt-1.5 text-[12.5px] text-loi">{loi}</p>}
      {kieu === "nut" && (
        <button type="button" onClick={cai} className="mt-2.5 flex h-9 w-full items-center justify-center rounded-nho border border-nhan bg-nhan-nhat text-[13px] font-medium text-nhan-dam">Cài ứng dụng</button>
      )}
    </div>
  );
}

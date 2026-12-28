"use client";

import { useEffect, useState, useTransition } from "react";
import { Bell, BellOff } from "lucide-react";
import { dangKyThongBao, guiThuThongBao, huyThongBao, layKhoaThongBao } from "@/app/(app)/tai-khoan/thong-bao-actions";

type Dang = "cho" | "khong-ho-tro" | "ios-chua-cai" | "bi-chan" | "tat" | "bat";
const KHOA = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const chuyenKhoa = (b64: string) => { const p = "=".repeat((4 - (b64.length % 4)) % 4), r = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
/** "Để sau" ở biểu ngữ nhắc bật: nhớ trên máy này tới hết hạn hoãn (ms). */
const KHOA_HOAN = "amia_nhac_thong_bao_hoan";
const daHoan = () => { try { return Number(localStorage.getItem(KHOA_HOAN) ?? 0) > Date.now(); } catch { return false; } };
const hoan = (ngay: number) => { try { localStorage.setItem(KHOA_HOAN, String(Date.now() + ngay * 86_400_000)); } catch { /* chế độ riêng tư: chỉ ẩn lần này */ } };
const layReg = () => Promise.race([navigator.serviceWorker.ready, new Promise<null>((x) => setTimeout(() => x(null), 4000))]);

/** Bật/tắt thông báo đẩy cho thiết bị này (menu avatar + chuông): việc giao cho tôi, việc chờ tôi duyệt, lịch mới, khách chờ làm, phiếu cấp vật tư, tóm tắt 8 giờ sáng.
 *  Thông báo hiện lên màn hình kể cả khi đã đóng tab AMIA. iPhone phải "Thêm vào Màn hình chính" và mở app từ biểu tượng đó trước.
 *  `bieuNgu` = thẻ nhỏ nổi góc dưới nhắc bật khi mở app (không đẩy lệch bố cục trang); "Để sau" nhớ trên máy (`khachCho`: trị liệu/bác sĩ, hỏi lại sau 1 ngày; người khác sau 7 ngày). */
export function BatThongBao({ bieuNgu = false, khachCho = false }: { bieuNgu?: boolean; khachCho?: boolean } = {}) {
  const [dang, setDang] = useState<Dang>("cho");
  const [khoa, setKhoa] = useState(KHOA);
  const [anDi, setAnDi] = useState(false);
  const [thongBao, setThongBao] = useState("");
  const [xuLy, bat] = useTransition();

  useEffect(() => {
    const t = setTimeout(async () => {
      if (bieuNgu && daHoan()) return setAnDi(true);
      // Khoá công khai chưa gắn lúc dựng bản (chỉ đặt VAPID_PUBLIC_KEY trên hosting): hỏi máy chủ.
      let k = KHOA;
      if (!k) { k = await layKhoaThongBao().catch(() => ""); setKhoa(k); }
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window) || !k) return setDang(ios && !standalone ? "ios-chua-cai" : "khong-ho-tro");
      if (ios && !standalone) return setDang("ios-chua-cai");
      if (Notification.permission === "denied") return setDang("bi-chan");
      const reg = await layReg();
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      setDang(sub && Notification.permission === "granted" ? "bat" : "tat");
    }, 0);
    return () => clearTimeout(t);
  }, [bieuNgu]);

  const batLen = () => bat(async () => {
    setThongBao("");
    const quyen = await Notification.requestPermission();
    if (quyen !== "granted") return setDang(quyen === "denied" ? "bi-chan" : "tat");
    const reg = await layReg();
    if (!reg) return setThongBao("Thông báo chỉ hoạt động trên bản chạy thật của AMIA OS.");
    try {
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chuyenKhoa(khoa) });
      const kq = await dangKyThongBao(sub.toJSON(), navigator.userAgent);
      if (kq.loi) { await sub.unsubscribe(); return setThongBao(kq.loi); }
      setDang("bat"); setThongBao("Đã bật. Bấm “Gửi thử” để kiểm tra.");
    } catch { setThongBao("Trình duyệt chưa cho đăng ký thông báo. Thử lại hoặc dùng Chrome/Safari bản mới."); }
  });
  const tatDi = () => bat(async () => {
    const reg = await layReg(); const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) { await huyThongBao(sub.endpoint); await sub.unsubscribe(); }
    setDang("tat"); setThongBao("Đã tắt thông báo trên thiết bị này.");
  });
  const guiThu = () => bat(async () => { const kq = await guiThuThongBao(); setThongBao(kq.loi ?? `Đã gửi tới ${kq.thietBi} thiết bị. Vài giây nữa sẽ hiện.`); });

  if (dang === "cho") return null;
  // Thẻ nhắc bật khi mở app. Trị liệu/bác sĩ: chị Diệu Thuý 17/11/2026 (trị liệu không nhận thông báo khách chờ vì nút nằm sâu trong menu avatar).
  // Sếp 28/12/2026: mọi người đều được nhắc. Nổi ở góc dưới để không đẩy lệch bố cục các màn (nhất là màn kế toán).
  if (bieuNgu) {
    if (anDi || dang === "bat" || dang === "khong-ho-tro") return null;
    const deSau = () => { hoan(khachCho ? 1 : 7); setAnDi(true); };
    const tieuDe = dang === "ios-chua-cai" ? "Cài AMIA để nhận thông báo" : dang === "bi-chan" ? "Thông báo AMIA đang bị chặn" : khachCho ? "Chưa nhận được thông báo khách chờ làm" : "Bật thông báo AMIA trên thiết bị này";
    const loiNhan = dang === "bi-chan" ? "Vào cài đặt trang web (biểu tượng ổ khoá cạnh địa chỉ), cho phép “Thông báo” rồi tải lại trang."
      : dang === "ios-chua-cai" ? "iPhone/iPad: bấm nút Chia sẻ (ô vuông có mũi tên) → “Thêm vào MH chính”, mở AMIA từ biểu tượng mới rồi bấm Bật thông báo."
      : khachCho ? "Bật để điện thoại báo ngay khi thu ngân chuyển khách cho bạn, kể cả khi không mở app."
      : "Việc mới giao, việc chờ bạn duyệt, lịch mới… sẽ hiện ngay trên màn hình kèm tiếng báo, kể cả khi đã đóng tab.";
    return (
      <div role="region" aria-label="Nhắc bật thông báo" className="khong-in fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[44] rounded-vua border border-canh-bao/40 bg-giay px-4 py-3 shadow-[0_12px_32px_-12px_rgba(6,26,23,0.45)] sm:left-auto sm:right-6 sm:w-[380px] lg:bottom-6">
        <div className="flex items-start gap-2.5">
          <BellOff strokeWidth={1.8} className="mt-0.5 h-4.5 w-4.5 shrink-0 text-canh-bao" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-muc">{tieuDe}</p>
            <p className="mt-0.5 text-[13px] leading-snug text-muc-2">{loiNhan}</p>
            {thongBao && <p role="status" className="mt-1 text-[13px] text-nhan-dam">{thongBao}</p>}
            <div className="mt-2.5 flex gap-2">
              {dang === "tat" && <button type="button" disabled={xuLy} onClick={batLen} className="h-9 rounded-nho bg-nhan px-4 text-[13.5px] font-medium text-white disabled:opacity-50">{xuLy ? "Đang bật" : "Bật thông báo"}</button>}
              <button type="button" onClick={deSau} className="h-9 rounded-nho border border-vien px-3 text-[13px] text-muc-2">Để sau</button>
            </div>
          </div>
        </div>
      </div>
    );
  }
  const Icon = dang === "bat" ? Bell : BellOff;
  const ghiChu = dang === "bat" ? "Đang bật: việc giao cho tôi, việc chờ tôi duyệt, lịch mới, khách chờ làm, phiếu cấp vật tư và tóm tắt 8 giờ sáng."
    : dang === "tat" ? "Việc giao cho tôi, việc chờ tôi duyệt, lịch mới… hiện ngay trên màn hình kèm tiếng báo, kể cả khi đã đóng tab."
    : dang === "bi-chan" ? "Trình duyệt đang chặn thông báo. Mở cài đặt trang web, cho phép “Thông báo” rồi tải lại."
    : dang === "ios-chua-cai" ? "iPhone/iPad cần cài AMIA trước: bấm Chia sẻ → “Thêm vào MH chính”, mở AMIA từ biểu tượng đó rồi bật thông báo."
    : "Thiết bị hoặc trình duyệt này chưa hỗ trợ thông báo đẩy.";
  const nut = "flex h-9 flex-1 items-center justify-center rounded-nho border text-[13px] disabled:opacity-50";
  return (
    <div className="border-t border-vien px-5 py-3.5">
      <div className="flex items-center gap-2">
        <Icon strokeWidth={1.7} className={`h-4 w-4 shrink-0 ${dang === "bat" ? "text-nhan-dam" : "text-muc-3"}`} aria-hidden />
        <span className="nhan-muc">Thông báo trên thiết bị này</span>
      </div>
      <p className="mt-1.5 text-[12.5px] leading-snug text-muc-3">{ghiChu}</p>
      {thongBao && <p role="status" className="mt-1.5 text-[12.5px] text-nhan-dam">{thongBao}</p>}
      {(dang === "tat" || dang === "bat") && (
        <div className="mt-2.5 flex gap-2">
          {dang === "tat" && <button type="button" disabled={xuLy} onClick={batLen} className={`${nut} border-nhan bg-nhan-nhat font-medium text-nhan-dam`}>{xuLy ? "Đang bật" : "Bật thông báo"}</button>}
          {dang === "bat" && <>
            <button type="button" disabled={xuLy} onClick={guiThu} className={`${nut} border-vien text-muc-2 hover:bg-giay-tram`}>Gửi thử</button>
            <button type="button" disabled={xuLy} onClick={tatDi} className={`${nut} border-vien text-muc-2 hover:bg-giay-tram`}>Tắt</button>
          </>}
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, PartyPopper } from "lucide-react";
import { chucMung } from "@/app/(app)/vinh-danh/actions";
import { NUT_CHINH } from "@/components/ui/dinh-dang";
import { CO_THE, LOGO_THE, phanTramDat, svgThe, VONG_ANH, type TheThanhTich } from "@/lib/khen-thuong-tinh";

const urlSvg = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
const taiAnh = (src: string) => new Promise<HTMLImageElement>((xong, loi) => { const a = new Image(); a.onload = () => xong(a); a.onerror = () => loi(new Error("Không vẽ được ảnh")); a.src = src; });
const dataUrl = async (src: string) => {
  const b = await (await fetch(src)).blob();
  return new Promise<string>((xong, loi) => { const d = new FileReader(); d.onload = () => xong(String(d.result)); d.onerror = () => loi(d.error); d.readAsDataURL(b); });
};
const phongTrang = () => getComputedStyle(document.body).fontFamily;

/** Ảnh SVG không dùng được phông của trang: nhúng kèm đúng các phông ứng dụng đang dùng (Roboto). Lỗi thì dùng phông máy. */
async function kieuChuNhung(phong: string): Promise<string> {
  const ten = phong.split(",")[0].replace(/["']/g, "").trim();
  const luat: { css: string; goc: string }[] = [];
  for (const sh of Array.from(document.styleSheets)) {
    try {
      for (const r of Array.from(sh.cssRules)) {
        if (r instanceof CSSFontFaceRule && r.style.getPropertyValue("font-family").replace(/["']/g, "").trim() === ten) luat.push({ css: r.cssText, goc: sh.href ?? location.href });
      }
    } catch { /* bảng kiểu khác nguồn: bỏ qua */ }
  }
  const ra = await Promise.all(luat.map(async ({ css, goc }) => {
    const u = css.match(/url\("?([^")]+)"?\)/)?.[1];
    return u ? css.replace(u, await dataUrl(new URL(u, goc).href)) : "";
  }));
  return ra.join("");
}

/** Vẽ thẻ ra PNG. Ảnh đại diện vẽ thêm lần nữa lên canvas vì có trình duyệt bỏ qua ảnh lồng trong SVG. */
export async function veThePng(t: TheThanhTich): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = CO_THE.rong; c.height = CO_THE.cao;
  const g = c.getContext("2d")!;
  const phongChu = phongTrang();
  const [logo, kieuChu] = await Promise.all([dataUrl(LOGO_THE).catch(() => undefined), kieuChuNhung(phongChu).catch(() => "")]);
  g.drawImage(await taiAnh(urlSvg(svgThe(t, { logo, kieuChu, phongChu }))), 0, 0);
  if (t.anh) {
    const a = await taiAnh(t.anh).catch(() => null);
    if (a) {
      const { x, y, r } = VONG_ANH, canh = Math.min(a.width, a.height);
      g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
      g.drawImage(a, (a.width - canh) / 2, (a.height - canh) / 2, canh, canh, x - r, y - r, r * 2, r * 2);
      g.restore();
    }
  }
  return new Promise((xong, loi) => c.toBlob((b) => (b ? xong(b) : loi(new Error("Không tạo được ảnh"))), "image/png"));
}

/** Thẻ hiện ngay trong trang (dùng phông của ứng dụng); con số % và thanh tiến độ chạy lên khi `chay`. */
function TheSvg({ t, chay }: { t: TheThanhTich; chay?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => ({ __html: svgThe(t, { logo: LOGO_THE, phongChu: "var(--font-sans)" }).replace("<svg ", '<svg style="display:block;width:100%;height:auto" ') }), [t]);
  useEffect(() => {
    if (!chay || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const so = ref.current?.querySelector("[data-pct]"), thanh = ref.current?.querySelector("[data-thanh]");
    if (!so || !thanh) return;
    const dich = Number(so.getAttribute("data-pct")), dai = Number(thanh.getAttribute("data-thanh"));
    let id = 0, dau = 0;
    const buoc = (luc: number) => {
      dau ||= luc;
      const p = Math.min(1, (luc - dau) / 1200), em = 1 - (1 - p) ** 3;
      so.textContent = String(Math.round(dich * em));
      thanh.setAttribute("width", (dai * em).toFixed(1));
      if (p < 1) id = requestAnimationFrame(buoc);
    };
    id = requestAnimationFrame(buoc);
    return () => { cancelAnimationFrame(id); so.textContent = String(dich); thanh.setAttribute("width", String(dai)); };
  }, [chay, html]);
  return <div ref={ref} role="img" aria-label={`Sale ${t.ten} đạt ${phanTramDat(t.thuc, t.mucTieu)}% target`} dangerouslySetInnerHTML={html} />;
}

/** Thẻ thành tích + nút Chúc mừng, Sao chép ảnh (dán vào Zalo). */
export function TheThanhTichKem({ t, chay, saukhiChuc }: { t: TheThanhTich; chay?: boolean; saukhiChuc?: () => void }) {
  const [daChuc, setDaChuc] = useState(t.daChuc);
  const [tin, setTin] = useState("");

  async function chuc() {
    setDaChuc(true); setTin("");
    const kq = await chucMung(t.id).catch(() => ({ loi: "Chưa gửi được, thử lại." }));
    if (kq.loi) { setDaChuc(false); setTin(kq.loi); return; }
    saukhiChuc?.();
  }
  async function saoChep() {
    setTin("");
    const png = veThePng(t);
    try {
      // Đưa Promise vào ClipboardItem ngay trong lượt bấm: Safari đòi như vậy.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
      setTin("Đã sao chép ảnh, mở Zalo và dán.");
    } catch {
      try {
        const u = URL.createObjectURL(await png), a = document.createElement("a");
        a.href = u; a.download = "vinh-danh.png"; a.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
        setTin("Máy này không cho sao chép ảnh, đã tải ảnh về.");
      } catch { setTin("Chưa tạo được ảnh, thử lại."); }
    }
  }

  return (
    <div className="flex w-full flex-col gap-2.5">
      <div className="kt-the overflow-hidden rounded-hop"><TheSvg t={t} chay={chay} /></div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={chuc} disabled={daChuc} className={`${NUT_CHINH} inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap !px-2`}><PartyPopper className="h-[18px] w-[18px]" />{daChuc ? "Đã chúc mừng" : "Chúc mừng"}</button>
        <button type="button" onClick={saoChep} className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-nho border border-vien bg-giay-sang px-2 text-[14px] font-semibold text-nhan-dam hover:bg-nhan-nhat"><Copy className="h-[18px] w-[18px]" />Sao chép ảnh</button>
      </div>
      {t.chucMung.length > 0 && <p className="rounded-nho bg-giay-sang px-3 py-1.5 text-center text-[13px] text-muc-2">Đã chúc mừng ({t.chucMung.length}): {t.chucMung.join(", ")}</p>}
      {tin && <p role="status" className="rounded-nho bg-giay-sang px-3 py-1.5 text-center text-[13px] text-muc-2">{tin}</p>}
    </div>
  );
}

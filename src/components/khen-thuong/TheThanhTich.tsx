"use client";

import { useMemo, useState } from "react";
import { Copy, PartyPopper } from "lucide-react";
import { chucMung } from "@/app/(app)/vinh-danh/actions";
import { NUT_CHINH, NUT_PHU } from "@/components/ui/dinh-dang";
import { CO_THE, svgThe, VONG_ANH, type TheThanhTich } from "@/lib/khen-thuong-tinh";

const urlSvg = (s: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
const taiAnh = (src: string) => new Promise<HTMLImageElement>((xong, loi) => { const a = new Image(); a.onload = () => xong(a); a.onerror = () => loi(new Error("Không vẽ được ảnh")); a.src = src; });

/** Vẽ thẻ ra PNG. Ảnh đại diện vẽ thêm lần nữa lên canvas vì có trình duyệt bỏ qua ảnh lồng trong SVG. */
async function veThePng(t: TheThanhTich): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = CO_THE.rong; c.height = CO_THE.cao;
  const g = c.getContext("2d")!;
  g.drawImage(await taiAnh(urlSvg(svgThe(t))), 0, 0);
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

/** Thẻ thành tích + nút Chúc mừng, Sao chép ảnh (dán vào Zalo). */
export function TheThanhTichKem({ t, saukhiChuc }: { t: TheThanhTich; saukhiChuc?: () => void }) {
  const src = useMemo(() => urlSvg(svgThe(t)), [t]);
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
    <div className="flex w-full flex-col gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`Sale ${t.ten} đạt target`} className="block aspect-square h-auto w-full rounded-nho" />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={chuc} disabled={daChuc} className={`${NUT_CHINH} inline-flex items-center gap-1.5`}><PartyPopper className="h-4 w-4" />{daChuc ? "Đã chúc mừng" : "Chúc mừng"}</button>
        <button type="button" onClick={saoChep} className={`${NUT_PHU} inline-flex items-center gap-1.5`}><Copy className="h-4 w-4" />Sao chép ảnh</button>
      </div>
      {t.chucMung.length > 0 && <p className="text-[13px] text-muc-2">Đã chúc mừng ({t.chucMung.length}): {t.chucMung.join(", ")}</p>}
      {tin && <p role="status" className="text-[13px] text-muc-2">{tin}</p>}
    </div>
  );
}

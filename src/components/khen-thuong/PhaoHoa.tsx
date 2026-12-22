"use client";

import { useEffect, useRef } from "react";

const MAU = ["#d9b877", "#f3dfae", "#14a394", "#e8794a", "#ffffff", "#ba9551"];
type Hat = { x: number; y: number; vx: number; vy: number; song: number; mau: string; rong: number; cao: number; goc: number; xoay: number };

/** Pháo hoa + vụn giấy rơi trên canvas khoảng 6 giây; không chặn bấm chuột; tắt khi máy đặt "giảm chuyển động". */
export function PhaoHoa() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d");
    if (!c || !g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    c.width = c.clientWidth; c.height = c.clientHeight;
    const chon = () => MAU[Math.floor(Math.random() * MAU.length)];
    const giay = (x: number, y: number, vx: number, vy: number, song: number, mau: string): Hat =>
      ({ x, y, vx, vy, song, mau, rong: 5 + Math.random() * 5, cao: 8 + Math.random() * 8, goc: Math.random() * 6.3, xoay: (Math.random() - 0.5) * 0.25 });
    let hat: Hat[] = [], khung = 0, id = 0;
    const no = () => {
      const trai = Math.random() < 0.5, x = c.width * (trai ? 0.08 + Math.random() * 0.22 : 0.7 + Math.random() * 0.22), y = c.height * (0.12 + Math.random() * 0.45), mau = chon();
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2, v = 2 + Math.random() * 4;
        hat.push({ ...giay(x, y, Math.cos(a) * v, Math.sin(a) * v, 1, mau), rong: 4, cao: 4 });
      }
    };
    const ve = () => {
      if (khung % 30 === 0 && khung < 270) no();
      if (khung % 3 === 0 && khung < 270) hat.push(giay(Math.random() * c.width, -16, (Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2, 3, chon()));
      khung++;
      g.clearRect(0, 0, c.width, c.height);
      hat = hat.filter((h) => h.song > 0 && h.y < c.height + 20);
      for (const h of hat) {
        const roi = h.song > 1;
        h.x += h.vx; h.y += h.vy; h.goc += h.xoay;
        if (!roi) { h.vy += 0.05; h.vx *= 0.975; h.vy *= 0.985; }
        h.song -= roi ? 0.006 : 0.013;
        g.save(); g.translate(h.x, h.y); g.rotate(h.goc); g.globalAlpha = Math.max(0, Math.min(1, h.song)); g.fillStyle = h.mau;
        g.fillRect(-h.rong / 2, -h.cao / 2, h.rong, h.cao * (0.35 + 0.65 * Math.abs(Math.cos(h.goc * 2))));
        g.restore();
      }
      if (khung < 270 || hat.length) id = requestAnimationFrame(ve);
    };
    id = requestAnimationFrame(ve);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />;
}

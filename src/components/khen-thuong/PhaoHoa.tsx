"use client";

import { useEffect, useRef } from "react";

const MAU = ["#f0c868", "#d9ab4e", "#f3dfae", "#e8794a", "#fbf6ee"];
type Hat = { x: number; y: number; vx: number; vy: number; song: number; mau: string };

/** Pháo hoa vẽ trên canvas khoảng 5 giây; không chặn bấm chuột; tắt khi máy đặt "giảm chuyển động". */
export function PhaoHoa() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d");
    if (!c || !g || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    c.width = c.clientWidth; c.height = c.clientHeight;
    let hat: Hat[] = [], khung = 0, id = 0;
    const no = () => {
      const x = c.width * (0.1 + Math.random() * 0.8), y = c.height * (0.1 + Math.random() * 0.5), mau = MAU[Math.floor(Math.random() * MAU.length)];
      for (let i = 0; i < 60; i++) {
        const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 5;
        hat.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, song: 1, mau });
      }
    };
    const ve = () => {
      if (khung % 25 === 0 && khung < 240) no();
      khung++;
      g.clearRect(0, 0, c.width, c.height);
      hat = hat.filter((h) => h.song > 0);
      for (const h of hat) {
        h.x += h.vx; h.y += h.vy; h.vy += 0.06; h.vx *= 0.98; h.song -= 0.014;
        g.globalAlpha = Math.max(0, h.song); g.fillStyle = h.mau; g.fillRect(h.x, h.y, 4, 4);
      }
      if (khung < 240 || hat.length) id = requestAnimationFrame(ve);
    };
    id = requestAnimationFrame(ve);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}

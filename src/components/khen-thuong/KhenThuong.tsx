"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { TheThanhTich } from "@/lib/khen-thuong-tinh";
import { PhaoHoa } from "./PhaoHoa";
import { TheThanhTichKem } from "./TheThanhTich";

const KHOA = "khen-thuong-da-xem";
const NHIP_MS = 60_000;

function daXem(ngay: string): string[] {
  try { const x = JSON.parse(localStorage.getItem(KHOA) ?? "null"); return x?.ngay === ngay && Array.isArray(x.ids) ? x.ids : []; } catch { return []; }
}
function nhoDaXem(ngay: string, id: string) {
  try { localStorage.setItem(KHOA, JSON.stringify({ ngay, ids: [...new Set([...daXem(ngay), id])] })); } catch { /* trình duyệt chặn lưu: chấp nhận hiện lại */ }
}

/**
 * Hộp pháo hoa khi có người đạt mục tiêu ngày, cho mọi người đang mở ứng dụng. Mỗi máy xem mỗi thành tích một lần.
 * Hỏi lại mỗi 60 giây khi tab đang hiện, và ngay khi kênh 'canh-bao' báo có thay đổi (thu tiền, người mới đạt).
 */
export function KhenThuong() {
  const [du, setDu] = useState<{ ngay: string; ds: TheThanhTich[] }>({ ngay: "", ds: [] });
  const [dong, setDong] = useState<string[]>([]);

  const hoi = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const j = await fetch("/api/khen-thuong/hom-nay", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!j?.ds) return;
    setDu(j);
    setDong(daXem(j.ngay));
  }, []);

  useEffect(() => {
    let tre: ReturnType<typeof setTimeout> | undefined, lanCuoi = 0;
    // Gộp tín hiệu dồn dập, lệch nhau ngẫu nhiên giữa các máy.
    const hoiTre = () => { clearTimeout(tre); tre = setTimeout(() => { lanCuoi = Date.now(); void hoi(); }, Math.max(1500 + Math.random() * 3000, lanCuoi + 25_000 - Date.now())); };
    const dau = setTimeout(hoi, 1500), nhip = setInterval(hoi, NHIP_MS);
    const sb = createClient();
    const kenh = sb.channel("canh-bao").on("broadcast", { event: "doi" }, hoiTre).subscribe();
    document.addEventListener("visibilitychange", hoi);
    return () => { clearTimeout(dau); clearTimeout(tre); clearInterval(nhip); document.removeEventListener("visibilitychange", hoi); void sb.removeChannel(kenh); };
  }, [hoi]);

  const cho = du.ds.filter((t) => !dong.includes(t.id)).sort((a, b) => a.thuTu - b.thuTu);
  const t = cho[0];
  const dongThe = useCallback(() => {
    if (!t) return;
    nhoDaXem(du.ngay, t.id);
    setDong((d) => [...d, t.id]);
  }, [du.ngay, t]);
  useEffect(() => {
    if (!t) return;
    const phim = (e: KeyboardEvent) => { if (e.key === "Escape") dongThe(); };
    window.addEventListener("keydown", phim);
    return () => window.removeEventListener("keydown", phim);
  }, [t, dongThe]);

  if (!t) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Có người đạt target hôm nay" className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" onClick={dongThe}>
      <PhaoHoa key={t.id} />
      <div className="relative max-h-full w-full max-w-[420px] overflow-y-auto rounded-nho bg-white p-3" onClick={(e) => e.stopPropagation()}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[14px] font-semibold text-muc">Chúc mừng đạt target{cho.length > 1 ? ` (còn ${cho.length - 1} người nữa)` : ""}</p>
          <button type="button" onClick={dongThe} aria-label="Đóng" className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram"><X className="h-4 w-4" /></button>
        </div>
        <TheThanhTichKem key={t.id} t={t} saukhiChuc={hoi} />
      </div>
    </div>
  );
}

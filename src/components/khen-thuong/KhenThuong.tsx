"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { TheThanhTich } from "@/lib/khen-thuong-tinh";
import { PhaoHoa } from "./PhaoHoa";
import { TheThanhTichKem } from "./TheThanhTich";

const KHOA = "khen-thuong-da-xem";
const NHIP_MS = 120_000;
/** Kênh thời gian thực đã nối thì hẹn giờ chỉ là dự phòng. */
const NHIP_DA_NOI_MS = 5 * 60_000;
const TU_DONG_MS = 15_000;
/** Màn thu ngân không bị che: hộp chờ tới khi sang màn khác. */
const KHONG_CHE = ["/ban-hang"];

function daXem(ngay: string): string[] {
  try { const x = JSON.parse(localStorage.getItem(KHOA) ?? "null"); return x?.ngay === ngay && Array.isArray(x.ids) ? x.ids : []; } catch { return []; }
}
function nhoDaXem(ngay: string, id: string) {
  try { localStorage.setItem(KHOA, JSON.stringify({ ngay, ids: [...new Set([...daXem(ngay), id])] })); } catch { /* trình duyệt chặn lưu: chấp nhận hiện lại */ }
}

/**
 * Hộp pháo hoa khi có người đạt mục tiêu ngày, cho mọi người đang mở ứng dụng. Mỗi máy xem mỗi thành tích một lần.
 * Hỏi ngay khi kênh 'canh-bao' báo có thay đổi (thu tiền, người mới đạt); hẹn giờ dự phòng như chuông thông báo. Tự đóng sau 15 giây nếu không chạm vào.
 */
export function KhenThuong() {
  const duong = usePathname();
  const [du, setDu] = useState<{ ngay: string; ds: { id: string; thuTu: number }[] }>({ ngay: "", ds: [] });
  const [dong, setDong] = useState<string[]>([]);
  const [the, setThe] = useState<TheThanhTich | null>(null);
  const [giu, setGiu] = useState<string | null>(null);

  const hoi = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const j = await fetch("/api/khen-thuong/hom-nay", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!j?.ds) return;
    setDu(j);
    setDong(daXem(j.ngay));
  }, []);

  useEffect(() => {
    let tre: ReturnType<typeof setTimeout> | undefined, lanCuoi = 0, daNoi = false, hoiLuc = 0;
    // Gộp tín hiệu dồn dập, lệch nhau ngẫu nhiên giữa các máy.
    const hoiTre = () => { clearTimeout(tre); tre = setTimeout(() => { lanCuoi = hoiLuc = Date.now(); void hoi(); }, Math.max(1500 + Math.random() * 3000, lanCuoi + 25_000 - Date.now())); };
    const dau = setTimeout(hoi, 1500);
    const nhip = setInterval(() => { if (daNoi && Date.now() - hoiLuc < NHIP_DA_NOI_MS) return; hoiLuc = Date.now(); void hoi(); }, NHIP_MS);
    const sb = createClient();
    const kenh = sb.channel("canh-bao").on("broadcast", { event: "doi" }, hoiTre).subscribe((tt) => { daNoi = tt === "SUBSCRIBED"; });
    document.addEventListener("visibilitychange", hoi);
    return () => { clearTimeout(dau); clearTimeout(tre); clearInterval(nhip); document.removeEventListener("visibilitychange", hoi); void sb.removeChannel(kenh); };
  }, [hoi]);

  const cho = du.ds.filter((x) => !dong.includes(x.id));
  const id = KHONG_CHE.some((p) => duong.startsWith(p)) ? undefined : cho[0]?.id;

  const layThe = useCallback(async (ma: string) => {
    const j = await fetch(`/api/khen-thuong/the/${ma}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (j?.the) setThe(j.the);
  }, []);
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => void layThe(id), 0);
    return () => clearTimeout(t);
  }, [id, layThe]);

  const t = id && the?.id === id ? the : null;
  const dongThe = useCallback(() => {
    if (!id) return;
    nhoDaXem(du.ngay, id);
    setDong((d) => [...d, id]);
  }, [du.ngay, id]);
  const hienId = t?.id, dangGiu = hienId != null && giu === hienId;
  useEffect(() => {
    if (!hienId) return;
    const phim = (e: KeyboardEvent) => { if (e.key === "Escape") dongThe(); };
    window.addEventListener("keydown", phim);
    const hen = dangGiu ? undefined : setTimeout(dongThe, TU_DONG_MS);
    return () => { window.removeEventListener("keydown", phim); clearTimeout(hen); };
  }, [hienId, dangGiu, dongThe]);

  if (!t) return null;
  return <HopKhenThuong t={t} con={cho.length - 1} dong={dongThe} giu={() => setGiu(t.id)} saukhiChuc={() => void layThe(t.id)} />;
}

/** Phần hiển thị của hộp: nền tối, vụn giấy, thẻ và nút. */
export function HopKhenThuong({ t, con, dong, giu, saukhiChuc }: { t: TheThanhTich; con: number; dong: () => void; giu?: () => void; saukhiChuc?: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Có người đạt target hôm nay" className="kt-nen fixed inset-0 z-[90] flex overflow-y-auto p-4" onClick={dong}>
      <div className="relative m-auto w-full" style={{ maxWidth: "min(420px, max(300px, calc((100dvh - 190px) * 1080 / 1260)))" }} onClick={(e) => e.stopPropagation()} onPointerDown={giu}>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[13px] font-medium text-white/85">{con > 0 ? `Còn ${con} người nữa` : "Chúc mừng đạt target"}</p>
          <button type="button" onClick={dong} aria-label="Đóng" className="rounded-nho border border-white/30 bg-white/10 p-1.5 text-white hover:bg-white/20"><X className="h-4 w-4" /></button>
        </div>
        <TheThanhTichKem key={t.id} t={t} chay saukhiChuc={saukhiChuc} />
        <p className="pt-2 text-center"><Link href="/vinh-danh" onClick={dong} className="text-[13px] text-white/85 underline">Xem bảng Vinh danh</Link></p>
      </div>
      <PhaoHoa key={t.id} />
    </div>
  );
}

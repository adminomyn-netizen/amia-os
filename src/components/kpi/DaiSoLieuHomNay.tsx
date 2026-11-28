"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { CheckCircle2, Eye } from "lucide-react";
import { xacNhanDaXem } from "@/app/(app)/so-lieu-cua-toi/actions";
import type { DaiKpi } from "@/app/api/kpi/hom-nay/route";
import { gonTien } from "@/lib/kpi-chi-tieu-tinh";

const NHIP_MS = 3 * 60_000;
const MAU = { xanh: "border-nhan bg-nhan-nhat text-nhan-dam", vang: "border-canh-bao bg-canh-bao-nen text-canh-bao", do: "border-loi bg-loi-nen text-loi", chua: "border-vien bg-giay-tram text-muc-2" } as const;
const pc = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100).toLocaleString("vi-VN")}%`);

/**
 * Dải "Số liệu hôm nay" đứng trên đầu mọi trang cho người có chỉ tiêu tháng. KHÔNG phải hộp thoại: nằm trong dòng chảy của trang, không che, không bắt chuột, không khoá thao tác nào
 * (thu ngân vẫn bấm bình thường). Lần đầu mở app trong ngày dải mở rộng (4 kỳ) kèm nút "Đã xem" một chạm; bấm xong thu về một dòng.
 * Lấy số từ /api/kpi/hom-nay sau khi trang đã hiện (không chặn dựng trang); lỗi hay không có chỉ tiêu thì không hiện gì. Chỉ báo trong phần mềm, không gửi tin ra ngoài.
 */
export function DaiSoLieuHomNay() {
  const [d, setD] = useState<DaiKpi | null>(null);
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");

  const hoi = useCallback(() => {
    fetch("/api/kpi/hom-nay", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<DaiKpi>) : null)).then((j) => setD(j && "bat" in j ? j : null)).catch(() => { /* mất mạng: giữ như cũ */ });
  }, []);
  useEffect(() => {
    hoi();
    const t = setInterval(hoi, NHIP_MS);
    const khiHien = () => { if (document.visibilityState === "visible") hoi(); };
    document.addEventListener("visibilitychange", khiHien);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", khiHien); };
  }, [hoi]);

  if (!d || !d.bat) return null;
  const xem = () => { setLoi(""); bat(async () => { const r = await xacNhanDaXem().catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string })); if (r.ok) setD((x) => (x && x.bat ? { ...x, daXem: true } : x)); else setLoi(r.loi ?? "Chưa lưu được."); }); };

  const o = (nhan: string, m: { chiTieu: number | null; thuc: number; pct: number | null }) => (
    <div className="min-w-[120px] flex-1 rounded-nho bg-white/50 px-2.5 py-1.5"><p className="text-[11.5px] opacity-80">{nhan}</p><p className="text-[13.5px] font-semibold tabular-nums">{gonTien(m.thuc)}{m.chiTieu != null && <span className="font-normal opacity-80"> / {gonTien(m.chiTieu)}</span>}</p><p className="text-[11.5px] tabular-nums opacity-80">{m.chiTieu != null ? `đạt ${pc(m.pct)}` : "chưa có chỉ tiêu"}</p></div>
  );
  return (
    <div role="status" data-kpi-dai className={`mx-4 mt-3 rounded-hop border px-3 py-2 text-[13.5px] lg:mx-10 ${MAU[d.mau]}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="min-w-0 flex-1 font-medium">{d.cau}{d.mau === "do" && " Đang chậm so với tiến độ."}{d.mau === "vang" && " Hơi chậm so với tiến độ."}</span>
        <Link href="/so-lieu-cua-toi" className="shrink-0 underline">Số liệu của tôi</Link>
        {d.daXem ? <span className="inline-flex shrink-0 items-center gap-1 text-[12.5px] opacity-80"><CheckCircle2 className="h-4 w-4" aria-hidden />Đã xem</span> : (
          <button type="button" onClick={xem} disabled={dang} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-nho bg-nhan px-3.5 text-[13.5px] font-semibold text-white disabled:opacity-60"><Eye className="h-4 w-4" aria-hidden />{dang ? "Đang lưu..." : "Đã xem"}</button>
        )}
      </div>
      {!d.daXem && (
        <div className="mt-2 flex flex-wrap gap-2">
          {o("Hôm nay", d.ngay)}{o("Tháng này", d.thang)}{o("Quý này", d.quy)}{o("Năm nay", d.nam)}
        </div>
      )}
      {loi && <p className="mt-1 text-[12.5px]">{loi}</p>}
    </div>
  );
}

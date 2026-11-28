"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, Eye } from "lucide-react";
import { xacNhanDaXem } from "@/app/(app)/so-lieu-cua-toi/actions";

/** Nút "Đã xem số liệu hôm nay" dùng chung cho dải đầu trang, khối lớn ở trang chủ và trang Số liệu của tôi: bấm ở đâu thì mọi chỗ khác trên trang cùng chuyển thành "Đã xem" (sự kiện kpi-da-xem). Không chặn thao tác nào. */
export function NutDaXem({ daXem, lon }: { daXem: boolean; lon?: boolean }) {
  const [daBam, setXong] = useState(false);
  const xong = daXem || daBam;
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  useEffect(() => {
    const f = () => setXong(true);
    window.addEventListener("kpi-da-xem", f);
    return () => window.removeEventListener("kpi-da-xem", f);
  }, []);
  if (xong) return <span className={`inline-flex shrink-0 items-center gap-1 opacity-80 ${lon ? "text-[14px]" : "text-[12.5px]"}`}><CheckCircle2 className="h-4 w-4" aria-hidden />Đã xem hôm nay</span>;
  const bam = () => { setLoi(""); bat(async () => { const r = await xacNhanDaXem().catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string })); if (r.ok) { setXong(true); window.dispatchEvent(new Event("kpi-da-xem")); } else setLoi(r.loi ?? "Chưa lưu được."); }); };
  return (
    <span className="inline-flex shrink-0 flex-col items-end gap-0.5">
      <button type="button" onClick={bam} disabled={dang} className={`inline-flex items-center gap-1.5 rounded-nho bg-nhan font-semibold text-white disabled:opacity-60 ${lon ? "h-10 px-4 text-[14px]" : "h-9 px-3.5 text-[13.5px]"}`}><Eye className="h-4 w-4" aria-hidden />{dang ? "Đang lưu..." : "Đã xem"}</button>
      {loi && <span className="text-[12px]">{loi}</span>}
    </span>
  );
}

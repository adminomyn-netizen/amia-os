"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { tickMuc } from "@/app/(app)/noi-lam-viec/checklist/actions";

/** Ô tick MỘT mục checklist tick tay của chính mình hôm nay (máy chủ tự kiểm người, ngày, vai, chi nhánh). Bấm lại = bỏ tick. */
export function NutTick({ mucId, xong }: { mucId: string; xong: boolean }) {
  const router = useRouter();
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const bam = () => { setLoi(""); bat(async () => { const r = await tickMuc(mucId, !xong).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string })); if (r.loi) setLoi(r.loi); else router.refresh(); }); };
  return (
    <span className="inline-flex shrink-0 flex-col items-center gap-0.5">
      <button type="button" onClick={bam} disabled={dang} aria-pressed={xong} aria-label={xong ? "Bỏ tick mục này" : "Tick đã xong mục này"}
        className={`flex h-7 w-7 items-center justify-center rounded-nho border disabled:opacity-60 ${xong ? "border-nhan bg-nhan text-white" : "border-vien bg-white text-transparent hover:border-nhan"}`}>
        <Check className="h-4 w-4" aria-hidden strokeWidth={2.4} />
      </button>
      {loi && <span className="max-w-[140px] text-center text-[11px] text-loi">{loi}</span>}
    </span>
  );
}

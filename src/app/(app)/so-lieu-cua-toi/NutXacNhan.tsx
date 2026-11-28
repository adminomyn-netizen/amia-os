"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Eye } from "lucide-react";
import { xacNhanDaXem } from "./actions";

export function NutXacNhan() {
  const router = useRouter();
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button type="button" disabled={dang} onClick={() => { setLoi(""); bat(async () => { const r = await xacNhanDaXem().catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string })); if (r.ok) router.refresh(); else setLoi(r.loi ?? "Chưa lưu được."); }); }}
        className="inline-flex h-10 items-center gap-1.5 rounded-nho bg-nhan px-4 text-[14px] font-semibold text-white disabled:opacity-60"><Eye className="h-4 w-4" aria-hidden />{dang ? "Đang lưu..." : "Đã xem số liệu hôm nay"}</button>
      {loi && <span className="text-[12.5px] text-loi">{loi}</span>}
    </span>
  );
}

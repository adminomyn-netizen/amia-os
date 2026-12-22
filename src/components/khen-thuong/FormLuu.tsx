"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NUT_CHINH } from "@/components/ui/dinh-dang";

/** Biểu mẫu nhiều ô số: gửi server action, giữ nguyên chữ đã gõ khi máy chủ báo lỗi. */
export function FormLuu({ action, children, nhan }: { action: (fd: FormData) => Promise<{ ok?: true; loi?: string }>; children: React.ReactNode; nhan: string }) {
  const router = useRouter();
  const [dang, bat] = useTransition();
  const [tin, setTin] = useState("");
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      setTin("");
      bat(async () => {
        const kq = await action(fd).catch(() => ({ loi: "Chưa lưu được, thử lại." }));
        setTin(kq.loi ?? "Đã lưu.");
        if (!kq.loi) router.refresh();
      });
    }}>
      {children}
      <div className="flex flex-wrap items-center gap-3 pt-3">
        <button type="submit" disabled={dang} className={NUT_CHINH}>{dang ? "Đang lưu" : nhan}</button>
        {tin && <p role="status" className="text-[13px] text-muc-2">{tin}</p>}
      </div>
    </form>
  );
}

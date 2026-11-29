"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { capNhatKhachMoi } from "@/app/(app)/bao-cao/kpi/khach-moi/actions";

/** Ô sửa một dòng khách mới: chỉ tiêu (khi được giao quyền) và/hoặc số khách mới đã có (nhập tay). Quyền kiểm lại ở máy chủ. */
export function OKhachMoi({ id, chiTieu, thucDat, suaChiTieu, suaThuc }: { id: string; chiTieu: number; thucDat: number | null; suaChiTieu: boolean; suaThuc: boolean }) {
  const router = useRouter();
  const [ct, setCt] = useState(String(chiTieu)), [td, setTd] = useState(thucDat == null ? "" : String(thucDat));
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const luu = () => {
    setLoi("");
    bat(async () => {
      const fd = new FormData(); fd.set("id", id);
      if (suaChiTieu) fd.set("chi_tieu", ct);
      if (suaThuc) fd.set("thuc_dat", td);
      const r = await capNhatKhachMoi(fd).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string }));
      if (r.ok) router.refresh(); else setLoi(r.loi ?? "Chưa lưu được.");
    });
  };
  const o = "h-8 w-[64px] rounded-nho border border-vien bg-giay-sang px-2 text-right text-[13px] tabular-nums text-muc";
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-1.5">
        {suaChiTieu && <label className="inline-flex items-center gap-1 text-[12px] text-muc-3">Chỉ tiêu<input value={ct} onChange={(e) => setCt(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" aria-label="Chỉ tiêu khách mới" className={o} /></label>}
        {suaThuc && <label className="inline-flex items-center gap-1 text-[12px] text-muc-3">Đã có<input value={td} onChange={(e) => setTd(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" aria-label="Số khách mới đã có" className={o} /></label>}
        <button type="button" onClick={luu} disabled={dang} className="h-8 rounded-nho bg-nhan px-2.5 text-[12.5px] font-semibold text-white disabled:opacity-50">{dang ? "..." : "Lưu"}</button>
      </span>
      {loi && <span className="text-[12px] text-loi">{loi}</span>}
    </span>
  );
}

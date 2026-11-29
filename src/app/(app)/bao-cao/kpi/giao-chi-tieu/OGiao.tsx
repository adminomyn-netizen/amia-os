"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { giaoChiTieu, saoChepGiao } from "./actions";
import { docSoTienNhap } from "@/lib/kpi-dai-tinh";
import type { Cap } from "@/lib/kpi-giao-tinh";

type Vi = { cap: Cap; nam: number; thang: number; cn?: string | null; pb?: string | null; nv?: string | null };
const dang = (n: number | null) => (n == null ? "" : n.toLocaleString("vi-VN"));
const tao = (o: Vi, them: Record<string, string>) => { const fd = new FormData(); fd.set("cap", o.cap); fd.set("nam", String(o.nam)); fd.set("thang", String(o.thang)); if (o.cn) fd.set("chi_nhanh_id", o.cn); if (o.pb) fd.set("phong_ban_id", o.pb); if (o.nv) fd.set("nhan_vien_id", o.nv); for (const [k, v] of Object.entries(them)) fd.set(k, v); return fd; };

/** Ô giao chỉ tiêu ngay trên dòng của nút. Quyền kiểm lại ở máy chủ (giaoChiTieu); để trống rồi lưu = xoá (chưa giao). */
export function OGiaoNut({ gia, ...vi }: Vi & { gia: number | null }) {
  const router = useRouter();
  const [v, setV] = useState(dang(gia));
  const [dangLuu, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const doi = docSoTienNhap(v) !== gia && !(v.trim() === "" && gia == null);
  const luu = () => {
    if (v.trim() !== "" && docSoTienNhap(v) == null) { setLoi("Nhập số lớn hơn 0"); return; }
    if (v.trim() === "" && gia != null && !window.confirm("Xoá chỉ tiêu của nút này (chuyển về chưa giao)?")) return;
    setLoi("");
    bat(async () => {
      const r = await giaoChiTieu(tao(vi, { so_tien: v.trim() })).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string }));
      if (r.ok) router.refresh(); else setLoi(r.loi ?? "Chưa lưu được.");
    });
  };
  return (
    <span className="inline-flex flex-col items-end gap-0.5">
      <span className="inline-flex items-center gap-1.5">
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && doi) luu(); }} inputMode="numeric" placeholder="Chưa giao" aria-label="Chỉ tiêu của nút" className="h-8 w-[132px] rounded-nho border border-vien bg-giay-sang px-2 text-right text-[13px] tabular-nums" />
        {doi && <button type="button" onClick={luu} disabled={dangLuu} className="h-8 rounded-nho bg-nhan px-2.5 text-[12.5px] font-semibold text-white disabled:opacity-50">{dangLuu ? "..." : "Lưu"}</button>}
      </span>
      {loi && <span className="max-w-[220px] text-right text-[12px] text-loi">{loi}</span>}
    </span>
  );
}

/** Sao chép từ tháng trước cho MỘT cấp: chỉ điền nút còn trống, ghi chú "chờ xác nhận". */
export function NutSaoChepGiao({ nhan, ...vi }: Vi & { nhan: string }) {
  const router = useRouter();
  const [dangLuu, bat] = useTransition();
  const [tin, setTin] = useState("");
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <button type="button" disabled={dangLuu} onClick={() => { setTin(""); bat(async () => { const r = await saoChepGiao(tao(vi, {})).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string; soDong?: number })); if (r.ok) { setTin(`Đã sao chép ${r.soDong} nút.`); router.refresh(); } else setTin(r.loi ?? "Chưa sao chép được."); }); }}
        className="h-8 rounded-nho border border-vien px-2.5 text-[12.5px] text-muc-2 hover:bg-giay-tram disabled:opacity-50">{dangLuu ? "Đang chép..." : nhan}</button>
      {tin && <span className="max-w-[260px] text-[12px] text-muc-3">{tin}</span>}
    </span>
  );
}

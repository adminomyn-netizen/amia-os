"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { xacNhanChiTieu } from "@/app/(app)/so-lieu-cua-toi/actions";
import { NHAN_XAC_NHAN, type TrangThaiXn } from "@/lib/kpi-xac-nhan-tinh";

const dong = (x: number) => `${Math.round(x).toLocaleString("vi-VN")}đ`;
const gioVN = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * "Chỉ tiêu tháng này của bạn: X — Xác nhận đã nhận & cam kết tiến độ" (một chạm). Dùng ở trang Số liệu của tôi (`lon`, có ô ghi chú tuỳ chọn) và dải đầu trang (`gon`).
 * Bấm ở đâu thì chỗ khác trên trang cùng chuyển thành "Đã xác nhận" (sự kiện kpi-xac-nhan-chi-tieu). Chỉ lưu trong phần mềm.
 */
export function NutXacNhanChiTieu({ cn, nam, thang, mucTieu, trangThai, luc, lon, gon }: { cn: string; nam: number; thang: number; mucTieu: number; trangThai: TrangThaiXn; luc: string | null; lon?: boolean; gon?: boolean }) {
  const [xong, setXong] = useState(trangThai === "da");
  const [ghiChu, setGhiChu] = useState("");
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  useEffect(() => {
    const f = (e: Event) => { const d = (e as CustomEvent<string>).detail; if (d === `${cn}|${nam}|${thang}`) setXong(true); };
    window.addEventListener("kpi-xac-nhan-chi-tieu", f);
    return () => window.removeEventListener("kpi-xac-nhan-chi-tieu", f);
  }, [cn, nam, thang]);
  const bam = () => {
    setLoi("");
    bat(async () => {
      const fd = new FormData(); fd.set("chi_nhanh_id", cn); fd.set("nam", String(nam)); fd.set("thang", String(thang)); if (ghiChu.trim()) fd.set("ghi_chu", ghiChu.trim());
      const r = await xacNhanChiTieu(fd).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string }));
      if (r.ok) { setXong(true); window.dispatchEvent(new CustomEvent("kpi-xac-nhan-chi-tieu", { detail: `${cn}|${nam}|${thang}` })); } else setLoi(r.loi ?? "Chưa lưu được.");
    });
  };
  if (xong) {
    return <span className={`inline-flex items-center gap-1.5 ${gon ? "whitespace-nowrap text-[12.5px]" : "text-[14px] text-nhan-dam"}`}><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />{gon ? `Đã xác nhận chỉ tiêu T${thang}` : `Đã xác nhận chỉ tiêu tháng ${thang}/${nam}: ${dong(mucTieu)}${luc && trangThai === "da" ? ` (lúc ${gioVN(luc)})` : ""}`}</span>;
  }
  const nhac = trangThai === "can_lai" ? NHAN_XAC_NHAN.can_lai : "Chưa xác nhận";
  if (gon) {
    return (
      <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-nho border border-canh-bao/60 bg-white/60 px-2.5 py-1 text-[12.5px]">
        <span className="tabular-nums"><span className="opacity-75">Chỉ tiêu T{thang}</span> <b>{dong(mucTieu)}</b></span>
        <button type="button" onClick={bam} disabled={dang} className="rounded-nho bg-nhan px-2.5 py-0.5 font-semibold text-white disabled:opacity-60" title={`${nhac}. Xác nhận đã nhận và cam kết tiến độ`}>{dang ? "..." : "Xác nhận đã nhận & cam kết"}</button>
        {loi && <span className="text-loi">{loi}</span>}
      </span>
    );
  }
  return (
    <div className="rounded-hop border border-canh-bao bg-canh-bao-nen p-4">
      <p className="text-[15px] font-semibold text-muc">Chỉ tiêu tháng {thang}/{nam} của bạn: {dong(mucTieu)}</p>
      <p className="mt-0.5 text-[13px] text-muc-2">{trangThai === "can_lai" ? "Chỉ tiêu của bạn đã được điều chỉnh sau lần xác nhận trước, bạn xem lại và xác nhận lại." : "Bạn rà soát chỉ tiêu được giao rồi xác nhận đã tiếp nhận và cam kết tiến độ (theo email chỉ tiêu của Phòng HCNS)."}</p>
      {lon && <input value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} maxLength={300} placeholder="Ghi chú cam kết (không bắt buộc)" aria-label="Ghi chú cam kết" className="mt-2 h-10 w-full rounded-nho border border-vien bg-giay-sang px-3 text-[14px] text-muc" />}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={bam} disabled={dang} className="h-10 rounded-nho bg-nhan px-4 text-[14px] font-semibold text-white disabled:opacity-60">{dang ? "Đang lưu" : "Xác nhận đã nhận & cam kết tiến độ"}</button>
        {loi && <span className="text-[13px] text-loi">{loi}</span>}
      </div>
    </div>
  );
}

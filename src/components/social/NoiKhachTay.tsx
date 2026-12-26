"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NUT_CHINH, NUT_PHU, O_NHAP, O_NHIEU_DONG } from "@/components/ui/dinh-dang";

type KQ = { ok?: boolean; loi?: string };

/** Nối / gỡ khách cho một hội thoại, BẰNG TAY và có lý do (spec P1: không tự gộp theo tên, ảnh đại diện).
 *  `sanSang` = false khi migration 0441 chưa chạy: hiện nút xám kèm lý do, không gửi gì. */
export function NoiKhachTay({ hoiThoaiId, daCoKhach, sanSang, noi, go }: { hoiThoaiId: string; daCoKhach: boolean; sanSang: boolean; noi: (fd: FormData) => Promise<KQ>; go: (fd: FormData) => Promise<KQ> }) {
  const router = useRouter();
  const [mo, setMo] = useState(false), [tim, setTim] = useState(""), [lyDo, setLyDo] = useState(""), [loi, setLoi] = useState("");
  const [dang, bat] = useTransition();
  if (!sanSang) return (
    <div>
      <button type="button" disabled className={`${NUT_PHU} w-full`}>{daCoKhach ? "Gỡ khách" : "Nối khách bằng tay"}</button>
      <p className="mt-1 text-[12px] text-muc-3">Chờ Sếp duyệt migration 0441 (nhật ký nối/gỡ có lý do).</p>
    </div>
  );
  const gui = () => {
    setLoi("");
    bat(async () => {
      const fd = new FormData(); fd.set("hoi_thoai_id", hoiThoaiId); fd.set("ly_do", lyDo);
      if (!daCoKhach) fd.set("tim", tim);
      const kq = await (daCoKhach ? go(fd) : noi(fd));
      if (kq.loi) setLoi(kq.loi); else { setMo(false); setTim(""); setLyDo(""); router.refresh(); }
    });
  };
  if (!mo) return <button type="button" className={`${NUT_PHU} w-full`} onClick={() => setMo(true)}>{daCoKhach ? "Gỡ khách khỏi hội thoại" : "Nối khách bằng tay"}</button>;
  return (
    <div className="space-y-2 rounded-nho border border-vien p-3">
      {!daCoKhach && <label className="block text-[12.5px] text-muc-2">Mã khách hoặc SĐT (đúng 1 khách)
        <input value={tim} onChange={(e) => setTim(e.target.value)} maxLength={40} className={`${O_NHAP} mt-1`} /></label>}
      <label className="block text-[12.5px] text-muc-2">Lý do {daCoKhach ? "gỡ" : "nối"} (bắt buộc)
        <textarea value={lyDo} onChange={(e) => setLyDo(e.target.value)} rows={2} maxLength={500} className={`${O_NHIEU_DONG} mt-1`} placeholder={daCoKhach ? "Ví dụ: nhầm người trùng số" : "Ví dụ: khách gửi SĐT trong tin, đã gọi xác nhận"} /></label>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={dang || lyDo.trim().length < 5 || (!daCoKhach && !tim.trim())} className={NUT_CHINH} onClick={gui}>{dang ? "Đang lưu" : daCoKhach ? "Gỡ" : "Nối"}</button>
        <button type="button" className={NUT_PHU} onClick={() => { setMo(false); setLoi(""); }}>Huỷ</button>
      </div>
      {loi && <p role="alert" className="text-[12.5px] text-loi">{loi}</p>}
    </div>
  );
}

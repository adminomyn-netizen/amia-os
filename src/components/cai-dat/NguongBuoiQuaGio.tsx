"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NUT_CHINH } from "@/components/ui/dinh-dang";

/** Ngưỡng dải đỏ "buổi đang làm quá giờ chưa bấm Đã làm xong" ở Khách chờ làm (cau_hinh cho_lam.qua_gio_canh_bao, mặc định 3 giờ).
 *  Chỉ đổi dải của quản lý / thu ngân; chuông 2 giờ của chính chuyên viên trị liệu giữ nguyên. */
export function NguongBuoiQuaGio({ dau, sua, luu }: { dau: number; sua: boolean; luu: (fd: FormData) => Promise<{ ok?: true; loi?: string }> }) {
  const router = useRouter();
  const [gio, setGio] = useState(String(dau));
  const [loi, setLoi] = useState(""), [ok, setOk] = useState(false);
  const [dang, chay] = useTransition();
  const gui = () => {
    setLoi(""); setOk(false);
    const fd = new FormData();
    fd.set("gio", gio);
    chay(async () => { const kq = await luu(fd); if (kq.loi) setLoi(kq.loi); else { setOk(true); router.refresh(); } });
  };
  return (
    <section className="the-noi the-noi-thap mt-5 space-y-3 p-4 sm:p-5" aria-labelledby="tl-qg">
      <h2 id="tl-qg" className="text-[16px] font-semibold text-muc">Cảnh báo buổi đang làm quá giờ</h2>
      {sua ? (
        <label className="flex flex-wrap items-center gap-2 text-[14px] text-muc-2">
          Báo đỏ khi buổi đã bấm Bắt đầu làm quá
          <input type="number" inputMode="numeric" min={1} max={24} step={1} value={gio} onChange={(e) => { setGio(e.target.value); setOk(false); }} className="w-20 rounded-nho border border-vien-dam bg-giay-sang px-2.5 py-1.5 tabular-nums" aria-label="Số giờ" />
          giờ mà chưa bấm “Đã làm xong”
        </label>
      ) : <p className="text-[14px] text-muc-2">Báo đỏ khi buổi đang làm quá {dau} giờ chưa bấm “Đã làm xong”.</p>}
      <p className="text-[12.5px] leading-snug text-muc-3">Quản lý chi nhánh, thu ngân và lễ tân thấy dải đỏ đầu trang Khách chờ làm, liệt kê cả chi nhánh để mở lượt và chốt trong ngày. Chuông nhắc 2 giờ của chính chuyên viên trị liệu không đổi. Mặc định 3 giờ.</p>
      {loi && <div role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">{loi}</div>}
      {sua && <div className="flex items-center gap-3"><button type="button" className={NUT_CHINH} disabled={dang || (gio === String(dau) && !ok)} onClick={gui}>{dang ? "Đang lưu" : "Lưu"}</button>{ok && <span role="status" className="text-[13.5px] font-medium text-nhan-dam">Đã lưu</span>}</div>}
    </section>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { NUT_CHINH } from "@/components/ui/dinh-dang";
import { Chon, type LuaChon } from "@/components/ui/Chon";
import { OTien } from "@/components/ui/OTien";
import type { SoCanhBao } from "@/lib/canh-bao-kho-tinh";

const O = "rounded-nho border border-vien-dam bg-giay-sang px-2.5 py-1.5 tabular-nums";

/** Số tạm của cảnh báo kho & kế toán (thiết kế mục 12) và Kế toán trưởng. */
export function SoCanhBaoKho({ dau, nhanVien, sua, luu }: { dau: SoCanhBao; nhanVien: LuaChon[]; sua: boolean; luu: (fd: FormData) => Promise<{ ok?: true; loi?: string }> }) {
  const router = useRouter();
  const [loi, setLoi] = useState(""), [ok, setOk] = useState(false);
  const [dang, chay] = useTransition();
  const gui = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setLoi(""); setOk(false);
    const fd = new FormData(e.currentTarget);
    chay(async () => { const kq = await luu(fd); if (kq.loi) setLoi(kq.loi); else { setOk(true); router.refresh(); } });
  };
  const hang = "grid gap-1 text-[14px] text-muc-2 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-center sm:gap-3";
  return (
    <section className="the-noi the-noi-thap mt-5 p-4 sm:p-5" aria-labelledby="tl-cb">
      <h2 id="tl-cb" className="text-[16px] font-semibold text-muc">Cảnh báo kho và kế toán</h2>
      <form onSubmit={gui} onChange={() => setOk(false)} className="mt-3 space-y-3">
        <fieldset disabled={!sua} className="space-y-3">
          <div className={hang}><span>Kế toán trưởng (được bỏ qua cảnh báo)</span><Chon ten="ktt" ariaLabel="Kế toán trưởng" giaTriMacDinh={dau.keToanTruong} voHieu={!sua} luaChon={[{ gia_tri: "", nhan: "Chưa gán ai" }, ...nhanVien]} /></div>
          <label className={hang}><span>Chênh kiểm kê báo đỏ khi quá (%)</span><input name="pct" type="number" inputMode="decimal" min={0.1} max={100} step="any" defaultValue={dau.kiemKePct} className={O} /></label>
          <div className={hang}><span>Hoặc giá trị chênh quá</span><OTien ten="kk_tien" giaTriMacDinh={dau.kiemKeTien} voHieu={!sua} ariaLabel="Giá trị chênh kiểm kê" /></div>
          <div className={hang}><span>Kế toán trưởng tự duyệt chi tới</span><OTien ten="han_muc" giaTriMacDinh={dau.hanMucChi} voHieu={!sua} ariaLabel="Hạn mức duyệt chi" /></div>
          <div className={hang}><span>Trần tiền mặt tại quầy</span><OTien ten="tran" giaTriMacDinh={dau.tranTienMat} voHieu={!sua} ariaLabel="Trần tiền mặt" /></div>
          <label className="flex items-center gap-2 text-[14px] text-muc-2"><input type="checkbox" name="chan_lo" value="1" defaultChecked={dau.chanLoQuaHan} />Chặn xuất lô đã quá hạn (khi phiếu xuất có ghi hạn dùng)</label>
        </fieldset>
        <p className="text-[12.5px] leading-snug text-muc-3">Hạn mức duyệt chi và trần tiền mặt mới được lưu, chưa áp vào phiếu chi và sổ quỹ. Cảnh báo chỉ hiện trên phần mềm, không gửi Zalo.</p>
        {loi && <div role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">{loi}</div>}
        {sua && <div className="flex items-center gap-3"><button type="submit" className={NUT_CHINH} disabled={dang}>{dang ? "Đang lưu" : "Lưu"}</button>{ok && <span role="status" className="text-[13.5px] font-medium text-nhan-dam">Đã lưu</span>}</div>}
      </form>
    </section>
  );
}

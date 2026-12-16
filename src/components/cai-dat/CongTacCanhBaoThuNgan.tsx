"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gat } from "@/components/ui/Gat";
import { NUT_CHINH } from "@/components/ui/dinh-dang";

/** Công tắc cong_no.canh_bao_thu_ngan (0400): khung vàng "Khách còn nợ ở N thẻ" cho thu ngân. Mặc định TẮT; bật sau khi Kế toán soát xong danh sách thẻ. Chỉ cảnh báo, không chặn. */
export function CongTacCanhBaoThuNgan({ dau, sua, luu }: { dau: boolean; sua: boolean; luu: (fd: FormData) => Promise<{ ok?: true; loi?: string }> }) {
  const router = useRouter();
  const [bat, setBat] = useState(dau);
  const [loi, setLoi] = useState(""), [ok, setOk] = useState(false);
  const [dang, chay] = useTransition();
  const gui = () => {
    setLoi(""); setOk(false);
    const fd = new FormData();
    fd.set("bat", bat ? "1" : "0");
    chay(async () => { const kq = await luu(fd); if (kq.loi) setLoi(kq.loi); else { setOk(true); router.refresh(); } });
  };
  return (
    <section className="the-noi the-noi-thap mt-5 space-y-3 p-4 sm:p-5" aria-labelledby="tl-cn">
      <h2 id="tl-cn" className="text-[16px] font-semibold text-muc">Cảnh báo công nợ cho thu ngân</h2>
      {sua ? <Gat nhan="Nhắc thu ngân khi khách đang làm quá tiền đã trả" giaTriMacDinh={dau} onDoi={(v) => { setBat(v); setOk(false); }} /> : <p className="text-[14px] text-muc-2">Nhắc thu ngân khi khách đang làm quá tiền đã trả: {dau ? "đang bật" : "đang tắt"}</p>}
      <p className="text-[12.5px] leading-snug text-muc-3">Bật thì thu ngân thấy khung vàng “Khách còn nợ ở N thẻ” khi chọn khách ở Bán hàng, lúc cho khách vào làm (Lịch hẹn, Khách chờ làm) và ở hoá đơn. Chỉ cảnh báo, không chặn. Chỉ vai có quyền thu nợ thấy số tiền; kỹ thuật viên và tư vấn không thấy. Đang tắt thì không hiện và không tính gì. Bật sau khi Kế toán soát xong danh sách thẻ (Tài chính › Công nợ khách hàng).</p>
      {loi && <div role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">{loi}</div>}
      {sua && <div className="flex items-center gap-3"><button type="button" className={NUT_CHINH} disabled={dang || bat === dau && !ok} onClick={gui}>{dang ? "Đang lưu" : "Lưu"}</button>{ok && <span role="status" className="text-[13.5px] font-medium text-nhan-dam">Đã lưu</span>}</div>}
    </section>
  );
}

"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NUT_PHU } from "@/components/ui/dinh-dang";
import { createClient } from "@/lib/supabase/client";
import { xacNhanTepTaiNguyen, xinLinkTepTaiNguyen } from "@/app/(app)/marketing/quan-tri/tai-nguyen/actions";
import { KHO_MKT_TAI_NGUYEN, kiemTraTepTaiNguyen, loaiTepTaiNguyen } from "@/lib/mkt-quan-tri";

/** Tải tệp cho một phiên bản tài nguyên: ảnh / PDF ≤ 10 MB, tải thẳng lên kho riêng tư bằng link ký, máy chủ kiểm lại rồi mới ghi. */
export function TaiTepTaiNguyen({ id }: { id: string }) {
  const router = useRouter();
  const o = useRef<HTMLInputElement>(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState("");
  const tai = async (tep: File) => {
    setLoi("");
    const sai = kiemTraTepTaiNguyen(tep.name, tep.size);
    if (sai) return setLoi(sai);
    setDang(true);
    try {
      const f1 = new FormData(); f1.set("id", id); f1.set("ten_tep", tep.name); f1.set("kich_thuoc", String(tep.size));
      const b1 = await xinLinkTepTaiNguyen(f1);
      if (b1.loi || !b1.duongDan || !b1.token) return setLoi(b1.loi ?? "Chưa mở được kho tệp.");
      const { error } = await createClient().storage.from(KHO_MKT_TAI_NGUYEN).uploadToSignedUrl(b1.duongDan, b1.token, tep, { contentType: loaiTepTaiNguyen(tep.name)?.mime ?? tep.type });
      if (error) return setLoi("Tải tệp lên chưa được. Kiểm tra mạng rồi thử lại.");
      const f2 = new FormData(); f2.set("id", id); f2.set("duong_dan", b1.duongDan); f2.set("ten_tep", tep.name);
      const b2 = await xacNhanTepTaiNguyen(f2);
      if (b2.loi) return setLoi(b2.loi);
      router.refresh();
    } finally { setDang(false); if (o.current) o.current.value = ""; }
  };
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <input ref={o} type="file" accept=".jpg,.jpeg,.png,.webp,.heic,.pdf" className="hidden" aria-label="Chọn tệp tài nguyên" onChange={(e) => { const f = e.target.files?.[0]; if (f) void tai(f); }} />
      <button type="button" disabled={dang} onClick={() => o.current?.click()} className={NUT_PHU}>{dang ? "Đang tải…" : "Tải tệp"}</button>
      {loi && <span role="alert" className="text-[12px] text-loi">{loi}</span>}
    </span>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** Hộp thư cập nhật gần như tức thì: máy đồng bộ Pancake (chạy ở máy chủ, giữ token) kéo tin mới rồi bắn MỘT tín hiệu RỖNG vào kênh
 *  Realtime 'hop-thu'. Trình duyệt nghe thấy thì tải lại trang (có kiểm quyền ở máy chủ). Tín hiệu không mang tên/tin/SĐT nào.
 *  Gộp tín hiệu dồn dập: chờ yên 1,5 giây, tối đa 1 lần / 4 giây. Phòng hờ mất Realtime: 90 giây hỏi lại một lần; tab ẩn thì nghỉ hẳn
 *  (trước đây tải lại 15 giây/lần dù không có tin mới, tốn tải Supabase gói nhỏ). */
export function HopThuTrucTiep() {
  const router = useRouter();
  const [noi, setNoi] = useState(false);
  useEffect(() => {
    let tre: ReturnType<typeof setTimeout> | undefined, lanCuoi = 0, t: ReturnType<typeof setInterval> | undefined;
    const lam = () => { if (document.visibilityState === "visible") { lanCuoi = Date.now(); router.refresh(); } };
    const lamTre = () => { clearTimeout(tre); tre = setTimeout(lam, Math.max(1500, lanCuoi + 4000 - Date.now())); };
    const sb = createClient();
    const kenh = sb.channel("hop-thu").on("broadcast", { event: "doi" }, lamTre).subscribe((tt) => setNoi(tt === "SUBSCRIBED"));
    const chay = () => { clearInterval(t); t = undefined; if (document.visibilityState === "visible") t = setInterval(lam, 90_000); };
    const hien = () => { chay(); lam(); };
    chay();
    document.addEventListener("visibilitychange", hien);
    return () => { clearTimeout(tre); clearInterval(t); document.removeEventListener("visibilitychange", hien); void sb.removeChannel(kenh); };
  }, [router]);
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-muc-3" role="status" title={noi ? "Tin mới tự hiện khi khách nhắn" : "Đang nối lại, trang tự tải lại 90 giây/lần"}>
      <span aria-hidden className={`inline-block h-2 w-2 rounded-tag ${noi ? "bg-nhan" : "bg-vien"}`} />{noi ? "Trực tiếp" : "Đang nối"}
    </span>
  );
}

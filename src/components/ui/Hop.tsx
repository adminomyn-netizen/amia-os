"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/** Hộp thoại (popup) dùng chung: đóng bằng Esc, bấm nền hoặc nút X; giữ tiêu điểm trong hộp và
 * trả tiêu điểm về chỗ cũ khi đóng. Không bóng nặng, không mờ kính (Phụ lục E.4). */
export function Hop({
  mo,
  dong,
  tieuDe,
  moTa,
  rong = "vua",
  children,
}: {
  mo: boolean;
  dong: () => void;
  tieuDe: string;
  moTa?: string;
  rong?: "vua" | "rong";
  children: React.ReactNode;
}) {
  const hopRef = useRef<HTMLDivElement>(null);
  // Điện thoại (iPhone): bàn phím mở không làm co khung fixed inset-0 → thanh nút Lưu dính đáy nằm dưới bàn phím,
  // người dùng không thấy chỗ bấm lưu (chị Thuý 13/11/2026). Bám khung theo visualViewport (phần màn hình còn nhìn thấy).
  const [vung, setVung] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    if (!mo || !vv) return;
    // iPhone: bàn phím mở làm cửa sổ cuộn lệch đi; đóng bàn phím xong Safari không cuộn về → hình vẽ đúng chỗ nhưng
    // vùng chạm của nút Lưu/Huỷ lệch, bấm không ăn (chị Dung 6/12/2026: "note xong k lưu, k huỷ được"). Đóng phím thì cuộn về như lúc mở hộp.
    const y0 = window.scrollY, x0 = window.scrollX;
    let coPhim = false;
    const cap = () => {
      const phim = vv.height < window.innerHeight - 1;
      setVung(phim ? { top: vv.offsetTop, height: vv.height } : null);
      if (coPhim && !phim && (window.scrollY !== y0 || window.scrollX !== x0)) requestAnimationFrame(() => window.scrollTo(x0, y0));
      coPhim = phim;
    };
    cap();
    vv.addEventListener("resize", cap);
    vv.addEventListener("scroll", cap);
    return () => {
      vv.removeEventListener("resize", cap);
      vv.removeEventListener("scroll", cap);
      setVung(null);
    };
  }, [mo]);
  const truocDo = useRef<Element | null>(null);
  // `dong` thường là hàm mới mỗi lần render: giữ trong ref để hiệu ứng focus chỉ chạy khi hộp mở/đóng,
  // không chạy lại mỗi lần gõ phím (trước đây focus bị kéo khỏi ô nhập về nút khác giữa lúc gõ).
  const dongRef = useRef(dong);
  useEffect(() => {
    dongRef.current = dong;
  });

  useEffect(() => {
    if (!mo) return;
    truocDo.current = document.activeElement;
    const o = hopRef.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-dong])");
    o?.focus();
    const khoaCuon = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const bam = (e: KeyboardEvent) => {
      if (e.key === "Escape") dongRef.current();
      if (e.key !== "Tab" || !hopRef.current) return;
      const ds = hopRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      );
      if (!ds.length) return;
      const dau = ds[0];
      const cuoi = ds[ds.length - 1];
      if (e.shiftKey && document.activeElement === dau) {
        e.preventDefault();
        cuoi.focus();
      } else if (!e.shiftKey && document.activeElement === cuoi) {
        e.preventDefault();
        dau.focus();
      }
    };
    document.addEventListener("keydown", bam);
    return () => {
      document.removeEventListener("keydown", bam);
      document.body.style.overflow = khoaCuon;
      (truocDo.current as HTMLElement | null)?.focus?.();
    };
  }, [mo]);

  if (!mo || typeof document === "undefined") return null;

  // Gắn thẳng vào <body>: trên iPhone vùng cuộn <main> (-webkit-overflow-scrolling) tạo lớp xếp chồng riêng → thanh tab dưới (z-40)
  // đè lên hộp, che mất nút Lưu (Thương 14/11/2026: "đặt lịch hẹn k lưu được"; chị Thuý 13/11 ghi chú khách).
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto overscroll-contain px-2 py-3 sm:px-4 sm:py-14"
      style={vung ? { top: vung.top, height: vung.height, bottom: "auto" } : undefined}
    >
      <button aria-label="Đóng" tabIndex={-1} data-dong className="fixed inset-0 bg-muc/35" onClick={dong} />
      <div
        ref={hopRef}
        role="dialog"
        aria-modal="true"
        aria-label={tieuDe}
        className={`relative w-full rounded-hop border border-vien bg-giay-sang shadow-[0_24px_60px_rgba(0,0,0,0.30)] ${
          rong === "rong" ? "max-w-3xl" : "max-w-xl"
        }`}
      >
        <div className="flex items-start justify-between gap-4 rounded-t-hop border-b border-vien px-4 pb-3 pt-4 sm:px-7 sm:pb-4 sm:pt-5" style={{ background: "linear-gradient(90deg, var(--nhan-nhat), transparent 72%)" }}>
          <div>
            <h2 className="chu-tieu-de text-[22px] leading-tight text-muc sm:text-[30px]">{tieuDe}</h2>
            {moTa && <p className="mt-1 text-[13px] text-muc-2 sm:text-[14px]">{moTa}</p>}
          </div>
          <button
            type="button"
            data-dong
            onClick={dong}
            aria-label="Đóng"
            className="-mr-2 mt-0.5 p-2 text-muc-3 hover:text-muc"
          >
            <X strokeWidth={1.5} className="h-5 w-5" />
          </button>
        </div>
        <div className="px-4 py-4 sm:px-7 sm:py-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

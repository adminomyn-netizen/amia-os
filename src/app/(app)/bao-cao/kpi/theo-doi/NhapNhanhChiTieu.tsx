"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { luuMucTieuThang, dienNhanhCaNam } from "../actions";
import { docSoTienNhap } from "@/lib/kpi-dai-tinh";

const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Ô nhập chỉ tiêu NHANH ngay trên dòng tháng chưa đặt: lưu vào chỉ tiêu chi nhánh của tháng (cùng action và cùng quyền với trang KPI mục tiêu). Ô trống không lưu. */
export function OChiTieuThang({ cn, nam, thang }: { cn: string; nam: number; thang: number }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const luu = () => {
    const so = docSoTienNhap(v);
    if (so == null) { setLoi("Nhập số lớn hơn 0"); return; }
    setLoi("");
    bat(async () => {
      const fd = new FormData(); fd.set("chi_nhanh_id", cn); fd.set("nam", String(nam)); fd.set("thang", String(thang)); fd.set("chung", String(so));
      const r = await luuMucTieuThang(fd).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string }));
      if (r.ok) router.refresh(); else setLoi(r.loi ?? "Chưa lưu được.");
    });
  };
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-1.5">
        <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") luu(); }} inputMode="numeric" placeholder="Nhập chỉ tiêu" aria-label={`Chỉ tiêu tháng ${thang}/${nam}`} className="h-8 w-[130px] rounded-nho border border-vien bg-giay-sang px-2 text-right text-[13px] tabular-nums" />
        <button type="button" onClick={luu} disabled={dang || !v.trim()} className="h-8 rounded-nho bg-nhan px-2.5 text-[12.5px] font-semibold text-white disabled:opacity-50">{dang ? "..." : "Lưu"}</button>
      </span>
      {loi && <span className="text-[12px] text-loi">{loi}</span>}
    </span>
  );
}

/** "Điền nhanh cả năm": nhập một số mẫu (không có số mặc định), xem trước các tháng sẽ được điền, rồi bấm xác nhận. Chỉ điền tháng còn trống, không đè tháng đã có. */
export function NutDienNhanh({ cn, nam, thangTrong }: { cn: string; nam: number; thangTrong: number[] }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [v, setV] = useState("");
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const [xong, setXong] = useState("");
  if (!thangTrong.length) return null;
  const so = docSoTienNhap(v);
  const ap = () => {
    setLoi("");
    bat(async () => {
      const fd = new FormData(); fd.set("chi_nhanh_id", cn); fd.set("nam", String(nam)); fd.set("so_tien", String(so ?? "")); fd.set("xac_nhan", "1");
      const r = await dienNhanhCaNam(fd).catch(() => ({ loi: "Lỗi mạng." } as { ok?: true; loi?: string; soThang?: number }));
      if (r.ok) { setXong(`Đã điền ${r.soThang} tháng, ghi chú “chờ xác nhận”.`); setMo(false); setV(""); router.refresh(); } else setLoi(r.loi ?? "Chưa lưu được.");
    });
  };
  return (
    <div className="mt-3">
      {!mo ? <button type="button" onClick={() => { setMo(true); setXong(""); }} className="h-10 rounded-nho border border-nhan px-3.5 text-[14px] font-semibold text-nhan-dam hover:bg-nhan-nhat">Điền nhanh cả năm ({thangTrong.length} tháng trống)</button> : (
        <div className="rounded-hop border border-vien bg-giay-tram p-3.5">
          <p className="text-[13.5px] font-medium text-muc">Điền một số mẫu cho các tháng còn trống của năm {nam}</p>
          <p className="mt-0.5 text-[12.5px] text-muc-3">Chỉ điền tháng chưa có chỉ tiêu nào (tháng {thangTrong.join(", ")}), không đè tháng đã đặt. Số này chỉ là chỗ giữ, ghi chú “Điền nhanh, chờ xác nhận”; sửa từng tháng sau.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input value={v} onChange={(e) => setV(e.target.value)} inputMode="numeric" placeholder="Số mẫu mỗi tháng, ví dụ 3.000.000.000" aria-label="Chỉ tiêu mẫu mỗi tháng" className="h-10 w-full max-w-[280px] rounded-nho border border-vien bg-giay-sang px-3 text-[14px] tabular-nums" />
            <button type="button" onClick={ap} disabled={dang || so == null} className="h-10 rounded-nho bg-nhan px-3.5 text-[14px] font-semibold text-white disabled:opacity-50">{dang ? "Đang lưu..." : so == null ? "Xác nhận điền" : `Xác nhận: ${fmt(so)}đ x ${thangTrong.length} tháng`}</button>
            <button type="button" onClick={() => setMo(false)} className="h-10 rounded-nho border border-vien px-3 text-[14px] text-muc-2">Huỷ</button>
          </div>
          {loi && <p className="mt-1.5 text-[12.5px] text-loi">{loi}</p>}
        </div>
      )}
      {xong && <p className="mt-2 text-[13px] text-nhan-dam">{xong}</p>}
    </div>
  );
}

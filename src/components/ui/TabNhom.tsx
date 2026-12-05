"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Search } from "lucide-react";

export type MucTab = { ma: string; ten: string };
export type NhomTab = { ten: string; ma: string[] };

/** Bỏ dấu + chữ thường để gõ "nguoi lam" vẫn ra "người làm". */
const bo = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

/** Dải tab gom theo nhóm, hiện HẾT trên màn (không phải cuộn ngang tìm), có ô tìm nhanh.
 *  Dùng cho màn nhiều tab như Báo cáo (chị Lâm 5/12/2026: "thao tác chuột hơi nhiều, làm sao tinh gọn").
 *  `goiY`: từ khoá thêm cho từng tab, để gõ đúng cách người dùng nói ("nhân viên thực hiện") vẫn ra. */
export function TabNhom({ muc, nhom, dang, goc, them = "", goiY = {} }: { muc: MucTab[]; nhom: NhomTab[]; dang: string; goc: string; them?: string; goiY?: Record<string, string> }) {
  const router = useRouter();
  const [chon, setChon] = useState(dang);
  const [truoc, setTruoc] = useState(dang);
  const [tim, setTim] = useState("");
  if (truoc !== dang) { setTruoc(dang); setChon(dang); }
  const theoMa = new Map(muc.map((m) => [m.ma, m]));
  const daXep = new Set(nhom.flatMap((n) => n.ma));
  const cacNhom = [...nhom.map((n) => ({ ten: n.ten, ds: n.ma.map((k) => theoMa.get(k)).filter((m): m is MucTab => !!m) })), { ten: "Khác", ds: muc.filter((m) => !daXep.has(m.ma)) }];
  const tu = bo(tim.trim()).split(/\s+/).filter(Boolean);
  const khop = (m: MucTab) => { const vb = bo(`${m.ten} ${goiY[m.ma] ?? ""}`); return tu.every((t) => vb.includes(t)); };
  const hien = cacNhom.map((n) => ({ ...n, ds: tu.length ? n.ds.filter(khop) : n.ds })).filter((n) => n.ds.length);
  const di = (ma: string) => { setChon(ma); setTim(""); router.push(`${goc}?tab=${ma}${them}`, { scroll: false }); };

  return (
    <div className="mb-5 rounded-nho border border-vien bg-giay p-3">
      <label className="relative mb-2 block max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muc-3" />
        <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm báo cáo… (vd: người làm, nợ, kho)" aria-label="Tìm báo cáo"
          onKeyDown={(e) => { if (e.key === "Enter") { const dau = hien[0]?.ds[0]; if (dau) { e.preventDefault(); di(dau.ma); } } else if (e.key === "Escape") setTim(""); }}
          className="h-9 w-full rounded-nho border border-vien-dam bg-white pl-8 pr-3 text-[14px] outline-none focus:border-nhan" />
      </label>
      {hien.length === 0 && <p className="px-1 py-2 text-[13px] text-muc-3">Không có báo cáo nào khớp “{tim}”.</p>}
      <div role="tablist" className="flex flex-col gap-1.5">
        {hien.map((n) => (
          <div key={n.ten} className="flex flex-wrap items-center gap-1">
            <span className="w-32 shrink-0 text-[12px] font-medium uppercase tracking-wide text-muc-3">{n.ten}</span>
            {n.ds.map((m, i) => (
              <Link key={m.ma} href={`${goc}?tab=${m.ma}${them}`} role="tab" aria-selected={chon === m.ma} scroll={false} onClick={() => { setChon(m.ma); setTim(""); }}
                className={`relative rounded-full px-3 py-1 text-[13.5px] transition-colors ${chon === m.ma ? "bg-nhan font-medium text-white" : tu.length && i === 0 && n === hien[0] ? "bg-nhan/10 text-nhan-dam ring-1 ring-nhan" : "text-muc-2 hover:bg-giay-tram"}`}>
                {m.ten}<DangTai />
              </Link>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function DangTai() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="absolute inset-x-3 -bottom-0.5 h-0.5 animate-pulse rounded-full bg-nhan" /> : null;
}

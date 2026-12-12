"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { Activity, ArrowLeftRight, BarChart3, Boxes, Building2, Calculator, CalendarCheck, ChevronDown, ClipboardList, Clock, CreditCard, Handshake, HandCoins, History, LayoutGrid, PackageMinus, PackagePlus, Percent, Receipt, Search, ShoppingBag, Sparkles, Star, Target, Timer, TicketPercent, TrendingUp, UserRound, Users, Wallet, X } from "lucide-react";

export type MucTab = { ma: string; ten: string; /** Một dòng: báo cáo này trả lời câu hỏi gì. */ moTa?: string; /** Mã nhóm (khớp NhomTab.ma). */ nhom?: string; /** Từ khoá thêm (không dấu) cho ô tìm. */ goiY?: string };
export type NhomTab = { ma: string; ten: string };

type Bieu = ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>;
/** Biểu tượng theo mã báo cáo (hàm không đi qua được từ máy chủ sang trình duyệt nên khai ở đây). */
const BIEU_TUONG: Record<string, Bieu> = {
  "doanh-thu": TrendingUp, "hoa-don-ngay": Receipt, "chi-nhanh": Building2, "khach-hang": Users, "thu-ngan": Wallet, "no": HandCoins,
  "nhan-vien": UserRound, "chi-tiet-ca": ClipboardList, "hh-thuc-thu": Percent, "hh-gioi-thieu": Handshake, "danh-gia": Star, "ti-le-chot": Target,
  "dich-vu": Sparkles, "dung-dich-vu": Activity, "dung-the-ma": BarChart3, "lich-su-the": History, "the": CreditCard, "voucher": TicketPercent, "dat-lich": CalendarCheck, "thoi-gian-dv": Timer, "chi-phi-dv": Calculator,
  "nhap-xuat-kho": ArrowLeftRight, "nhap-kho": PackagePlus, "xuat-kho": PackageMinus, "ban-san-pham": ShoppingBag, "ton-lo": Boxes,
};

/** Màu nhấn theo nhóm (lớp viết đủ chữ để Tailwind nhận). Nhóm lạ dùng màu thương hiệu. */
const SAC: Record<string, { nen: string; chu: string; cham: string; vien: string }> = {
  "doanh-so": { nen: "bg-sac-luc-nen", chu: "text-sac-luc", cham: "bg-sac-luc", vien: "hover:border-sac-luc" },
  "nhan-vien": { nen: "bg-sac-xanh-nen", chu: "text-sac-xanh", cham: "bg-sac-xanh", vien: "hover:border-sac-xanh" },
  "dich-vu": { nen: "bg-sac-tim-nen", chu: "text-sac-tim", cham: "bg-sac-tim", vien: "hover:border-sac-tim" },
  "kho": { nen: "bg-sac-cam-nen", chu: "text-sac-cam", cham: "bg-sac-cam", vien: "hover:border-sac-cam" },
};
const SAC_MAC_DINH = { nen: "bg-nhan-nhat", chu: "text-nhan-dam", cham: "bg-nhan", vien: "hover:border-nhan" };
const sacCua = (nhom?: string) => (nhom ? SAC[nhom] : undefined) ?? SAC_MAC_DINH;

/** Bỏ dấu + chữ thường để gõ "nguoi lam" vẫn ra "người làm". */
const bo = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

// Báo cáo mở gần đây, nhớ trong trình duyệt (chỉ mã báo cáo, không dữ liệu). Đọc bằng useSyncExternalStore: máy chủ không có, tránh lệch khi dựng trang.
const KHOA_NHO = "bao-cao-gan-day";
const SO_NHO = 6;
const dangNghe = new Set<() => void>();
const docNho = () => { try { return localStorage.getItem(KHOA_NHO) ?? ""; } catch { return ""; } };
const dangKyNho = (f: () => void) => { dangNghe.add(f); window.addEventListener("storage", f); return () => { dangNghe.delete(f); window.removeEventListener("storage", f); }; };
const ghiNho = (ma: string) => {
  const cu = docNho().split(",").filter(Boolean);
  if (cu[0] === ma) return;
  try { localStorage.setItem(KHOA_NHO, [ma, ...cu.filter((x) => x !== ma)].slice(0, SO_NHO + 2).join(",")); } catch { /* trình duyệt chặn lưu thì thôi */ }
  dangNghe.forEach((f) => f());
};

/** Chọn báo cáo: lưới thẻ theo nhóm (biểu tượng, màu nhóm, tên, một dòng mô tả), ô tìm, hàng "Mở gần đây".
 *  Chưa mở báo cáo nào thì hiện đủ; đã mở thì thu gọn thành một thanh (nhóm › tên) + nút "Đổi báo cáo" bung lại.
 *  Chỉ hiện những báo cáo máy chủ đã cho phép (`muc` đã lọc quyền). */
export function TabNhom({ muc, nhom, dang, goc, them = "" }: { muc: MucTab[]; nhom: NhomTab[]; dang: string; goc: string; them?: string }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [tim, setTim] = useState("");
  const [loc, setLoc] = useState("");
  const oTim = useRef<HTMLInputElement>(null);
  const nho = useSyncExternalStore(dangKyNho, docNho, () => "");
  useEffect(() => { if (dang) ghiNho(dang); }, [dang]);

  const theoMa = new Map(muc.map((m) => [m.ma, m]));
  const daXep = new Set(muc.map((m) => m.nhom));
  const cacNhom = [...nhom.filter((n) => daXep.has(n.ma)), ...(muc.some((m) => !m.nhom || !nhom.some((n) => n.ma === m.nhom)) ? [{ ma: "", ten: "Khác" }] : [])]
    .map((n) => ({ ...n, ds: muc.filter((m) => (n.ma ? m.nhom === n.ma : !m.nhom || !nhom.some((x) => x.ma === m.nhom))) }))
    .filter((n) => n.ds.length);
  const tu = bo(tim.trim()).split(/\s+/).filter(Boolean);
  const khop = (m: MucTab) => { const vb = bo(`${m.ten} ${m.moTa ?? ""} ${m.goiY ?? ""}`); return tu.every((t) => vb.includes(t)); };
  const hien = cacNhom.filter((n) => tu.length || !loc || n.ma === loc).map((n) => ({ ...n, ds: tu.length ? n.ds.filter(khop) : n.ds })).filter((n) => n.ds.length);
  const gan = nho.split(",").map((ma) => theoMa.get(ma)).filter((m): m is MucTab => !!m && m.ma !== dang).slice(0, SO_NHO);
  const mucDang = theoMa.get(dang);
  const nhomDang = mucDang ? cacNhom.find((n) => n.ds.some((m) => m.ma === mucDang.ma)) : undefined;
  const duong = (ma: string) => `${goc}?tab=${ma}${them}`;
  const di = (ma: string) => { ghiNho(ma); setTim(""); setMo(false); router.push(duong(ma), { scroll: false }); };
  const hienChon = !mucDang || mo;
  const IconDang = mucDang ? BIEU_TUONG[mucDang.ma] ?? LayoutGrid : LayoutGrid;
  const sacDang = sacCua(mucDang?.nhom);

  return (
    <div className="mb-5">
      {mucDang && (
        <div className="flex items-center gap-3 rounded-nho border border-vien bg-giay-sang p-2.5">
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-nho ${sacDang.nen} ${sacDang.chu}`}><IconDang aria-hidden strokeWidth={1.8} className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-medium uppercase tracking-wide text-muc-3">{nhomDang?.ten ?? "Báo cáo"}</p>
            <h2 className="truncate text-[15px] font-medium leading-tight text-muc">{mucDang.ten}</h2>
          </div>
          <button type="button" aria-expanded={mo} aria-controls="chon-bao-cao" onClick={() => { setMo((x) => !x); setTim(""); }}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-nho border border-vien-dam px-3 text-[13.5px] font-medium text-muc-2 hover:bg-giay-tram">
            {mo ? "Đóng" : "Đổi báo cáo"}<ChevronDown aria-hidden className={`h-4 w-4 transition-transform ${mo ? "rotate-180" : ""}`} />
          </button>
        </div>
      )}

      {hienChon && (
        <div id="chon-bao-cao" className={`${mucDang ? "mt-2" : ""} rounded-nho border border-vien bg-giay-sang p-3 sm:p-4`}>
          <label className="relative block max-w-md">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muc-3" />
            <input ref={oTim} value={tim} onChange={(e) => setTim(e.target.value)} autoFocus={!!mucDang} placeholder="Tìm báo cáo… (vd: người làm, nợ, kho)" aria-label="Tìm báo cáo"
              onKeyDown={(e) => { if (e.key === "Enter") { const dau = hien[0]?.ds[0]; if (dau) { e.preventDefault(); di(dau.ma); } } else if (e.key === "Escape") { if (tim) setTim(""); else if (mucDang) setMo(false); } }}
              className="h-10 w-full rounded-nho border border-vien-dam bg-giay-sang pl-9 pr-9 text-[16px] text-muc outline-none placeholder:text-muc-3 focus:border-nhan focus:ring-2 focus:ring-nhan/25 sm:text-[14px]" />
            {tim && <button type="button" aria-label="Xoá ô tìm" onClick={() => { setTim(""); oTim.current?.focus(); }} className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-nho text-muc-3 hover:bg-giay-tram"><X aria-hidden className="h-4 w-4" /></button>}
          </label>

          {!tu.length && cacNhom.length > 1 && (
            <nav aria-label="Lọc theo nhóm" className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
              {[{ ma: "", ten: "Tất cả", so: muc.length }, ...cacNhom.map((n) => ({ ma: n.ma, ten: n.ten, so: n.ds.length }))].map((n) => (
                <button key={n.ma || "tat-ca"} type="button" aria-pressed={loc === n.ma} onClick={() => setLoc(n.ma)}
                  className={`h-8 shrink-0 rounded-nho px-3 text-[13px] ${loc === n.ma ? "bg-nhan font-medium text-white" : "border border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>{n.ten} <span className={loc === n.ma ? "text-white/80" : "text-muc-3"}>{n.so}</span></button>
              ))}
            </nav>
          )}

          {!tu.length && gan.length > 0 && (
            <section aria-label="Mở gần đây" className="mt-4">
              <h3 className="nhan-muc mb-2 flex items-center gap-1.5"><Clock aria-hidden className="h-3.5 w-3.5" />Mở gần đây</h3>
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {gan.map((m) => {
                  const Icon = BIEU_TUONG[m.ma] ?? LayoutGrid, sac = sacCua(m.nhom);
                  return (
                    <Link key={m.ma} href={duong(m.ma)} scroll={false} onClick={() => { ghiNho(m.ma); setTim(""); setMo(false); }}
                      className={`relative flex h-9 shrink-0 items-center gap-2 rounded-nho border border-vien bg-giay-sang pl-2 pr-3 text-[13.5px] text-muc ${sac.vien}`}>
                      <span className={`flex h-6 w-6 items-center justify-center rounded-nho ${sac.nen} ${sac.chu}`}><Icon aria-hidden strokeWidth={1.8} className="h-3.5 w-3.5" /></span>{m.ten}<DangTai />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {hien.length === 0 && <p className="px-1 py-4 text-[13.5px] text-muc-3">Không có báo cáo nào khớp “{tim}”.</p>}
          <div className="mt-4 flex flex-col gap-5">
            {hien.map((n, vi) => {
              const sac = sacCua(n.ma);
              return (
                <section key={n.ma || "khac"} aria-label={n.ten}>
                  <h3 className="mb-2 flex items-center gap-2"><span aria-hidden className={`h-2.5 w-2.5 rounded-nho ${sac.cham}`} /><span className="nhan-muc">{n.ten}</span><span className="text-[12px] text-muc-3">{n.ds.length}</span></h3>
                  <div className="grid gap-2 min-[560px]:grid-cols-2 xl:grid-cols-3">
                    {n.ds.map((m, i) => {
                      const Icon = BIEU_TUONG[m.ma] ?? LayoutGrid, chon = dang === m.ma, dauTien = tu.length > 0 && vi === 0 && i === 0;
                      return (
                        <Link key={m.ma} href={duong(m.ma)} scroll={false} aria-current={chon ? "page" : undefined} onClick={() => { ghiNho(m.ma); setTim(""); setMo(false); }}
                          className={`relative flex items-start gap-3 rounded-nho border bg-giay-sang p-3 transition-colors hover:bg-giay-tram/60 ${chon || dauTien ? "border-nhan ring-1 ring-nhan" : `border-vien ${sac.vien}`}`}>
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-nho ${sac.nen} ${sac.chu}`}><Icon aria-hidden strokeWidth={1.8} className="h-[18px] w-[18px]" /></span>
                          <span className="min-w-0">
                            <span className="block text-[14.5px] font-medium leading-snug text-muc">{m.ten}</span>
                            {m.moTa && <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-muc-3">{m.moTa}</span>}
                          </span>
                          <DangTai />
                        </Link>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function DangTai() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="absolute inset-x-3 bottom-0 h-0.5 animate-pulse rounded-nho bg-nhan" /> : null;
}

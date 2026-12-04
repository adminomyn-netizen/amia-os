"use client";

import { useMemo, useState, useTransition } from "react";
import { Minus, Plus, Send, Sparkles } from "lucide-react";
import { Chon, type LuaChon } from "@/components/ui/Chon";
import { NUT_CHINH, NUT_CHU } from "@/components/ui/dinh-dang";
import { ChonNhieuDichVu } from "@/components/lich-hen/ChonNhieuDichVu";
import { luaChonNhieu, type KetQuaBuoi } from "@/components/the/NutBuoi";
import { chuyenNhieuDichVu } from "@/app/(app)/the/cho-lam/actions";
import { dvTheoGoi, kiemBuoiThe, TOI_DA_DONG_GUI, TOI_DA_SO_LUONG_DONG, type DongGuiCv } from "@/lib/don-nhieu-dich-vu";

export type TheDv = { id: string; /** Gói của thẻ: gói chưa gắn dịch vụ thì chính thẻ thành dòng tick (goi:<id>). */ goiId: string; ten: string; ma: string; han: string | null; buoiCon: number; buoiTong: number | null; /** Dịch vụ của gói; rỗng = gói không gắn dịch vụ (chọn trong cả danh mục). */ dichVu: string[]; lanTruoc: { dv: string; nv: string; bs: string } | null };

type Dong = { theId: string; dvId: string; /** chuyên viên chính */ nv: string; /** người cùng làm (tuỳ chọn) */ nv2: string; /** bác sĩ của dịch vụ này, "" = không */ bs: string; moNv2?: boolean; sl: number; luotId?: string; slCu?: number };

const khoa = (theId: string, dvId: string) => `${theId}:${dvId}`;
const han = (d: string) => new Date(d).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

/** "Dịch vụ khách đã mua" của Đơn làm dịch vụ (chị Thuý / chị Lâm 11/11/2026: một đơn làm NHIỀU dịch vụ một lúc).
 *  Mỗi thẻ liệu trình còn buổi liệt kê TỪNG dịch vụ của thẻ để tick. Thẻ của gói chưa gắn dịch vụ (vd EXION, chị Lâm 11/11/2026)
 *  thì chính thẻ là một dòng tick "<tên gói> · 1 buổi" (máy chủ dùng dịch vụ mang tên gói); "Đổi / thêm dịch vụ" mở tìm trong cả danh mục.
 *  Người làm + bác sĩ chọn RIÊNG từng dịch vụ (chị Dung kế toán / chị Lâm 4/12/2026: bỏ ô "người làm chung", vì phiếu 2 dịch vụ bị ghi cả 2 người vào mọi dịch vụ). Một nút gửi hết cho chuyên viên trị liệu (chưa trừ buổi; Kết thúc mới trừ).
 *  Chọn quá số buổi còn của thẻ (tính cả lượt đang chờ / đang làm) thì chặn và báo rõ.
 *  Khách làm CÙNG dịch vụ nhiều lần trong ngày (chi nhánh Vinh 18/11/2026): tick lại dòng (hoặc bấm +) là thêm 1 lần = thêm 1 buổi trừ khi Kết thúc.
 *  Dòng "đang chờ" (lần trước chưa Kết thúc) cũng tick được: máy chủ cộng số lần vào chính lượt đang chờ đó, người làm theo lượt đó. */
export function ChonDvDaMua({ khach, the, dvMuc, dangMo, nhanVien, bacSi, lichId, coQuyen, onXong }: {
  khach: boolean; the: TheDv[] | null; dvMuc: LuaChon[]; /** Lượt hôm nay đang chờ / đang làm của khách (đọc ở Hoá đơn dịch vụ); soLuong = số buổi lượt đó sẽ trừ. */ dangMo: { id?: string; theId: string; dvId: string; soLuong?: number }[];
  nhanVien: LuaChon[]; bacSi: LuaChon[]; lichId?: string; coQuyen: boolean; onXong: (kq: KetQuaBuoi) => void;
}) {
  // sl = số lần (= số buổi trừ khi Kết thúc) của dòng: khách làm cùng dịch vụ nhiều lần trong ngày (Vinh 18/11/2026).
  // Nhiều người cùng làm MỘT lần thì chọn "người cùng làm" (không trừ thêm buổi, chị Lâm 4/12/2026). luotId/slCu: thêm lần vào lượt đang chờ.
  const [chon, setChon] = useState<Map<string, Dong>>(new Map());
  const [tim, setTim] = useState("");
  const [moDoi, setMoDoi] = useState<Set<string>>(new Set());
  const [loi, setLoi] = useState("");
  const [dang, bat] = useTransition();
  const tenDv = useMemo(() => new Map(dvMuc.map((d) => [d.gia_tri, d.nhan])), [dvMuc]);
  // Dòng "chính thẻ": danh mục đã có dịch vụ trùng tên gói (tạo ở lần gửi trước) thì dùng luôn id đó để nhận ra lượt "đang chờ".
  const idTheoTen = useMemo(() => { const m = new Map<string, string>(); for (const d of dvMuc) { const k = d.nhan.trim().toLowerCase(); if (!m.has(k)) m.set(k, d.gia_tri); } return m; }, [dvMuc]);
  const dongThe = (t: TheDv) => idTheoTen.get(t.ten.trim().toLowerCase()) ?? dvTheoGoi(t.goiId);
  const nhanDong = (t: TheDv, dvId: string) => (dvId === dongThe(t) ? `${t.ten} · 1 buổi` : tenDv.get(dvId) ?? "Dịch vụ");
  const nvLC = useMemo(() => luaChonNhieu(nhanVien, "Chuyên viên trị liệu"), [nhanVien]);
  const ds = the ?? [];
  /** Dòng mới: chỉ điền sẵn người làm / bác sĩ khi đúng thẻ + dịch vụ lần trước (lần trước ai làm dịch vụ này), còn lại để trống cho thu ngân chọn. */
  const moi = (theId: string, dvId: string): Dong => {
    const lt = ds.find((t) => t.id === theId)?.lanTruoc;
    const cung = lt && lt.dv === dvId;
    return { theId, dvId, nv: cung && nhanVien.some((n) => n.gia_tri === lt.nv) ? lt.nv : "", nv2: "", bs: cung && bacSi.some((n) => n.gia_tri === lt.bs) ? lt.bs : "", sl: 1 };
  };
  const moCua = (theId: string) => dangMo.filter((x) => x.theId === theId).reduce((s, x) => s + Math.max(1, x.soLuong ?? 1), 0);
  const dong = [...chon.values()];
  const loiBuoi = kiemBuoiThe(dong.map((d) => ({ theId: d.theId, soLuong: d.sl })), new Map(ds.map((t) => [t.id, { ten: `${t.ten}${t.ma ? ` (#${t.ma})` : ""}`, buoiCon: t.buoiCon, dangMo: moCua(t.id) }])));
  const thieuNguoi = dong.some((d) => !d.luotId && !d.nv);
  const tongDong = ds.reduce((s, t) => s + (t.dichVu.length || 1), 0);
  const tim_ = tim.trim().toLowerCase();

  /** Buổi còn chọn thêm được cho thẻ: còn − đang chờ − các dòng đã chọn của thẻ. */
  const conChon = (theId: string) => { const t = ds.find((x) => x.id === theId); return t ? t.buoiCon - moCua(theId) - dong.filter((d) => d.theId === theId).reduce((s, d) => s + d.sl, 0) : 0; };
  /** Lượt đang chờ / đang làm của đúng thẻ + dịch vụ (chỉ mục một-lượt-mở: tối đa một). */
  const luotMo = (theId: string, dvId: string) => dangMo.find((x) => x.theId === theId && x.dvId === dvId);
  /** Tick dòng: chưa chọn thì chọn 1 lần; đã chọn thì tick lại = thêm 1 lần (khách làm cùng dịch vụ nhiều lần), còn buổi mới thêm. */
  const doi = (theId: string, dvId: string) => {
    const k = khoa(theId, dvId), d = chon.get(k);
    if (d) { if (conChon(theId) > 0 && d.sl < TOI_DA_SO_LUONG_DONG) datSl(k, d.sl + 1); return; }
    if (conChon(theId) <= 0) return setLoi("Thẻ đã hết buổi để chọn thêm (tính cả buổi đang chờ / đang làm).");
    const mo = luotMo(theId, dvId);
    setChon((m) => new Map(m).set(k, { ...moi(theId, dvId), ...(mo?.id ? { luotId: mo.id, slCu: Math.max(1, mo.soLuong ?? 1) } : {}) }));
  };
  const bo = (k: string) => setChon((m) => { const n = new Map(m); n.delete(k); return n; });
  const datDong = (k: string, x: Partial<Dong>) => setChon((m) => { const n = new Map(m), d = n.get(k); if (d) n.set(k, { ...d, ...x }); return n; });
  const datSl = (k: string, sl: number) => setChon((m) => { const n = new Map(m), d = n.get(k); if (!d) return m; if (sl < 1) n.delete(k); else n.set(k, { ...d, sl: Math.min(TOI_DA_SO_LUONG_DONG, sl) }); return n; });
  const gui = () => {
    setLoi("");
    if (!dong.length) return setLoi("Tick ít nhất một dịch vụ khách làm hôm nay.");
    if (loiBuoi.length) return setLoi(loiBuoi.join("\n"));
    if (thieuNguoi) return setLoi("Chọn chuyên viên làm cho từng dịch vụ đã tick.");
    const fd = new FormData();
    fd.set("dong", JSON.stringify(dong.map((d): DongGuiCv => ({ theId: d.theId, dvId: d.dvId, ...(d.luotId ? { luotId: d.luotId, slCu: d.slCu } : { nvIds: [d.nv, d.nv2].filter(Boolean), bsId: d.bs }), ...(d.sl > 1 ? { soLuong: d.sl } : {}) }))));
    if (lichId) fd.set("lich_id", lichId);
    for (const t of ds) fd.set(`ten__${t.id}`, `${t.ten}${t.ma ? ` (#${t.ma})` : ""}`);
    bat(async () => {
      const r: KetQuaBuoi = await chuyenNhieuDichVu(fd).catch(() => ({ loi: "Mất kết nối, thử lại." }));
      if (!r.ok) return setLoi(r.loi ?? "Chưa gửi được.");
      setChon(new Map());
      onXong({ ...r, chuyenCho: r.chuyenCho ?? "" });
    });
  };

  const dongDv = (t: TheDv, dvId: string) => {
    const nhan = nhanDong(t, dvId);
    const k = khoa(t.id, dvId), d = chon.get(k), mo = luotMo(t.id, dvId), dangCho = !!mo;
    // Đang chờ mà không biết id lượt (dữ liệu cũ) thì không cộng được: giữ khoá như trước.
    const khoaDong = !coQuyen || (dangCho && !mo?.id);
    return (
      <li key={k}>
        <button type="button" aria-pressed={!!d} aria-label={d ? `${nhan}: thêm 1 lần nữa (đang chọn ${d.sl} lần)` : `Chọn ${nhan}`} disabled={khoaDong || (!!d && (conChon(t.id) <= 0 || d.sl >= TOI_DA_SO_LUONG_DONG))} onClick={() => doi(t.id, dvId)}
          className={`flex min-h-11 w-full items-center gap-3 rounded-nho px-2 py-2 text-left text-[14px] hover:bg-giay-sang disabled:cursor-not-allowed disabled:opacity-60 ${d ? "bg-giay-sang" : ""}`}>
          <span aria-hidden className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border text-[12px] leading-none ${d ? "border-nhan bg-nhan text-white" : "border-vien-dam bg-giay-sang"}`}>{d ? "✓" : ""}</span>
          <span className={`min-w-0 flex-1 ${d ? "font-medium text-muc" : "text-muc-2"}`}>{nhan}</span>
          {d && d.sl > 1 && <span className="shrink-0 rounded-tag bg-nhan-dam px-1.5 py-0.5 text-[12px] font-semibold tabular-nums text-giay">×{d.sl}</span>}
          {dangCho && <span className="shrink-0 rounded-tag bg-canh-bao-nen px-1.5 py-0.5 text-[12px] text-canh-bao">đang chờ{Math.max(1, mo?.soLuong ?? 1) > 1 ? ` ${mo?.soLuong} lần` : ""}</span>}
        </button>
        {d && (
          <div className="mb-1 ml-10 mr-1 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5" role="group" aria-label={`Số lần làm ${nhan}`}>
              <button type="button" aria-label={d.sl <= 1 ? `Bỏ chọn ${nhan}` : "Bớt một lần"} onClick={() => datSl(k, d.sl - 1)}
                className="flex h-9 w-9 items-center justify-center rounded-nho border border-vien-dam bg-giay-sang text-muc-2 hover:bg-giay-tram disabled:opacity-40"><Minus aria-hidden className="h-4 w-4" /></button>
              <span className="min-w-[7.5rem] text-center text-[13.5px] font-medium tabular-nums text-muc" aria-live="polite">{d.luotId ? `thêm ${d.sl} lần` : `${d.sl} lần`} (trừ {d.sl} buổi)</span>
              <button type="button" aria-label="Thêm một lần" disabled={conChon(d.theId) <= 0 || d.sl >= TOI_DA_SO_LUONG_DONG} onClick={() => datSl(k, d.sl + 1)}
                className="flex h-9 w-9 items-center justify-center rounded-nho border border-vien-dam bg-giay-sang text-muc-2 hover:bg-giay-tram disabled:opacity-40"><Plus aria-hidden className="h-4 w-4" /></button>
            </span>
            {d.luotId
              ? <span className="min-w-[12rem] flex-1 text-[12.5px] text-muc-3">Cộng vào lượt đang chờ (đang {d.slCu} lần): cùng chuyên viên trị liệu, Kết thúc trừ {(d.slCu ?? 1) + d.sl} buổi.</span>
              : <span className="flex-1" />}
            <button type="button" className={`${NUT_CHU} text-[13px]`} onClick={() => bo(k)}>Bỏ</button>
          </div>
        )}
        {d && !d.luotId && (
          <div className="mb-2 ml-10 mr-1 grid gap-2 sm:grid-cols-2">
            <label className="block text-[12.5px] text-muc-2"><span className="mb-1 block">Chuyên viên làm{!d.nv && <span className="text-loi"> (chưa chọn)</span>}</span>
              <Chon nho ariaLabel={`Chuyên viên làm ${nhan}`} giaTri={d.nv} onDoi={(v) => datDong(k, { nv: v, ...(v === d.nv2 ? { nv2: "" } : {}) })}
                luaChon={[{ gia_tri: "", nhan: "Chọn chuyên viên" }, ...nvLC]} /></label>
            <label className="block text-[12.5px] text-muc-2"><span className="mb-1 block">Bác sĩ</span>
              <Chon nho ariaLabel={`Bác sĩ ${nhan}`} giaTri={d.bs} onDoi={(v) => datDong(k, { bs: v })}
                luaChon={[{ gia_tri: "", nhan: "Không có bác sĩ" }, ...bacSi.filter((x) => x.gia_tri)]} /></label>
            {d.moNv2 || d.nv2
              ? <label className="block text-[12.5px] text-muc-2 sm:col-span-2"><span className="mb-1 block">Người cùng làm (chỉ khi 2 người cùng làm dịch vụ này)</span>
                  <Chon nho ariaLabel={`Người cùng làm ${nhan}`} giaTri={d.nv2} onDoi={(v) => datDong(k, { nv2: v === d.nv ? "" : v })}
                    luaChon={[{ gia_tri: "", nhan: "Không có" }, ...nvLC.filter((x) => x.gia_tri !== d.nv)]} /></label>
              : <button type="button" className={`${NUT_CHU} justify-self-start px-0 text-[12.5px] sm:col-span-2`} onClick={() => datDong(k, { moNv2: true })}>+ Thêm người cùng làm (cùng 1 lần, không trừ thêm buổi)</button>}
          </div>
        )}
      </li>
    );
  };

  return (
    <section aria-label="Dịch vụ khách đã mua" className="mt-4 rounded-the border border-vien bg-sac-xanh-nen px-3 py-3">
      <p className="mb-1 flex items-center gap-2 text-[15px] font-semibold text-muc"><Sparkles aria-hidden strokeWidth={1.7} className="h-4 w-4 text-sac-xanh" />Dịch vụ khách đã mua</p>
      {!khach ? <p className="text-[14px] text-muc-2">Chọn khách ở ô trên trước để hiện các dịch vụ khách đã mua còn buổi.</p>
        : the === null ? <p className="text-[14px] text-muc-3">Đang tải</p>
        : ds.length === 0 ? <p className="text-[14px] text-muc-2">Khách chưa có thẻ liệu trình nào còn buổi. Khách làm dịch vụ lẻ thì bấm Thêm dịch vụ lẻ bên dưới.</p> : (<>
          <p className="mb-2 text-[13px] text-muc-3">Tick được nhiều dịch vụ, nhiều thẻ cùng lúc. Khách làm cùng một dịch vụ nhiều lần thì bấm +: mỗi lần trừ 1 buổi. Kết thúc mới trừ buổi.</p>
          {tongDong > 8 && <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm dịch vụ trong thẻ của khách" aria-label="Tìm dịch vụ khách đã mua" className="mb-2 h-11 w-full rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] outline-none" />}
          <ul className="space-y-2">
            {ds.map((t) => {
              const dvThe = t.dichVu.filter((d) => tenDv.has(d) && (!tim_ || (tenDv.get(d) ?? "").toLowerCase().includes(tim_)));
              if (tim_ && t.dichVu.length && dvThe.length === 0) return null;
              const daChon = dong.filter((d) => d.theId === t.id).reduce((s, d) => s + d.sl, 0), mo = moCua(t.id), con = Math.max(0, t.buoiCon - mo);
              return (
                <li key={t.id} className="rounded-nho border border-vien bg-giay px-2 py-2">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5 px-1">
                    <span className="min-w-0 text-[14px]">
                      <span className="block font-medium text-muc">{t.ten}</span>
                      <span className="block text-[12.5px] text-muc-3">{t.ma}{t.han ? ` · Hạn ${han(t.han)}` : ""}{mo ? ` · ${mo} buổi đang chờ` : ""}</span>
                    </span>
                    <span className={`shrink-0 text-[14px] font-semibold tabular-nums ${daChon > con ? "text-loi" : "text-sac-xanh"}`}>
                      {daChon ? `Chọn ${daChon} / ` : ""}Còn {t.buoiCon}{t.buoiTong && t.buoiTong < 999_999 ? `/${t.buoiTong}` : ""} buổi
                    </span>
                  </div>
                  {t.dichVu.length > 0
                    ? <ul className="mt-1">{dvThe.map((dv) => dongDv(t, dv))}</ul>
                    : (
                      <div className="mt-1 space-y-1">
                        <ul>{dongDv(t, dongThe(t))}{dong.filter((d) => d.theId === t.id && d.dvId !== dongThe(t)).map((d) => dongDv(t, d.dvId))}</ul>
                        {coQuyen && !moDoi.has(t.id) && <button type="button" className={`${NUT_CHU} px-1 text-[13px]`} onClick={() => setMoDoi((s) => new Set(s).add(t.id))}>Đổi / thêm dịch vụ</button>}
                        {coQuyen && moDoi.has(t.id) && <ChonNhieuDichVu ds={dvMuc.filter((d) => d.gia_tri !== dongThe(t) && !dangMo.some((x) => x.theId === t.id && x.dvId === d.gia_tri)).map((d) => ({ id: d.gia_tri, ten: d.nhan }))}
                          tatCa={dvMuc.map((d) => ({ id: d.gia_tri, ten: d.nhan }))} nhan={`Dịch vụ thẻ ${t.ma}`}
                          chon={dong.filter((d) => d.theId === t.id && d.dvId !== dongThe(t)).map((d) => d.dvId)}
                          onDoi={(ids) => setChon((m) => { const n = new Map([...m].filter(([, v]) => v.theId !== t.id || v.dvId === dongThe(t) || ids.includes(v.dvId))); for (const id of ids) if (!n.has(khoa(t.id, id))) n.set(khoa(t.id, id), moi(t.id, id)); return n; })} />}
                      </div>
                    )}
                </li>
              );
            })}
          </ul>
          {coQuyen && (
            <div className="mt-3 space-y-2 rounded-nho border border-vien bg-giay px-3 py-3">
              <p className="text-[12.5px] text-muc-3">Chỉ chọn người <b>trực tiếp làm</b> từng dịch vụ. Người gọi đặt lịch, người tư vấn không chọn vào đây.</p>
              {loiBuoi.length > 0 && <p role="alert" className="whitespace-pre-line rounded-nho bg-loi-nen px-3 py-2 text-[13px] text-loi">{loiBuoi.join("\n")}</p>}
              {loi && !loiBuoi.length && <p role="alert" className="whitespace-pre-line rounded-nho bg-loi-nen px-3 py-2 text-[13px] text-loi">{loi}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={gui} disabled={dang || dong.length === 0 || loiBuoi.length > 0 || dong.length > TOI_DA_DONG_GUI}
                  className={`${NUT_CHINH} w-full justify-center sm:w-auto`}>
                  <Send aria-hidden strokeWidth={1.8} className="h-4 w-4" />{dang ? "Đang gửi" : `Gửi chuyên viên làm (${dong.length} dịch vụ${dong.some((d) => d.sl > 1) ? `, ${dong.reduce((s, d) => s + d.sl, 0)} buổi` : ""})`}
                </button>
                {dong.length > 0 && <button type="button" className={NUT_CHU} onClick={() => { setChon(new Map()); setLoi(""); }}>Bỏ chọn hết</button>}
              </div>
              <p className="text-[12.5px] text-muc-3">Chưa trừ buổi: chuyên viên trị liệu Bắt đầu làm, tích bước, Kết thúc từng dịch vụ mới trừ 1 buổi. Trước khi Kết thúc vẫn sửa được dịch vụ / người làm ở Hoá đơn dịch vụ.</p>
            </div>
          )}
        </>)}
      {khach && !coQuyen && <p className="mt-2 text-[13px] text-muc-3">Tài khoản này chưa có quyền gửi chuyên viên làm.</p>}
    </section>
  );
}

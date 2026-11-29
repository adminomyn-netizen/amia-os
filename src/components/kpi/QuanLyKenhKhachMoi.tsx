"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { saoChepKhachMoi, suaKenhKhachMoi, themKenhKhachMoi, xoaKenhKhachMoi } from "@/app/(app)/bao-cao/kpi/khach-moi/actions";
import { GHI_CHU_TOI_DA, KENH_TOI_DA, NHAN_CHUNG } from "@/lib/kpi-khach-moi-tinh";

type KQ = { ok?: true; loi?: string; soDong?: number };
export type NguoiChonKm = { id: string; ten: string; phong: string };
/** Cấu hình quản lý kênh do máy chủ tính (đã lọc theo quyền giao của người xem; máy chủ kiểm lại mọi thao tác). */
export type QuanLyKm = { cn: string; nam: number; thang: number; nguoi: NguoiChonKm[]; coChung: boolean; kenhGoiY: string[]; saoChep: { thang: number; nam: number } | null };
export type DongSuaKm = { id: string; kenh: string; nvId: string | null; ten: string | null; chiTieu: number; thucDat: number | null; ghiChu: string | null };

const NUT = "h-8 rounded-nho border border-vien-dam bg-giay-sang px-2.5 text-[12.5px] font-semibold text-muc-2 hover:bg-giay-tram disabled:opacity-50";
const NUT_CHINH = "h-9 rounded-nho bg-nhan px-3.5 text-[13px] font-semibold text-white disabled:opacity-50";
const O = "h-10 w-full rounded-nho border border-vien-dam bg-giay-sang px-2.5 text-[14px] text-muc";
const BO_TIEN_TO = /^Sao chép từ tháng \d{1,2}\/\d{4}, chờ xác nhận(?:\s*·\s*|\s*$)/;

function Hop({ tieuDe, dong, children }: { tieuDe: string; dong: () => void; children: ReactNode }) {
  // Chỉ gắn sau khi bấm nút (phía trình duyệt), nên dùng document.body được.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") dong(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [dong]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div role="dialog" aria-modal="true" aria-label={tieuDe} className="max-h-[92vh] w-full overflow-y-auto rounded-t-hop border border-vien bg-giay-sang p-4 shadow-xl sm:max-w-[520px] sm:rounded-hop sm:p-5">
        <h3 className="mb-3 text-[16px] font-semibold text-muc">{tieuDe}</h3>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Form thêm (dong = null) hoặc sửa một dòng kênh. */
function FormKenh({ q, dong, dongHop }: { q: QuanLyKm; dong: DongSuaKm | null; dongHop: () => void }) {
  const router = useRouter();
  const idDs = useId();
  const [kenh, setKenh] = useState(dong?.kenh ?? "");
  const [nv, setNv] = useState(dong ? dong.nvId ?? "" : q.coChung ? "" : q.nguoi[0]?.id ?? "");
  const [ct, setCt] = useState(dong ? String(dong.chiTieu) : "");
  const [gc, setGc] = useState((dong?.ghiChu ?? "").replace(BO_TIEN_TO, ""));
  const [loi, setLoi] = useState("");
  const [dang, bat] = useTransition();
  const coNguoiHienTai = !!dong?.nvId && !q.nguoi.some((x) => x.id === dong.nvId);
  const nhom = [...new Set(q.nguoi.map((x) => x.phong))];
  const luu = () => {
    setLoi("");
    bat(async () => {
      const fd = new FormData();
      if (dong) fd.set("id", dong.id); else { fd.set("chi_nhanh_id", q.cn); fd.set("nam", String(q.nam)); fd.set("thang", String(q.thang)); }
      fd.set("kenh", kenh); fd.set("nhan_vien_id", nv); fd.set("chi_tieu", ct); fd.set("ghi_chu", gc);
      const r: KQ = await (dong ? suaKenhKhachMoi(fd) : themKenhKhachMoi(fd)).catch(() => ({ loi: "Lỗi mạng." }));
      if (r.ok) { dongHop(); router.refresh(); } else setLoi(r.loi ?? "Chưa lưu được.");
    });
  };
  const doiNguoi = !!dong && (nv || null) !== dong.nvId;
  return (
    <form onSubmit={(e) => { e.preventDefault(); luu(); }} className="grid gap-3">
      <label className="grid gap-1 text-[13px] font-medium text-muc-2">Tên kênh
        <input value={kenh} onChange={(e) => setKenh(e.target.value)} list={idDs} maxLength={KENH_TOI_DA} required autoFocus className={O} placeholder="Ví dụ: TikTok" />
        <datalist id={idDs}>{q.kenhGoiY.map((k) => <option key={k} value={k} />)}</datalist>
        <span className="text-[11.5px] font-normal text-muc-3">Chọn gợi ý hoặc gõ tên mới (2 đến {KENH_TOI_DA} ký tự).</span>
      </label>
      <label className="grid gap-1 text-[13px] font-medium text-muc-2">Người phụ trách
        <select value={nv} onChange={(e) => setNv(e.target.value)} className={O}>
          {q.coChung && <option value="">{NHAN_CHUNG}</option>}
          {coNguoiHienTai && <option value={dong!.nvId!}>{dong!.ten ?? "Người hiện tại"} (hiện tại)</option>}
          {nhom.map((p) => <optgroup key={p} label={p}>{q.nguoi.filter((x) => x.phong === p).map((x) => <option key={x.id} value={x.id}>{x.ten}</option>)}</optgroup>)}
        </select>
        {doiNguoi && dong?.thucDat != null && <span className="text-[11.5px] font-normal text-loi">Đổi người thì số “đã có” đang nhập ({dong.thucDat}) sẽ về chưa nhập.</span>}
      </label>
      <label className="grid gap-1 text-[13px] font-medium text-muc-2">Chỉ tiêu (số khách mới)
        <input value={ct} onChange={(e) => setCt(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" required className={`${O} max-w-[160px] text-right tabular-nums`} />
      </label>
      <label className="grid gap-1 text-[13px] font-medium text-muc-2">Ghi chú {nv === "" && <span className="font-normal text-muc-3">(tên các thành viên nhóm)</span>}
        <textarea value={gc} onChange={(e) => setGc(e.target.value)} maxLength={GHI_CHU_TOI_DA} rows={3} className="w-full rounded-nho border border-vien-dam bg-giay-sang px-2.5 py-2 text-[14px] text-muc" placeholder={nv === "" ? "Ví dụ: Nhóm 2 người: A + B" : "Không bắt buộc"} />
      </label>
      {loi && <p role="alert" className="text-[13px] text-loi">{loi}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={dongHop} className={NUT}>Huỷ</button>
        <button type="submit" disabled={dang} className={NUT_CHINH}>{dang ? "Đang lưu..." : dong ? "Lưu thay đổi" : "Thêm kênh"}</button>
      </div>
    </form>
  );
}

/** Thanh công cụ đầu khối: Thêm kênh, Sao chép từ tháng trước (chỉ khi tháng này chưa có dòng). */
export function ThanhKenhKhachMoi({ q, trong }: { q: QuanLyKm; trong: boolean }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const [tin, setTin] = useState("");
  const chep = () => {
    if (!q.saoChep) return;
    setLoi(""); setTin("");
    bat(async () => {
      const fd = new FormData(); fd.set("chi_nhanh_id", q.cn); fd.set("nam", String(q.nam)); fd.set("thang", String(q.thang));
      const r: KQ = await saoChepKhachMoi(fd).catch(() => ({ loi: "Lỗi mạng." }));
      if (r.ok) { setTin(`Đã sao chép ${r.soDong ?? 0} dòng (chưa có số “đã có”, chờ xác nhận).`); router.refresh(); } else setLoi(r.loi ?? "Chưa sao chép được.");
    });
  };
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => setMo(true)} className={NUT_CHINH}>+ Thêm kênh</button>
      {trong && q.saoChep && <button type="button" onClick={chep} disabled={dang} className={NUT}>{dang ? "Đang sao chép..." : `Sao chép từ tháng ${q.saoChep.thang}/${q.saoChep.nam}`}</button>}
      {tin && <span role="status" className="text-[12.5px] text-muc-2">{tin}</span>}
      {loi && <span role="alert" className="text-[12.5px] text-loi">{loi}</span>}
      {mo && <Hop tieuDe={`Thêm kênh khách mới · tháng ${q.thang}/${q.nam}`} dong={() => setMo(false)}><FormKenh q={q} dong={null} dongHop={() => setMo(false)} /></Hop>}
    </div>
  );
}

/** Nút Sửa kênh + Xoá cho MỘT dòng (chỉ hiện cho người có quyền giao). */
export function NutSuaXoaKenh({ q, r }: { q: QuanLyKm; r: DongSuaKm }) {
  const router = useRouter();
  const [mo, setMo] = useState(false);
  const [dang, bat] = useTransition();
  const [loi, setLoi] = useState("");
  const xoa = () => {
    const ten = `${r.kenh} · ${r.ten ?? "Cả nhóm"}`;
    if (!window.confirm(`Xoá dòng “${ten}” (chỉ tiêu ${r.chiTieu}${r.thucDat != null ? `, đã có ${r.thucDat}` : ""})?\nKhông hoàn tác được.`)) return;
    setLoi("");
    bat(async () => {
      const fd = new FormData(); fd.set("id", r.id);
      const k: KQ = await xoaKenhKhachMoi(fd).catch(() => ({ loi: "Lỗi mạng." }));
      if (k.ok) router.refresh(); else setLoi(k.loi ?? "Chưa xoá được.");
    });
  };
  return (
    <span className="mt-1 inline-flex flex-col gap-0.5">
      <span className="inline-flex items-center gap-1.5">
        <button type="button" onClick={() => setMo(true)} className={NUT} aria-label={`Sửa kênh ${r.kenh}`}>Sửa kênh</button>
        <button type="button" onClick={xoa} disabled={dang} className={`${NUT} text-loi`} aria-label={`Xoá dòng ${r.kenh}`}>{dang ? "..." : "Xoá"}</button>
      </span>
      {loi && <span role="alert" className="text-[12px] text-loi">{loi}</span>}
      {mo && <Hop tieuDe={`Sửa kênh · ${r.kenh}`} dong={() => setMo(false)}><FormKenh q={q} dong={r} dongHop={() => setMo(false)} /></Hop>}
    </span>
  );
}

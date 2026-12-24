"use client";

import { useRef, useState, useTransition } from "react";
import { Hop } from "@/components/ui/Hop";
import { Chon, type LuaChon } from "@/components/ui/Chon";
import { NHAN_O, NUT_CHINH, NUT_CHU, NUT_PHU } from "@/components/ui/dinh-dang";
import { docCamKetLuot, kyCamKet } from "@/app/(app)/the/cho-lam/actions";

type CamKet = Awaited<ReturnType<typeof docCamKetLuot>>;

/** Khách ký phiếu cam kết thủ thuật trên màn hình (0425): đọc nội dung, ký bằng ngón tay / chuột vào khung, chọn người làm chứng.
 *  Chữ ký gửi lên dạng ảnh PNG; ký rồi không sửa được (cần thì ký phiếu mới). */
export function KyCamKet({ luotId, nhanVien, daKy, onDoi }: { luotId: string; nhanVien: LuaChon[]; daKy: boolean; onDoi?: () => Promise<void> | void }) {
  const [mo, setMo] = useState(false);
  const [ck, setCk] = useState<CamKet | null>(null);
  const [lamChung, setLamChung] = useState("");
  const [coNet, setCoNet] = useState(false);
  const [loi, setLoi] = useState("");
  const [dang, bat] = useTransition();
  const canvas = useRef<HTMLCanvasElement>(null);
  const dangVe = useRef(false);

  // Mở hộp: tải nội dung mới nhất (mẫu có thể vừa đổi phiên bản) và xoá nét ký cũ.
  const moHop = () => {
    setMo(true); setCk(null); setLoi(""); setCoNet(false);
    docCamKetLuot(luotId).then(setCk).catch(() => setCk({ loi: "Chưa tải được nội dung cam kết. Thử lại." }));
  };

  const viTri = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvas.current!, r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height };
  };
  const batDau = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dangVe.current = true;
    const p = viTri(e);
    g.lineWidth = 3; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#111";
    g.beginPath(); g.moveTo(p.x, p.y);
  };
  const ve = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dangVe.current) return;
    const g = canvas.current?.getContext("2d");
    if (!g) return;
    const p = viTri(e);
    g.lineTo(p.x, p.y); g.stroke();
    setCoNet(true);
  };
  const xoa = () => { const c = canvas.current; c?.getContext("2d")?.clearRect(0, 0, c.width, c.height); setCoNet(false); };
  const gui = () => {
    setLoi("");
    if (!coNet || !canvas.current) { setLoi("Nhờ khách ký vào khung trước."); return; }
    if (!lamChung) { setLoi("Chọn người làm chứng."); return; }
    const fd = new FormData();
    fd.set("id", luotId); fd.set("chu_ky", canvas.current.toDataURL("image/png")); fd.set("nguoi_lam_chung_id", lamChung); fd.set("phien_ban", String(ck?.phienBan ?? ""));
    bat(async () => { const k = await kyCamKet(fd); if (k.loi) setLoi(k.loi); else { setMo(false); await onDoi?.(); } });
  };

  return (
    <>
      <button type="button" className={daKy ? NUT_CHU : NUT_CHINH} onClick={moHop}>{daKy ? "Xem / ký lại cam kết" : "Ký cam kết thủ thuật"}</button>
      <Hop mo={mo} dong={() => setMo(false)} tieuDe="Phiếu cam kết thủ thuật" rong="rong">
        {!ck ? <p className="text-[14px] text-muc-3">Đang tải nội dung…</p> : ck.loi ? <p role="alert" className="text-[14px] text-loi">{ck.loi}</p> : (
          <div className="space-y-4">
            <p className="text-[13px] text-muc-3">Khách: <b className="text-muc">{ck.khach}</b> · {ck.dichVu} · bản nội dung {ck.phienBan === 0 ? "mẫu chung" : `số ${ck.phienBan}`}</p>
            <div className="max-h-[40vh] overflow-y-auto whitespace-pre-line rounded-nho border border-vien bg-giay-tram px-3 py-2.5 text-[14px] leading-relaxed text-muc">{ck.noiDung}</div>
            {(ck.daKy ?? []).length > 0 && (
              <div className="rounded-nho border border-vien px-3 py-2 text-[13px] text-muc-2">
                <p className="font-medium text-muc">Đã ký cho lượt này</p>
                <ul className="mt-1 space-y-1">{ck.daKy!.map((d) => <li key={d.kyLuc} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element -- link ký tạm thời của kho ảnh riêng tư */}
                  {d.anh && <img src={d.anh} alt="Chữ ký của khách" className="h-10 w-auto rounded border border-vien bg-white" />}
                  <span suppressHydrationWarning>{new Date(d.kyLuc).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}{d.nguoiLamChung && ` · làm chứng: ${d.nguoiLamChung}`}</span>
                </li>)}</ul>
              </div>
            )}
            <div>
              <div className="mb-1.5 flex items-center justify-between"><span className={NHAN_O}>Chữ ký của khách</span><button type="button" className="text-[13px] font-medium text-nhan-dam hover:underline" onClick={xoa}>Xoá, ký lại</button></div>
              <canvas ref={canvas} width={900} height={260} aria-label="Khung ký tên của khách" className="block h-[150px] w-full touch-none rounded-nho border border-vien-dam bg-white"
                onPointerDown={batDau} onPointerMove={ve} onPointerUp={() => { dangVe.current = false; }} onPointerLeave={() => { dangVe.current = false; }} />
            </div>
            <div><label className={NHAN_O}>Người làm chứng <span className="text-loi">*</span></label><Chon ariaLabel="Người làm chứng" trong="Chọn nhân viên" giaTri={lamChung} onDoi={setLamChung} luaChon={[{ gia_tri: "", nhan: "Chọn nhân viên" }, ...nhanVien]} /></div>
            <p className="text-[12.5px] text-muc-3">Ký xong là lưu luôn, không sửa được. Ghi nhầm thì nhờ khách ký phiếu mới.</p>
          </div>
        )}
        {loi && <div role="alert" className="mt-4 rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">{loi}</div>}
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 mt-6 flex justify-end gap-2.5 rounded-b-hop border-t border-vien bg-giay-sang px-4 py-3 sm:-mx-7 sm:-mb-6 sm:px-7 sm:py-4">
          <button type="button" className={NUT_PHU} onClick={() => setMo(false)}>Đóng</button>
          {ck && !ck.loi && <button type="button" className={NUT_CHINH} disabled={dang} onClick={gui}>{dang ? "Đang lưu" : "Khách đã đọc và ký"}</button>}
        </div>
      </Hop>
    </>
  );
}

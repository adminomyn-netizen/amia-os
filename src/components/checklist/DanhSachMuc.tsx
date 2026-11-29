import { CheckCircle2, CircleDashed } from "lucide-react";
import type { ChecklistNguoi } from "@/lib/checklist";
import { NHAN_TAN_SUAT, NGUON_DO, laDoBang } from "@/lib/jd-checklist-tinh";
import { NutTick } from "./NutTick";

const MAU_TRE = { khong: "", vang: "border-canh-bao bg-canh-bao-nen", do: "border-loi bg-loi-nen" } as const;
const Nhan = ({ children, mau = "xam" }: { children: React.ReactNode; mau?: "xam" | "xanh" | "vang" | "do" }) => (
  <span className={`inline-flex items-center rounded-nho px-1.5 py-0.5 text-[11.5px] font-medium ${{ xam: "bg-giay-tram text-muc-2", xanh: "bg-nhan-nhat text-nhan-dam", vang: "bg-canh-bao-nen text-canh-bao", do: "bg-loi-nen text-loi" }[mau]}`}>{children}</span>
);

/** Danh sách mục checklist của một người trong ngày. `tick` = người xem là chính chủ (được tick mục tick tay); không thì chỉ xem. Mục thứ 2 chỉ hiện vào thứ 2. Không có chế tài phạt tiền. */
export function DanhSachMuc({ cl, tick }: { cl: ChecklistNguoi; tick: boolean }) {
  const hien = cl.muc.filter((m) => m.apDung || m.tanSuat === "khi_co" || m.tanSuat === "dinh_ky");
  const an = cl.muc.length - hien.length;
  const bb = hien.filter((m) => m.batBuocHomNay), khac = hien.filter((m) => !m.batBuocHomNay);
  const dong = (m: ChecklistNguoi["muc"][number]) => (
    <li key={m.id} className={`flex items-start gap-3 rounded-nho border px-3 py-2.5 ${m.tre !== "khong" ? MAU_TRE[m.tre] : "border-vien bg-white/60"}`}>
      <span className="mt-0.5">
        {m.tuDo ? (m.xong ? <CheckCircle2 className="h-6 w-6 text-nhan-dam" aria-label="Đã xong (tự đo)" /> : <CircleDashed className="h-6 w-6 text-muc-3" aria-label="Chưa xong (tự đo)" />)
          : tick ? <NutTick mucId={m.id} xong={m.xong} /> : (m.xong ? <CheckCircle2 className="h-6 w-6 text-nhan-dam" aria-label="Đã tick" /> : <CircleDashed className="h-6 w-6 text-muc-3" aria-label="Chưa tick" />)}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`text-[14px] leading-snug ${m.xong ? "text-muc-2" : "text-muc"}`}>{m.noiDung}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          {m.gio && <Nhan>{m.gio.length > 46 ? `${m.gio.slice(0, 46)}…` : m.gio}</Nhan>}
          {m.tuDo ? <Nhan mau="xanh">Tự đo từ phần mềm</Nhan> : <Nhan>Tick tay</Nhan>}
          {m.tanSuat !== "hang_ngay" && <Nhan>{NHAN_TAN_SUAT[m.tanSuat]}</Nhan>}
          {m.hanGio && m.batBuocHomNay && <Nhan mau={m.tre === "do" ? "do" : m.tre === "vang" ? "vang" : "xam"}>Hạn {m.hanGio}{m.tre === "do" ? " · quá giờ" : m.tre === "vang" ? " · quá giờ" : ""}</Nhan>}
          {m.tuDo && m.chiTiet && <span className="text-[12px] text-muc-3">{m.chiTiet}</span>}
          {m.tuDo && laDoBang(m.doBang) && <span className="sr-only">{NGUON_DO[m.doBang]}</span>}
          {m.lucTick && <span className="text-[12px] text-muc-3">tick lúc {new Date(m.lucTick).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" })}</span>}
        </div>
      </div>
    </li>
  );
  return (
    <div>
      {bb.length > 0 && <><h3 className="mb-2 text-[12.5px] font-semibold uppercase tracking-wide text-muc-2">Bắt buộc hằng ngày ({cl.tomTat.batBuocXong}/{cl.tomTat.batBuoc})</h3><ul className="mb-4 space-y-2">{bb.map(dong)}</ul></>}
      {khac.length > 0 && <><h3 className="mb-2 text-[12.5px] font-semibold uppercase tracking-wide text-muc-2">Mục khác (tick khi làm, không tính vào %)</h3><ul className="space-y-2">{khac.map(dong)}</ul></>}
      {an > 0 && <p className="mt-3 text-[12px] text-muc-3">{an} mục chỉ áp dụng vào thứ 2 hằng tuần, hôm nay không hiện.</p>}
    </div>
  );
}

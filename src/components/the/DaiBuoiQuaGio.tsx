import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { gioVN, ngayCuaIso, ngayVN } from "@/lib/dinh-dang";
import { nhanThoiLuong } from "@/lib/buoi-qua-gio-tinh";
import type { BuoiQuaGio } from "@/lib/buoi-qua-gio";

/** Dải đỏ đầu trang Khách chờ làm (quản lý + thu ngân): lượt đang làm quá ngưỡng mà chưa bấm "Đã làm xong" → thẻ chưa trừ buổi, kho chưa trừ vật tư. */
export function DaiBuoiQuaGio({ ds, nguongGio, homNay }: { ds: BuoiQuaGio[]; nguongGio: number; homNay: string }) {
  if (!ds.length) return null;
  return (
    <section aria-label="Buổi đang làm quá giờ chưa bấm Đã làm xong" role="alert" className="mb-4 rounded-hop border border-loi bg-loi-nen px-4 py-3 text-[13.5px]">
      <h2 className="flex items-center gap-1.5 font-semibold text-loi">
        <AlertTriangle className="h-4 w-4" aria-hidden />
        <span className="tabular-nums">{ds.length}</span> buổi đang làm quá {nguongGio} giờ chưa bấm “Đã làm xong” (thẻ chưa trừ buổi, kho chưa trừ vật tư)
      </h2>
      <ul className="mt-2 space-y-1.5">
        {ds.map((r) => {
          const ngayBd = ngayCuaIso(r.batDauLuc);
          return (
            <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-muc">
              <b className="font-semibold uppercase">{r.khachTen}</b>
              <span>{r.dichVuTen || "Dịch vụ"}</span>
              <span className="text-muc-2">{r.nvTen.length ? `Chuyên viên: ${r.nvTen.join(", ")}` : "Chưa ghi chuyên viên"}</span>
              <span className="tabular-nums text-muc-2">Bắt đầu {gioVN(r.batDauLuc)}{ngayBd !== homNay ? ` ${ngayVN(ngayBd)}` : ""}</span>
              <span className="font-medium tabular-nums text-loi">đã {nhanThoiLuong(r.phutQua)} (quá ngưỡng {nhanThoiLuong(r.phutQua - nguongGio * 60)})</span>
              <Link href={`/the/cho-lam?tab=chi_nhanh#luot-${r.id}`} className="font-medium text-nhan-dam hover:underline">Mở để chốt</Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

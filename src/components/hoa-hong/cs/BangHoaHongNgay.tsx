import { CalendarCheck } from "lucide-react";
import type { gopTheoNgay } from "@/lib/hoa-hong-ngay";
import { phanTram, The, tien } from "./KhoiCs";

const ngayVn = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Hoa hồng bán + phí trị liệu của một người theo từng ngày, ngày mới nhất trên cùng; bấm vào ngày để xem từng việc. */
export function BangHoaHongNgay({ x, hom, loi }: { x: ReturnType<typeof gopTheoNgay>; hom: string; loi: boolean }) {
  return (
    <The icon={CalendarCheck} tieuDe="Hoa hồng theo ngày (tạm tính)"
      moTa="Hoa hồng bán tính vào ngày khách trả tiền, phí trị liệu vào ngày làm ca. Cuối tháng số có thể đổi (phí vượt trần, giá cả gói, ca chưa có đơn giá). Thưởng theo mốc, chỉ tiêu cả tháng không chia theo ngày."
      phai={<div className="text-right"><p className="text-[12px] text-muc-3">Hoa hồng bán + phí trị liệu</p><p className="text-[22px] font-bold tabular-nums text-nhan-dam">{tien(x.tong)}</p></div>}>
      {loi && <p role="alert" className="mb-2 rounded-nho border border-vien-dam bg-giay-tram px-3 py-2 text-[13px]">Chưa tải được hoa hồng bán theo ngày, anh/chị tải lại trang. Phí trị liệu bên dưới vẫn đúng.</p>}
      {x.ngay.length === 0 ? <p className="text-[13.5px] text-muc-3">Tháng này chưa có ngày nào phát sinh.</p> : (
        <ul className="divide-y divide-vien">
          {x.ngay.map((n, i) => (
            <li key={n.ngay}>
              <details open={i === 0}>
                <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="font-semibold tabular-nums text-muc">{ngayVn(n.ngay)}{n.ngay === hom ? " · hôm nay" : ""}</span>
                    <span className="block text-[12px] text-muc-3">Bán {tien(n.hhBan)} · Trị liệu {tien(n.phi)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-[15px] font-bold tabular-nums text-nhan-dam">{tien(n.tong)}</span>
                    <span className="block text-[11.5px] tabular-nums text-muc-3">cộng dồn {tien(n.luyKe)}</span>
                  </span>
                </summary>
                <ul className="mb-3 space-y-2 rounded-nho bg-giay-tram px-3 py-2 text-[13px]">
                  {n.ban.map((v) => (
                    <li key={`b${v.dongId}`} className="flex justify-between gap-3">
                      <span className="min-w-0"><span className="text-muc">{v.ten}</span><span className="block text-[11.5px] text-muc-3">{v.maHd} · {v.khach} · {v.nhan}: {phanTram(v.tl)} × {tien(v.thu)}</span></span>
                      <span className="shrink-0 font-medium tabular-nums">{tien(v.hh)}</span>
                    </li>
                  ))}
                  {n.ca.map((v, j) => (
                    <li key={`c${v.dongId}-${j}`} className="flex justify-between gap-3">
                      <span className="min-w-0"><span className="text-muc">{v.ten}{v.soDv !== 1 ? ` × ${v.soDv}` : ""}</span><span className="block text-[11.5px] text-muc-3">{v.maHd} · {v.khach} · ca trị liệu</span></span>
                      <span className="shrink-0 font-medium tabular-nums">{v.chuaGia ? <span className="text-[11.5px] font-normal text-sac-cam">Chưa cài đơn giá</span> : tien(v.phi)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </The>
  );
}

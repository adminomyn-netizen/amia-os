import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { congNgay, ngayVN } from "@/lib/dinh-dang";
import { gioGhiNhan, phanTramDat, trieu, type TheThanhTich } from "@/lib/khen-thuong-tinh";
import { BangXepHangDep, type DongXepHang } from "@/components/trang-chu/BangXepHangDep";
import { TieuDeTrang } from "@/components/ui/TieuDeTrang";
import { TheThanhTichKem } from "./TheThanhTich";

export const thangKe = (k: string, b: number) => new Date(Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1 + b, 1)).toISOString().slice(0, 7);

export type DongVinhDanh = TheThanhTich & { ngay: string; thucCuoi: number };

/** Bảng Vinh danh: bục 1-2-3 (cùng kiểu bảng xếp hạng ở Trang chủ) rồi thẻ của từng người trong ngày. */
export function BangVinhDanh({ ds, theoThang, ngay, thang, xemHetTien, nguoiXem }: {
  ds: DongVinhDanh[] | null; theoThang: boolean; ngay: string; thang: string; xemHetTien: boolean; nguoiXem: string;
}) {
  const xemTien = (x: DongVinhDanh) => !x.anTien && (xemHetTien || x.nhanVienId === nguoiXem);
  const pct = (x: DongVinhDanh) => phanTramDat(x.thucCuoi, x.mucTieu);
  const trongNgay = [...(ds ?? [])].sort((a, b) => pct(b) - pct(a));
  const nhan = theoThang ? `tháng ${Number(thang.slice(5))}/${thang.slice(0, 4)}` : `ngày ${ngayVN(ngay)}`;

  const nguoi = new Map<string, { x: DongVinhDanh; so: number; cao: number; ngayCao: string }>();
  for (const x of ds ?? []) {
    const g = nguoi.get(x.nhanVienId) ?? { x, so: 0, cao: 0, ngayCao: x.ngay };
    g.so++;
    if (pct(x) > g.cao) { g.cao = pct(x); g.ngayCao = x.ngay; }
    nguoi.set(x.nhanVienId, g);
  }
  const dong: DongXepHang[] = theoThang
    ? [...nguoi.values()].sort((a, b) => b.so - a.so || b.cao - a.cao).map((g) => ({
        ten: g.x.ten, anh: g.x.anh, chu: `${g.so} ngày đạt`, gt: g.so, phu: `Cao nhất ${g.cao}%`, phu2: `Ngày ${ngayVN(g.ngayCao)}`,
        chiTiet: [{ nhan: "Số ngày đạt", gt: String(g.so) }, { nhan: "% cao nhất", gt: `${g.cao}% (${ngayVN(g.ngayCao)})` }],
      }))
    : trongNgay.map((x) => ({
        ten: x.ten, anh: x.anh, chu: `${pct(x)}%`, gt: pct(x), phu: `${x.chuoi} ngày liên tiếp`,
        chiTiet: [{ nhan: "Đạt lúc", gt: gioGhiNhan(x.datLuc) }, { nhan: "Thứ tự đạt", gt: `Người thứ ${x.thuTu}` }, ...(xemTien(x) ? [{ nhan: "Doanh số / mục tiêu", gt: `${trieu(x.thucCuoi)} / ${trieu(x.mucTieu)}` }] : [])],
      }));

  const nut = "rounded-nho border border-vien bg-giay-sang p-1.5 text-muc-2 hover:bg-giay-tram";
  const tab = (chon: boolean) => `rounded-nho border px-3 py-1.5 text-[13.5px] ${chon ? "border-nhan bg-nhan-nhat font-semibold text-nhan-dam" : "border-vien bg-giay-sang text-muc-2"}`;
  const theNgay = trongNgay.filter(xemTien);
  return (
    <div>
      <TieuDeTrang tieuDe="Vinh danh" phu={`Đạt mục tiêu bán hàng ${nhan}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/vinh-danh" className={tab(!theoThang)}>Theo ngày</Link>
          <Link href="/vinh-danh?kieu=thang" className={tab(theoThang)}>Theo tháng</Link>
          <Link className={nut} aria-label={theoThang ? "Tháng trước" : "Ngày trước"} href={theoThang ? `?kieu=thang&thang=${thangKe(thang, -1)}` : `?ngay=${congNgay(ngay, -1)}`}><ChevronLeft className="h-4 w-4" /></Link>
          <Link className={nut} aria-label={theoThang ? "Tháng sau" : "Ngày sau"} href={theoThang ? `?kieu=thang&thang=${thangKe(thang, 1)}` : `?ngay=${congNgay(ngay, 1)}`}><ChevronRight className="h-4 w-4" /></Link>
        </div>
      </TieuDeTrang>
      {ds == null ? <p className="text-[14px] text-muc-3">Chưa đọc được dữ liệu vinh danh.</p> : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,480px)_minmax(0,1fr)]">
          <div>
            <BangXepHangDep tieuDe={`Bục vinh danh ${nhan}`} Icon={theoThang ? CalendarDays : Trophy} dong={dong} trong="Chưa có ai đạt mục tiêu ngày trong khoảng này." />
          </div>
          {!theoThang && theNgay.length > 0 && (
            <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr))]">
              {theNgay.map((x) => <TheThanhTichKem key={x.id} t={x} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

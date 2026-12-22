import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { coDoanhSoTong } from "@/lib/quyen";
import { congNgay, homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { kiemHomNay, layThanhTich, type ThanhTich } from "@/lib/khen-thuong";
import { gioGhiNhan, phanTramDat, trieu } from "@/lib/khen-thuong-tinh";
import { AnhDaiDien } from "@/components/layout/AnhDaiDien";
import { TieuDeTrang } from "@/components/ui/TieuDeTrang";
import { TheThanhTichKem } from "@/components/khen-thuong/TheThanhTich";

const thangKe = (k: string, b: number) => new Date(Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1 + b, 1)).toISOString().slice(0, 7);

/** Vinh danh: ai đạt mục tiêu theo ngày / theo tháng, % cao nhất. Số tiền chỉ hiện cho người xem được doanh số tổng và cho chính chủ. */
export default async function TrangVinhDanh({ searchParams }: { searchParams: Promise<{ kieu?: string; ngay?: string; thang?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM();
  const theoThang = sp.kieu === "thang";
  const ngay = sp.ngay && /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay) && !Number.isNaN(Date.parse(sp.ngay)) && sp.ngay <= hom ? sp.ngay : hom;
  const thang = sp.thang && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.thang) ? sp.thang : hom.slice(0, 7);
  if (!theoThang && ngay === hom) await kiemHomNay().catch(() => {});
  const ds = await layThanhTich(theoThang ? `${thang}-01` : ngay, theoThang ? congNgay(`${thangKe(thang, 1)}-01`, -1) : ngay, nd.nhanVienId).catch(() => null);
  const xemTien = (x: ThanhTich) => coDoanhSoTong(nd) || x.nhanVienId === nd.nhanVienId;
  const pct = (x: ThanhTich) => phanTramDat(x.thucCuoi, x.mucTieu);

  const nguoi = new Map<string, { x: ThanhTich; so: number; cao: number; ngayCao: string }>();
  for (const x of ds ?? []) {
    const g = nguoi.get(x.nhanVienId) ?? { x, so: 0, cao: 0, ngayCao: x.ngay };
    g.so++;
    if (pct(x) > g.cao) { g.cao = pct(x); g.ngayCao = x.ngay; }
    nguoi.set(x.nhanVienId, g);
  }
  const bang = [...nguoi.values()].sort((a, b) => b.so - a.so || b.cao - a.cao);
  const trongNgay = [...(ds ?? [])].sort((a, b) => pct(b) - pct(a));

  const nut = "rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram";
  const tab = (chon: boolean) => `rounded-nho border px-3 py-1.5 text-[13.5px] ${chon ? "border-nhan bg-nhan-nhat font-semibold text-nhan-dam" : "border-vien text-muc-2"}`;
  return (
    <div>
      <TieuDeTrang tieuDe="Vinh danh" phu={theoThang ? `Tháng ${Number(thang.slice(5))}/${thang.slice(0, 4)}` : `Ngày ${ngayVN(ngay)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/vinh-danh" className={tab(!theoThang)}>Theo ngày</Link>
          <Link href="/vinh-danh?kieu=thang" className={tab(theoThang)}>Theo tháng</Link>
          <Link className={nut} aria-label={theoThang ? "Tháng trước" : "Ngày trước"} href={theoThang ? `?kieu=thang&thang=${thangKe(thang, -1)}` : `?ngay=${congNgay(ngay, -1)}`}><ChevronLeft className="h-4 w-4" /></Link>
          <Link className={nut} aria-label={theoThang ? "Tháng sau" : "Ngày sau"} href={theoThang ? `?kieu=thang&thang=${thangKe(thang, 1)}` : `?ngay=${congNgay(ngay, 1)}`}><ChevronRight className="h-4 w-4" /></Link>
        </div>
      </TieuDeTrang>
      {ds == null ? <p className="text-[14px] text-muc-3">Chưa đọc được dữ liệu vinh danh.</p>
        : !ds.length ? <p className="text-[14px] text-muc-3">Chưa có ai đạt mục tiêu ngày trong khoảng này.</p>
        : theoThang ? (
          <ol className="max-w-[640px] divide-y divide-vien border-y border-vien">
            {bang.map((g, i) => (
              <li key={g.x.nhanVienId} className="flex items-center gap-3 py-3">
                <span className="w-6 text-right text-[14px] font-semibold tabular-nums text-muc-3">{i + 1}</span>
                <AnhDaiDien hoTen={g.x.ten} anh={g.x.anh} kichCo={40} />
                <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-muc">{g.x.ten}</span>
                <span className="text-right text-[13px] text-muc-2"><b className="text-muc">{g.so} ngày đạt</b><br />Cao nhất {g.cao}% ({ngayVN(g.ngayCao)})</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {trongNgay.map((x) => xemTien(x) ? <TheThanhTichKem key={x.id} t={x} /> : (
              <div key={x.id} className="flex items-center gap-3 rounded-nho border border-vien p-3">
                <AnhDaiDien hoTen={x.ten} anh={x.anh} kichCo={48} />
                <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-muc">{x.ten}: {pct(x)}%</p><p className="text-[13px] text-muc-2">Đạt lúc {gioGhiNhan(x.datLuc)} · người thứ {x.thuTu} · {x.chuoi} ngày liên tiếp</p></div>
              </div>
            ))}
          </div>
        )}
      {!theoThang && ds && ds.length > 0 && coDoanhSoTong(nd) && <p className="pt-4 text-[13px] text-muc-3">Cao nhất: {trongNgay[0].ten} {pct(trongNgay[0])}% ({trieu(trongNgay[0].thucCuoi)} / {trieu(trongNgay[0].mucTieu)}), tính đến số mới nhất.</p>}
    </div>
  );
}

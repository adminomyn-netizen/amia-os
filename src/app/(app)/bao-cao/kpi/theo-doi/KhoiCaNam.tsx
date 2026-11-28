import Link from "next/link";
import { CalendarRange } from "lucide-react";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { NhanMuc, dong, pct } from "@/components/kpi/KhoiChiTieu";
import { gonTien, type Muc } from "@/lib/kpi-chi-tieu-tinh";
import { dauChenh, thangCanDienNhanh, tienDoThoiGianNam, tinhNgayTuan, type KetQuaCaNam, type DongNgay } from "@/lib/kpi-dai-tinh";
import type { MucTieuThang } from "@/lib/kpi-chi-tieu-tinh";
import { luuChiTieuNam } from "../actions";
import { NutDienNhanh, OChiTieuThang } from "./NhapNhanhChiTieu";

const O: Record<Muc, string> = { xanh: "border-nhan bg-nhan-nhat text-nhan-dam", vang: "border-canh-bao bg-canh-bao-nen text-canh-bao", do: "border-loi bg-loi-nen text-loi", chua: "border-vien bg-giay-tram text-muc-3" };
const THANH = { xanh: "bg-nhan", vang: "bg-canh-bao", do: "bg-loi", chua: "bg-muc-3" } as const;
const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

type Props = {
  cn: string; nam: number; namHom: number; thangChon: number | null; duocLap: boolean;
  kq: KetQuaCaNam; mtThang: Record<number, MucTieuThang>; mtNam: MucTieuThang;
  hom: string; frac: number; soNgayLam: Record<number, number | null>;
  ngayThang: { thuTheoNgay: Record<string, number>; thangCoDuLieu: boolean } | null;
};

/** "Cả năm": 12 tháng x (chỉ tiêu, thực đạt, %, chênh lệch, màu) + thanh tiến độ cả năm + dải 12 ô tháng; chọn tháng thì xuống tuần và ngày. Chỗ chưa có số liệu ghi "chưa có dữ liệu" (không phải 0); tháng chưa đặt chỉ tiêu ghi "Chưa đặt, bù sau". Chỉ tiêu "tạm" chia từ chỉ tiêu năm chỉ để hiển thị, không lưu. */
export function KhoiCaNam({ cn, nam, namHom, thangChon, duocLap, kq, mtThang, mtNam, hom, frac, soNgayLam, ngayThang }: Props) {
  const nam0 = Math.max(2024, namHom - 2), dsNam = Array.from({ length: namHom + 1 - nam0 + 1 }, (_, i) => nam0 + i);
  const href = (o: { nam?: number; thang?: number | null }) => `?${new URLSearchParams({ nam: String(o.nam ?? nam), ...(o.thang ? { thang: String(o.thang) } : {}) }).toString()}#ca-nam`;
  const { moc } = kq;
  const tienDo = tienDoThoiGianNam(hom, nam, frac);
  const rong = moc.chiTieu ? Math.min(100, Math.max(0, (moc.thuc / moc.chiTieu) * 100)) : 0;
  const vach = moc.chiTieu && moc.luyKe > 0 ? Math.min(100, (moc.luyKe / moc.chiTieu) * 100) : null;
  const trong = thangCanDienNhanh(mtThang);
  const dm = thangChon ? kq.dong[thangChon - 1] : null;
  const nt = dm && ngayThang ? tinhNgayTuan({ nam, thang: dm.thang, hom, frac, chiTieuThang: dm.chiTieu ?? dm.chiTieuTam, soNgayLam: soNgayLam[dm.thang] ?? null, thuTheoNgay: ngayThang.thuTheoNgay, thangCoDuLieu: ngayThang.thangCoDuLieu }) : null;
  const coSoNhan = kq.coSo === "nam" ? `chỉ tiêu năm ${nam}` : kq.coSo === "tong-thang" ? `tổng ${kq.soThangDaDat} tháng đã đặt (chưa có chỉ tiêu năm)` : "chưa có chỉ tiêu";
  return (
    <div id="ca-nam" className="mb-4 scroll-mt-32">
      <The icon={CalendarRange} mau="xanh" tieuDe={`Cả năm ${nam}: 12 tháng`} moTa="Thực đạt các tháng đã qua tính từ dữ liệu thật (hoá đơn, chia cho chi nhánh như tính hoa hồng). Tháng chưa có dữ liệu ghi “chưa có dữ liệu”, không phải 0. Chỉ tiêu “tạm” chia từ chỉ tiêu năm theo số ngày chỉ để xem, không tự lưu.">
        <div className="mb-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Năm xem">
          {dsNam.map((y) => <Link key={y} href={href({ nam: y })} scroll={false} role="tab" aria-selected={y === nam} className={`rounded-nho border px-3 py-1.5 text-[13.5px] ${y === nam ? "border-nhan bg-nhan-nhat font-semibold text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{y}</Link>)}
        </div>

        {mtNam.cn == null && (
          <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-hop border border-canh-bao bg-canh-bao-nen px-4 py-3 text-canh-bao">
            <div><p className="text-[15px] font-semibold">Chưa đặt chỉ tiêu năm {nam}</p><p className="mt-0.5 text-[13px]">{kq.soThangChuaDat}/12 tháng chưa có chỉ tiêu. Dữ liệu bù sau; trong lúc chờ, thanh cả năm {kq.coSo === "tong-thang" ? "tính theo tổng các tháng đã đặt" : "chưa có mốc để so"}.</p></div>
            {duocLap && <NutHop nhan={`Đặt chỉ tiêu năm ${nam}`} kieu="chinh" tieuDe={`Chỉ tiêu doanh số năm ${nam}`} moTa="Chỉ tiêu cả chi nhánh cho cả năm. Để trống = chưa đặt." an={{ chi_nhanh_id: cn, nam: String(nam) }} action={luuChiTieuNam} giaTri={{ chung: "" }} truong={[{ ten: "chung", nhan: "Chỉ tiêu năm cả chi nhánh", loai: "tien" as const }]} />}
          </div>
        )}

        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-[14px] text-muc-2">Thực đạt cả năm <b className="tabular-nums text-muc">{dong(kq.thucNam)}</b>{moc.chiTieu != null && <> / {dong(moc.chiTieu)} <span className="text-muc-3">({coSoNhan})</span></>}</p>
          <p className="flex items-center gap-2 text-[14px] font-semibold tabular-nums text-muc">{pct(moc.pct, 1)}<NhanMuc mau={moc.mau} /></p>
        </div>
        <div className="relative h-3 overflow-hidden rounded-full bg-giay-tram" role="progressbar" aria-valuenow={Math.round(rong)} aria-valuemin={0} aria-valuemax={100} aria-label={`Tiến độ cả năm ${nam}`}>
          <div className={`h-full rounded-full ${THANH[moc.mau]}`} style={{ width: `${rong}%` }} />
          {vach != null && <div className="absolute inset-y-0 w-0.5 bg-muc" style={{ left: `${vach}%` }} title="Tiến độ cần có tới hôm nay" />}
        </div>
        <p className="mt-1 text-[12px] text-muc-3">Vạch đen = tiến độ cần có tới hôm nay ({pct(tienDo, 0)} thời gian của năm){moc.chiTieu != null && moc.luyKe > 0 ? `; chênh ${dauChenh(moc.chenh)} so với vạch.` : "."} {kq.soThangCoDuLieu}/12 tháng có dữ liệu.</p>

        <div className="mt-4 grid grid-cols-4 gap-1.5 sm:grid-cols-6 lg:grid-cols-12" aria-label="Dải 12 tháng">
          {kq.dong.map((d) => {
            const mau: Muc = d.mau;
            const nhan = d.trangThai === "chua-toi" ? "chưa tới" : !d.coDuLieu ? "chưa có DL" : d.pct != null ? pct(d.pct, 0) : d.thuc != null ? gonTien(d.thuc) : "—";
            return (
              <Link key={d.thang} href={href({ thang: d.thang })} scroll={false} title={`Tháng ${d.thang}: ${d.thuc == null ? "chưa có dữ liệu" : dong(d.thuc)}${d.chiTieu != null ? ` / ${dong(d.chiTieu)}` : d.chiTieuTam != null ? ` / tạm ${dong(d.chiTieuTam)}` : ", chưa đặt chỉ tiêu"}`}
                className={`flex flex-col items-center rounded-nho border px-1 py-1.5 text-center ${O[mau]} ${!d.coDuLieu ? "border-dashed" : ""} ${thangChon === d.thang ? "ring-2 ring-nhan" : ""} ${d.trangThai === "dang" ? "font-semibold" : ""}`}>
                <span className="text-[12px]">T{d.thang}</span><span className="text-[12.5px] font-semibold tabular-nums">{nhan}</span>
                <span className="text-[10.5px] opacity-80">{d.chiTieu == null && d.chiTieuTam == null ? "chưa đặt" : d.chiTieu == null ? "tạm" : ""}</span>
              </Link>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Tháng</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu</th><th className="py-2 pr-3 text-right font-medium">Thực đạt</th><th className="py-2 pr-3 text-right font-medium">% đạt</th><th className="py-2 pr-3 text-right font-medium">Chênh lệch</th><th className="py-2 pr-3 font-medium">Trạng thái</th><th className="py-2 font-medium">Xem</th></tr></thead>
            <tbody className="divide-y divide-vien">
              {kq.dong.map((d) => (
                <tr key={d.thang} className={`align-top ${thangChon === d.thang ? "bg-nhan-nhat/40" : ""}`}>
                  <td className="py-2 pr-3 font-medium text-muc">Tháng {d.thang}{d.trangThai === "dang" && <span className="ml-1.5 text-[11.5px] font-normal text-nhan-dam">đang chạy</span>}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {d.chiTieu != null ? <>{dong(d.chiTieu)}{d.choXacNhan && <span className="block text-[11.5px] text-canh-bao">chờ xác nhận</span>}</> : (
                      <span className="inline-flex flex-col items-end gap-1">
                        <span className="text-canh-bao">Chưa đặt, bù sau</span>
                        {d.chiTieuTam != null && <span className="text-[12px] text-muc-3">tạm {dong(d.chiTieuTam)} (chia từ chỉ tiêu năm theo ngày, chưa lưu)</span>}
                        {duocLap && <OChiTieuThang cn={cn} nam={nam} thang={d.thang} />}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">{d.trangThai === "chua-toi" ? <span className="text-muc-3">chưa tới</span> : d.thuc == null ? <span className="text-muc-3">chưa có dữ liệu</span> : dong(d.thuc)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{pct(d.pct, 1)}</td>
                  <td className={`py-2 pr-3 text-right tabular-nums ${d.chenh != null && d.chenh < 0 ? "text-loi" : "text-muc-2"}`}>{d.chenh == null ? "—" : `${dauChenh(d.chenh)}${d.trangThai === "dang" ? " so tiến độ" : ""}`}</td>
                  <td className="py-2 pr-3">{d.trangThai === "chua-toi" ? <NhanTrangThai kieu="tram">Chưa tới</NhanTrangThai> : !d.coDuLieu ? <NhanTrangThai kieu="tram">Chưa có dữ liệu</NhanTrangThai> : d.chiTieu == null && d.chiTieuTam == null ? <NhanTrangThai kieu="tram">Chưa có chỉ tiêu</NhanTrangThai> : <span className="inline-flex items-center gap-1.5"><NhanMuc mau={d.mau} />{d.chiTieu == null && <span className="text-[11.5px] text-muc-3">tạm</span>}</span>}</td>
                  <td className="py-2"><Link href={href({ thang: d.thang })} scroll={false} className="text-nhan-dam underline">Tuần, ngày</Link></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="border-t border-vien font-semibold"><td className="py-2 pr-3">Cả năm</td><td className="py-2 pr-3 text-right tabular-nums">{moc.chiTieu == null ? "—" : dong(moc.chiTieu)}</td><td className="py-2 pr-3 text-right tabular-nums">{dong(kq.thucNam)}</td><td className="py-2 pr-3 text-right tabular-nums">{pct(moc.pct, 1)}</td><td className={`py-2 pr-3 text-right tabular-nums ${moc.chenh < 0 && moc.chiTieu != null ? "text-loi" : ""}`}>{moc.chiTieu == null ? "—" : dauChenh(moc.chenh)}</td><td colSpan={2}><NhanMuc mau={moc.mau} /></td></tr></tfoot>
          </table>
        </div>
        {duocLap && <NutDienNhanh cn={cn} nam={nam} thangTrong={trong} />}

        {dm && nt && (
          <div className="mt-5 border-t border-vien pt-4">
            <p className="text-[15px] font-semibold text-muc">Tháng {dm.thang}/{nam}: tuần và ngày {dm.chiTieu == null && dm.chiTieuTam != null && <span className="ml-1 text-[12.5px] font-normal text-muc-3">(chỉ tiêu tạm)</span>}</p>
            {!ngayThang?.thangCoDuLieu && dm.trangThai !== "chua-toi" && <p className="mt-1 text-[13px] text-muc-3">Tháng này chưa có dữ liệu doanh số.</p>}
            {dm.chiTieu == null && dm.chiTieuTam == null && <p className="mt-1 text-[13px] text-canh-bao">Chưa đặt chỉ tiêu tháng nên chưa có chỉ tiêu tuần/ngày; thực thu vẫn hiện.</p>}
            <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Dải ngày">
              {nt.ngay.map((x: DongNgay) => {
                const w = new Date(`${x.ngay}T00:00:00Z`).getUTCDay();
                return (
                  <span key={x.ngay} title={`${x.ngay.split("-").reverse().join("/")}: ${x.thuc == null ? "chưa có dữ liệu" : dong(x.thuc)}${x.chiTieu != null ? ` / ${dong(x.chiTieu)}` : ""}`}
                    className={`flex h-[54px] w-[calc((100%-0.375rem*6)/7)] flex-col items-center justify-center rounded-nho border text-center sm:w-[64px] ${O[x.mau]} ${x.thuc == null ? "border-dashed" : ""} ${x.trangThai === "nay" ? "ring-2 ring-nhan" : ""}`}>
                    <span className="text-[10.5px] opacity-80">{THU[w]} {x.ngay.slice(8)}</span>
                    <span className="text-[12px] font-semibold tabular-nums">{x.thuc == null ? "—" : x.pct != null ? pct(x.pct, 0) : gonTien(x.thuc)}</span>
                  </span>
                );
              })}
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13.5px]">
                <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Tuần</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu</th><th className="py-2 pr-3 text-right font-medium">Thực đạt</th><th className="py-2 pr-3 text-right font-medium">% đạt</th><th className="py-2 font-medium">Mức</th></tr></thead>
                <tbody className="divide-y divide-vien">{nt.tuan.map((t) => (
                  <tr key={t.tu}><td className="py-2 pr-3 text-muc">{t.nhan} <span className="text-[11.5px] text-muc-3">({t.soNgay} ngày)</span></td><td className="py-2 pr-3 text-right tabular-nums">{t.chiTieu == null ? "—" : dong(t.chiTieu)}</td><td className="py-2 pr-3 text-right tabular-nums">{t.thuc == null ? <span className="text-muc-3">chưa có dữ liệu</span> : dong(t.thuc)}</td><td className="py-2 pr-3 text-right tabular-nums">{pct(t.pct, 1)}</td><td className="py-2"><NhanMuc mau={t.mau} /></td></tr>
                ))}</tbody>
              </table>
            </div>
            <details className="mt-3"><summary className="cursor-pointer text-[13.5px] text-nhan-dam">Bảng từng ngày</summary>
              <div className="mt-2 overflow-x-auto"><table className="w-full min-w-[520px] text-[13.5px]">
                <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Ngày</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu ngày</th><th className="py-2 pr-3 text-right font-medium">Thực thu</th><th className="py-2 pr-3 text-right font-medium">% đạt</th></tr></thead>
                <tbody className="divide-y divide-vien">{nt.ngay.map((x) => (
                  <tr key={x.ngay}><td className="py-1.5 pr-3 text-muc">{THU[new Date(`${x.ngay}T00:00:00Z`).getUTCDay()]} {x.ngay.split("-").reverse().join("/")}</td><td className="py-1.5 pr-3 text-right tabular-nums">{x.chiTieu == null ? "—" : dong(x.chiTieu)}</td><td className="py-1.5 pr-3 text-right tabular-nums">{x.thuc == null ? <span className="text-muc-3">{x.trangThai === "chua-toi" ? "chưa tới" : "chưa có dữ liệu"}</span> : dong(x.thuc)}</td><td className="py-1.5 pr-3 text-right tabular-nums">{pct(x.pct, 0)}</td></tr>
                ))}</tbody>
              </table></div>
            </details>
          </div>
        )}
      </The>
    </div>
  );
}

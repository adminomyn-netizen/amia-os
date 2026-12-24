import Link from "next/link";
import { Gauge } from "lucide-react";
import type { NguoiDung } from "@/lib/auth";
import { layDaiKpi } from "@/lib/kpi-dai";
import { cauTienDo, type MocGon } from "@/lib/kpi-dai-tinh";
import { gonTien, type Muc } from "@/lib/kpi-chi-tieu-tinh";
import { NhanMuc, pct } from "./KhoiChiTieu";
import { NutDaXem } from "./NutDaXem";

const THANH = { xanh: "bg-nhan", vang: "bg-canh-bao", do: "bg-loi", chua: "bg-muc-3" } as const;
const VIEN = { xanh: "border-nhan/60", vang: "border-canh-bao", do: "border-loi", chua: "border-vien" } as const;

function The({ nhan, m, coTien, phuThem, laNgay = false }: { nhan: string; m: MocGon; coTien: boolean; phuThem?: string; laNgay?: boolean }) {
  const p = m.pct, rong = p == null ? 0 : Math.min(100, Math.max(0, p * 100));
  return (
    <div className={`min-w-0 rounded-the border bg-giay-sang p-4 ${VIEN[m.mau]}`}>
      <div className="flex items-center justify-between gap-2"><p className="text-[13px] text-muc-3">{nhan}</p><NhanMuc mau={m.mau} /></div>
      <p className="mt-1 text-[28px] font-bold leading-none tabular-nums text-muc">{p == null ? "—" : pct(p)}</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-giay-tram" role="progressbar" aria-valuenow={Math.round(rong)} aria-valuemin={0} aria-valuemax={100} aria-label={nhan}><div className={`h-full rounded-full ${THANH[m.mau as Muc]}`} style={{ width: `${rong}%` }} /></div>
      <p className="mt-2 text-[13px] tabular-nums text-muc-2">
        {m.chiTieu == null && m.pct == null ? (coTien && m.thuc != null ? `Đạt ${gonTien(m.thuc)} · chưa đặt chỉ tiêu` : "Chưa đặt chỉ tiêu, bù sau") : coTien && m.thuc != null && m.chiTieu != null ? `${gonTien(m.thuc)} / ${gonTien(m.chiTieu)}` : m.conThieu != null ? (m.conThieu > 0 ? `Còn cần ${gonTien(m.conThieu)}` : "Đã đủ chỉ tiêu") : m.pct != null && m.pct >= 1 ? "Đã đủ chỉ tiêu" : "Chưa đủ chỉ tiêu"}
        {coTien && m.chenh != null && m.thuc != null && ` · ${cauTienDo(m.thuc, m.chenh, laNgay)}`}
      </p>
      {phuThem && <p className="mt-0.5 text-[12px] text-muc-3">{phuThem}</p>}
    </div>
  );
}

/** Khối KPI NỔI BẬT ở ĐẦU trang chủ / bảng điều hành (chị Lâm 29/11/2026: số liệu phải lên đầu trang): hôm nay, tháng, năm. Có chỉ tiêu cá nhân thì thêm hàng "Của tôi" phía trên hàng chi nhánh.
 *  Dùng chung bản nhớ đệm 60 giây với dải đầu trang; số tiền chi nhánh chỉ có khi người xem có quyền baocao.xem. Lỗi thì không hiện gì. Chỉ ĐỌC. */
export async function KhoiKpiLon({ nd, anPhanToi = false }: { nd: NguoiDung; /** true = bỏ hàng "Của tôi" (trang Số liệu của tôi đã có). */ anPhanToi?: boolean }) {
  const d = await layDaiKpi(nd).catch(() => null);
  if (!d || !d.bat) return null;
  const { toi, cn, namInfo } = d;
  const namTen = `Cả năm ${namInfo.nam}`;
  return (
    <section aria-label="Số liệu KPI hôm nay" className="the-noi the-noi-thap px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><h2 className="flex items-center gap-2 text-[16px] font-semibold text-muc"><Gauge className="h-5 w-5 text-nhan-dam" aria-hidden />Số liệu KPI hôm nay</h2>{cn.ghiChu && <p className="mt-0.5 text-[12px] text-muc-3">{cn.ghiChu}</p>}</div>
        <div className="flex flex-wrap items-center gap-3"><Link href={d.href} className="text-[13.5px] font-medium text-nhan-dam underline">Chi tiết</Link><NutDaXem daXem={d.daXem} lon /></div>
      </div>
      {toi && !anPhanToi && (
        <div className="mt-3">
          <p className="mb-1.5 text-[13px] font-medium text-muc-2">Của tôi</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><The nhan="Hôm nay" m={toi.ngay} coTien laNgay /><The nhan="Tháng này" m={toi.thang} coTien /><The nhan="Quý này" m={toi.quy} coTien /><The nhan="Cả năm" m={toi.nam} coTien /></div>
        </div>
      )}
      <div className="mt-3">
        <p className="mb-1.5 text-[13px] font-medium text-muc-2">{d.cap === "cong_ty" ? cn.ten : `${d.capNhan}: ${cn.ten}`}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <The nhan="Hôm nay" m={cn.ngay} coTien={d.coTien} laNgay />
          <The nhan="Tháng này" m={cn.thang} coTien={d.coTien} />
          <Link href={d.hrefNam} className="block min-w-0"><The nhan={namTen} m={cn.nam} coTien={d.coTien} phuThem={namInfo.chuaCoChiTieuNam ? `Chưa đặt chỉ tiêu năm ${namInfo.nam}${namInfo.soThangChuaDat > 0 ? `; ${namInfo.soThangChuaDat}/12 tháng chưa có chỉ tiêu` : ""}` : namInfo.soThangChuaDat > 0 ? `${namInfo.soThangChuaDat}/12 tháng chưa có chỉ tiêu` : undefined} /></Link>
        </div>
        {(d.con.length > 0 || d.chuaGiao != null || d.phongToi != null) && (
          <div className="mt-3 flex flex-wrap items-center gap-2" aria-label="Cấp dưới">
            {d.chuaGiao != null && <Link href={d.hrefGiao} className="rounded-nho border border-canh-bao bg-canh-bao-nen px-2.5 py-1 text-[13px] font-medium text-canh-bao">Tháng này còn {d.chuaGiao} nút chưa giao chỉ tiêu</Link>}
            {d.phongToi && <span className="inline-flex items-baseline gap-1.5 rounded-nho border border-vien bg-giay-sang px-2.5 py-1 text-[13px]"><span className="text-muc-2">Phòng {d.phongToi.ten}</span><span className="font-semibold tabular-nums text-muc">{d.phongToi.pct == null ? "chưa đặt chỉ tiêu" : pct(d.phongToi.pct)}</span>{d.phongToi.pct != null && <NhanMuc mau={d.phongToi.mau} />}</span>}
            {d.con.map((c) => <Link key={c.href} href={c.href} className="inline-flex items-baseline gap-1.5 rounded-nho border border-vien bg-giay-sang px-2.5 py-1 text-[13px] hover:bg-giay-tram"><span className="text-muc-2">{c.ten}</span><span className="font-semibold tabular-nums text-muc">{c.pct == null ? "—" : pct(c.pct)}</span><NhanMuc mau={c.mau} /></Link>)}
          </div>
        )}
      </div>
    </section>
  );
}

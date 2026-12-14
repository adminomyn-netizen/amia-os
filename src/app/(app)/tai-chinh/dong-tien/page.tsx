import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { soVN, tienVN } from "@/lib/dinh-dang";
import { taiBaoCaoDongTien } from "@/lib/bao-cao-dong-tien";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";

const so0 = (n: number) => (n ? soVN(n) : "–");
const thangKe = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1 + d, 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`; };

/** Báo cáo dòng tiền theo tháng (sheet "Báo cáo dòng tiền" của kế toán): chi thực tế theo Hạng mục > Khoản, cột từng chi nhánh + Tổng + Ghi chú.
 *  Chi thực tế = phiếu chi trong sổ quỹ, không tính phiếu đã đảo và dòng đảo. Tiền hoàn trên hoá đơn bán hàng không phải phiếu chi nên không vào đây. */
export default async function TrangDongTien({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const nd = await yeuCauQuyen("quy.xem");
  const sp = await searchParams;
  const { thang, y, m, dsCn, dong, loi } = await taiBaoCaoDongTien(sp.thang, nd.chiNhanhId);
  const tong = dong[dong.length - 1];
  const tongHm = dong.filter((d) => d.kieu === "tong_hm");
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe={`Báo cáo dòng tiền tháng ${String(m).padStart(2, "0")}/${y}`} phu="Chi thực tế trong tháng theo Hạng mục › Khoản và chi nhánh, lấy từ phiếu chi trong sổ quỹ (không tính phiếu đã đảo). Khối Ngoài danh mục là phiếu chi thuộc loại cũ, loại hệ thống hoặc chưa phân loại.">
        <div className="flex flex-wrap items-center gap-3 text-[14px]">
          <Link href={`/tai-chinh/dong-tien?thang=${thangKe(y, m, -1)}`} className="text-nhan-dam hover:underline">← Tháng trước</Link>
          <form action="/tai-chinh/dong-tien" className="flex items-center gap-2">
            <input type="month" name="thang" defaultValue={thang} aria-label="Chọn tháng" className="h-10 rounded-nho border border-vien-dam bg-nen px-3 text-[14px]" />
            <button type="submit" className="h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium text-muc-2 hover:bg-giay-tram">Xem</button>
          </form>
          <Link href={`/tai-chinh/dong-tien?thang=${thangKe(y, m, 1)}`} className="text-nhan-dam hover:underline">Tháng sau →</Link>
          <a href={`/api/xuat/dong-tien?thang=${thang}`} className="h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram">Xuất Excel</a>
        </div>
      </TieuDeNoi>
      {loi ? (
        <div role="alert" className="rounded-nho bg-loi-nen px-3.5 py-3 text-[14px] text-loi">Chưa tính được số liệu vì hệ thống đang chậm. Chờ vài giây rồi tải lại trang.</div>
      ) : (
        <>
          <HangChiSo muc={[{ nhan: "Tổng chi thực tế", so: tienVN(tong?.tong ?? 0) }, ...tongHm.map((d) => ({ nhan: d.hangMuc, so: tienVN(d.tong) }))]} />
          <div className="mt-5 overflow-x-auto rounded-lg border border-vien bg-nen">
            <table className="w-full min-w-[760px] border-collapse text-[13px] tabular-nums">
              <thead>
                <tr className="bg-giay-tram text-left text-[12px] uppercase tracking-wide text-muc-3">
                  <th className="px-2.5 py-2">Hạng mục chi</th><th className="px-2.5 py-2">Khoản chi</th>
                  {dsCn.map((c) => <th key={c.id} className="px-2.5 py-2 text-right">{c.ten}</th>)}
                  <th className="px-2.5 py-2 text-right">Tổng</th><th className="px-2.5 py-2">Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {dong.map((d, i) => (
                  <tr key={i} className={d.kieu === "khoan" ? "border-t border-vien/60" : d.kieu === "tong" ? "border-t-2 border-vien-dam bg-giay-tram font-semibold" : "border-t border-vien bg-giay-tram font-medium"}>
                    <td className="whitespace-nowrap px-2.5 py-1.5">{d.kieu === "khoan" ? (dong[i - 1]?.hangMuc === d.hangMuc && dong[i - 1]?.kieu === "khoan" ? "" : d.hangMuc) : d.kieu === "tong" ? "Tổng" : `${d.hangMuc} — Tổng`}</td>
                    <td className="px-2.5 py-1.5">{d.khoan}</td>
                    {dsCn.map((c) => <td key={c.id} className="px-2.5 py-1.5 text-right">{so0(d.theoCn[c.id] ?? 0)}</td>)}
                    <td className="px-2.5 py-1.5 text-right font-medium">{so0(d.tong)}</td>
                    <td className="px-2.5 py-1.5 text-muc-3">{d.kieu === "khoan" && d.soPhieu ? `${d.soPhieu} phiếu` : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

import Link from "next/link";
import { tienGon, tienVN } from "@/lib/dinh-dang";
import { NoiChiTiet } from "@/components/ui/NoiChiTiet";
import { Package, Sparkles, Users } from "lucide-react";
import { BieuDoTron } from "@/components/bieu-do/BieuDoTron";
import { BieuDoNhanh, type DiemNgay } from "./BieuDoNhanh";
import { BangXepHangDep } from "./BangXepHangDep";

export type SoLieu = {
  ngay: { ngay: string; doanhThu: number; soDon: number; thucThu: number }[];            // 14 ngày gần nhất, cũ → mới
  homNay: string;
  ngay30: DiemNgay[];                                     // 30 ngày gần nhất, cũ → mới
  lichDs: { gio: string; ten: string; tt: string }[];
  thang: { doanhThu: number; thangTruoc: number; donHang: number; buoi: number; khachMoi: number; tongKhach: number; congNo: number; theSapHet: number };
  coCauThu: { tienMat: number; chuyenKhoan: number; quetThe: number; viDienTu?: number; shipCod?: number };
  nguon: { ten: string; so: number }[];
  lich: { nhan: string; so: number }[];
  chamCong: { da: number; tong: number };
  topDichVu: { ten: string; so: number; tien: number }[];
  topSanPham: { ten: string; so: number; tien: number }[];
  topKhach: { ten: string; chi: number }[];
};

const MAU = ["xanh", "luc", "tim", "cam", "hong"] as const;
const mau = (i: number) => `var(--sac-${MAU[i % MAU.length]}-mau)`;

function Khung({ tieuDe, phai, children, cls = "" }: { tieuDe: string; phai?: React.ReactNode; children: React.ReactNode; cls?: string }) {
  return (
    <section className={`the-noi vao min-w-0 p-5 pt-6 ${cls}`} aria-label={tieuDe}>
      <div className="flex items-baseline justify-between gap-3 border-b border-vien pb-2.5"><h2 className="text-[15px] font-semibold text-muc">{tieuDe}</h2>{phai && <div className="text-[13px]">{phai}</div>}</div>
      <div className="pt-4">{children}</div>
    </section>
  );
}

/** Các biểu đồ và số liệu cho lãnh đạo: nhiều màu, nhìn là thấy tình hình kinh doanh, khách, thẻ, công nợ, lịch, chấm công. */
export function BangSoLieu({ d, xemTien }: { d: SoLieu; xemTien: boolean }) {
  const { thang: t } = d;
  const doi = t.thangTruoc > 0 ? Math.round(((t.doanhThu - t.thangTruoc) / t.thangTruoc) * 100) : null;
  const cc = [
    { nhan: "Tiền mặt", gt: d.coCauThu.tienMat, mau: "var(--sac-luc-mau)" },
    { nhan: "Chuyển khoản", gt: d.coCauThu.chuyenKhoan, mau: "var(--sac-xanh-mau)" },
    { nhan: "Thẻ ngân hàng (POS)", gt: d.coCauThu.quetThe, mau: "var(--sac-tim-mau)" },
    // Ví điện tử (Momo, VNPay, Shopee Pay, GrabPay, ví khác) và Ship COD: chỉ hiện khi tháng có số, để biểu đồ gọn.
    ...(d.coCauThu.viDienTu ? [{ nhan: "Ví điện tử", gt: d.coCauThu.viDienTu, mau: "var(--sac-cam-mau)" }] : []),
    ...(d.coCauThu.shipCod ? [{ nhan: "Ship COD", gt: d.coCauThu.shipCod, mau: "var(--sac-hong-mau)" }] : []),
  ];
  const maxNguon = Math.max(1, ...d.nguon.map((n) => n.so));
  const tongLich = d.lich.reduce((s, x) => s + x.so, 0);
  const o = [
    ...(xemTien ? [
      { nhan: "Doanh số tháng này", so: tienGon(t.doanhThu), phu: (doi == null ? "chưa có tháng trước để so" : `${doi >= 0 ? "▲" : "▼"} ${Math.abs(doi)}% so với tháng trước`) + " · chưa thực hiện: giá trị hoá đơn chốt, kể cả phần nợ", mau: "luc" },
      { nhan: "Công nợ đang treo", so: tienGon(t.congNo), phu: "tổng nợ khách chưa trả đến nay", mau: "cam" },
    ] : []),
    { nhan: "Đơn tháng này", so: String(t.donHang), phu: "hoá đơn đã chốt", mau: "xanh" },
    { nhan: "Buổi liệu trình", so: String(t.buoi), phu: "đã thực hiện trong tháng", mau: "tim" },
    { nhan: "Khách mới tháng này", so: String(t.khachMoi), phu: `trên tổng ${t.tongKhach} khách`, mau: "hong" },
    { nhan: "Thẻ sắp hết buổi", so: String(t.theSapHet), phu: "nhắc khách mua tiếp", mau: "cam" },
  ];

  return (
    <div className="space-y-5">
      <h2 className="text-[15px] font-semibold text-muc">Số liệu kinh doanh</h2>
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {o.map((x) => (
          <NoiChiTiet key={x.nhan} cls="min-w-0" vi="duoi" tieuDe={x.nhan} dong={[{ nhan: "Giá trị", gt: x.so }, { nhan: "Ghi chú", gt: x.phu }]}>
          <div className="h-full min-w-0 rounded-nho border border-vien bg-giay px-4 py-3.5" style={{ borderTop: `4px solid var(--sac-${x.mau}-mau)` }}>
            <dt className="text-[12.5px] text-muc-3">{x.nhan}</dt>
            <dd className={`mt-1.5 font-semibold leading-tight tabular-nums text-muc ${x.so.length > 11 ? "text-[17px]" : "text-[22px]"}`}>{x.so}</dd>
            <dd className="mt-1 text-[12px] text-muc-3">{x.phu}</dd>
          </div>
          </NoiChiTiet>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-3">
        {xemTien && (
          <Khung cls="lg:col-span-2" tieuDe="Doanh số và thực thu" phai={<Link href="/bao-cao" className="font-medium text-nhan-dam hover:underline">Xem báo cáo</Link>}>
            <BieuDoNhanh du={d.ngay30} />
          </Khung>
        )}
        {xemTien && (
          <Khung tieuDe="Cơ cấu thu tháng này">
            <BieuDoTron kieu="mong" ten="Thực thu tháng này theo hình thức" nhanTam="thực thu" duLieu={cc.map((c) => ({ nhan: c.nhan, gia_tri: c.gt, mau: c.mau }))} dinhDang={tienVN} dinhDangGon={tienGon} dinhDangTam={tienGon} trong="Tháng này chưa có khoản thu nào." />
          </Khung>
        )}
        <Khung tieuDe="Nguồn khách mới tháng này" phai={<Link href="/khach-hang" className="font-medium text-nhan-dam hover:underline">Khách hàng</Link>}>
          {d.nguon.length === 0 ? <p className="text-[14px] text-muc-3">Chưa có khách mới tháng này.</p> : (
            <ul className="space-y-3">{d.nguon.map((n, i) => (
              <li key={n.ten}><div className="flex justify-between text-[13px]"><span className="truncate text-muc-2">{n.ten}</span><span className="tabular-nums text-muc">{n.so}</span></div>
                <div className="mt-1 h-2.5 rounded-sm bg-giay-tram"><div className="h-full rounded-sm" style={{ width: `${(n.so / maxNguon) * 100}%`, background: mau(i) }} /></div></li>
            ))}</ul>
          )}
        </Khung>
        <Khung tieuDe="Lịch hẹn hôm nay" phai={<Link href="/lich-hen" className="font-medium text-nhan-dam hover:underline">Mở lịch</Link>}>
          {tongLich === 0 ? <p className="text-[14px] text-muc-3">Hôm nay chưa có lịch hẹn.</p> : (
            <>
              <div className="flex h-5 overflow-hidden rounded-sm bg-giay-tram" role="img" aria-label="Lịch hẹn hôm nay theo trạng thái">{d.lich.filter((x) => x.so > 0).map((x, i) => <div key={x.nhan} style={{ width: `${(x.so / tongLich) * 100}%`, background: mau(i) }} title={`${x.nhan}: ${x.so}`} />)}</div>
              <ul className="mt-3 divide-y divide-vien border-y border-vien">{d.lichDs.map((l, i) => <li key={i} className="flex items-center justify-between gap-3 py-2 text-[13.5px]"><span className="min-w-0 truncate"><span className="mr-2 tabular-nums text-muc-3">{l.gio}</span>{l.ten}</span><span className="shrink-0 rounded-nho bg-giay-tram px-2 py-0.5 text-[11.5px] text-muc-2">{l.tt}</span></li>)}</ul>
              <ul className="mt-3 space-y-1.5 text-[13px]">{d.lich.filter((x) => x.so > 0).map((x, i) => <li key={x.nhan} className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-sm" style={{ background: mau(i) }} /><span className="text-muc-2">{x.nhan}</span><span className="ml-auto tabular-nums text-muc">{x.so}</span></li>)}</ul>
            </>
          )}
        </Khung>
      </div>
      <BangXepHang d={d} xemTien={xemTien} />
    </div>
  );
}

/** Xếp hạng trong tháng: dịch vụ, sản phẩm, khách chi nhiều. Số tiền chỉ hiện cho người xem được số tiền. */
function BangXepHang({ d, xemTien }: { d: SoLieu; xemTien: boolean }) {
  // theoTien = false (dịch vụ): xếp và hiện theo SỐ LƯỢT như "Dịch vụ làm nhiều nhất" ở /tong-quan (lượt dùng thẻ 0đ, tiền chỉ là phần bán lẻ).
  const hang = (ds: { ten: string; so: number; tien: number }[], don: string, theoTien = true) => ds.map((x) => ({ ten: x.ten, phu2: theoTien ? `${x.so} ${don}` : undefined, chu: theoTien && xemTien ? tienVN(x.tien) : `${x.so} ${don}`, gt: theoTien && xemTien ? x.tien : x.so, chiTiet: [{ nhan: "Số " + don.replace("lượt", "lượt"), gt: String(x.so) }, ...(xemTien ? [{ nhan: theoTien ? "Doanh số" : "Doanh số bán lẻ", gt: tienVN(x.tien) }] : [])] }));
  return (
    <div className="space-y-4">
      <h2 className="text-[15px] font-semibold text-muc">Bảng xếp hạng tháng này</h2>
      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        <BangXepHangDep tieuDe="Top dịch vụ" Icon={Sparkles} href="/bao-cao" nhanHref="Báo cáo" trong="Chưa có dịch vụ nào được làm tháng này." dong={hang(d.topDichVu, "lượt", false)} />
        <BangXepHangDep tieuDe="Top sản phẩm" Icon={Package} href="/kho" nhanHref="Kho" trong="Chưa bán sản phẩm nào tháng này." dong={hang(d.topSanPham, "cái")} />
        {xemTien && <BangXepHangDep tieuDe="Top khách chi nhiều (12 tháng)" Icon={Users} href="/khach-hang" nhanHref="Khách hàng" trong="Chưa có khách nào phát sinh chi tiêu 12 tháng gần đây." dong={d.topKhach.map((x) => ({ ten: x.ten, chu: tienGon(x.chi), gt: x.chi, chiTiet: [{ nhan: "Chi 12 tháng", gt: tienVN(x.chi) }] }))} />}
      </div>
    </div>
  );
}

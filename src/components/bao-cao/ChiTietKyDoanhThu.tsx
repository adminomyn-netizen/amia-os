import Link from "next/link";
import { sb } from "@/lib/db";
import { gioVN, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { layChiTietKy, TEN_LOAI_DONG_KY, type DongKy, type TongKy } from "@/lib/bao-cao-doanh-thu-ky";
import { Bang } from "@/components/ui/Table";

const HIEN_TOI_DA = 400;

/** Khung dưới Bảng số liệu chi tiết (Báo cáo › Doanh số theo ngày) khi bấm một dòng: hoá đơn mới + phiếu thu của kỳ đó, kèm khách hàng.
 *  Tổng cuối khung cộng từ đúng các dòng trong khung và đối chiếu với số của dòng bảng (cùng sổ, cùng điều kiện lọc). Chỉ đọc. */
export async function ChiTietKyDoanhThu({ nhan, tu, den, cn, dong, coCod, xemSdt, moHoaDon, dongLai }: {
  nhan: string; tu: string; den: string; cn?: string;
  /** Số của dòng bảng đang bấm. */
  dong: TongKy & { so_buoi: number };
  coCod: boolean; xemSdt: boolean;
  /** Được mở hoá đơn (người chỉ xem doanh số tổng thì không có nút sang hoá đơn, như biểu đồ). */
  moHoaDon: boolean;
  dongLai: string;
}) {
  const { dong: ds, tong } = await layChiTietKy(sb(), tu, den, cn, xemSdt);
  const motNgay = tu === den;
  const hien = ds.slice(0, HIEN_TOI_DA);
  const cot: { k: keyof TongKy; ten: string; so?: boolean }[] = [
    { k: "so_don", ten: "Đơn mới", so: true }, { k: "doanh_thu", ten: "Doanh số" }, { k: "thu_don_moi", ten: "Thu đơn mới" }, { k: "thu_no_cu", ten: "Thu nợ cũ" }, { k: "thuc_thu", ten: "Thực thu" },
    { k: "tien_mat", ten: "Tiền mặt" }, { k: "chuyen_khoan", ten: "Chuyển khoản" }, { k: "quet_the", ten: "Quẹt thẻ" }, { k: "momo", ten: "Momo" }, { k: "vnpay", ten: "VNPay" }, { k: "shopee", ten: "Shopee Pay" },
    { k: "grab", ten: "GrabPay" }, { k: "vi_khac", ten: "Ví điện tử khác" }, ...(coCod ? [{ k: "cod_cho_ve" as const, ten: "COD chờ về" }] : []), { k: "tru_the_tien", ten: "Trừ thẻ tiền" }, { k: "no_moi", ten: "Nợ mới" },
  ];
  const lech = cot.filter((c) => Math.round(tong[c.k]) !== Math.round(dong[c.k]));
  const gt = (c: (typeof cot)[number], v: number) => (c.so ? soVN(v) : tienVN(v));
  return (
    <section id="chi-tiet-ky" aria-label={`Chi tiết ${nhan}`} className="mt-4 scroll-mt-24 rounded-the border border-vien bg-giay-tram/40 p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-medium text-muc">Hoá đơn và phiếu thu {motNgay ? `ngày ${ngayVN(tu)}` : `từ ${ngayVN(tu)} đến ${ngayVN(den)}`}</h3>
        <Link href={dongLai} className="text-[13px] font-medium text-nhan-dam hover:underline">Đóng chi tiết</Link>
      </div>
      <Bang duLieu={hien} khoa={(r: DongKy) => r.khoa} trong="Không có hoá đơn hay phiếu thu nào trong kỳ này."
        cot={[
          { nhan: "Giờ", hienThi: (r) => <span className="block tabular-nums">{r.luc ? gioVN(r.luc) : "—"}{!motNgay && <span className="block text-[12px] text-muc-3">{ngayVN(r.ngay)}</span>}</span> },
          { nhan: "Mã HĐ", hienThi: (r) => <span className="block">{moHoaDon ? <Link href={`/hoa-don/${r.hoaDonId}`} className="font-medium text-nhan-dam hover:underline">{r.maHd}</Link> : <span className="font-medium text-muc">{r.maHd}</span>}{r.maPhieu && <span className="block text-[12px] text-muc-3">{r.maPhieu}</span>}</span> },
          { nhan: "Khách hàng", chinh: true, hienThi: (r) => <span className="block">{r.khach.id ? <Link href={`/khach-hang/${r.khach.id}`} className="text-muc hover:underline">{r.khach.ten}</Link> : <span className="text-muc">{r.khach.ten}</span>}<span className="block text-[12px] text-muc-3">{[r.khach.ma, r.khach.dienThoai].filter(Boolean).join(" · ")}</span></span> },
          { nhan: "Nhân viên", hienThi: (r) => r.nhanVien || "—" },
          { nhan: "Doanh số", hienThi: (r) => (r.loai === "don_moi" ? tienVN(r.doanhSo) : "—"), phai: true },
          { nhan: "Thu theo hình thức", hienThi: (r) => (r.thu.length ? <span className="block whitespace-nowrap">{r.thu.map((t) => <span key={t.nhan} className="block">{t.nhan} <b className="font-medium text-muc">{tienVN(t.so)}</b></span>)}</span> : "—"), phai: true },
          { nhan: "Nợ mới", hienThi: (r) => (r.loai === "don_moi" ? tienVN(r.noMoi) : "—"), phai: true },
          { nhan: "Loại", hienThi: (r) => <span className={r.loai === "don_moi" ? "text-muc" : r.loai === "thu_no_cu" ? "text-nhan-dam" : "text-canh-bao"}>{TEN_LOAI_DONG_KY[r.loai]}</span> },
        ]} />
      {ds.length > hien.length && <p className="mt-2 text-[12px] text-muc-3">Đang hiện {soVN(hien.length)} / {soVN(ds.length)} dòng đầu; tổng dưới đây vẫn cộng đủ {soVN(ds.length)} dòng. Chọn khoảng ngày ngắn hơn để xem hết.</p>}
      <div role="status" className="mt-3 rounded-nho border border-vien bg-giay px-4 py-3 text-[13.5px] text-muc-2">
        <p className="mb-2 font-medium text-muc">Tổng {soVN(ds.length)} dòng · {lech.length === 0 ? <span className="text-nhan-dam">khớp đúng dòng {nhan} của bảng</span> : <span className="text-loi">lệch với dòng {nhan} của bảng ở {lech.map((c) => c.ten).join(", ")}</span>}</p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 tabular-nums sm:grid-cols-3 lg:grid-cols-4">
          {cot.map((c) => (
            <div key={c.k} className="flex justify-between gap-3">
              <dt className="text-muc-3">{c.ten}</dt>
              <dd className={`font-medium ${lech.includes(c) ? "text-loi" : "text-muc"}`}>{gt(c, tong[c.k])}{lech.includes(c) && <span className="ml-1 text-[12px] font-normal">(bảng {gt(c, dong[c.k])})</span>}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-[12px] text-muc-3">Buổi làm của kỳ: {soVN(dong.so_buoi)} (buổi trừ thẻ, không phải hoá đơn hay phiếu thu nên không có dòng ở đây, xem tab Chi tiết ca).</p>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-muc-3">Đơn mới = hoá đơn hoàn thành lập trong kỳ, kèm tiền thu cùng ngày lập đơn. Thu nợ cũ = mỗi phiếu thu trong kỳ của hoá đơn lập ngày trước đó. Số âm là khoản hoàn / đảo. Thẻ tiền là trừ thẻ, không phải tiền vào quỹ; Ship COD chưa về quỹ nên không cộng vào Thực thu.</p>
    </section>
  );
}

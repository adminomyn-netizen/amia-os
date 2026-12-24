import Link from "next/link";
import { notFound } from "next/navigation";
import { layNguoiDungDangNhap } from "@/lib/auth";
import { duocDoiChieuCoc } from "@/lib/quyen";
import { dsCocThieuPhieu } from "@/lib/phieu-coc";
import { congNgay, homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutHop } from "@/components/ui/BieuMau";
import { taoBuPhieuCocHoaDon } from "../../khach-hang/actions";

const NGAY = /^\d{4}-\d{2}-\d{2}$/;

/** Đối chiếu cọc (rà soát T02, chị Flora 24/12/2026): cọc đã thu mà thiếu thẻ hoặc thiếu phiếu theo dõi, tạo bù phiếu theo mã hoá đơn gốc (không sinh thu mới).
 *  Màn QUẢN TRỊ riêng, chỉ Chủ và người có "kho.duyet" (kế toán) vào được; không chèn vào màn thu ngân / kế toán đã duyệt. */
export default async function TrangDoiChieuCoc({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string }> }) {
  const nd = await layNguoiDungDangNhap();
  if (!duocDoiChieuCoc(nd)) notFound();
  const sp = await searchParams, hom = homNayHCM();
  const den = sp.den && NGAY.test(sp.den) ? sp.den : hom, tu = sp.tu && NGAY.test(sp.tu) ? sp.tu : congNgay(den, -60);
  const ds = await dsCocThieuPhieu({ chiNhanhId: nd.chiNhanhId ?? null, tuNgay: tu, denNgay: den });
  return (
    <div>
      <TieuDeNoi tieuDe="Đối chiếu cọc thiếu phiếu" phu={`Hoá đơn đã chốt có dòng đặt cọc từ ${ngayVN(tu)} đến ${ngayVN(den)}. Tạo bù chỉ thêm phiếu theo dõi, không tạo khoản thu mới.`}>
        <NutHop nhan="Tạo bù theo mã hoá đơn" tieuDe="Tạo bù phiếu cọc" moTa="Nhập mã hoá đơn gốc (HD…). Thẻ đã có phiếu thì bỏ qua, không tạo trùng." truong={[{ ten: "hoa_don", nhan: "Mã hoá đơn gốc", loai: "chu", batBuoc: true }]} action={taoBuPhieuCocHoaDon} />
      </TieuDeNoi>
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3 text-[13px]">
        <label className="text-muc-3">Từ<input type="date" name="tu" defaultValue={tu} className="ml-2 h-9 rounded-nho border border-vien-dam px-2" /></label>
        <label className="text-muc-3">Đến<input type="date" name="den" defaultValue={den} className="ml-2 h-9 rounded-nho border border-vien-dam px-2" /></label>
        <button type="submit" className="h-9 rounded-nho border border-vien-dam px-3">Xem</button>
      </form>
      <Bang duLieu={ds} khoa={(r) => r.dongId} trong="Không có cọc nào thiếu thẻ hoặc thiếu phiếu trong khoảng này."
        cot={[
          { nhan: "Hoá đơn", chinh: true, hienThi: (r) => <Link href={`/hoa-don/${r.hoaDonId}`} className="font-medium text-nhan-dam hover:underline">{r.maHd}</Link> },
          { nhan: "Ngày", hienThi: (r) => ngayVN(r.ngayHd) },
          { nhan: "Tiền cọc", phai: true, hienThi: (r) => tienVN(r.soTien) },
          { nhan: "Thiếu", hienThi: (r) => (r.thieu === "the" ? "Thiếu thẻ tiền (kiểm tay)" : "Thiếu phiếu cọc") },
          { nhan: "", hienThi: (r) => (r.thieu === "phieu" ? <NutHop kieu="chu" nhan="Tạo bù" tieuDe={`Tạo bù phiếu cọc ${r.maHd}`} xacNhan={`Tạo bù phiếu cọc cho hoá đơn ${r.maHd}? Không tạo khoản thu mới.`} an={{ hoa_don: r.hoaDonId }} nhanLuu="Tạo bù" action={taoBuPhieuCocHoaDon} /> : null) },
        ]} />
    </div>
  );
}

import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { gioVN, homNayHCM, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { layPhieuXuatHd, type PhieuXuatHd } from "@/lib/phieu-thu-xuat-hd";
import { docLocTrangThai, docNgay, khopLoc, LOC_TRANG_THAI } from "@/lib/phieu-thu-xuat-hd-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Tab } from "@/components/ui/Tab";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NgayChon } from "@/components/ui/NgayChon";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { danhDauDaXuat, goDanhDauXuat } from "./actions";

const NUT_XUAT = "h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram";
const PT: Record<string, string> = { chuyen_khoan: "Chuyển khoản", quet_the: "Quẹt thẻ" };

/** Cần xuất hoá đơn (Kế toán 29/12/2026): phiếu thu vào Techcombank / Vietcombank theo ngày, đánh dấu "Đã xuất" + số hoá đơn, tải Excel nhập meInvoice.
 *  OCB, tiền mặt, thẻ tiền không lấy. Không có giá vốn / lãi. Chỉ Kế toán / Quản lý (hd.ke_toan). */
export default async function TrangCanXuatHoaDon({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const nd = await yeuCauQuyen("hd.ke_toan");
  const sp = await searchParams;
  const hom = homNayHCM(), ngay = docNgay(sp.ngay, hom), loc = docLocTrangThai(sp.tab);
  const ds = await layPhieuXuatHd(nd, ngay, ngay);
  const dem = (m: string) => ds.filter((p) => khopLoc(p.trangThai, m as typeof loc)).length;
  const hien = ds.filter((p) => khopLoc(p.trangThai, loc));
  const conHieuLuc = hien.filter((p) => p.trangThai !== "huy");
  const tong = (xs: PhieuXuatHd[]) => xs.reduce((s, p) => s + p.soTien, 0);
  const chua = ds.filter((p) => p.trangThai === "chua"), da = ds.filter((p) => p.trangThai === "da");
  const truongGhi: Truong[] = [
    { ten: "so_hoa_don", nhan: "Số hoá đơn", loai: "chu", batBuoc: true }, { ten: "ngay_xuat", nhan: "Ngày xuất", loai: "ngay", batBuoc: true },
    { ten: "ky_hieu", nhan: "Ký hiệu", loai: "chu", goiY: "Ví dụ 1C26TAA" }, { ten: "ghi_chu", nhan: "Ghi chú (không bắt buộc)", loai: "chu", rong: true },
  ];
  const thamExcel = new URLSearchParams({ ngay, tt: loc === "da" ? "da" : loc === "tat_ca" ? "tat_ca" : "chua" });
  const coExcel = hien.some((p) => p.trangThai !== "huy");

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe="Cần xuất hoá đơn"
        phu="Phiếu thu vào tài khoản Techcombank và Vietcombank trong ngày (theo danh mục tài khoản quỹ). OCB và tiền mặt không lấy. Xuất xong thì đánh dấu Đã xuất kèm số hoá đơn.">
        <form method="get" action="/tai-chinh/can-xuat-hoa-don" className="flex flex-wrap items-end gap-2">
          {loc !== "tat_ca" && <input type="hidden" name="tab" value={loc} />}
          <label className="text-[12.5px] text-muc-3">Ngày<NgayChon ten="ngay" giaTriMacDinh={ngay} tuNam={2024} denNam={2035} ariaLabel="Ngày phiếu thu" /></label>
          <button className="h-10 rounded bg-nhan px-3 text-[14px] text-white">Xem</button>
          {coExcel && <a href={`/api/xuat/can-xuat-hoa-don?${thamExcel}`} download aria-label="Tải Excel nhập meInvoice" className={NUT_XUAT}>Tải Excel nhập meInvoice</a>}
        </form>
      </TieuDeNoi>
      <HangChiSo muc={[
        { nhan: "Chưa xuất", so: `${chua.length} phiếu`, ghiChu: tienVN(tong(chua)) },
        { nhan: "Đã xuất", so: `${da.length} phiếu`, ghiChu: tienVN(tong(da)) },
        { nhan: "Tổng phiếu thu TCB/VCB", so: tienVN(tong(chua) + tong(da)), ghiChu: `Ngày ${ngayVN(ngay)}` },
      ]} />
      <div className="mt-6" />
      <Tab muc={LOC_TRANG_THAI.map((t) => ({ ma: t.ma, ten: `${t.nhan} (${dem(t.ma)})` }))} dang={loc} goc="/tai-chinh/can-xuat-hoa-don" them={`&ngay=${ngay}`} />
      <Bang noi duLieu={hien} khoa={(p) => p.id} trong={`Không có phiếu thu Techcombank / Vietcombank nào${loc === "tat_ca" ? "" : " ở trạng thái này"} ngày ${ngayVN(ngay)}.`}
        cot={[
          { nhan: "Giờ", hienThi: (p) => gioVN(p.taoLuc) },
          { nhan: "Phiếu thu / Hoá đơn", chinh: true, hienThi: (p) => (
            <div><span className="font-medium">{p.maPhieu || "(chưa có số)"}</span>
              <Link href={`/hoa-don/${p.hoaDonId}`} className="block text-[12.5px] text-nhan-dam hover:underline">{p.maHoaDon}</Link></div>
          ) },
          { nhan: "Khách", hienThi: (p) => (
            <div>{p.khachId ? <Link href={`/khach-hang/${p.khachId}`} className="hover:underline">{p.khachTen}</Link> : p.khachTen}
              <div className="text-[12.5px] text-muc-3">{[p.khachMa, p.mst && `MST ${p.mst}`, p.nguoiMua !== p.khachTen && p.nguoiMua].filter(Boolean).join(" · ")}</div>
              {p.diaChi && <div className="text-[12.5px] text-muc-3">{p.diaChi}</div>}</div>
          ) },
          { nhan: "Dịch vụ / sản phẩm", hienThi: (p) => <div className="max-w-[320px] text-[13.5px]">{p.dichVu.length ? p.dichVu.join(", ") : <span className="text-muc-3">(hoá đơn không có dòng hàng)</span>}</div> },
          { nhan: "Tài khoản", hienThi: (p) => <div>{p.nganHang}{p.duoiTaiKhoan && <span className="text-muc-3"> ·{p.duoiTaiKhoan}</span>}<div className="text-[12.5px] text-muc-3">{PT[p.phuongThuc] ?? p.phuongThuc}</div></div> },
          { nhan: "Số tiền", phai: true, hienThi: (p) => <span className={p.trangThai === "huy" ? "text-muc-3 line-through" : "font-medium"}>{tienVN(p.soTien)}</span> },
          { nhan: "Trạng thái", hienThi: (p) => (
            <div className="text-[13px]">
              {p.trangThai === "huy" ? <NhanTrangThai kieu="loi">{p.biDao ? "Phiếu đã đảo" : "Hoá đơn đã huỷ"}</NhanTrangThai>
                : p.trangThai === "da" ? <NhanTrangThai kieu="tot">Đã xuất</NhanTrangThai> : <NhanTrangThai kieu="cho">Chưa xuất</NhanTrangThai>}
              {p.xuat && <div className="mt-1 text-muc-2">Số {p.xuat.soHoaDon}{p.xuat.kyHieu && ` / ${p.xuat.kyHieu}`} · ngày {ngayVN(p.xuat.ngayXuat)}
                <div className="text-[12.5px] text-muc-3">{p.xuat.nguoi} đánh dấu {ngayGioVN(p.xuat.luc)}</div></div>}
              {p.trangThai === "huy" && p.xuat && <div className="mt-1 font-medium text-canh-bao">Đã xuất hoá đơn số {p.xuat.soHoaDon} rồi mới đảo/huỷ: cần điều chỉnh hoặc huỷ hoá đơn trên meInvoice.</div>}
              {!p.xuat && p.vatHdSoCu && <div className="mt-1 text-[12.5px] text-muc-3">Hoá đơn bán đã ghi số VAT {p.vatHdSoCu} (màn Hoá đơn điện tử): kiểm tránh xuất trùng.</div>}
            </div>
          ) },
          { nhan: "", hienThi: (p) => (p.trangThai === "chua" ? (
            <NutHop kieu="chu" nhan="Đã xuất" tieuDe={`Đánh dấu đã xuất hoá đơn cho ${p.maPhieu || p.maHoaDon}`} moTa={`${p.khachTen} · ${tienVN(p.soTien)} · ${p.nganHang}`}
              truong={truongGhi} action={danhDauDaXuat} an={{ thanh_toan_id: p.id }} giaTri={{ so_hoa_don: "", ngay_xuat: hom, ky_hieu: "", ghi_chu: "" }} nhanLuu="Lưu" />
          ) : p.xuat ? (
            <NutHop kieu="chu" nguy nhan="Gỡ" tieuDe="Gỡ đánh dấu đã xuất" xacNhan={`Gỡ số ${p.xuat.soHoaDon} khỏi ${p.maPhieu || p.maHoaDon}? Phiếu sẽ quay lại Chưa xuất (số cũ vẫn lưu trong nhật ký).`} action={goDanhDauXuat} an={{ thanh_toan_id: p.id }} nhanLuu="Gỡ" />
          ) : null) },
        ]} />
      {hien.length > 0 && (
        <p className="mt-3 text-[14px] text-muc-2">Tổng {conHieuLuc.length} phiếu đang hiện: <span className="font-semibold text-muc">{tienVN(tong(conHieuLuc))}</span>{hien.length > conHieuLuc.length ? ` (không tính ${hien.length - conHieuLuc.length} phiếu đã đảo/huỷ)` : ""}.</p>
      )}
    </div>
  );
}

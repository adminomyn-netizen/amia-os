import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NutHop } from "@/components/ui/BieuMau";
import { NGUONG_CHU_DUYET_MAC_DINH, laQuanTriPhong } from "@/lib/mkt-quan-tri";
import { layNguongChuDuyet, nguoiThaoTac } from "@/lib/mkt-quan-tri-db";
import { luuNguongChuDuyet } from "./actions";
import { Khoi } from "../ui";

export const metadata = { title: "Cài đặt Quản trị Marketing" };

/** Cài đặt Quản trị Marketing: ngưỡng bắt buộc Sếp duyệt (mặc định 0 đ). Các mặc định khác ghi rõ để Sếp biết chỗ chỉnh. */
export default async function TrangCaiDatMkt() {
  const nd = await yeuCauQuyen("mkt.xem");
  const ng = await nguoiThaoTac(nd), qt = laQuanTriPhong(ng);
  const { nguong, macDinh, ghiChu } = await layNguongChuDuyet();
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe="Cài đặt Quản trị Marketing" phu="Các giá trị dưới đây là MẶC ĐỊNH, Sếp hoặc quản trị phòng Marketing chỉnh được." />
      <Khoi tieuDe="Ngưỡng bắt buộc Sếp duyệt" phu="Áp cho khoản Ngân sách và Đề xuất: số tiền LỚN HƠN ngưỡng thì chỉ Sếp (vai Chủ) duyệt; bằng hoặc dưới ngưỡng thì quản trị phòng duyệt được. Sếp tự gửi thì được tự duyệt, lịch sử ghi “tự duyệt”; người khác không tự duyệt.">
        <p className="text-[14px]">Hiện tại: <b className="tabular-nums">{tienVN(nguong)}</b>{nguong === NGUONG_CHU_DUYET_MAC_DINH && " (mặc định: mọi khoản có tiền đều Sếp duyệt)"}{macDinh && " · chưa lưu cài đặt, đang dùng mặc định"}</p>
        {ghiChu && <p className="mt-1 text-[12.5px] text-muc-3">{ghiChu}</p>}
        {qt && <div className="mt-3"><NutHop kieu="phu" nhan="Đổi ngưỡng" tieuDe="Đổi ngưỡng bắt buộc Sếp duyệt" action={luuNguongChuDuyet} giaTri={{ nguong: String(nguong) }} truong={[{ ten: "nguong", nhan: "Ngưỡng (đ)", loai: "tien", batBuoc: true, ghiChu: "0 = mọi khoản có tiền Sếp duyệt." }]} /></div>}
      </Khoi>
      <Khoi tieuDe="Mặc định khác (đã chốt)">
        <ul className="grid gap-1.5 text-[13.5px] text-muc-2">
          <li>Hạn từng bước SOP tính theo ngày làm việc: 8 giờ = 1 ngày, bỏ thứ Bảy, Chủ nhật và ngày nghỉ lễ trong danh mục ngày lễ.</li>
          <li>Kho tài nguyên: ảnh / PDF ≤ 10 MB lưu kho riêng tư; video / file nặng dán link.</li>
          <li>Tư liệu khách hàng: chỉ trưởng phòng Tiếp thị / người có quyền Quản trị phòng Marketing và Sếp xem / tải.</li>
          <li>Tải tài nguyên lên: quyền riêng “Tải tài nguyên lên Kho tài nguyên Marketing” ở <Link className="text-nhan-dam hover:underline" href="/nhan-vien">màn Phân quyền</Link>; Sếp / quản trị phòng luôn được.</li>
          <li>Chi phí quảng cáo lấy từ số kéo về hằng ngày; khi kéo Meta ngừng (đang thiếu từ 17/11/2026) thì thực chi Ads thấp hơn thật.</li>
        </ul>
      </Khoi>
    </div>
  );
}

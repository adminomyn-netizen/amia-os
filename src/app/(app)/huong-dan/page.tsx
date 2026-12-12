import Link from "next/link";
import { layNguoiDungDangNhap } from "@/lib/auth";
import { coMotQuyen, locMenu } from "@/lib/nav";
import { NHAN_VAI_TRO, type Quyen } from "@/lib/quyen";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { MucTrang } from "@/components/ui/MucTrang";

type Bai = { href: string; ten: string; quyen: Quyen[] | null; moTa: string; buoc: string[]; chiTiet?: string };

/** Hướng dẫn ngắn theo từng mục lớn; người dùng chỉ thấy những mục mình có quyền dùng. */
const BAI: Bai[] = [
  { href: "/tai-khoan", ten: "Đăng nhập lần đầu", quyen: null, moTa: "Đăng nhập bằng email. Tài khoản mới có mật khẩu mặc định 12345678, phải đổi ngay lần đầu.", buoc: ["Vào lammec.mscvn.com, gõ Email và Mật khẩu, bấm Đăng nhập.", "Đang dùng mật khẩu mặc định thì phần mềm mở trang Tài khoản của tôi, chưa vào được màn khác.", "Bấm Đổi mật khẩu, nhập mật khẩu hiện tại và mật khẩu mới (tối thiểu 8 ký tự, không dùng 12345678), bấm lưu.", "Quên mật khẩu: bấm Quên mật khẩu? ở trang đăng nhập."] },
  { href: "/tong-quan", ten: "Dashboard (Tổng quan)", quyen: ["tongquan.xem"], moTa: "Bảng điều hành theo tab: Hôm nay, Doanh thu, Khách hàng, Thẻ & công nợ, Kho & vật tư (mỗi người thấy tab theo quyền).", buoc: ["Bấm tên tab trên đầu: tab sáng ngay, có vạch chờ trong lúc tải số.", "Tab Doanh thu: rê chuột hoặc bấm một ngày trên biểu đồ 30 ngày → thấy doanh thu, thực thu và nút Xem hoá đơn ngày này.", "Tab Khách hàng: bấm một cột hoặc miếng biểu đồ (khách mới theo tháng, hạng, trạng thái, nguồn, người phụ trách) → mở danh sách khách đã lọc."] },
  { href: "/trang-chu", ten: "Trang chủ", quyen: null, moTa: "Việc của tôi hôm nay: việc cần làm, hiệu suất và lối tắt.", buoc: ["Đọc ô cảnh báo màu đỏ trước: đó là việc cần xử lý gấp hôm nay.", "Bấm một dòng trong “Việc cần hoàn thành của tôi” để mở đúng chỗ cần làm.", "Bấm ô tìm kiếm trên đầu trang để tìm khách, hoá đơn, sản phẩm hoặc một chức năng."] },
  { href: "/lich-hen", ten: "Lịch hẹn", quyen: ["lich.xem"], moTa: "Đặt, đổi, huỷ lịch; đón khách, mở ca.", buoc: ["Tìm lịch của khách, bấm mũi tên nhỏ cạnh In lịch hẹn để mở menu thao tác.", "Khách tới: bấm Khách đã đến → Đồng ý. Lịch sang Chờ phục vụ.", "Bắt đầu làm: bấm Mở ca (ghi ngay). Ca có phiếu vật tư bác sĩ chỉ định thì chuyên viên trị liệu phải nhận vật tư trước.", "Làm xong: bấm Hoàn thành. Thu ngân bấm Thanh toán ngay để sang Bán hàng."] },
  { href: "/ban-hang", ten: "Bán hàng", quyen: ["ban.tao"], moTa: "Lên đơn dịch vụ, thẻ liệu trình, sản phẩm; ghi buổi thẻ; thu tiền.", buoc: ["Tìm và chọn khách. Khung Thẻ khách đang có hiện thẻ còn buổi, thẻ tiền còn số dư.", "Khách làm buổi bằng thẻ: bấm Gửi chuyên viên làm → kiểm dịch vụ, người làm (đã điền theo lần trước) → gửi; chuyên viên trị liệu bấm Kết thúc mới trừ 1 buổi.", "Khách mua lại gói cũ: bấm Gia hạn (hoặc tên thẻ) → gói vào đơn. Khách trả bằng thẻ tiền: bấm Trừ thẻ.", "Chọn một thẻ thì tab Dịch vụ chỉ còn dịch vụ của thẻ; chọn dịch vụ thì tab Thẻ chỉ còn thẻ có dịch vụ đó. Bấm Hiện tất cả để bỏ lọc.", "Kiểm người làm, người bán từng dòng (tính hoa hồng), thêm khoản thu, bấm Chốt đơn."] },
  { href: "/hoa-don", ten: "Hoá đơn & thu nợ", quyen: ["ban.xem"], moTa: "Xem hoá đơn, thu nợ.", buoc: ["Lọc theo ngày hoặc tìm theo mã hoá đơn.", "Hoá đơn còn nợ: mở hoá đơn, bấm Thu nợ.", "Hoá đơn đã chốt: người có quyền bấm Sửa hoá đơn để mở lại về nháp. Huỷ hoá đơn cần quyền riêng và phải ghi lý do."] },
  { href: "/khach-hang", ten: "Khách hàng", quyen: ["khach.xem"], moTa: "Hồ sơ khách, thẻ dịch vụ, ghi chú điều trị, ảnh.", buoc: ["Tìm theo tên, mã hoặc số điện thoại, bấm tên khách.", "Trên đầu hồ sơ: Tổng chi (từ trước tới nay) và Chi 12 tháng gần nhất.", "Tab Thẻ dịch vụ: lọc Sử dụng, Đã khoá, Thu hồi, Hết hạn, Hoàn thành. Tab Ghi chú chỉ bác sĩ, chuyên viên trị liệu, quản lý thấy.", "Ảnh khách chỉ đăng khi khách đã đồng ý bằng văn bản."] },
  { href: "/the", ten: "Thẻ liệu trình", quyen: ["the.xem"], moTa: "Thẻ lần, thẻ tiền, các buổi đã làm.", buoc: ["Bấm mã thẻ để mở: thấy số buổi còn, hạn dùng, các buổi đã làm.", "Bấm Gửi chuyên viên làm để đưa khách vào hàng Chờ làm; chuyên viên trị liệu bấm Kết thúc mới trừ 1 buổi, vật tư của buổi tự ra phiếu theo buổi.", "Ghi nhầm buổi: bấm Huỷ buổi ở dòng nhầm, ghi lý do. Thẻ sắp hết buổi hiện trong Việc cần làm để nhắc khách mua tiếp."] },
  { href: "/kho-mua-sam", ten: "Kho & Mua sắm", quyen: ["kho.xem", "phieu.xem"], moTa: "Tồn kho, nhập hàng, phiếu cấp vật tư, kiểm kê.", buoc: ["Nhập kho: mỗi lô phải có hạn dùng nếu sản phẩm bắt buộc.", "Phiếu cấp vật tư: phiếu bác sĩ chỉ định cấp trước ca; phiếu theo buổi chuyên viên trị liệu kiểm, bấm Xác nhận đã kiểm.", "Cuối ngày bấm Chốt cuối ngày → Chốt và xuất kho. Hàng hết hạn hoặc không đủ tồn sẽ bị chặn.", "Kiểm kê định kỳ, chênh lệch cần người khác duyệt."] },
  { href: "/tai-chinh", ten: "Tài chính - Kế toán", quyen: ["quy.xem", "baocao.tien_tong", "no.thu"], moTa: "Sổ quỹ, công nợ, hoá đơn đầu vào, quyết toán.", buoc: ["Ghi thu chi vào đúng quỹ và đúng loại thu chi.", "Đối chiếu hoá đơn đầu vào: người đối chiếu phải khác người ghi.", "Kỳ khoá sổ xong không sửa được số cũ."] },
  { href: "/van-ban", ten: "Văn bản & Hợp đồng", quyen: ["vb.xem"], moTa: "Hợp đồng, quyết định, quy định.", buoc: ["Soạn văn bản rồi gửi duyệt.", "Người duyệt phải khác người soạn.", "Văn bản đã duyệt tra cứu được trong danh sách."] },
  { href: "/marketing", ten: "Marketing", quyen: ["mkt.xem", "lead.xu_ly"], chiTiet: "/huong-dan/marketing", moTa: "Hộp thư fanpage, Hộp Lead tự đổ từ Pancake, báo cáo marketing, chiến dịch, nội dung.", buoc: ["Khách tiềm năng mới hiện ở Hộp Lead, nhận xử lý để không ai bị bỏ sót.", "Ghi rõ nguồn để biết kênh nào hiệu quả."] },
  { href: "/bao-cao", ten: "Báo cáo", quyen: ["baocao.xem"], moTa: "Doanh thu, nhân viên, nợ, vật tư.", buoc: ["Chọn khoảng ngày và chi nhánh.", "Tab Doanh thu: rê chuột hoặc bấm một cột → thấy thực thu, doanh thu, số đơn, tiền mặt, chuyển khoản, nợ mới và nút xem hoá đơn của ngày/kỳ đó.", "Bấm Xuất Excel để tải số liệu."] },
  { href: "/cai-dat", ten: "Cài đặt", quyen: ["danhmuc.xem", "nhanvien.quanly", "hethong.phanquyen", "baocao.tien_tong"], moTa: "Thiết lập cửa hàng, danh mục, hoa hồng, phân quyền.", buoc: ["Bấm avatar góc phải, chọn Cài đặt hệ thống để thấy mọi thiết lập theo nhóm.", "Phân quyền: Tài khoản & phân quyền, mỗi người chỉnh quyền riêng; bảng Vai trò & quyền cho biết mặc định.", "Danh mục sản phẩm: mỗi sản phẩm cần mã đúng quy ước và không trùng tên."] },
];

export default async function HuongDan() {
  const nd = await layNguoiDungDangNhap();
  const thay = new Set(locMenu(nd).map((m) => m.duong_dan));
  const ds = BAI.filter((b) => (b.quyen === null || coMotQuyen(nd, b.quyen) || thay.has(b.href)));
  return (
    <div className="space-y-6">
      <TieuDeNoi tieuDe="Hướng dẫn sử dụng" phu={`Những việc thường làm của vai trò ${NHAN_VAI_TRO[nd.vaiTro]}, từng bước ngắn gọn.`} />
      <nav aria-label="Mục lục" className="flex flex-wrap gap-2">
        {ds.map((b) => <a key={b.href} href={`#${b.href.replace(/\W+/g, "-")}`} className="rounded-nho border border-vien px-3 py-1.5 text-[13.5px] text-muc-2 hover:bg-giay-tram">{b.ten}</a>)}
      </nav>
      <div className="grid gap-5 lg:grid-cols-2">
        {ds.map((b) => (
          <div key={b.href} id={b.href.replace(/\W+/g, "-")} className="scroll-mt-24">
            <MucTrang noi tieuDe={b.ten} phai={<Link href={b.href} className="font-medium text-nhan-dam hover:underline">Mở</Link>}>
              <p className="mb-3 text-[14px] text-muc-2">{b.moTa}</p>
              <ol className="list-decimal space-y-1.5 pl-5 text-[14px] text-muc marker:text-muc-3">{b.buoc.map((x) => <li key={x}>{x}</li>)}</ol>
              {b.chiTiet && <Link href={b.chiTiet} className="nut-vang mt-4 inline-flex h-10 items-center rounded-nho px-4 text-[14px]">Xem hướng dẫn chi tiết có video</Link>}
            </MucTrang>
          </div>
        ))}
      </div>
    </div>
  );
}

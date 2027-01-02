// Khung chức năng theo từng mục lớn của menu (đối chiếu BeDental, cắt phần nha khoa).
// Mỗi mục lớn có trang tổng quan gồm các thẻ chức năng; thẻ có `duongDan` là đã dùng được, không có thì hiện nhãn trạng thái.
// Làm xong chức năng nào thì thêm `duongDan` + đổi trạng thái ở đây — menu và trang tổng quan tự theo.
import type { Quyen } from "@/lib/quyen";

export type TrangThaiThe = "san_sang" | "dang_lam" | "sap_co";
export type The = { ten: string; moTa: string; duongDan?: string; trangThai: TrangThaiThe; quyen?: Quyen[] };
/** thuMuc: thư mục mẹ trên trang khối (bấm mới mở); các nhóm cùng thuMuc là thư mục cháu bên trong. */
export type NhomThe = { nhan: string; the: The[]; thuMuc?: string };
export type Module = { ma: string; ten: string; duongDan: string; moTa: string; quyen: Quyen[] | null; nhom: NhomThe[] };

export const NHAN_TRANG_THAI: Record<TrangThaiThe, string> = { san_sang: "Sẵn sàng", dang_lam: "Đang hoàn thiện", sap_co: "Sắp có" };

export const MODULE: Module[] = [
  {
    ma: "noi-lam-viec", ten: "Nơi làm việc", duongDan: "/noi-lam-viec", quyen: ["noibo.dung", "lich.xem", "khach.xem", "the.xem", "phieu.xem", "ban.xem"],
    moTa: "Cổng làm việc hằng ngày: việc cần làm, đề xuất và kiến thức nội bộ.",
    nhom: [
      { nhan: "Công việc & chấm công", the: [
        { ten: "Việc của tôi hôm nay", moTa: "Lịch, thẻ, phiếu vật tư và việc được giao cho tôi.", duongDan: "/trang-chu", trangThai: "san_sang" },
        { ten: "Việc cần hoàn thành", moTa: "Việc được giao cho tôi, việc tôi giao và việc quá hạn.", duongDan: "/noi-lam-viec/viec", trangThai: "san_sang" },
        { ten: "Khách nợ cần nhắc của tôi", moTa: "Khách nợ bạn phụ trách đã đến hạn: còn nợ, ngày mua, quá hạn, hẹn trả; gọi xong ghi kết quả và ngày khách hẹn trả mới.", duongDan: "/khach-no-cua-toi", trangThai: "san_sang" },
        { ten: "Khách trả góp của tôi", moTa: "Khoản trả góp bạn phụ trách: kỳ tới, số tiền, quá hạn, đã trả / còn lại (tự tính từ tiền thu nợ thật).", duongDan: "/tai-chinh/tra-gop", trangThai: "san_sang", quyen: ["tragop.xem"] },
        { ten: "Bảng chốt 12h và 17h", moTa: "Việc đến hạn, đã nộp, đạt, trễ (cờ đỏ từ 30 phút) và kẹt ở ai.", duongDan: "/noi-lam-viec/chot-ngay", trangThai: "san_sang" },
        { ten: "Báo cáo ngày", moTa: "Nhân viên nộp báo cáo công việc cuối ngày.", duongDan: "/noi-lam-viec/bao-cao-ngay", trangThai: "san_sang" },
        { ten: "Checklist công việc hôm nay", moTa: "Checklist ngày theo vai: mục tự đo từ phần mềm, mục còn lại tick tay; quản lý xem % từng người, cảnh báo quá giờ.", duongDan: "/noi-lam-viec/checklist", trangThai: "san_sang" },
        { ten: "Mô tả công việc của tôi", moTa: "Mô tả công việc (JD) theo chức danh / vai của bạn: nhiệm vụ, quyền hạn, KPI.", duongDan: "/noi-lam-viec/mo-ta-cong-viec", trangThai: "san_sang" },
        { ten: "Quản lý mô tả công việc & checklist mẫu", moTa: "Xem mọi vai, sửa JD và checklist mẫu (Chủ, Kỹ thuật, Giám đốc chi nhánh), danh mục chỉ tiêu gọi data.", duongDan: "/noi-lam-viec/mo-ta-cong-viec/quan-ly", trangThai: "san_sang", quyen: ["baocao.xem"] },
      ] },
      { nhan: "Thu nhập & hoa hồng", the: [
        { ten: "Thu nhập tạm tính của tôi", moTa: "Dự thảo lương theo công + hoa hồng, thưởng, phí trị liệu của tháng này, cập nhật hằng ngày.", duongDan: "/thu-nhap-cua-toi", trangThai: "san_sang" },
        { ten: "Số liệu của tôi", moTa: "Chỉ tiêu doanh số và thực đạt của riêng bạn theo năm, quý, tháng, ngày, giờ; còn cần bao nhiêu; bấm Đã xem mỗi ngày.", duongDan: "/so-lieu-cua-toi", trangThai: "san_sang" },
        { ten: "Vinh danh đạt target", moTa: "Ai đạt mục tiêu bán hàng theo ngày, theo tháng, % cao nhất.", duongDan: "/vinh-danh", trangThai: "san_sang" },
        { ten: "Đơn của tôi", moTa: "Từng đơn, từng khoản tiền đang tính vào doanh số KPI của bạn trong tháng (gồm thu nợ đơn cũ, phần chia với người khác) để tự đối chiếu.", duongDan: "/don-cua-toi", trangThai: "san_sang" },
        { ten: "Chính sách hoa hồng & phí trị liệu", moTa: "Toàn văn PL05, PL06, Quy định phí trị liệu và đơn giá PL01, PL02 áp dụng từ 01/11/2026.", duongDan: "/hoa-hong/chinh-sach", trangThai: "san_sang" },
      ] },
      { nhan: "Kiến thức nội bộ", the: [
        { ten: "Wiki công ty", moTa: "Quy định, quy trình và tài liệu đã ban hành.", duongDan: "/noi-lam-viec/wiki", trangThai: "san_sang" },
        { ten: "Quy trình & khung vận hành", moTa: "14 quy trình kinh doanh, checklist thao tác, kịch bản mẫu, biểu mẫu, KPI và kế hoạch triển khai.", duongDan: "/quy-trinh", trangThai: "san_sang" },
        { ten: "Khiếu nại, biến chứng & bảo hành", moTa: "Ghi nhận khiếu nại, xử lý theo QT-11/12, báo biến chứng cho bác sĩ, tra mốc bảo hành.", duongDan: "/khieu-nai", trangThai: "san_sang", quyen: ["kn.ghi", "kn.duyet", "bc.bao", "bc.xu_ly"] },
      ] },
      { nhan: "Đề xuất & phê duyệt", the: [
        { ten: "Trung tâm phê duyệt", moTa: "Một nơi duyệt đề xuất nội bộ, đơn mua hàng và yêu cầu điều chỉnh thẻ, rồi thực hiện ngay.", duongDan: "/noi-lam-viec/phe-duyet", trangThai: "san_sang" },
        { ten: "Đề xuất mua sắm", moTa: "Phiếu đề nghị mua hàng gửi quản lý duyệt.", duongDan: "/noi-lam-viec/de-xuat?tab=mua-sam", trangThai: "san_sang" },
        { ten: "Đề xuất thanh toán", moTa: "Đề xuất chi một khoản, gửi quản lý duyệt.", duongDan: "/noi-lam-viec/de-xuat?tab=thanh-toan", trangThai: "san_sang" },
        { ten: "Đề xuất tạm ứng lương", moTa: "Nhân viên xin tạm ứng lương.", duongDan: "/noi-lam-viec/de-xuat?tab=tam-ung", trangThai: "san_sang" },
        { ten: "Xin điều chỉnh thẻ khách", moTa: "Thu ngân xin gia hạn, khoá, mở lại khoá hoặc thu hồi thẻ ở màn chi tiết thẻ; kế toán hoặc quản lý duyệt ở Trung tâm phê duyệt.", duongDan: "/the", trangThai: "san_sang", quyen: ["the.xem"] },
      ] },
    ],
  },
  {
    ma: "khach-hang", ten: "Khách hàng", duongDan: "/khach-hang", quyen: ["khach.xem"],
    moTa: "Hồ sơ khách, thẻ liệu trình, nhóm khách, chăm sóc và nhắc tái khám.",
    nhom: [
      { nhan: "Khách hàng", the: [
        { ten: "Danh sách khách hàng", moTa: "Tìm, lọc, hồ sơ, ghi chú điều trị, ảnh.", duongDan: "/khach-hang", trangThai: "san_sang", quyen: ["khach.xem"] },
        { ten: "Thống kê khách hàng", moTa: "Khách mới, khách quay lại, theo nguồn và nhóm.", duongDan: "/khach-hang/thong-ke", trangThai: "san_sang", quyen: ["khach.xem"] },
        { ten: "Khách hàng gần đây", moTa: "Khách vừa đến, vừa mua.", duongDan: "/khach-hang/gan-day", trangThai: "san_sang", quyen: ["khach.xem"] },
        { ten: "Quản lý nhóm", moTa: "Nhóm khách, thêm khách vào nhóm theo bộ lọc.", duongDan: "/khach-hang/nhom", trangThai: "san_sang", quyen: ["khach.xem"] },
        { ten: "Tư vấn", moTa: "Phiếu tư vấn của khách.", duongDan: "/khach-hang/tu-van", trangThai: "san_sang", quyen: ["khach.xem"] },
      ] },
      { nhan: "Thẻ & chăm sóc", the: [
        { ten: "Thẻ liệu trình", moTa: "Thẻ lần, thẻ tiền, thực hiện buổi.", duongDan: "/the", trangThai: "san_sang", quyen: ["the.xem"] },
        { ten: "Khách dùng thẻ", moTa: "Khách đang dùng thẻ, số buổi còn.", duongDan: "/khach-hang/dung-the", trangThai: "san_sang", quyen: ["the.xem"] },
        { ten: "Thẻ sắp hết", moTa: "Thẻ còn ít buổi hoặc sắp hết hạn.", duongDan: "/khach-hang/the-sap-het", trangThai: "san_sang", quyen: ["the.xem"] },
        { ten: "Việc gọi hôm nay", moTa: "Một danh sách gọi chung: lead mới, nhắc lịch, không đến, sau điều trị, đến mà không mua, hẹn gọi lại, thẻ sắp hết, cọc đến hạn; cờ đã có người liên hệ trong 24 giờ.", duongDan: "/khach-hang/viec-goi", trangThai: "san_sang", quyen: ["khach.xem"] },  // CRM Đợt 1 (1.2), đứng cạnh các màn cũ
        { ten: "Chăm sóc khách", moTa: "Việc gọi, nhắn chăm sóc khách.", duongDan: "/khach-hang/cham-soc", trangThai: "san_sang", quyen: ["khach.xem"] },
        { ten: "Lịch nhắc chăm sóc", moTa: "Nhắc chăm sóc theo ngày.", duongDan: "/khach-hang/nhac-nho", trangThai: "san_sang", quyen: ["khach.xem"] },
        { ten: "Nhắc tái khám", moTa: "Khách có thẻ đến hạn buổi kế tiếp (theo gói thẻ).", duongDan: "/khach-hang/tai-kham", trangThai: "san_sang", quyen: ["the.xem"] },
        { ten: "Gợi ý lịch hẹn sắp đến", moTa: "Khách đến hạn buổi kế tiếp / tái khám theo từng dịch vụ (Exion, MFU, peel…); lọc và nhắc khách.", duongDan: "/lich-hen/goi-y", trangThai: "san_sang", quyen: ["lich.xem"] },
      ] },
    ],
  },
  {
    ma: "ban-hang", ten: "POS / Bán hàng", duongDan: "/ban-hang", quyen: ["ban.tao", "ban.xem"],
    moTa: "Bán dịch vụ, thẻ, sản phẩm tại quầy và danh sách hoá đơn.",
    nhom: [
      { nhan: "Bán hàng", the: [
        { ten: "Bán hàng tại quầy", moTa: "Lên đơn, dùng buổi thẻ, gia hạn, thu tiền, in hoá đơn.", duongDan: "/ban-hang", trangThai: "san_sang", quyen: ["ban.tao"] },
        { ten: "Danh sách hoá đơn", moTa: "Hoá đơn bán hàng, thu nợ, huỷ.", duongDan: "/hoa-don", trangThai: "san_sang", quyen: ["ban.xem"] },
        { ten: "Hoá đơn trong ngày", moTa: "Hoá đơn dịch vụ và hoá đơn bán hàng theo ngày, kiểm khách đã lên đủ chưa.", duongDan: "/bao-cao?tab=hoa-don-ngay", trangThai: "san_sang", quyen: ["baocao.tien_tong", "no.thu"] },  // "no.thu": báo cáo quầy cho Thu ngân / Lễ tân (24/12/2026), trang tự kẹp chi nhánh + 7 ngày
        { ten: "KPI mục tiêu theo ngày", moTa: "Mục tiêu doanh số tháng và từng ngày của chi nhánh, phòng ban, từng người; xem khách phát sinh doanh thu mỗi ngày.", duongDan: "/bao-cao/kpi", trangThai: "san_sang", quyen: ["baocao.xem_ds_tong"] },
        { ten: "Theo dõi chỉ tiêu năm quý tháng ngày giờ", moTa: "Cả đội theo năm, quý, tháng, ngày, giờ: ai đỏ/vàng, ai chưa xem số liệu hôm nay.", duongDan: "/bao-cao/kpi/theo-doi", trangThai: "san_sang", quyen: ["baocao.xem_ds_tong"] },
        { ten: "Mục tiêu từng ngày (khen thưởng)", moTa: "Quản lý nhập mục tiêu tháng từng người, chia ra từng ngày, sửa tay được.", duongDan: "/bao-cao/kpi/muc-tieu-ngay", trangThai: "san_sang", quyen: ["baocao.xem_ds_tong"] },
        { ten: "Gọi điện, thăm hỏi và đặt lịch trong ngày", moTa: "Mỗi ngày từng nhân sự gọi và thăm hỏi bao nhiêu khách (đếm Ghi kết quả), đặt bao nhiêu lịch, khách đến, thực thu.", duongDan: "/bao-cao/goi-dien", trangThai: "san_sang" },
      ] },
    ],
  },
  {
    ma: "nhan-su", ten: "Nhân sự", duongDan: "/nhan-su", quyen: ["noibo.dung", "nhanvien.quanly", "hethong.phanquyen"],
    moTa: "Thu nhập và tài khoản ở AMIA OS. Hồ sơ, chấm công, nghỉ phép, lương, tuyển dụng nằm ở MSC OS (noibo.mscvn.com).",
    nhom: [
      { nhan: "Ở AMIA OS", the: [
        { ten: "Thu nhập tạm tính của tôi", moTa: "Dự thảo lương theo công + hoa hồng, thưởng, phí trị liệu tháng này.", duongDan: "/thu-nhap-cua-toi", trangThai: "san_sang", quyen: ["noibo.dung"] },
        { ten: "Số liệu của tôi", moTa: "Chỉ tiêu và thực đạt của riêng bạn theo năm, quý, tháng, ngày, giờ.", duongDan: "/so-lieu-cua-toi", trangThai: "san_sang", quyen: ["noibo.dung"] },
        { ten: "Đơn của tôi", moTa: "Từng đơn đang tính vào doanh số KPI của bạn trong tháng, để tự đối chiếu.", duongDan: "/don-cua-toi", trangThai: "san_sang", quyen: ["noibo.dung"] },
        { ten: "Chính sách hoa hồng & phí trị liệu", moTa: "PL05, PL06, quy định phí trị liệu, đơn giá từ 01/11/2026.", duongDan: "/hoa-hong/chinh-sach", trangThai: "san_sang", quyen: ["noibo.dung"] },
        { ten: "Nhân viên phục vụ", moTa: "Người làm dịch vụ: chức danh, nhóm, chi nhánh.", duongDan: "/cai-dat/nhan-vien-phuc-vu", trangThai: "san_sang", quyen: ["nhanvien.quanly"] },
        { ten: "Tài khoản & phân quyền", moTa: "Tài khoản đăng nhập, vai trò, quyền từng người.", duongDan: "/nhan-vien", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
      ] },
      { nhan: "Ở MSC OS (noibo.mscvn.com)", the: [
        { ten: "Hồ sơ, chấm công, nghỉ phép, lương", moTa: "Mở MSC OS: hồ sơ nhân sự, chấm công, nghỉ phép, bảng lương, tuyển dụng, đào tạo, KPI.", duongDan: "https://noibo.mscvn.com", trangThai: "san_sang", quyen: ["noibo.dung", "nhanvien.quanly"] },
      ] },
    ],
  },
  {
    ma: "tai-chinh", ten: "Tài chính - Kế toán", duongDan: "/tai-chinh", quyen: ["quy.xem", "baocao.tien_tong", "no.thu", "ky.khoa"],
    moTa: "Sổ quỹ thu/chi, công nợ, hoá đơn và quyết toán.",
    nhom: [
      { thuMuc: "Quỹ", nhan: "Nhập liệu", the: [
        { ten: "Sổ quỹ", moTa: "Tiền mặt và ngân hàng: thu/chi, chuyển quỹ, số dư, xuất Excel.", duongDan: "/tai-chinh/so-quy", trangThai: "san_sang", quyen: ["quy.xem"] },
        { ten: "Khoản thu", moTa: "Ghi nhận khoản thu ngoài hoá đơn.", duongDan: "/tai-chinh/so-quy?moi=thu", trangThai: "san_sang", quyen: ["quy.ghi"] },
        { ten: "Khoản chi", moTa: "Ghi nhận khoản chi, chi phí.", duongDan: "/tai-chinh/so-quy?moi=chi", trangThai: "san_sang", quyen: ["quy.ghi"] },
        { ten: "Ngân sách", moTa: "Ngân sách tháng theo khoản chi, so với đã chi từ sổ quỹ.", duongDan: "/tai-chinh/ngan-sach", trangThai: "san_sang", quyen: ["quy.xem"] },
      ] },
      { thuMuc: "Quỹ", nhan: "Báo cáo", the: [
        { ten: "Sổ theo dõi quỹ chi tiết", moTa: "Chọn ngày và một quỹ (tiền mặt hoặc từng tài khoản ngân hàng): đầu kỳ, từng phiếu thu/chi, tồn, cuối kỳ; xuất Excel.", duongDan: "/tai-chinh/so-quy-chi-tiet", trangThai: "san_sang", quyen: ["quy.xem"] },
        { ten: "Báo cáo quỹ ngày", moTa: "Mỗi ngày từng quỹ: tồn đầu, thu, chi theo bảy nhóm khoản, tồn cuối. Thay sheet Báo cáo quỹ ngày trên Lark.", duongDan: "/tai-chinh/bao-cao-quy", trangThai: "san_sang", quyen: ["quy.xem"] },
        { ten: "Báo cáo dòng tiền tháng", moTa: "Chi thực tế trong tháng theo Hạng mục › Khoản và chi nhánh, có tổng từng hạng mục, xuất Excel.", duongDan: "/tai-chinh/dong-tien", trangThai: "san_sang", quyen: ["quy.xem"] },
        // Tạm ẩn theo chị Dung 16/12 (quỹ chỉ giữ Sổ theo dõi quỹ chi tiết + báo cáo gửi Sếp): { ten: "Sổ quỹ theo tài khoản", moTa: "Mỗi tài khoản ngân hàng một dòng: đầu kỳ, thu, chi, cuối kỳ; nhập số dư đầu từng tài khoản, đối chiếu với sổ quỹ.", duongDan: "/tai-chinh/so-quy-tai-khoan", trangThai: "san_sang", quyen: ["quy.xem"] },
      ] },
      { thuMuc: "Công nợ phải thu", nhan: "Báo cáo", the: [
        // Ẩn theo chị Dung 17/12 14:46 (chỉ giữ 3 báo cáo dưới; tuổi nợ/đánh giá/ghi chú KT/xử lý đã đưa vào Công nợ tổng hợp): { ten: "Công nợ khách hàng & phân bổ doanh thu", moTa: "Một báo cáo 2 tab: (1) từng hoá đơn còn nợ (tuổi nợ, đánh giá, ghi chú kế toán); (2) công nợ phải thu từng khách hàng — bấm tên khách xem chi tiết (đã thu, buổi đã làm, doanh thu đã/chưa phân bổ).", duongDan: "/tai-chinh/cong-no-khach", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        // Chị Dung 17/12: 4 báo cáo riêng thay cho "Công nợ theo gói & tiền cọc" gộp.
        { ten: "Công nợ tổng hợp tất cả khách", moTa: "Mỗi khách một dòng: giá trị gói, đã thu, còn phải thu (cả nợ ngoài thẻ), giá trị đã làm và buổi còn; xuất Excel.", duongDan: "/tai-chinh/cong-no-khach/tong-hop?xem=cong-no", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        // Chị Dung 29/12: Đầu kỳ / Tăng / Giảm / Cuối kỳ từng khách, cùng hàm cổng MSC công nợ khách.
        { ten: "Công nợ phải thu theo kỳ", moTa: "Chọn kỳ: mỗi khách một dòng nợ đầu kỳ, tăng, giảm, cuối kỳ; thẻ tổng, tìm khách, xuất Excel.", duongDan: "/tai-chinh/cong-no-phai-thu-ky", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        // Chị Dung 29/12: khách nợ đến hạn theo từng tư vấn, giao người phụ trách, 08:00 thứ 2 tự nhắc trên chuông.
        { ten: "Khách nợ đến hạn theo tư vấn", moTa: "Mỗi người phụ trách một dòng: số khách, tiền đến hạn, đã gọi trong tuần, ngày hẹn trả; bấm xem danh sách, giao người phụ trách, xuất Excel.", duongDan: "/tai-chinh/khach-no-den-han", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        // 0481: lịch trả góp theo kỳ của hoá đơn còn nợ, đã trả tính từ công nợ thật; Thu ngân / Kế toán / Chủ lập lịch.
        { ten: "Trả góp theo kỳ", moTa: "Mỗi hoá đơn trả góp một dòng: kỳ tới, quá hạn, đã trả / còn lại; tìm khách, lập / huỷ lịch, chuông nhắc 07:30.", duongDan: "/tai-chinh/tra-gop", trangThai: "san_sang", quyen: ["tragop.lap"] },
        // Chị Dung 29/12: đặt cọc theo kỳ, cùng hàm màn Đặt cọc tổng hợp.
        { ten: "Đặt cọc theo kỳ", moTa: "Chọn kỳ: mỗi khách có cọc một dòng cọc đầu kỳ, đặt cọc, trừ cọc, điều chỉnh, cọc cuối kỳ; thẻ tổng, tìm khách, xuất Excel.", duongDan: "/tai-chinh/dat-coc-ky", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        { ten: "Đặt cọc tổng hợp tất cả khách", moTa: "Mỗi khách có cọc một dòng: cọc đầu kỳ, đặt cọc, trừ cọc, điều chỉnh, cọc còn lại; xuất Excel.", duongDan: "/tai-chinh/cong-no-khach/tong-hop?xem=coc", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        // Chị Dung 17/12 16:25: theo form file "Tong_hop_coc_no_net_tung_khach".
        { ten: "Tổng hợp đặt cọc – công nợ – dư nợ net", moTa: "Mỗi khách còn cọc hoặc còn nợ một dòng: cọc còn lại, tổng nợ, dư nợ net (nợ − cọc), kết luận, tuổi nợ, ghi chú kế toán, chi tiết cọc; có tóm tắt theo phân loại; xuất Excel.", duongDan: "/tai-chinh/cong-no-khach/tong-hop?xem=net", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        { ten: "Chi tiết công nợ & đặt cọc từng khách", moTa: "Tìm một khách, xem trên 1 màn hình: bảng công nợ từng gói (đã thu, trừ cọc, còn phải thu, buổi còn, cảnh báo) và bảng đặt cọc (số dư đầu, đặt, trừ, còn lại); xuất Excel.", duongDan: "/tai-chinh/cong-no-khach/chi-tiet?xem=ca", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
      ] },
      { thuMuc: "Hoá đơn", nhan: "Nhập liệu", the: [
        { ten: "Hoá đơn đầu vào", moTa: "Hoá đơn mua vào: theo dõi hoá đơn chưa về, đối chiếu với đơn mua.", duongDan: "/tai-chinh/hoa-don-dau-vao", trangThai: "san_sang", quyen: ["mua.xem"] },
        { ten: "Hoá đơn điện tử", moTa: "Chọn đơn cần xuất, ghi số hoá đơn điện tử bằng tay, xuất Excel.", duongDan: "/tai-chinh/hoa-don-dien-tu", trangThai: "san_sang", quyen: ["ban.xem"] },
        { ten: "Cần xuất hoá đơn", moTa: "Phiếu thu vào Techcombank / Vietcombank theo ngày: đánh dấu đã xuất kèm số hoá đơn, tải Excel nhập meInvoice.", duongDan: "/tai-chinh/can-xuat-hoa-don", trangThai: "san_sang", quyen: ["hd.ke_toan"] },
      ] },
      { thuMuc: "Hoá đơn", nhan: "Báo cáo", the: [
        { ten: "Danh sách hoá đơn", moTa: "Hoá đơn bán hàng, thu nợ, huỷ.", duongDan: "/hoa-don", trangThai: "san_sang", quyen: ["ban.xem"] },
        { ten: "Hoá đơn trong ngày", moTa: "Hoá đơn dịch vụ và hoá đơn bán hàng theo ngày, kiểm khách đã lên đủ chưa.", duongDan: "/bao-cao?tab=hoa-don-ngay", trangThai: "san_sang", quyen: ["baocao.tien_tong", "no.thu"] },  // "no.thu": báo cáo quầy cho Thu ngân / Lễ tân (24/12/2026), trang tự kẹp chi nhánh + 7 ngày
      ] },
      { thuMuc: "Quyết toán & kế toán", nhan: "Chức năng", the: [
        { ten: "Bảng tính hoa hồng tháng", moTa: "Chính sách từ 11/2026: tính thử từng người, số Kế toán chốt, ca không tính phí, chốt vào bảng lương.", duongDan: "/hoa-hong/thang", trangThai: "san_sang", quyen: ["luong.xem"] },
        { ten: "Quyết toán hoa hồng", moTa: "Hoa hồng theo tháng, so số hiện tại với số đã chốt trong bảng lương.", duongDan: "/tai-chinh/quyet-toan-hoa-hong", trangThai: "san_sang", quyen: ["luong.xem"] },
        { ten: "Dữ liệu SalonHero (cũ)", moTa: "Hoá đơn và sổ quỹ cũ từ SalonHero theo ngày, đặt cạnh số AMIA OS để Kế toán / Quản lý đối chiếu.", duongDan: "/tai-chinh/du-lieu-salonhero", trangThai: "san_sang", quyen: ["hd.ke_toan"] },
        { ten: "Đối soát bán hàng", moTa: "Sản phẩm bán so với xuất kho, giá vốn và doanh thu sau huỷ.", duongDan: "/tai-chinh/doi-soat", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        { ten: "Khoá kỳ kế toán", moTa: "Khoá/mở kỳ theo tháng, chặn ghi thêm sổ quỹ và công nợ của tháng đã chốt.", duongDan: "/tai-chinh/khoa-ky", trangThai: "san_sang", quyen: ["ky.khoa", "ky.mo_lai"] },
        { ten: "Nhật ký sửa/xoá", moTa: "Ai sửa, huỷ, xoá chứng từ: giá trị trước và sau. Chỉ Chủ và Kế toán trưởng xem.", duongDan: "/tai-chinh/nhat-ky-sua", trangThai: "san_sang", quyen: ["ky.khoa", "ky.mo_lai"] },
      ] },
    ],
  },
  {
    ma: "kho-mua-sam", ten: "Kho & Mua sắm", duongDan: "/kho-mua-sam", quyen: ["kho.xem", "phieu.xem"],
    moTa: "Kho, vật tư cấp theo ca, nhập hàng, mua hàng, điều chuyển và kiểm kê.",
    nhom: [
      { nhan: "Kho & tồn kho", the: [
        { ten: "Tồn kho", moTa: "Số tồn hiện tại theo chi nhánh và mặt hàng.", duongDan: "/kho", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Quản lý kho hàng bán", moTa: "Sản phẩm bán lẻ: tồn theo nhóm, còn hàng / sắp hết / hết / bị âm, tổng giá trị kho.", duongDan: "/kho/hang-ban", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Quản lý kho nội bộ", moTa: "Vật tư tiêu hao dùng trong phòng khám (chỉ xem).", duongDan: "/kho/noi-bo", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Sổ kho", moTa: "Sổ cái biến động nhập/xuất.", duongDan: "/kho?tab=so", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Định mức vật tư", moTa: "Vật tư dùng cho từng dịch vụ.", duongDan: "/dinh-muc", trangThai: "san_sang", quyen: ["danhmuc.xem"] },
        { ten: "Phiếu cấp vật tư", moTa: "Cấp vật tư trước ca, trả, đối chiếu.", duongDan: "/phieu-cap", trangThai: "san_sang", quyen: ["phieu.xem"] },
      ] },
      { nhan: "Nhập & mua hàng", the: [
        { ten: "Nhà cung cấp", moTa: "Danh mục nhà cung cấp, hạn thanh toán, công nợ.", duongDan: "/kho-mua-sam/nha-cung-cap", trangThai: "san_sang", quyen: ["mua.xem"] },
        { ten: "Mua hàng (đề nghị / đơn mua)", moTa: "Lập đơn, gửi duyệt, nhận hàng vào kho.", duongDan: "/kho-mua-sam/mua-hang", trangThai: "san_sang", quyen: ["mua.xem"] },
        { ten: "Công nợ nhà cung cấp", moTa: "Công nợ phải trả và thanh toán.", duongDan: "/kho-mua-sam/cong-no", trangThai: "san_sang", quyen: ["mua.xem"] },
      ] },
      { nhan: "Điều chỉnh & kiểm soát", the: [
        { ten: "Cảnh báo kho", moTa: "Tồn âm, hết, sắp hết, cận hạn, chênh kiểm kê, chuyển kho treo. Đóng phải ghi lý do.", duongDan: "/canh-bao", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Gợi ý đặt hàng", moTa: "Mặt hàng dưới mức tối thiểu hoặc sắp hết, gom theo nhà cung cấp. Chỉ xem.", duongDan: "/kho/goi-y-dat-hang", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Chuyển kho", moTa: "Chuyển hàng giữa các chi nhánh; kho nhận xác nhận trong 24 giờ.", duongDan: "/kho/chuyen-kho", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Kiểm kê kho", moTa: "Chụp tồn, hai người đếm, duyệt rồi mới ghi chênh lệch.", duongDan: "/kho/kiem-ke", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Chuẩn hoá vật tư", moTa: "Đơn vị, đơn vị mua, giá nhập, nhóm cấp, tồn đầu và đối chiếu SalonHero.", duongDan: "/kho/chuan-hoa", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Xử lý vật tư & xuất khẩn cấp", moTa: "Huỷ, hao hụt, trả nhà cung cấp, điều chỉnh tồn có duyệt; xuất cấp cứu hậu kiểm 24 giờ.", duongDan: "/kho/xu-ly", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Lô & hạn dùng", moTa: "Lô sắp hết hạn trong 30, 60, 90 ngày và hàng quá hạn.", duongDan: "/kho?tab=han", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Cận hạn & tồn lâu", moTa: "Lô hết hạn / còn ≤ 30, 60, 90 ngày kèm giá trị; hàng còn tồn mà 90 ngày không xuất.", duongDan: "/kho?tab=can-han", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Tổng quan kho", moTa: "Tiền tồn, cận hạn, tồn âm, thiếu giá nhập, phiếu vật tư chưa chốt, lệch kiểm kê.", duongDan: "/kho/tong-quan", trangThai: "san_sang", quyen: ["baocao.tong", "kho.duyet"] },
      ] },
    ],
  },
  {
    ma: "van-ban", ten: "Văn bản & Hợp đồng", duongDan: "/van-ban", quyen: ["vb.xem"],
    moTa: "Quản lý văn bản từ dự thảo, ký, hiệu lực đến hết hạn.",
    nhom: [
      { nhan: "Hồ sơ", the: [
        { ten: "Tất cả văn bản", moTa: "Hợp đồng, quyết định, quy định, biên bản… kèm hiệu lực và bản điện tử.", duongDan: "/van-ban/danh-sach", trangThai: "san_sang", quyen: ["vb.xem"] },
        { ten: "Cần xử lý", moTa: "Sắp hết hạn, thiếu bản điện tử, phụ lục dùng tạm đã hết hạn, chờ duyệt.", duongDan: "/van-ban/danh-sach?tab=can-xu-ly", trangThai: "san_sang", quyen: ["vb.xem"] },
        { ten: "Đồng ý dùng ảnh", moTa: "Đồng ý chụp để theo dõi điều trị và đồng ý dùng ảnh cho truyền thông (có hạn, rút lại được).", duongDan: "/van-ban/dong-y-anh", trangThai: "san_sang", quyen: ["vb.xem"] },
        { ten: "Đối tác", moTa: "Danh sách đối tác ký hợp đồng (nhà cung cấp).", duongDan: "/kho-mua-sam/nha-cung-cap", trangThai: "san_sang", quyen: ["mua.xem"] },
      ] },
    ],
  },
  {
    ma: "marketing", ten: "Marketing", duongDan: "/marketing", quyen: ["mkt.xem", "lead.xu_ly"],
    moTa: "Khách tiềm năng, chiến dịch, nội dung, nguồn giới thiệu và báo cáo phễu.",
    nhom: [
      { nhan: "Khách tiềm năng", the: [
        { ten: "Hộp Lead", moTa: "Kanban kéo thả theo giai đoạn, bảng nhập nhanh, tác vụ, nhắc việc, tệp; không xoá lead.", duongDan: "/marketing/lead", trangThai: "san_sang", quyen: ["lead.xu_ly", "mkt.xem"] },
        { ten: "Hộp thư đa kênh", moTa: "Tin khách nhắn fanpage (Messenger qua Pancake) tự về sau 15–30 giây; trả lời trên Pancake.", duongDan: "/marketing/hop-thu", trangThai: "san_sang", quyen: ["mkt.xem"] },
      ] },
      { nhan: "Chiến dịch & nội dung", the: [
        { ten: "Chiến dịch", moTa: "Một mục tiêu cho mỗi chiến dịch, có duyệt trước khi chạy.", duongDan: "/marketing/chien-dich", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Quảng cáo theo ngày", moTa: "Chi phí và số liệu quảng cáo từng ngày theo chiến dịch.", duongDan: "/marketing/quang-cao", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Nội dung", moTa: "Việc làm nội dung: người làm, hạn, duyệt, link bài đăng.", duongDan: "/marketing/noi-dung", trangThai: "san_sang", quyen: ["mkt.xem"] },
      ] },
      { nhan: "Quản trị phòng", the: [
        { ten: "Tổng quan Quản trị", moTa: "Thẻ việc bấm ra đúng danh sách, nhân sự, cảnh báo, chi phí quảng cáo, lead, hội thoại, tiến độ và ngân sách chiến dịch.", duongDan: "/marketing/quan-tri", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Điều phối việc", moTa: "Giao việc, bàn giao phiên bản, duyệt, nghiệm thu (mới ghi KPI), bị chặn, quá hạn.", duongDan: "/marketing/quan-tri/viec", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Kế hoạch", moTa: "Kế hoạch tuần / tháng / quý / năm: lịch, bảng theo kênh / dịch vụ / nhân sự, gửi duyệt, tạo việc không trùng, so với thực tế.", duongDan: "/marketing/quan-tri/ke-hoach", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "KPI tháng", moTa: "Chỉ tiêu từng người do quản lý giao, sản lượng nghiệm thu, đúng hạn, khoá sổ theo tháng.", duongDan: "/marketing/quan-tri/kpi", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Outsource", moTa: "Đối tác, hợp đồng, cam kết, bàn giao, nghiệm thu từng phần, đề nghị thanh toán.", duongDan: "/marketing/quan-tri/outsource", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Ngân sách", moTa: "Dự toán, cam kết, thực chi theo tháng / chiến dịch / nhóm chi phí / đối tác; thực chi Ads và Outsource lấy tự động; duyệt, cảnh báo vượt. Số kế hoạch, không tạo phiếu chi.", duongDan: "/marketing/quan-tri/ngan-sach", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Kho tài nguyên", moTa: "Source, ảnh, video, guideline: thẻ, dịch vụ, chiến dịch, phiên bản, chủ sở hữu, quyền truy cập, hạn quyền sử dụng; tìm, xem trước, tải, lưu trữ. Tư liệu khách hàng không công khai.", duongDan: "/marketing/quan-tri/tai-nguyen", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Quy trình & SOP", moTa: "Mẫu quy trình có phiên bản: vai trò, bước, SLA, checklist, người duyệt; duyệt rồi mới dùng; tạo việc từ SOP (việc từng bước, phụ thuộc tuần tự) lưu phiên bản áp dụng.", duongDan: "/marketing/quan-tri/sop", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Đề xuất & phê duyệt", moTa: "Đề xuất chi phí, booking, thay đổi kế hoạch: gửi, duyệt / từ chối / yêu cầu bổ sung theo cấp, không tự duyệt; sau duyệt gắn khoản ngân sách hoặc việc có sẵn.", duongDan: "/marketing/quan-tri/de-xuat", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Cài đặt Quản trị Marketing", moTa: "Ngưỡng bắt buộc Sếp duyệt ngân sách / đề xuất (mặc định 0 đ) và các mặc định đã chốt.", duongDan: "/marketing/quan-tri/cai-dat", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Báo cáo vận hành", moTa: "Báo cáo ngày / tuần / tháng / chiến dịch / outsource, lọc theo kỳ, người, chiến dịch, kênh, loại việc; xuất CSV / XLSX; nhận xét quản lý.", duongDan: "/marketing/bao-cao/van-hanh", trangThai: "san_sang", quyen: ["mkt.xem"] },
      ] },
      { nhan: "Giới thiệu & theo dõi", the: [
        { ten: "Nguồn giới thiệu / cộng tác viên", moTa: "Giới thiệu & CTV: mã REF = SĐT, link/QR/poster đặt lịch, hoa hồng theo dịch vụ, sổ bút toán, chi trả hoa hồng.", duongDan: "/marketing/doi-tac", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Link / mã QR theo dõi", moTa: "Link đếm lượt bấm và mã QR cho từng chiến dịch.", duongDan: "/marketing/link", trangThai: "san_sang", quyen: ["mkt.xem"] },
      ] },
      { nhan: "Báo cáo", the: [
        { ten: "Báo cáo Marketing theo kênh", moTa: "Lead, hẹn, đến, khách mua, doanh số, chi phí quảng cáo, giá mỗi lead và mỗi khách theo kênh, chiến dịch.", duongDan: "/marketing/bao-cao/kenh", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Phễu Lead → Doanh thu", moTa: "Mỗi lead đi tới đâu: liên hệ, đặt lịch, đến, mua, thực thu; CPL, ROAS theo nguồn, chiến dịch, người phụ trách; danh sách dữ liệu cần dọn.", duongDan: "/marketing/pheu", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Báo cáo marketing", moTa: "Phễu lead → khách đến → thực thu và giá mỗi lead theo nguồn.", duongDan: "/marketing/bao-cao", trangThai: "san_sang", quyen: ["mkt.xem"] },
        { ten: "Hội thoại theo ngày", moTa: "Số tin nhắn mới từ Pancake chia theo dịch vụ, nguồn, giai đoạn và nhân viên.", duongDan: "/marketing/hoi-thoai", trangThai: "san_sang", quyen: ["mkt.xem"] },
      ] },
    ],
  },
  {
    ma: "cai-dat", ten: "Cài đặt", duongDan: "/cai-dat", quyen: ["danhmuc.xem", "nhanvien.quanly", "hethong.phanquyen", "baocao.tien_tong"],
    moTa: "Thiết lập cửa hàng, danh mục, hoa hồng, phân quyền.",
    nhom: [
      { nhan: "Thông tin cửa hàng", the: [
        { ten: "Thông tin chung", moTa: "Tên, địa chỉ, pháp nhân, giờ làm việc.", duongDan: "/cai-dat/thong-tin-chung", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Chi nhánh", moTa: "Chi nhánh: địa chỉ, điện thoại, hiện ở web đặt lịch, giờ làm việc.", duongDan: "/cai-dat/chi-nhanh", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Giờ làm việc", moTa: "Giờ mở cửa và ngày nghỉ của từng chi nhánh.", duongDan: "/cai-dat/gio-lam-viec", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Ngày tháng & tiền tệ & thuế", moTa: "Định dạng ngày giờ, ngôn ngữ, đơn vị tiền, VAT, phụ phí, tiền tip.", duongDan: "/cai-dat/thiet-lap-khac", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Thiết lập in", moTa: "Khổ giấy, dòng hiện trên tờ in hoá đơn / lịch hẹn, nội dung cuối tờ, mã QR thanh toán.", duongDan: "/cai-dat/thiet-lap-in", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Tài khoản ngân hàng", moTa: "Tài khoản dùng khi thu tiền chuyển khoản và sổ quỹ.", duongDan: "/cai-dat/ngan-hang", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Bảng tin công ty", moTa: "Thông báo hiển thị cho toàn công ty.", duongDan: "/cai-dat/bang-tin", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Blog", moTa: "Chuyên mục và bài viết hiện trên website AMIA (Chủ và Kỹ thuật quản lý).", duongDan: "/cai-dat/blog", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
      ] },
      { nhan: "Sản phẩm & dịch vụ", the: [
        { ten: "Danh mục dịch vụ", moTa: "Dịch vụ, giá và nhóm dịch vụ.", duongDan: "/danh-muc?tab=dich-vu", trangThai: "san_sang", quyen: ["danhmuc.xem"] },
        { ten: "Danh mục sản phẩm", moTa: "Sản phẩm, vật tư, giá bán, hạn dùng.", duongDan: "/danh-muc?tab=san-pham", trangThai: "san_sang", quyen: ["danhmuc.xem"] },
        { ten: "Loại thẻ / gói liệu trình", moTa: "Gói buổi, giá trị, dịch vụ trong gói.", duongDan: "/danh-muc?tab=goi-the", trangThai: "san_sang", quyen: ["danhmuc.xem"] },
        { ten: "Voucher / thẻ giảm giá", moTa: "Mã giảm giá khách đưa ở quầy: hạn dùng, số lần, chi nhánh, áp dụng cho dịch vụ hay sản phẩm.", duongDan: "/cai-dat/voucher", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Cài đặt chi phí dịch vụ", moTa: "Công thức chi phí: vật tư và số lượng dùng cho từng dịch vụ, chi phí khấu hao mỗi ca.", duongDan: "/dinh-muc", trangThai: "san_sang", quyen: ["danhmuc.xem"] },
        { ten: "Quản lý kho hàng bán", moTa: "Tồn kho sản phẩm bán lẻ theo nhóm và tình trạng.", duongDan: "/kho/hang-ban", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Quản lý kho nội bộ", moTa: "Vật tư tiêu hao dùng trong phòng khám.", duongDan: "/kho/noi-bo", trangThai: "san_sang", quyen: ["kho.xem"] },
        { ten: "Rà soát danh mục", moTa: "Sản phẩm thiếu mã, trùng tên, thiếu hạn dùng.", duongDan: "/danh-muc?tab=ra-soat", trangThai: "san_sang", quyen: ["danhmuc.xem"] },
      ] },
      { nhan: "Nhân viên", the: [
        { ten: "Nhân viên phục vụ", moTa: "Người làm dịch vụ: chức danh, nhóm, chi nhánh, hiển thị ở trang đặt lịch.", duongDan: "/cai-dat/nhan-vien-phuc-vu", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Tài khoản đăng nhập", moTa: "Danh sách tài khoản theo vai trò và chi nhánh; thiết lập quyền.", duongDan: "/cai-dat/tai-khoan-dang-nhap", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
        { ten: "Tài khoản & phân quyền", moTa: "Tài khoản đăng nhập, vai trò, quyền riêng từng người.", duongDan: "/nhan-vien", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
        { ten: "Vai trò & quyền", moTa: "Bảng mỗi vai trò mặc định làm được những gì.", duongDan: "/cai-dat/vai-tro", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
        { ten: "Chính sách hoa hồng từ 11/2026", moTa: "Tỉ lệ PL05, PL06, danh mục gói thẻ, nhóm hưởng từng người, đơn giá phí trị liệu, giá khuyến mại.", duongDan: "/hoa-hong/chinh-sach/cai-dat", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
        { ten: "Cấu hình hoa hồng (đến 10/2026)", moTa: "Tỉ lệ hoa hồng theo loại và vai, kiểu SalonHero — dùng cho các tháng trước 11/2026.", duongDan: "/hoa-hong", trangThai: "san_sang", quyen: ["baocao.tien_tong"] },
        { ten: "Quy trình phê duyệt", moTa: "Chuỗi người duyệt từng loại đề xuất, ngưỡng tiền, chức danh tài chính. Mọi người xem được, chỉ anh Nam sửa.", duongDan: "/cai-dat/quy-trinh-duyet", trangThai: "san_sang", quyen: ["noibo.dung"] },
      ] },
      { nhan: "Khách hàng & đặt lịch", the: [
        { ten: "Điểm khách hàng", moTa: "Quy đổi tiền thành điểm, điểm thành tiền, mức điểm từng hạng khách.", duongDan: "/cai-dat/diem-thuong", trangThai: "san_sang", quyen: ["hethong.phanquyen"] },
        { ten: "Web đặt Lịch", moTa: "Trang đặt lịch online cho khách: đường dẫn, khoá trang, đặt trước tối thiểu, số ngày nhận, khung giờ, thông báo email.", duongDan: "/cai-dat/web-dat-lich", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
        { ten: "Zalo OA / SMS", moTa: "Kết nối Zalo OA / SMS, mẫu tin nhắc lịch và chăm sóc, hàng đợi tin (gửi thật khi nối tài khoản).", duongDan: "/cai-dat/zalo-sms", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
      ] },
      { nhan: "Các thiết lập khác", the: [
        { ten: "Quy tắc kho & hạn dùng", moTa: "Chặn bán khi hết tồn, bắt buộc hạn dùng khi nhập kho.", duongDan: "/cai-dat/quy-tac-kho", trangThai: "san_sang", quyen: ["danhmuc.sua", "nhanvien.quanly"] },
      ] },
    ],
  },
];

export const moduleTheoMa = (ma: string) => MODULE.find((m) => m.ma === ma);

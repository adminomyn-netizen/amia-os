# Menu gọn: đối chiếu 11 menu mẹ V2 với menu hiện tại (25/12/2026)

Tài liệu đề xuất. Chưa sửa code. Nền: `origin/main` ff8614d77.

Nguồn menu hiện tại:
- Menu mẹ: `src/lib/nav.tsx` (`MENU`).
- Mục con (thả xuống + trang khối): `src/lib/module.ts` (`MODULE`).
- Báo cáo: `src/lib/bao-cao-muc.ts` (`NHOM_BAO_CAO`, `MUC_BAO_CAO`).

## 1. Luật Sếp chốt 25/12

1. Giữ 12 menu mẹ hiện tại. KHÔNG làm 11 mục mẹ của V2. KHÔNG thêm menu mẹ.
2. Mẹ → con. Mỗi cụm tối đa 6 mục con.
3. Mỗi màn chỉ ở 1 chỗ. Màn đang ở 2 nơi thì chọn 1 nơi.
4. Cụm Tài chính - Kế toán và các màn kế toán KTT đã duyệt: GIỮ NGUYÊN.

Cách chọn nơi ở duy nhất cho màn trùng:
- Quyền mở menu mẹ (`quyen` trong `nav.tsx`) phải phủ quyền của thẻ. Không ai được mất lối vào.
- Ưu tiên nơi đúng nghĩa nghiệp vụ hơn.
- Không bao giờ bỏ màn khỏi Tài chính để gỡ trùng.

## 2. Định nghĩa để đếm

- Menu mẹ: 1 mục trên thanh menu. Dashboard và POS / Bán hàng có 2 bản theo quyền, tính là 1 mẹ.
- Cụm: 1 nhóm `nhan` trong `MODULE` của menu mẹ đó.
- Tài chính có thêm tầng thư mục (`thuMuc`): Quỹ, Công nợ phải thu, Hoá đơn, Quyết toán & kế toán. Cụm tính theo `nhan` bên trong thư mục.
- Dashboard, Lịch hẹn, Báo cáo: không có trong `MODULE`, nên không có thả xuống.
  - Lịch hẹn: màn con (lịch sử, lịch sử sửa, khách đã về, sơ đồ chỗ, gợi ý) mở bằng link trong trang. Không có trong cấu hình menu.
  - Báo cáo: cụm = 4 nhóm của `NHOM_BAO_CAO` trên trang chọn báo cáo.

## 3. Menu hiện tại: mẹ → cụm → màn

Ký hiệu: (T) = màn trùng, đang ở nơi khác nữa.

### 3.1 Dashboard
- `/tong-quan` (người có quyền tổng quan), `/trang-chu` (còn lại). Không có con.

### 3.2 Lịch hẹn
- `/lich-hen`. Không có thả xuống.

### 3.3 Nơi làm việc (`/noi-lam-viec`) — 19 mục
- Công việc & chấm công (7): Việc của tôi hôm nay `/trang-chu` (T) · Việc cần hoàn thành `/noi-lam-viec/viec` · Bảng chốt 12h và 17h `/noi-lam-viec/chot-ngay` · Báo cáo ngày `/noi-lam-viec/bao-cao-ngay` · Checklist công việc hôm nay `/noi-lam-viec/checklist` · Mô tả công việc của tôi `/noi-lam-viec/mo-ta-cong-viec` · Quản lý mô tả công việc & checklist mẫu `/noi-lam-viec/mo-ta-cong-viec/quan-ly`
- Thu nhập & hoa hồng (5): Thu nhập tạm tính của tôi `/thu-nhap-cua-toi` (T) · Số liệu của tôi `/so-lieu-cua-toi` (T) · Vinh danh đạt target `/vinh-danh` · Đơn của tôi `/don-cua-toi` (T) · Chính sách hoa hồng & phí trị liệu `/hoa-hong/chinh-sach` (T)
- Kiến thức nội bộ (3): Wiki công ty `/noi-lam-viec/wiki` · Quy trình & khung vận hành `/quy-trinh` · Khiếu nại, biến chứng & bảo hành `/khieu-nai`
- Đề xuất & phê duyệt (4): Trung tâm phê duyệt `/noi-lam-viec/phe-duyet` · Đề xuất mua sắm / thanh toán / tạm ứng lương `/noi-lam-viec/de-xuat?tab=…`

### 3.4 Khách hàng (`/khach-hang`) — 13 mục
- Khách hàng (5): Danh sách `/khach-hang` · Thống kê `/khach-hang/thong-ke` · Gần đây `/khach-hang/gan-day` · Quản lý nhóm `/khach-hang/nhom` · Tư vấn `/khach-hang/tu-van`
- Thẻ & chăm sóc (8): Thẻ liệu trình `/the` · Khách dùng thẻ `/khach-hang/dung-the` · Thẻ sắp hết `/khach-hang/the-sap-het` · Việc gọi hôm nay `/khach-hang/viec-goi` · Chăm sóc khách `/khach-hang/cham-soc` · Lịch nhắc chăm sóc `/khach-hang/nhac-nho` · Nhắc tái khám `/khach-hang/tai-kham` · Gợi ý lịch hẹn sắp đến `/lich-hen/goi-y`

### 3.5 POS / Bán hàng (`/ban-hang`, bản Lễ tân `/hoa-don`) — 7 mục
- Bán hàng (7): Bán hàng tại quầy `/ban-hang` · Danh sách hoá đơn `/hoa-don` (T) · Hoá đơn trong ngày `/bao-cao?tab=hoa-don-ngay` (T) · KPI mục tiêu theo ngày `/bao-cao/kpi` · Theo dõi chỉ tiêu `/bao-cao/kpi/theo-doi` · Mục tiêu từng ngày `/bao-cao/kpi/muc-tieu-ngay` · Gọi điện, thăm hỏi và đặt lịch trong ngày `/bao-cao/goi-dien`

### 3.6 Tài chính - Kế toán (`/tai-chinh`) — 23 mục — KHÔNG ĐỔI
Xem mục 5.

### 3.7 Kho & Mua sắm (`/kho-mua-sam`) — 18 mục
- Kho & tồn kho (6): Tồn kho `/kho` · Kho hàng bán `/kho/hang-ban` (T) · Kho nội bộ `/kho/noi-bo` (T) · Sổ kho `/kho?tab=so` · Định mức vật tư `/dinh-muc` (T) · Phiếu cấp vật tư `/phieu-cap`
- Nhập & mua hàng (3): Nhà cung cấp `/kho-mua-sam/nha-cung-cap` (T) · Mua hàng `/kho-mua-sam/mua-hang` · Công nợ nhà cung cấp `/kho-mua-sam/cong-no`
- Điều chỉnh & kiểm soát (9): Cảnh báo kho `/canh-bao` · Gợi ý đặt hàng `/kho/goi-y-dat-hang` · Chuyển kho `/kho/chuyen-kho` · Kiểm kê `/kho/kiem-ke` · Chuẩn hoá vật tư `/kho/chuan-hoa` · Xử lý vật tư & xuất khẩn cấp `/kho/xu-ly` · Lô & hạn dùng `/kho?tab=han` · Cận hạn & tồn lâu `/kho?tab=can-han` · Tổng quan kho `/kho/tong-quan`

### 3.8 Nhân sự (`/nhan-su`) — 7 mục
- Ở AMIA OS (6): Thu nhập tạm tính (T) · Số liệu của tôi (T) · Đơn của tôi (T) · Chính sách hoa hồng & phí trị liệu (T) · Nhân viên phục vụ `/cai-dat/nhan-vien-phuc-vu` (T) · Tài khoản & phân quyền `/nhan-vien` (T)
- Ở MSC OS (1): Hồ sơ, chấm công, nghỉ phép, lương (link sang noibo)

### 3.9 Văn bản & Hợp đồng (`/van-ban`) — 4 mục
- Hồ sơ (4): Tất cả văn bản `/van-ban/danh-sach` · Cần xử lý `/van-ban/danh-sach?tab=can-xu-ly` · Đồng ý dùng ảnh `/van-ban/dong-y-anh` · Đối tác `/kho-mua-sam/nha-cung-cap` (T)

### 3.10 Báo cáo (`/bao-cao`) — 26 báo cáo, không có thả xuống
- Doanh số, thu tiền (6): Doanh số theo ngày · Hoá đơn trong ngày · Theo chi nhánh · Theo khách hàng · Theo thu ngân · Khách còn nợ
- Nhân viên (6): Theo nhân viên · Chi tiết từng ca · Hoa hồng thực thu · Hoa hồng giới thiệu · Đánh giá nhân viên · Tỉ lệ chốt tư vấn
- Dịch vụ, thẻ (9): Theo dịch vụ, sản phẩm · Dùng dịch vụ · Thống kê sử dụng d.vụ · Lịch sử dùng thẻ · Thẻ còn dư · Hiệu quả voucher · Đặt lịch · Thời gian dịch vụ · Chi phí dịch vụ
- Kho hàng (5): Nhập xuất kho · Nhập kho · Xuất kho bởi nhân viên · Sản phẩm đã bán · Tồn theo lô

### 3.11 Marketing (`/marketing`) — 11 mục
- Khách tiềm năng (2): Hộp Lead · Hộp thư đa kênh
- Chiến dịch & nội dung (3): Chiến dịch · Quảng cáo theo ngày · Nội dung
- Giới thiệu & theo dõi (2): Nguồn giới thiệu / cộng tác viên · Link / mã QR
- Báo cáo (4): Theo kênh · Phễu Lead → Doanh thu · Báo cáo marketing · Hội thoại theo ngày

### 3.12 Cài đặt (`/cai-dat`) — 27 mục
- Thông tin cửa hàng (8): Thông tin chung · Chi nhánh · Giờ làm việc · Ngày tháng & tiền tệ & thuế · Thiết lập in · Tài khoản ngân hàng · Bảng tin công ty · Blog
- Sản phẩm & dịch vụ (8): Danh mục dịch vụ · Danh mục sản phẩm · Loại thẻ / gói liệu trình · Voucher · Cài đặt chi phí dịch vụ `/dinh-muc` (T) · Kho hàng bán `/kho/hang-ban` (T) · Kho nội bộ `/kho/noi-bo` (T) · Rà soát danh mục
- Nhân viên (7): Nhân viên phục vụ (T) · Tài khoản đăng nhập · Tài khoản & phân quyền `/nhan-vien` (T) · Vai trò & quyền · Chính sách hoa hồng từ 11/2026 · Cấu hình hoa hồng (đến 10/2026) · Quy trình phê duyệt
- Khách hàng & đặt lịch (3): Điểm khách hàng · Web đặt lịch · Zalo OA / SMS
- Các thiết lập khác (1): Quy tắc kho & hạn dùng

## 4. Màn đang nằm 2 nơi trở lên và nơi chọn

| Màn | Đang ở | Chọn ở | Lý do |
|---|---|---|---|
| `/trang-chu` Việc của tôi | Dashboard (mẹ) + Nơi làm việc | Dashboard | Nhân viên đã vào thẳng từ Dashboard. Người quản lý thì cần thêm nút "Việc của tôi" trên Tổng quan (việc code). |
| `/thu-nhap-cua-toi`, `/so-lieu-cua-toi`, `/don-cua-toi`, `/hoa-hong/chinh-sach` | Nơi làm việc + Nhân sự | Nhân sự | Đúng nghĩa nhân sự. Thẻ cần `noibo.dung`, quyền mở Nhân sự có `noibo.dung`: không ai mất lối. |
| `/cai-dat/nhan-vien-phuc-vu` | Nhân sự + Cài đặt | Cài đặt | Thẻ ở Cài đặt mở cho `danhmuc.sua` hoặc `nhanvien.quanly`. Quyền mở Nhân sự không có `danhmuc.sua`, chọn Nhân sự sẽ có người mất lối. |
| `/nhan-vien` Tài khoản & phân quyền | Nhân sự + Cài đặt | Cài đặt | Đứng cạnh Tài khoản đăng nhập, Vai trò & quyền. Cả hai mẹ đều có `hethong.phanquyen`. |
| `/kho/hang-ban`, `/kho/noi-bo` | Kho + Cài đặt | Kho | Thẻ cần `kho.xem`. Quyền mở Cài đặt không có `kho.xem`. |
| `/dinh-muc` (2 tên: Định mức vật tư / Cài đặt chi phí dịch vụ) | Kho + Cài đặt | Cài đặt, tên "Định mức vật tư theo dịch vụ" | Là dữ liệu gốc của dịch vụ (V2 §06). Thẻ cần `danhmuc.xem`, quyền mở Cài đặt có `danhmuc.xem`. |
| `/kho-mua-sam/nha-cung-cap` (tên Đối tác ở Văn bản) | Kho + Văn bản | Kho | Đúng nghĩa mua hàng. Xem rủi ro R4 về quyền `mua.xem`. |
| `/hoa-don` Danh sách hoá đơn | POS + Tài chính | Tài chính (không đổi) | Tài chính giữ nguyên. POS vẫn vào được: bản Lễ tân của menu mẹ POS trỏ thẳng `/hoa-don`; màn bán hàng có nút Hoá đơn sẵn. |
| `/bao-cao?tab=hoa-don-ngay` | POS + Tài chính + trang Báo cáo | Tài chính (không đổi) + trang Báo cáo | Trang Báo cáo không có thả xuống, đây là chính màn đó. Thẻ cần `baocao.tien_tong` hoặc `no.thu`, quyền mở Tài chính có cả hai. Bỏ khỏi POS. |

Nghi trùng chức năng nhưng khác màn (không gộp, chờ chốt):
- Tài khoản đăng nhập `/cai-dat/tai-khoan-dang-nhap` và Tài khoản & phân quyền `/nhan-vien`.
- Việc gọi hôm nay `/khach-hang/viec-goi` và Gọi điện, thăm hỏi `/bao-cao/goi-dien`.
- Khách còn nợ (Báo cáo) và Công nợ khách hàng (Tài chính). Cả hai là màn kế toán: không đổi.

## 5. Tài chính - Kế toán: GIỮ NGUYÊN

| Thư mục · cụm | Màn | Đổi? |
|---|---|---|
| Quỹ · Nhập liệu | Sổ quỹ | không đổi |
| Quỹ · Nhập liệu | Khoản thu | không đổi |
| Quỹ · Nhập liệu | Khoản chi | không đổi |
| Quỹ · Nhập liệu | Ngân sách | không đổi |
| Quỹ · Báo cáo | Sổ theo dõi quỹ chi tiết | không đổi |
| Quỹ · Báo cáo | Báo cáo quỹ ngày | không đổi |
| Quỹ · Báo cáo | Báo cáo dòng tiền tháng | không đổi |
| Quỹ · Báo cáo | Sổ quỹ theo tài khoản | không đổi |
| Công nợ phải thu · Báo cáo | Công nợ khách hàng & phân bổ doanh thu | không đổi |
| Công nợ phải thu · Báo cáo | Công nợ tổng hợp tất cả khách | không đổi |
| Công nợ phải thu · Báo cáo | Đặt cọc tổng hợp tất cả khách | không đổi |
| Công nợ phải thu · Báo cáo | Tổng hợp đặt cọc – công nợ – dư nợ net | không đổi |
| Công nợ phải thu · Báo cáo | Chi tiết công nợ & đặt cọc từng khách | không đổi |
| Hoá đơn · Nhập liệu | Hoá đơn đầu vào | không đổi |
| Hoá đơn · Nhập liệu | Hoá đơn điện tử | không đổi |
| Hoá đơn · Báo cáo | Danh sách hoá đơn | không đổi |
| Hoá đơn · Báo cáo | Hoá đơn trong ngày | không đổi |
| Quyết toán & kế toán · Chức năng | Bảng tính hoa hồng tháng | không đổi |
| Quyết toán & kế toán · Chức năng | Quyết toán hoa hồng | không đổi |
| Quyết toán & kế toán · Chức năng | Dữ liệu SalonHero (cũ) | không đổi |
| Quyết toán & kế toán · Chức năng | Đối soát bán hàng | không đổi |
| Quyết toán & kế toán · Chức năng | Khoá kỳ kế toán | không đổi |
| Quyết toán & kế toán · Chức năng | Nhật ký sửa/xoá | không đổi |

Màn kế toán nằm ngoài cụm Tài chính, cũng không đổi tên, đường dẫn, vị trí:
- Báo cáo · Doanh số, thu tiền: cả 6 báo cáo (Doanh số theo ngày, Hoá đơn trong ngày, Theo chi nhánh, Theo khách hàng, Theo thu ngân, Khách còn nợ): không đổi.
- Kho · Công nợ nhà cung cấp: không đổi.
- Cài đặt · Tài khoản ngân hàng: không đổi (vẫn ở Thông tin cửa hàng).
- Nơi làm việc · Đề xuất & phê duyệt (cả 4 mục): không đổi.
- Hoa hồng ở Cài đặt (Chính sách từ 11/2026, Cấu hình đến 10/2026): không đổi tên, đường dẫn. Chỉ đổi tên cụm chứa nó (xem mục 7).

Lưu ý: thư mục Quỹ có 8 màn, nhưng chia sẵn 2 cụm 4 + 4. Giữ nguyên theo luật KTT.

## 6. Ánh xạ 11 menu mẹ V2 → menu mẹ hiện tại

| # | Menu mẹ V2 | Nằm ở menu mẹ hiện tại | Ghi chú |
|---|---|---|---|
| 1 | Hôm nay | Dashboard (+ Nơi làm việc · Việc hằng ngày) | |
| 2 | Khách hàng | Khách hàng · cụm Khách hàng, Thẻ liệu trình | |
| 3 | CRM & Marketing | Marketing (+ Khách hàng · Tư vấn) | |
| 4 | Lịch & Lượt đến | Lịch hẹn | Màn con mở trong trang |
| 5 | Khám & Điều trị | chưa có màn | Gần nhất: Khiếu nại, biến chứng & bảo hành (Nơi làm việc). Không tự đặt chỗ. |
| 6 | Dịch vụ & Quyền lợi | Cài đặt · Sản phẩm & dịch vụ; Khách hàng · Thẻ liệu trình; Cài đặt · Điểm khách hàng | |
| 7 | POS & Tài chính | POS / Bán hàng + Tài chính - Kế toán (không đổi) | |
| 8 | Kho & Thiết bị | Kho & Mua sắm | Phần thiết bị: chưa có màn |
| 9 | CSKH | Khách hàng · Chăm sóc & tái khám (cụm mới tách ra) | |
| 10 | Báo cáo & KPI | Báo cáo (+ cụm KPI & mục tiêu chuyển từ POS) | Báo cáo marketing vẫn ở Marketing |
| 11 | Cấu hình | Cài đặt | |

Menu mẹ hiện tại không có trong V2: Nhân sự, Văn bản & Hợp đồng. Giữ theo luật Sếp (không đổi menu mẹ).

## 7. Bảng cũ → mới (chỉ mục thay đổi)

| Menu mẹ | Tên cũ | Vị trí cũ | Vị trí / tên mới | Lý do |
|---|---|---|---|---|
| Nơi làm việc | Việc của tôi hôm nay | Công việc & chấm công | Bỏ khỏi đây, chỉ ở Dashboard | Trùng (mục 4) |
| Nơi làm việc | Công việc & chấm công (tên cụm) | — | Đổi tên cụm thành "Việc hằng ngày" | Cụm không còn màn chấm công |
| Nơi làm việc | Mô tả công việc của tôi | Công việc & chấm công | Kiến thức & quy định | Cụm Công việc 7 > 6 |
| Nơi làm việc | Quản lý mô tả công việc & checklist mẫu | Công việc & chấm công | Kiến thức & quy định | Cụm Công việc 7 > 6 |
| Nơi làm việc | Kiến thức nội bộ (tên cụm) | — | "Kiến thức & quy định" | Có thêm mô tả công việc |
| Nơi làm việc | Vinh danh đạt target | Thu nhập & hoa hồng | Việc hằng ngày | Thẻ không có quyền riêng. Chuyển sang Nhân sự sẽ hẹp người xem. |
| Nơi làm việc | Thu nhập tạm tính, Số liệu của tôi, Đơn của tôi, Chính sách hoa hồng | Thu nhập & hoa hồng | Bỏ khỏi đây, chỉ ở Nhân sự | Trùng (mục 4). Cụm Thu nhập & hoa hồng ở Nơi làm việc bỏ. |
| Nhân sự | Ở AMIA OS (tên cụm) | — | "Thu nhập & hoa hồng của tôi" | Chỉ còn 4 màn cá nhân |
| Nhân sự | Nhân viên phục vụ | Ở AMIA OS | Bỏ khỏi đây, chỉ ở Cài đặt | Trùng (mục 4) |
| Nhân sự | Tài khoản & phân quyền | Ở AMIA OS | Bỏ khỏi đây, chỉ ở Cài đặt | Trùng (mục 4) |
| Khách hàng | Thẻ & chăm sóc (8) | — | Tách 2 cụm: "Thẻ liệu trình" (3) + "Chăm sóc & tái khám" (6) | 8 > 6. Chăm sóc = CSKH của V2. |
| Khách hàng | Thẻ liệu trình, Khách dùng thẻ, Thẻ sắp hết | Thẻ & chăm sóc | Thẻ liệu trình | Tách cụm |
| Khách hàng | Việc gọi hôm nay, Chăm sóc khách, Lịch nhắc chăm sóc, Nhắc tái khám, Gợi ý lịch hẹn sắp đến | Thẻ & chăm sóc | Chăm sóc & tái khám | Tách cụm |
| POS → Khách hàng | Gọi điện, thăm hỏi và đặt lịch trong ngày | POS · Bán hàng | Khách hàng · Chăm sóc & tái khám | Việc CSKH, không phải bán hàng. Xem R3. |
| POS | Danh sách hoá đơn | POS · Bán hàng | Bỏ khỏi thả xuống POS; ở Tài chính (không đổi) | Trùng; POS vẫn vào bằng mẹ bản Lễ tân + nút trong màn bán |
| POS | Hoá đơn trong ngày | POS · Bán hàng | Bỏ khỏi POS; ở Tài chính (không đổi) | Trùng |
| POS → Báo cáo | KPI mục tiêu theo ngày, Theo dõi chỉ tiêu, Mục tiêu từng ngày | POS · Bán hàng | Báo cáo · cụm mới "KPI & mục tiêu" | V2 gộp KPI vào Báo cáo. Cần code (mục 9). |
| POS | (cụm còn 1 màn) | — | Menu mẹ trỏ thẳng màn bán, không thả xuống | Cụm 1 màn thì link thẳng |
| Báo cáo | Dịch vụ, thẻ (9) | — | Tách: "Dịch vụ" (6) + "Thẻ & voucher" (3) | 9 > 6 |
| Báo cáo | Theo dịch vụ sp, Dùng dịch vụ, Thống kê sử dụng d.vụ, Đặt lịch, Thời gian dịch vụ, Chi phí dịch vụ | Dịch vụ, thẻ | Dịch vụ | Tách cụm; đường dẫn giữ |
| Báo cáo | Lịch sử dùng thẻ, Thẻ còn dư, Hiệu quả voucher | Dịch vụ, thẻ | Thẻ & voucher | Tách cụm; đường dẫn giữ |
| Kho | Định mức vật tư `/dinh-muc` | Kho & tồn kho | Bỏ khỏi Kho; chỉ ở Cài đặt · Sản phẩm & dịch vụ | Trùng (mục 4) |
| Kho | Tổng quan kho | Điều chỉnh & kiểm soát | Kho & tồn kho (đứng đầu) | Là màn tổng; cụm Điều chỉnh 9 > 6 |
| Kho | Gợi ý đặt hàng | Điều chỉnh & kiểm soát | Nhập & mua hàng | Đúng nghĩa mua |
| Kho | Cảnh báo kho, Lô & hạn dùng, Cận hạn & tồn lâu | Điều chỉnh & kiểm soát | Cụm mới "Kiểm soát tồn" | 9 > 6 |
| Kho | Chuyển kho, Kiểm kê, Chuẩn hoá vật tư, Xử lý vật tư & xuất khẩn cấp | Điều chỉnh & kiểm soát | Đổi tên cụm thành "Điều chỉnh" | 9 > 6 |
| Văn bản | Đối tác | Hồ sơ | Bỏ; chỉ ở Kho · Nhà cung cấp | Trùng (mục 4) |
| Cài đặt | Kho hàng bán, Kho nội bộ | Sản phẩm & dịch vụ | Bỏ; chỉ ở Kho | Trùng (mục 4) |
| Cài đặt | Cài đặt chi phí dịch vụ `/dinh-muc` | Sản phẩm & dịch vụ | Giữ chỗ, đổi tên "Định mức vật tư theo dịch vụ" | Thống nhất 1 tên cho 1 màn |
| Cài đặt | Bảng tin công ty, Blog | Thông tin cửa hàng | Cụm "Khách hàng, đặt lịch & website" | Thông tin cửa hàng 8 > 6 |
| Cài đặt | Khách hàng & đặt lịch (tên cụm) | — | "Khách hàng, đặt lịch & website" | Có thêm bảng tin, blog |
| Cài đặt | Nhân viên (7) | — | Tách: "Tài khoản & quyền" (4) + "Nhân viên & hoa hồng" (3) | 7 > 6 |
| Cài đặt | Tài khoản đăng nhập, Tài khoản & phân quyền, Vai trò & quyền, Quy trình phê duyệt | Nhân viên | Tài khoản & quyền | Tách cụm |
| Cài đặt | Nhân viên phục vụ, Chính sách hoa hồng từ 11/2026, Cấu hình hoa hồng (đến 10/2026) | Nhân viên | Nhân viên & hoa hồng | Tách cụm; tên, đường dẫn hoa hồng không đổi |

Không đổi (gom gọn):
- Dashboard, Lịch hẹn: không đổi.
- Tài chính - Kế toán: không đổi cả 23 màn (mục 5).
- Marketing: không đổi cả 4 cụm, 11 màn.
- Văn bản: Tất cả văn bản, Cần xử lý, Đồng ý dùng ảnh: không đổi.
- Khách hàng · cụm Khách hàng (5 màn): không đổi.
- Nơi làm việc · Đề xuất & phê duyệt (4): không đổi.
- Kho · Tồn kho, Kho hàng bán, Kho nội bộ, Sổ kho, Phiếu cấp vật tư, Nhà cung cấp, Mua hàng, Công nợ NCC: không đổi chỗ.
- Báo cáo · Doanh số, thu tiền (6), Nhân viên (6), Kho hàng (5): không đổi.
- Cài đặt · Thông tin chung, Chi nhánh, Giờ làm việc, Ngày tháng & tiền tệ & thuế, Thiết lập in, Tài khoản ngân hàng; Danh mục dịch vụ, sản phẩm, gói thẻ, Voucher, Rà soát danh mục; Điểm khách hàng, Web đặt lịch, Zalo OA / SMS; Quy tắc kho & hạn dùng: không đổi chỗ.

## 8. Đếm trước / sau

Đếm theo cụm. Dấu ✗ = vượt 6.

| Menu mẹ | Cụm trước (số màn) | Cụm sau (số màn) | Tổng trước → sau |
|---|---|---|---|
| Dashboard | — | — | 0 → 0 |
| Lịch hẹn | — | — | 0 → 0 |
| Nơi làm việc | Công việc & chấm công 7 ✗ · Thu nhập & hoa hồng 5 · Kiến thức nội bộ 3 · Đề xuất & phê duyệt 4 | Việc hằng ngày 5 · Kiến thức & quy định 5 · Đề xuất & phê duyệt 4 | 19 → 14 |
| Khách hàng | Khách hàng 5 · Thẻ & chăm sóc 8 ✗ | Khách hàng 5 · Thẻ liệu trình 3 · Chăm sóc & tái khám 6 | 13 → 14 |
| POS / Bán hàng | Bán hàng 7 ✗ | Bán hàng 1 (link thẳng) | 7 → 1 |
| Tài chính - Kế toán | Quỹ·Nhập liệu 4 · Quỹ·Báo cáo 4 · Công nợ·Báo cáo 5 · Hoá đơn·Nhập liệu 2 · Hoá đơn·Báo cáo 2 · Quyết toán·Chức năng 6 | không đổi | 23 → 23 |
| Kho & Mua sắm | Kho & tồn kho 6 · Nhập & mua hàng 3 · Điều chỉnh & kiểm soát 9 ✗ | Kho & tồn kho 6 · Nhập & mua hàng 4 · Kiểm soát tồn 3 · Điều chỉnh 4 | 18 → 17 |
| Nhân sự | Ở AMIA OS 6 · Ở MSC OS 1 | Thu nhập & hoa hồng của tôi 4 · Ở MSC OS 1 | 7 → 5 |
| Văn bản & Hợp đồng | Hồ sơ 4 | Hồ sơ 3 | 4 → 3 |
| Báo cáo | Doanh số, thu tiền 6 · Nhân viên 6 · Dịch vụ, thẻ 9 ✗ · Kho hàng 5 | Doanh số, thu tiền 6 · Nhân viên 6 · Dịch vụ 6 · Thẻ & voucher 3 · Kho hàng 5 · KPI & mục tiêu 3 | 26 → 29 |
| Marketing | 2 · 3 · 2 · 4 | không đổi | 11 → 11 |
| Cài đặt | Thông tin cửa hàng 8 ✗ · Sản phẩm & dịch vụ 8 ✗ · Nhân viên 7 ✗ · Khách hàng & đặt lịch 3 · Các thiết lập khác 1 | Thông tin cửa hàng 6 · Sản phẩm & dịch vụ 6 · Tài khoản & quyền 4 · Nhân viên & hoa hồng 3 · Khách hàng, đặt lịch & website 5 · Các thiết lập khác 1 | 27 → 25 |

Tóm tắt:
- 12 menu mẹ, trước 32 cụm, sau 36 cụm.
- Cụm vượt 6 trước: 8 (Nơi làm việc · Công việc; Khách hàng · Thẻ & chăm sóc; POS · Bán hàng; Kho · Điều chỉnh & kiểm soát; Báo cáo · Dịch vụ, thẻ; Cài đặt · Thông tin cửa hàng, Sản phẩm & dịch vụ, Nhân viên).
- Cụm vượt 6 sau: 0. (Thư mục Quỹ của Tài chính có 8 màn nhưng chia sẵn 2 cụm 4 + 4, giữ theo luật KTT.)
- Tổng lối vào menu (kể cả trang Báo cáo): 155 → 142. Bỏ 13 lối trùng. Không màn nào mất chỗ.

## 9. Rủi ro và việc code sau này (chưa làm)

Rủi ro:
- R1. Bỏ `/trang-chu` khỏi Nơi làm việc: người quản lý (Dashboard = Tổng quan) mất lối vào "Việc của tôi" trên menu. Cần nút trên Tổng quan trước khi bỏ.
- R2. KPI sang Báo cáo: thẻ KPI cần `baocao.xem_ds_tong`, quyền mở Báo cáo là `baocao.xem`. Theo chú thích `quyen.ts`, quyền phái sinh này đã gồm `baocao.xem`, nên không ai mất lối. Phải kiểm lại bằng test.
- R3. Gọi điện, thăm hỏi sang Khách hàng: thẻ không có quyền riêng. Quyền mở POS là `ban.tao`, Khách hàng là `khach.xem`. Ai có `ban.tao` mà không có `khach.xem` sẽ mất lối. Rà các vai trước khi chuyển.
- R4. Nhà cung cấp chỉ ở Kho: thẻ cần `mua.xem`, nhưng quyền mở Kho là `kho.xem` / `phieu.xem`. Ai có `mua.xem` + `vb.xem` mà không có quyền kho sẽ mất lối. Cách gỡ: thêm `mua.xem` vào quyền mở Kho.
- R5. `mucDangChon` lấy mục đầu tiên khi trang nằm ở nhiều mẹ. Bỏ trùng làm đổi mục sáng (vd `/hoa-don` sẽ sáng Tài chính hoặc POS bản Lễ tân). Kiểm bằng mắt.
- R6. POS còn 1 màn: thả xuống biến mất. Thu ngân quen bấm Hoá đơn từ thả xuống, phải dùng nút trong màn bán. Báo trước cho quầy.
- R7. Tìm kiếm chung, trang Hướng dẫn, công cụ chat đọc `MODULE`: tên "Định mức vật tư theo dịch vụ" đổi thì từ khoá tìm cũ có thể hụt. Giữ từ khoá cũ trong `goiY` nếu có.
- R8. Tài chính và màn kế toán: không được đụng khi làm. Test chống mất màn phải có danh sách màn Tài chính cố định.

Tệp phải sửa khi làm code:
- `src/lib/module.ts`: chia lại cụm, bỏ thẻ trùng, đổi tên cụm, đổi tên `/dinh-muc`.
- `src/lib/nav.tsx`: `MENU` (quyền mở Kho thêm `mua.xem` nếu chọn), `THU_TU_NGANG`, `mucDangChon`.
- `src/lib/bao-cao-muc.ts`: `NHOM_BAO_CAO` + kiểu `MaNhomBaoCao` (tách Dịch vụ / Thẻ & voucher, thêm KPI & mục tiêu); đổi `nhom` của 3 báo cáo thẻ.
- `src/app/(app)/bao-cao/page.tsx`: thẻ link KPI (KPI là trang riêng, không phải tab).
- `src/app/(app)/tong-quan/page.tsx`: nút "Việc của tôi" (R1).
- `src/components/layout/TrangModule.tsx`, `ThanhNgang.tsx`, `ThanhTabDuoi.tsx` (`UU_TIEN` có `/the`), `DauTrang.tsx`: kiểm hiển thị cụm mới, POS không thả xuống.
- `src/app/(app)/tim-kiem/actions.ts`, `src/app/(app)/huong-dan/page.tsx`, `src/lib/chat-cong-cu.ts`, `src/lib/auth.ts`: kiểm chỗ đọc `MODULE` / `MENU`.
- Test: `tests/db/menu.test.ts`, `tests/quyen-bao-cao-tong.test.ts`, `tests/viec-goi.test.ts`. Thêm test: mỗi cụm ≤ 6; mỗi đường dẫn 1 chỗ (trừ mẹ Dashboard / POS); mọi màn cũ vẫn có lối với từng vai.

Cần Sếp chốt trước khi code:
- Đồng ý bỏ thả xuống POS (R6)?
- Thêm `mua.xem` vào quyền mở Kho (R4)?
- 2 cặp nghi trùng chức năng ở mục 4: gộp hay để.

## Bổ sung khi rà (25/12)
- `tests/db/menu.test.ts` đang yêu cầu Lễ tân bấm POS ra màn Hoá đơn. Bỏ Hoá đơn khỏi POS thì phải chọn đích mới cho Lễ tân (vd Tài chính › Hoá đơn) và sửa test cùng lúc, kẻo Lễ tân mất lối.

## Đã làm 25/12 (M2, M3, M4)

- M2 (R4): thêm `mua.xem` vào quyền mở mẹ Kho & Mua sắm (cả `MENU` lẫn trang khối trong `MODULE`). Người chỉ có `mua.xem` vào được Nhà cung cấp, Mua hàng, Công nợ NCC.
- M3 · cặp tài khoản: ĐÃ GỘP. Menu Cài đặt còn một lối "Tài khoản & phân quyền" `/nhan-vien`. "Tài khoản đăng nhập" là tab trong màn đó; đường dẫn `/cai-dat/tai-khoan-dang-nhap` vẫn mở (giữ trang vì có lọc, tìm, phân trang). Hai trang cùng quyền `hethong.phanquyen`.
- M3 · cặp gọi điện: KHÔNG GỘP. Không trùng chức năng: "Việc gọi hôm nay" là danh sách cần gọi, có nút ghi kết quả (quyền `khach.xem`); "Gọi điện, thăm hỏi và đặt lịch trong ngày" là báo cáo số làm được của từng nhân sự (mọi người nội bộ). Gộp lối vào sẽ làm người có quyền bán mà không có `khach.xem` mất lối tới báo cáo (R3). Giữ nguyên cả hai.
- M4 (R1): bỏ "Việc của tôi hôm nay" khỏi Nơi làm việc; thêm nút "Việc của tôi" trên Tổng quan. Nhân viên vẫn vào qua Dashboard.
- Chưa làm: M1 (bỏ thả xuống POS), chia lại cụm ở mục 7.
- Test: `tests/menu-loi-vao.test.ts` so với bản chụp lối vào trước khi sửa (`tests/fixtures/menu-truoc-m234.json`), theo từng vai và vài bộ quyền riêng.

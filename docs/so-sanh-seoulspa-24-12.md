# So sánh menu Seoul Spa (app.seoulspa.vn) với AMIA OS — 24/12/2026

Nguồn: 6 ảnh menu chị Lâm gửi 17:04 24/12 (chỉ xem ảnh menu, không vào dùng thử phần mềm của họ). AMIA OS đối chiếu tại main f38fdb22.
Chưa code, chưa deploy. Độ khó: S = dưới 1 ngày, M = 1–3 ngày, L = trên 3 ngày.

## 1. Bảy mục ưu tiên

| Tính năng Seoul Spa | AMIA đã có chưa (màn) | Thiếu gì | Ích lợi thật cho AMIA | Khó | Đề xuất |
|---|---|---|---|---|---|
| **Cảnh báo đỏ: liệu trình quá 3 tiếng chưa cập nhật hoàn thành** + danh sách phiếu thu cần mở cập nhật | Có một nửa: chuông `buoidl` (khách đã bắt đầu làm quá 2 giờ chưa bấm "Đã làm xong") ở `/the/cho-lam?tab=toi`; cảnh báo phiếu vật tư theo buổi còn mở ở `/phieu-cap?tab=chot` | Chuông chỉ báo cho **chính chuyên viên** trong buổi; quản lý chi nhánh / thu ngân không thấy danh sách cả chi nhánh. Không có dải đỏ đầu trang, không bấm thẳng vào buổi/hoá đơn để chốt | Buổi treo = thẻ chưa trừ buổi, kho chưa trừ vật tư, hoa hồng KTV lệch. Quản lý nhìn một chỗ là dọn được trong ngày | S | **LÀM** (ưu tiên 1): dải đỏ cho quản lý + thu ngân, liệt kê buổi `dang_lam` quá 2–3 giờ của cả chi nhánh, bấm vào chốt luôn |
| **Lịch hẹn chia theo phòng** (thẩm mỹ / da / chăm sóc nang / dinh dưỡng), đầu trang Tổng số / Khách mới | Có: `/lich-hen` (lịch ngày) + `/lich-hen/so-do-cho` (mỗi giường/phòng một ô: ai đang nằm, ai chờ, lịch sắp tới). Danh mục chỗ đã có cột `khu` + sức chứa (0198) | Sơ đồ chỗ chưa gom theo khu/phòng chuyên môn, chưa có số Tổng / Khách mới theo từng phòng; chỗ chưa gắn với nhóm dịch vụ | Lễ tân biết phòng nào kín, xếp khách nhanh; quản lý thấy tải từng bộ phận | S–M | **LÀM** gọn: nhóm sơ đồ chỗ theo `khu`, thêm đếm Tổng / Khách mới mỗi khu. Không làm màn mới |
| **Xác nhận soi da** | Có gần tương đương: lịch có trạng thái Chưa xác nhận → Đã xác nhận; phiếu tư vấn / phân tích da ở `/khach-hang/tu-van`; gửi chuyên viên ở `/the/cho-lam` | Chưa có bước riêng "đã soi da, ra kết quả, chờ tư vấn" để đếm khách soi da trong ngày | Soi da là cửa vào của khách mới; đếm được thì đo được tỉ lệ soi → chốt | S | **CÂN NHẮC**: chỉ thêm bộ lọc / số đếm "lịch soi da hôm nay đã soi chưa" trên màn lịch, không thêm trạng thái mới |
| **Báo cáo khách ra về** | Chưa có màn riêng. Dữ liệu có sẵn: lịch `hoan_thanh`, buổi `xong_luc`, hoá đơn trong ngày | Không có danh sách "khách đã về hôm nay: làm gì, ai làm, trả bao nhiêu, còn nợ, hẹn lần sau chưa" | Cuối ngày soát khách về mà chưa thu tiền / chưa hẹn tái khám / chưa ghi chú: chặn rơi doanh số và rơi khách | S–M | **LÀM**: 1 tab "Khách đã về" trong `/lich-hen` (không thêm mục menu) |
| **BC ghi chú KTV** | Có dữ liệu: mỗi buổi đã ghi `ghi_chu`, ngày + nội dung lần tới (ở `KhachChoLam`); xem từng khách ở hồ sơ | Chưa có báo cáo gom ghi chú của KTV theo ngày / KTV / khách | Bác sĩ, quản lý đọc nhanh tình trạng da, phản ứng; nhắc hẹn tiếp theo; soát KTV có ghi chú đủ không | S | **LÀM**: bảng lọc ngày/KTV/chi nhánh, kèm cột "buổi thiếu ghi chú" |
| **Danh sách phản hồi lương** | AMIA chỉ có dòng chữ ở `/nhan-su/luong/phieu`: "Có thắc mắc, báo bộ phận nhân sự trong 1 ngày" | Không có nút phản hồi, không có hàng chờ cho nhân sự xử lý | Có ích, nhưng lương / HR đã chốt chuyển sang **noibo** (chị Tuyến quyết) | M | **KHÔNG làm trên AMIA**; nếu cần thì giao Điều phối noibo, chị Tuyến duyệt |
| **Cài đặt target (xét tiêu chí)** | Có, sâu hơn họ: `/bao-cao/kpi/giao-chi-tieu` (cây giao chỉ tiêu, xác nhận), `/bao-cao/kpi/muc-tieu-ngay`, `/bao-cao/kpi/5-ways`, `/bao-cao/kpi/theo-doi`, `/hoa-hong/chinh-sach` (xét mức theo tiêu chí) | Không thấy thiếu gì so với ảnh menu | — | — | **KHÔNG** |

## 2. Các mục còn lại trong menu của họ

| Tính năng Seoul Spa | AMIA đã có chưa (màn) | Thiếu gì | Ích lợi | Khó | Đề xuất |
|---|---|---|---|---|---|
| Khách hàng · Danh sách | `/khach-hang` | — | — | — | Không |
| Công nợ | `/tai-chinh/cong-no-khach` (+ chi tiết, tổng hợp, phân bổ), thu nợ trên hồ sơ khách | — | — | — | Không (màn kế toán chị Dung đã duyệt, giữ nguyên) |
| Khách cũ - mới | `/khach-hang/thong-ke`, `/khach-hang/gan-day`; Đợt 2 CRM tách lead mới / cơ hội khách cũ | Có thể thiếu một bảng tỉ lệ cũ/mới theo tháng | Thấp | S | Không, trừ khi chị cần số riêng |
| Khiếu nại | `/khieu-nai` (khiếu nại & biến chứng, có quy trình duyệt) | — | — | — | Không |
| BC hàng nợ khách (hàng đã mua chưa lấy) | Chưa thấy màn riêng | Không theo dõi sản phẩm khách đã trả tiền nhưng gửi lại | Chỉ có ích nếu AMIA có bán lẻ gửi hàng | S | **Hỏi chị**: AMIA có gửi hàng cho khách không |
| Báo cáo ngày sinh | `/khach-hang/cham-soc` (hàng đợi Sinh nhật), `/tong-quan` | — | — | — | Không |
| Sản phẩm · Danh sách | `/danh-muc`, `/dinh-muc` | — | — | — | Không |
| Kho chi nhánh · BC kho | `/kho`, `/kho/tong-quan`, `/kho/chuyen-kho`, `/kho/hang-ban`, `/kho/noi-bo` | — | — | — | Không |
| Chốt tồn kho | `/kho/kiem-ke` (kiểm kê ngày 01), `/tai-chinh/khoa-ky` | — | — | — | Không |
| BC trả hàng | `/kho/xu-ly` (huỷ, hao hụt, trả); trả nhà cung cấp ở `/kho-mua-sam` | Chưa có báo cáo khách trả hàng bán lẻ | Thấp | S | Không |
| Chương trình khuyến mại | `/cai-dat/voucher`, giảm giá trên hoá đơn | Chưa có "chương trình" (thời gian, điều kiện, tự áp) | Trung bình | M | Để sau |
| Chăm sóc khách hàng | `/khach-hang/cham-soc`, `/khach-hang/viec-goi`, `/khach-hang/tai-kham`, `/khach-hang/the-sap-het`, `/khach-hang/ngu-dong` | — (AMIA sâu hơn) | — | — | Không |
| Lịch hẹn trong ngày · Đặt lịch | `/lich-hen`, `/lich-hen/goi-y`, `/lich-hen/lich-su` | — | — | — | Không |
| Đặt lịch online | `/dat-lich` (trang công khai), `/cai-dat/web-dat-lich`, chuông `lichonl` | — | — | — | Không |
| Bán sản phẩm online | Chưa có | Shop online | Thấp với phòng khám | L | Không |
| Doanh số | `/bao-cao`, `/tong-quan`, `/so-lieu-cua-toi` | — | — | — | Không |
| Sổ quỹ (chi nhánh · thu · chi · lịch sử) | `/tai-chinh/so-quy`, `/tai-chinh/so-quy-chi-tiet`, `/tai-chinh/so-quy-tai-khoan`, `/tai-chinh/bao-cao-quy`; thanh_toan chỉ thêm dòng nên lịch sử sửa có sẵn (đảo + ghi lại) | — | — | — | Không (màn kế toán đã duyệt, giữ nguyên) |
| Quản lý đơn từ · Phiếu yêu cầu | `/noi-lam-viec/de-xuat`, `/noi-lam-viec/phe-duyet`, `/nhan-su/ngay-nghi` | — | — | — | Không |
| Yêu cầu tạo gói | Chưa có luồng riêng (gói tạo trực tiếp ở danh mục) | Nhân viên đề xuất gói mới → duyệt | Thấp; dùng Đề xuất là đủ | S | Không |
| Lịch làm việc | `/nhan-su/lich`, `/nhan-su/ca-kip`, `/nhan-su/cham-cong` | — | — | — | Không |
| Công văn - văn bản | `/van-ban`, `/van-ban/danh-sach` | — | — | — | Không |
| Xếp tour · Tour dịch vụ (xoay vòng KTV nhận khách) | Chưa có | Hàng xoay vòng KTV nhận khách, đếm lượt / tour | Chỉ có ích nếu hoa hồng tính theo tour. AMIA tính theo buổi + gói | M | **Hỏi chị**: có chia khách cho KTV theo lượt không |
| Chuyển khoản ngân hàng | Có trong thanh toán `/ban-hang`, `/ban-hang/chot-ca`, đối soát `/tai-chinh/doi-soat` | — | — | — | Không |
| Giám sát | Không rõ họ làm gì (có thể camera / nhật ký thao tác). AMIA có `/lich-hen/lich-su-sua` | — | Chưa rõ | — | Bỏ qua tới khi biết họ làm gì |
| Tài sản | `/nhan-su/tai-san`; TSCĐ / luân chuyển trên noibo | — | — | — | Không |

## 3. Kết luận

- AMIA OS đã có hoặc vượt khoảng 80% menu của họ (CRM, KPI, kho, sổ quỹ, khiếu nại sâu hơn).
- **Nên làm 5 việc nhỏ**, tổng khoảng 3–5 ngày, không thêm mục menu mẹ:
  1. Dải đỏ "buổi đang làm quá giờ chưa xong" cho quản lý + thu ngân (S)
  2. Tab "Khách đã về" trong Lịch hẹn (S–M)
  3. Báo cáo ghi chú KTV + buổi thiếu ghi chú (S)
  4. Sơ đồ chỗ gom theo khu/phòng, kèm số Tổng / Khách mới (S–M)
  5. Số đếm soi da hôm nay đã soi / chưa soi trên lịch (S)
- **Không làm trên AMIA**: phản hồi lương (để noibo), bán online, cài target (đã có).
- Giữ luật: không đổi màn kế toán chị Dung đã duyệt; thanh_toan chỉ thêm dòng; menu gọn mẹ→con (các việc trên đều là tab/dải trong màn sẵn có).

## 4. Câu hỏi cho chị Lâm

1. Ngưỡng cảnh báo buổi quá giờ: 2 giờ (như chuông hiện tại) hay 3 giờ như họ?
2. AMIA có bán sản phẩm cho khách gửi lại (cần báo cáo hàng nợ khách) không?
3. Có chia khách cho KTV theo lượt / tour không?
4. Phòng chuyên môn của AMIA gồm những khu nào (để gắn `khu` cho từng giường)?
5. Duyệt làm 5 việc ở mục 3 không, làm theo thứ tự trên?

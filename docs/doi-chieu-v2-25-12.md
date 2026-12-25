# Đối chiếu "AMIA OS 2027 — Quy hoạch nghiệp vụ V2" với AMIA OS hiện tại (25/12/2026)

**Phạm vi:** bản này CHỈ đối chiếu. Không có code, migration hay merge nào đi kèm.
- Mã nguồn: `main` ff8614d77 (có migration đến 0436), cùng tài liệu `docs/logic-crm-marketing-25-12.md` trên nhánh `docs-logic-crm-mkt-25-12`.
- DB thật: đọc trưa 25/12, chỉ đọc. DB đã có các đối tượng do 0434–0436 tạo ra: `nhat_ky_sua` có `ip`/`ly_do`, và có hàm quét nội bộ. Bảng `schema_migrations` không phản ánh thứ tự chạy, nên không dùng nó để biết DB đang ở bản nào.
- Repo đang để công khai, nên tài liệu không ghi tên khách, SĐT hay số tiền thật.

**Nhãn:**
- **CÓ**: đã chạy đúng ý V2.
- **MỘT PHẦN**: có nền, còn thiếu.
- **CHƯA**: chưa có gì.
- **MÂU THUẪN**: V2 ngược với ràng buộc đang chạy, hoặc ngược với luật đã chốt.

---

## 0. Kết luận nhanh

1. V2 khớp hướng "chỉnh trên nền, không đập đi". Phần lớn bảng V2 cần đã có: lead, lịch, hoá đơn, thẻ, sổ thẻ, buổi, kho, phiếu cấp, ảnh, đồng thuận ảnh, biến chứng, đánh giá sau điều trị, nhật ký sửa.
2. Có 5 chỗ **MÂU THUẪN** phải chốt trước khi code (xem mục 2):
   - SĐT khách đang là khoá duy nhất.
   - Mỗi SĐT chỉ được một lead mở.
   - V2 đề xuất 11 menu mẹ.
   - Quản lý được xem lãi gộp.
   - Gợi ý chống trừ buổi trùng bằng khoá duy nhất.
3. Thiếu lớn nhất nằm ở phía chuyên môn. Chưa có thực thể **Lượt đến (visit)**, **Đợt điều trị (episode)**, **chỉ định**. Đơn vị mới chỉ có "buổi/lần", chưa có line/shot. Sổ thẻ đếm buổi bằng số nguyên.
4. Thứ tự đề xuất:
   - P0-A chia lead: chủ yếu là cấu hình.
   - P0-B từ điển tiền: 0440/0441.
   - P0-C danh tính khách: rủi ro dữ liệu cao nhất, cần gate riêng.
   - Sau đó lần lượt P1-A → P1-C → P1-B, rồi P2, P3.

---

## 1. Đối chiếu từng mục V2

### §01 Chốt kiến trúc

| Quyết định V2 | Thực tế AMIA | Nhãn |
|---|---|---|
| Một hồ sơ khách, khoá là ID, SĐT chỉ là liên hệ | `khach_hang.id` là khoá. Nhưng có `khach_hang_dien_thoai_uq` (UNIQUE `dien_thoai`), mọi hồ sơ đều có SĐT, và khoảng 50 tệp mã dùng `dien_thoai` để tìm hoặc ghép khách | **MÂU THUẪN** |
| Một cơ hội theo nhu cầu mua | Bảng `lead` có `loai_co_hoi` (lead_moi / khach_cu), `nhu_cau`, `dich_vu_quan_tam`, `khach_id`. Nhưng index `lead_sdt_mot_lead_mo` chỉ cho mỗi SĐT một lead mở | **MỘT PHẦN / MÂU THUẪN** |
| Một lần đến, nhiều hạng mục | Chưa có bảng visit. Lần đến đang suy từ `lich_hen.checkin_luc`, `lich_hen_khach` (nhiều khách và dịch vụ trên một lịch), `luot_buoc`, `phieu_cap` | **MỘT PHẦN** |
| Một đợt điều trị | Chưa có. Thẻ (`the_khach`) đang đóng vai "liệu trình" | **CHƯA** |
| Một buổi thực hiện đủ thông tin | `buoi_thuc_hien` đã có người làm, bác sĩ, `tham_so`, `doanh_thu_buoi`, trạng thái. `phieu_cap` có số đếm máy trước/sau, người nhận, giờ xong, `chua_tru_kho`. Còn thiếu số lượng theo đơn vị, giờ bắt đầu/kết thúc thật của buổi, ký xác nhận | **MỘT PHẦN** |
| Một nguồn số liệu tiền | `hoa_don`, `hoa_don_dong`, `thanh_toan` (chỉ thêm dòng), `the_so_cai` (chỉ thêm dòng), `kho_so_cai`. Báo cáo đọc từ các hàm `bc_*` | **CÓ** |
| Một người chịu trách nhiệm, có SLA | Lead có `owner_id`, chuông và SLA (0430). `lead_tac_vu`, `cong_viec` có hạn. Chăm sóc (`cham_soc_cuoc_goi`, `khach_nhac`) chưa có SLA hay chuyển cấp | **MỘT PHẦN** |

### §02 Benchmark
Chỉ là tham khảo, không có gì phải đối chiếu. Năm khoảng trống V2 nêu khớp với mục 2–4 dưới đây.

### §03 Bản đồ hệ thống

| Đối tượng V2 | Bảng hiện có | Nhãn |
|---|---|---|
| Khách hàng | `khach_hang`, `khach_suc_khoe`, `khach_nguoi_than`, `khach_ghi_chu` | CÓ (vướng SĐT unique) |
| Điểm chạm | `lead_lien_he` (kênh, kết quả), `lead_hoat_dong`, `hop_thu_hoi_thoai`/`hop_thu_tin`, cùng UTM, `ad_id`, `ma_ngoai` trên `lead` | MỘT PHẦN: điểm chạm gắn vào lead, chưa thành thực thể riêng gắn được vào liên hệ tạm |
| Cơ hội | `lead` cùng `lead_giai_doan`, `lead_ly_do_thua` | MỘT PHẦN |
| Lịch hẹn | `lich_hen`, `lich_hen_dich_vu`, `lich_hen_khach`, `lich_hen_lich_su` | CÓ |
| Lượt đến | Không có bảng riêng | CHƯA |
| Đợt điều trị | Không có | CHƯA |
| Quyền lợi | `the_khach`, `the_so_cai`, `the_so_du`, `the_bao_luu`, `phieu_coc` | CÓ (chỉ theo buổi) |
| Buổi thực hiện | `buoi_thuc_hien`, `phieu_cap`, `buoi_nhan_vien` | CÓ / MỘT PHẦN |
| Giao dịch và sổ cái | Như §01 | CÓ |
| Việc chăm sóc | `cham_soc_cuoc_goi`, `khach_nhac`, `tai_kham_xu_ly`, `danh_thuc_*`, `lead_tac_vu`, `cong_viec` | MỘT PHẦN: rải 6 bảng, chưa có một hàng đợi chung |

Hoá đơn và lịch đã ghi `lead_id` và `chien_dich_id` (0381). Vì vậy doanh số đang gắn ở mức **cả hoá đơn**, chưa gắn tới **từng dòng bán** như V2 §11 yêu cầu.

### §04 CRM

| Yêu cầu | Thực tế | Nhãn |
|---|---|---|
| 4.1 Tách chiều: vòng đời / loại cơ hội / nguồn / kênh / điểm chạm / chủ / nhu cầu | Có `loai_co_hoi` (2 giá trị, V2 cần 4). `nguon_lead` (có `nhom`, `loai`) lẫn nguồn với kênh. Đang có 2 danh sách nguồn song song (logic A.1). UTM và `the_nguon` có. Vòng đời chưa có | MỘT PHẦN |
| 4.2 Hội thoại chưa xác định thì lưu liên hệ tạm | Hộp thư lưu hội thoại, nhưng lead chỉ sinh khi tạo tay hoặc qua form | MỘT PHẦN |
| 4.2 Cùng nhu cầu thì nối vào cơ hội mở | Đang chặn trùng theo SĐT, không theo nhu cầu | MỘT PHẦN |
| 4.2 Cùng khách, nhu cầu độc lập thì tạo cơ hội riêng | Bị `lead_sdt_mot_lead_mo` chặn | **MÂU THUẪN** |
| 4.2 Hai người chung SĐT | Bị `khach_hang_dien_thoai_uq` chặn | **MÂU THUẪN** |
| 4.2 First-touch bất biến | Có cột `khach_hang.lead_dau_id`, `chien_dich_dau_id`, `nguon_lead_id`. Nhưng gần như toàn bộ hồ sơ cũ để trống (mới vài hồ sơ có lead đầu). Chưa có chốt chặn sửa đè | MỘT PHẦN |
| 4.2 Không rõ nguồn thì ghi "Không xác định" | Chưa có giá trị chuẩn | CHƯA |
| 4.3 Phân theo chi nhánh và ca, không ai trực thì vào hàng đợi chung | Trigger `trg_lead_truoc_ghi` (0430): không ai trực thì vào "Chờ tiếp nhận". Hiện chưa ai trực, `phu_trach_lead_id` của các chi nhánh đều trống | CÓ (mã) / CHƯA (cấu hình) |
| 4.3 SLA 15 phút và chuyển cấp | Có chuông và SLA (0430). Bước chuyển cấp cho quản lý cần kiểm lại khi có người trực | MỘT PHẦN |

### §05 Hành trình và trạng thái

| Bước / trạng thái | Thực tế | Nhãn |
|---|---|---|
| Tiếp nhận, xác nhận lịch | Có. Huỷ hoặc không đến có `ly_do_huy`, nhưng chưa tự sinh việc hẹn lại | MỘT PHẦN |
| Check-in, walk-in | `checkin_luc`, `khach_moi`, quầy bán hàng. Walk-in không lịch thì đi thẳng hoá đơn | MỘT PHẦN |
| Thăm khám (bác sĩ) | Chỉ có `phieu_tu_van` (tư vấn), `khach_suc_khoe`, `dich_vu.chong_chi_dinh_thai`/`xam_lan`. Chưa có phiếu khám hay chỉ định | **CHƯA** |
| Báo giá, chốt | `phieu_tu_van` có `bao_gia`, `ly_do_khong_chot`, `ket_qua`, nhưng chưa có phiên bản báo giá | MỘT PHẦN |
| Thực hiện | `phieu_cap` có cấp, nhận, làm xong, đối chiếu. `buoi_thuc_hien`, định mức, trừ kho bù | CÓ / MỘT PHẦN |
| Chăm sóc, tái khám | `tai_kham_xu_ly`, `dich_vu.tai_kham_sau_ngay`, `danh_gia_sau_dieu_tri`, `bien_chung` | MỘT PHẦN |
| Trạng thái cơ hội | Lead có giai đoạn và `ket_qua` open/won/lost. "Thắng" **do người chuyển giai đoạn**, không tự suy từ hoá đơn. Cọc không làm lead thắng, đúng ý V2 | MỘT PHẦN |
| Trạng thái lịch | Có đủ: chờ xác nhận, đã xác nhận, chờ phục vụ, đang phục vụ, hoàn thành, huỷ | CÓ |
| Trạng thái điều trị | Chưa có | CHƯA |
| Trạng thái quyền lợi | Thẻ có trạng thái, bảo lưu, hạn | CÓ |
| Trạng thái tài chính | `da_thu`, `con_no` tính từ `thanh_toan` | CÓ |

### §06 Master dịch vụ

| Yêu cầu | Thực tế | Nhãn |
|---|---|---|
| Cây nhu cầu → nhóm → kỹ thuật → SKU → thành phần | `dich_vu_nhom` 1 tầng, `dich_vu` lẫn kỹ thuật với SKU, `goi_the` cùng `goi_the_dich_vu` (có `la_tang`). Chưa có tầng "nhu cầu" | MỘT PHẦN |
| Mã bất biến, phiên bản, ngày hiệu lực | Có `ma`. Chỉ `cam_ket_phien_ban` có phiên bản. Giá, tên, đơn vị chưa có lịch sử | MỘT PHẦN |
| Snapshot tại thời điểm bán | `hoa_don_dong` lưu `ten`, `don_gia`, `giam_gia`, `gia_von_luc_ban` | CÓ |
| Snapshot tại thời điểm làm | `buoi_thuc_hien.doanh_thu_buoi`, `the_khach.gia_tri_buoi` | CÓ (giá trị) / CHƯA (phiên bản định mức) |
| Đơn vị line/shot/ml/vùng | `dich_vu.don_vi_tinh` chỉ có "buổi" và "lần". `the_so_cai.so_buoi` là số nguyên | **CHƯA** |
| Giới hạn giảm | `gia_toi_thieu`, `cho_sua_gia`, quy tắc duyệt | CÓ |
| Định mức, chi phí | `dinh_muc` (có định mức theo chỉ định), giá vốn (chỉ Chủ và KTT xem) | CÓ |
| Tài nguyên máy/phòng | `thiet_bi`, `dich_vu_thiet_bi`, `lich_hen.phong`, sơ đồ chỗ. Chưa chặn trùng máy, chưa ghi downtime | MỘT PHẦN |

### §07 Hồ sơ điều trị

| Hồ sơ | Thực tế | Nhãn |
|---|---|---|
| Tiếp nhận và đồng ý dữ liệu | `khach_suc_khoe` (khai), `phieu_cam_ket`, `van_ban` | MỘT PHẦN |
| Lần khám | Không có | CHƯA |
| Đợt điều trị | Không có | CHƯA |
| Hồ sơ buổi | `buoi_thuc_hien` + `phieu_cap` (số đếm máy, `tham_so`), chưa có vùng, đơn vị, ký xác nhận | MỘT PHẦN |
| Ảnh | `khach_anh` (loại, ngày chụp), `consent_anh` (kênh, hiệu lực, rút) là quyền riêng, đúng ý V2. Ảnh chưa gắn buổi hay đợt | MỘT PHẦN |
| Chăm sóc, biến cố | `bien_chung` (đủ vòng: báo, bác sĩ, phương án, đóng), `khieu_nai`, `danh_gia_sau_dieu_tri` | CÓ |
| Kinh doanh không sửa hồ sơ, ảnh gốc | Ảnh tải về qua máy chủ, có kiểm `anh.xem` và ghi `nhat_ky_truy_cap`. DB đặt RLS `chan_het` và chỉ máy chủ đọc, nên chưa có lớp quyền theo vai trò trong DB | MỘT PHẦN |
| Không chặn tái khám vì nợ | Công tắc chặn nợ/cọc mặc định 0 (Đợt 3 chưa bật). Nếu bật phải loại trừ tái khám | CÓ (hiện tại) |

### §08 Tiền, quyền lợi, kho

| Chỉ số / sổ | Thực tế | Nhãn |
|---|---|---|
| Tên tiền | Chị Dung đã chốt 19/12: Doanh số / Thực thu / Nợ mới / Doanh thu đã thực hiện. Một số báo cáo còn tên cũ | MỘT PHẦN |
| Cọc không tính là bán | `phieu_coc` riêng (0377) | CÓ |
| Thẻ tiền không nhân đôi | `tien_tru_the` tách riêng | CÓ |
| COD, hoàn | `bc_cod_ngay` có. Thực thu ở màn Phễu chưa trừ hoàn (việc 0440) | MỘT PHẦN |
| Doanh thu đã thực hiện | Theo `buoi_thuc_hien.doanh_thu_buoi` (giá trị một buổi của thẻ). Gói hỗn hợp chưa phân bổ theo thành phần | MỘT PHẦN |
| Quyền lợi chỉ thêm dòng | `the_so_cai` có trigger `chi_them_dong`, số dư do trigger tính | CÓ |
| Kho theo buổi, chênh lệch thành ngoại lệ | `phieu_cap` → `kho_so_cai`, `chua_tru_kho` cùng trừ kho bù (0418), `xu_ly_vat_tu` | CÓ |
| Lô, hạn | `kho_so_cai.so_lo`, `han_dung` | CÓ |
| Bấm 2 lần không trùng | Cập nhật có chốt trạng thái (`eq trang_thai = cho_lam`). DB thật hiện 904/904 cặp (thẻ, buổi) không trùng. Không có ràng buộc DB | MỘT PHẦN |
| Điều chỉnh có quyền, có nhật ký | Đảo và ghi lại (`dao_cua_id`), khoá kỳ, `nhat_ky_sua`. Header người sửa mới gắn ở hoá đơn, sổ quỹ, cảnh báo | MỘT PHẦN |
| Đối chiếu cuối ca/kỳ | Ca thu ngân, đối soát, quét nội bộ (0436), cảnh báo | CÓ / MỘT PHẦN |

### §09 CEO Dashboard
- Có `/tong-quan`, `/bao-cao/kpi`, `/marketing/bao-cao/kenh`, `/marketing/pheu`, cùng rất nhiều hàm `bc_*`.
- Ba màn đang tính "thực thu từ lead" theo 3 cách (logic 4.3).
- Chưa có chế độ cohort khoá mốc quan sát. Chưa có công suất máy theo phút thật. Chưa có lợi nhuận theo dịch vụ đã thực hiện. Chưa có ô "chưa đủ dữ liệu".
- Nhãn: **MỘT PHẦN**. V2 tự dặn không làm thêm màn báo cáo khi chưa chốt từ điển, nên mục này phải đi sau P0-B.

### §10 Màn và quyền

| Yêu cầu | Thực tế | Nhãn |
|---|---|---|
| Trang đầu theo vai trò | `/trang-chu`, `/noi-lam-viec`, `/so-lieu-cua-toi`, `/don-cua-toi` | MỘT PHẦN |
| 11 menu mẹ mới | Mâu thuẫn với luật "menu gọn mẹ→con, không thêm menu mẹ" và với màn kế toán chị Dung đã duyệt | **MÂU THUẪN** |
| Quyền vai trò + chi nhánh, kiểm ở máy chủ | `kiemQuyen(...)` ở máy chủ, có lọc chi nhánh | CÓ |
| Quyền ở tầng DB | RLS `chan_het`, mọi truy cập đi qua máy chủ | MỘT PHẦN (chấp nhận được, ghi rõ) |
| Marketing không xem hồ sơ, ảnh | Phụ thuộc vai trò có quyền `anh.xem` hay không | CÓ (cần rà vai trò) |
| Nhật ký đọc, xuất dữ liệu nhạy cảm | Đã ghi lượt tải ảnh. Xem hồ sơ sức khoẻ và xuất Excel chưa ghi | MỘT PHẦN |
| MSC OS chỉ nhận số tổng hợp | API MSC lãi lỗ hiệu suất (0426) trả số tổng | CÓ |

### §11 Dev handoff: tên bảng V2 so với thật

| V2 ghi | Thật | Ghi chú |
|---|---|---|
| lead, nguon_lead, chien_dich | Đúng tên | Thêm `lead_lien_he`, `lead_hoat_dong`, `lead_giai_doan` |
| khach_hang, khach_suc_khoe | Đúng | Có `lead_dau_id`, `chien_dich_dau_id` cho first-touch |
| lich_hen, lich_hen_dich_vu | Đúng | Còn `lich_hen_khach`, `luot_buoc` |
| phieu_tu_van | Đúng | Thêm `phieu_tu_van_nhu_cau`, cột `buoi_id` |
| dich_vu, dinh_muc | Đúng | Thêm `dich_vu_nhom`, `goi_the`, `goi_the_dich_vu` |
| the_khach, the_so_cai, buoi_thuc_hien | Đúng | Thêm `the_so_du`, `the_bao_luu`, `phieu_cap`, `buoi_cho_lam` |
| hoa_don, hoa_don_dong, thanh_toan | Đúng | `lead_id` nằm trên `hoa_don`, chưa có trên dòng |
| cham_soc_cuoc_goi, khach_nhac, danh_thuc_* | Đúng | Thêm `tai_kham_xu_ly`, `lead_tac_vu` |
| bc_pheu_lead, bc_phieu_marketing, bc-mkt-kenh | **Là HÀM (`bc_*`) và thư viện mã, không phải bảng** | Màn kênh nằm ở `/marketing/bao-cao/kenh` |
| canh_bao, nhat_ky_sua, quet_noi_bo | Đúng (quet_noi_bo là hàm) | |

### §12 Backlog và gate
Xem mục 3. V2 đặt gate hợp lý và giữ được, vì Dev đã có sẵn `mig.mjs` (chạy khô rồi mới ghi), sao lưu bảng trước khi ghi, và feature flag qua `cau_hinh`.

### §13 Bộ nghiệm thu: hiện trạng 22 ca

**Ký hiệu:**
- ĐẠT: AMIA đang cho đúng kết quả V2.
- TRƯỢT: đang ra kết quả sai.
- CHƯA THỬ ĐƯỢC: thiếu thực thể để thử.

| # | Ca | Hiện trạng |
|---|---|---|
| 01 | 2 kênh cùng nhu cầu | ĐẠT một phần: một lead mở theo SĐT, nhưng điểm chạm thứ 2 chỉ ghi vào hoạt động |
| 02 | Hai khách chung SĐT | **TRƯỢT** vì SĐT unique |
| 03 | Hai nhu cầu độc lập | **TRƯỢT** vì một lead mở cho mỗi SĐT |
| 04 | Ngoài giờ, không ai trực | ĐẠT phần hàng đợi. Chuyển cấp theo giờ cần thử khi có người trực |
| 05 | Đổi lịch, không đến | ĐẠT phần không tạo lead và không đếm đến. TRƯỢT phần tự sinh việc hẹn lại |
| 06 | Walk-in khám không mua | CHƯA THỬ ĐƯỢC (không có visit, không có phiếu khám) |
| 07 | Mua từ xa chưa đến | ĐẠT nếu báo cáo đếm "đến" theo check-in. Cần thử với `bc_chot_luot_den` |
| 08 | Dùng gói đã mua | ĐẠT: trừ thẻ, không sinh doanh số |
| 09 | Tự quay lại mua | MỘT PHẦN: có `loai_co_hoi = khach_cu`, first-touch chưa khoá |
| 10 | Tái kích hoạt | MỘT PHẦN: có `danh_thuc_*`, chưa nối sang cơ hội |
| 11 | Một lần đến 2 dịch vụ | ĐẠT ở mức lịch (`lich_hen_khach`) và 2 phiếu cấp. Chưa có visit ID |
| 12 | Chỉ cọc | ĐẠT: cọc riêng, không làm lead thắng, không cấp buổi |
| 13 | Mua 4 buổi, thu một phần, dùng 1 | ĐẠT với gói đồng nhất. Gói hỗn hợp chưa phân bổ |
| 14 | Làm một phần số line | **CHƯA THỬ ĐƯỢC** (chưa có đơn vị line) |
| 15 | Bấm 2 lần, timeout | ĐẠT nhờ chốt trạng thái. Nên thêm thử tự động |
| 16 | Hết tồn | ĐẠT (`chua_tru_kho` + trừ bù) |
| 17 | Hoàn một phần sau khi làm | ĐẠT phần đảo phiếu thu. Quyền lợi đảo tay theo sổ |
| 18 | Có nợ cần tái khám | ĐẠT (công tắc chặn đang tắt) |
| 19 | Marketing mở ảnh | ĐẠT nếu vai Marketing không có `anh.xem`, cần rà |
| 20 | Lead cuối tháng mua tháng sau | TRƯỢT phần cohort (chưa có mốc quan sát) |
| 21 | Chiến dịch chung 2 chi nhánh | **TRƯỢT**, chờ 0441 tách chi phí theo chi nhánh |
| 22 | Đổi giá, định mức hôm nay | ĐẠT với giá (snapshot dòng). Định mức chưa có phiên bản |

### §14 Nguồn
V2 ghi "chưa kiểm repo/DB". Bản này đã kiểm. Bốn điểm cần chốt (CEO, chuyên môn, kế toán, Dev) được gộp vào mục 4.

---

## 2. Mâu thuẫn cần chốt trước khi code

1. **SĐT là khoá duy nhất của khách.**
   - V2 (§01, ca 02) muốn hai người được dùng chung SĐT.
   - Bỏ ràng buộc này kéo theo sửa khoảng 50 tệp đang tìm hoặc ghép khách theo SĐT: đồng bộ SalonHero cũ, web đặt lịch, form lead, tìm kiếm, ZNS.
   - Đề xuất: giữ unique cho tới khi có màn xác minh và gộp thủ công. Sau đó mới đổi sang unique theo (SĐT, người) hoặc thêm `sdt_phu`.
2. **Mỗi SĐT một lead mở.**
   - Ràng buộc này chặn ca 03 (hai nhu cầu độc lập).
   - Đề xuất: mở thành một lead mở cho mỗi (SĐT, nhóm nhu cầu) sau khi có danh sách nhóm nhu cầu.
3. **11 menu mẹ của V2 (§10).**
   - Trái luật menu gọn mẹ→con, không thêm menu mẹ. Trái luật màn kế toán chị Dung đã duyệt thì để yên.
   - Đề xuất: giữ menu hiện tại, chỉ xếp lại menu con trong CRM, Marketing và Điều trị. Không đụng cụm kế toán.
4. **Quản lý xem "biên lợi nhuận, lãi gộp" (§09, §10).**
   - Hiện giá vốn chỉ Chủ và KTT được xem.
   - Cần Sếp chốt: quản lý chỉ xem % hay không xem.
5. **Chống trừ trùng.**
   - KHÔNG được thêm UNIQUE (thẻ, buổi) trên `the_so_cai`. Một nghiệp vụ hợp lệ là đảo và ghi lại (chuyển buổi sang thẻ khác), việc này sinh `dung_buoi` lặp trên cùng một buổi.
   - Nên kiểm theo **tổng ròng** trên mỗi buổi (chỉ được −1), hoặc dùng khoá có tham chiếu dòng đảo.
6. **Lưu ý thêm, không phải mâu thuẫn.**
   - V2 §08 "sửa trực tiếp số dư" không áp dụng ở AMIA: sổ thẻ, thanh toán và buổi nhân viên đều chỉ thêm dòng.
   - Mọi backfill first-touch hay cơ hội phải là **cột mới hoặc bảng mới**, không sửa đè cột cũ.

---

## 3. Thứ tự làm đề xuất

Ước lượng tính bằng ngày công Dev, chưa gồm thời gian chờ duyệt.

| Đợt | Việc | Dựa trên nền | Công | Rủi ro dữ liệu |
|---|---|---|---|---|
| **P0-A** Lead không rơi | Chọn người trực Vinh, ca, dự phòng. Thử chuyển cấp SLA. Đà Lạt giữ lịch sử, không nhận lead mới | Trigger 0430 và chuông đã chạy | 1–2 (chủ yếu cấu hình và thử) | Thấp: chỉ sửa `lead_nguoi_nhan`, `chi_nhanh` |
| **P0-B** Từ điển tiền | Áp tên chị Dung chốt cho mọi báo cáo. 0440: thực thu Phễu trừ hoàn. 0441: chi phí quảng cáo theo chi nhánh, tổng phân bổ bằng tổng gốc. Một hàm lõi cho 3 màn | Hàm `bc_*`, màn kênh 25/12 | 4–6 | Trung bình: chỉ đổi hàm đọc, không ghi sổ. Phải đối chiếu số trước/sau cùng chị Dung. Không đổi bố cục màn kế toán |
| **P0-C** Nguồn và danh tính | Danh sách nguồn chuẩn tách 3 chiều (nguồn, kênh, điểm chạm) với "Không xác định". Khoá first-touch (không sửa đè). `loai_co_hoi` lên 4 giá trị. Sau gate mới nới 2 ràng buộc SĐT | Cột `nguon_lead_id`, `lead_dau_id`, `loai_co_hoi` đã có | 3–4 phần nguồn; thêm 5–8 nếu nới SĐT | **Cao** phần SĐT: chạm khoảng 50 tệp và đồng bộ. Phải sao lưu, chạy khô, có feature flag |
| **P1-A** Master dịch vụ | Tầng nhu cầu và kỹ thuật, đơn vị (line, shot, vùng), phiên bản giá và định mức có ngày hiệu lực, bảng mapping lịch sử | `dich_vu`, `goi_the`, `dinh_muc`, snapshot dòng | 5–8 | Trung bình: thêm cột, bảng. Không đổi giá hay tên hồi tố |
| **P1-C** Quyền lợi theo đơn vị | Sổ quyền lợi theo thành phần và đơn vị (cột số lượng thập phân và đơn vị mới, giữ `so_buoi` cũ). Phân bổ giá trị gói hỗn hợp. Thử ca 13, 14, 15, 17 | `the_so_cai` chỉ thêm dòng, trigger số dư | 6–10 | **Cao**: đụng trigger `the_so_du` và doanh thu đã thực hiện. Phải chạy song song và đối chiếu |
| **P1-B** Visit, episode, khám | Bảng lượt đến (nối lịch, phiếu cấp, hoá đơn). Phiếu khám, chỉ định, đợt điều trị. Ảnh gắn buổi và đợt. Ghi nhật ký xem hồ sơ | `lich_hen`, `phieu_cap`, `khach_anh`, `bien_chung` | 10–15 | Trung bình: bảng mới. Backfill visit từ check-in theo lô. Cần trưởng chuyên môn (chị Bích, Sếp chốt 25/12) duyệt biểu mẫu trước |
| **P2** Dashboard, KPI | Một dashboard 4 góc, chế độ kế toán và chế độ cohort. Công suất máy. Lợi nhuận dịch vụ (theo quyền giá vốn). Hàng đợi chăm sóc chung có SLA. Số tổng sang MSC | P0-B, P1 | 10–15 | Thấp với sổ (chỉ đọc). Ẩn màn cũ sau đối chiếu, không xoá |
| **P3** Tự động | Zalo OA, Meta lead form, nhắc tự động, chặn nợ/cọc | Công tắc Đợt 3 đang tắt | Theo từng kênh | Tốn tiền và đụng khách thật. **Chưa làm khi Sếp chưa gật** |

Thứ tự gợi ý là P0-A → P0-B → P0-C (phần nguồn) → P1-A → P1-C → P1-B → P0-C (phần SĐT, đi sau màn gộp) → P2 → P3. P1-C đi trước P1-B vì ca 14 (line) cần đơn vị trước khi làm hồ sơ buổi.

---

## 4. Câu cần Sếp chốt (đã gộp, không hỏi trùng)

Chín câu đầu là 9 câu cũ: trùng với 9 quyết định ở V2 §12 và 9 câu trong tệp logic CRM. Mỗi câu chỉ hỏi một lần.

| # | Câu | = logic | = V2 §12 |
|---|---|---|---|
| 1 | Ai trực chính, dự phòng, giám sát lead Vinh? SLA 15 phút được không? | Q1 | #1 |
| 2 | Lấy danh sách nguồn nào làm gốc (đề xuất 12 nguồn, tách nguồn, kênh, điểm chạm)? Khách cũ quay lại ghi nguồn lần này, first-touch giữ nguyên? | Q2 | #2 |
| 3 | Vai Marketing được xem chi phí, CPL, CAC không? | Q3 | #3 |
| 4 | Sửa ngay thực thu Phễu trừ hoàn và COD (0440)? Kế toán chốt ngoại lệ chưa đối soát? | Q4 | #4 |
| 5 | Giữ màn nào làm dashboard chính, màn cũ ẩn sau đối chiếu? | Q5 | #5 |
| 6 | Đổi tên mọi báo cáo theo bộ tên chị Dung, kể cả chữ "Doanh thu"? | Q6 | #6 |
| 7 | Tách chi phí quảng cáo theo chi nhánh, chạy chung thì phân bổ theo quy tắc nào (0441)? | Q7 | #7 |
| 8 | Cấp quyền app Meta lead form (sau khi chống trùng ổn)? | Q8 | #8 |
| 9 | Sau P0 làm P1 trước, Zalo, chặn nợ và MSC đi theo gate? | Q9 | #9 |

Câu MỚI từ bản đối chiếu này:

| # | Câu | Ai chốt |
|---|---|---|
| 10 | Có bỏ "mỗi SĐT một hồ sơ khách" để cho hai người chung SĐT không? Nếu có, chấp nhận làm sau màn xác minh và gộp tay (P0-C sau)? | Sếp |
| 11 | Hồ sơ khách cũ không có nguồn (gần như toàn bộ) để first-touch là "Không xác định", không đoán? | Sếp + Marketing |
| 12 | ~~Có cho mỗi SĐT nhiều lead mở theo nhóm nhu cầu không?~~ **ĐÃ CHỐT 25/12: KHÔNG. Giữ gộp lead, 1 lead mở mỗi SĐT** | Sếp (đã chốt) |
| 13 | ~~Quản lý chi nhánh có được xem lãi gộp hay biên lợi nhuận không (giá vốn hiện chỉ Chủ và KTT)?~~ **ĐÃ CHỐT 25/12: ĐƯỢC xem lãi gộp** | Sếp (đã chốt) |
| 14 | ~~Giữ menu mẹ hiện tại, chỉ xếp lại menu con (không theo 11 menu mẹ của V2)?~~ **ĐÃ CHỐT 25/12: giữ menu hiện tại (≤6 mục/cụm, mẹ→con, mỗi màn 1 chỗ), không làm 11 mục mẹ; đề xuất menu gọn ở `docs/menu-gon-v2-25-12.md` (nhánh riêng)** | Sếp (đã chốt) |
| 15 | ~~Ai là trưởng chuyên môn duyệt biểu mẫu khám, chỉ định, đợt điều trị, hồ sơ buổi?~~ **ĐÃ CHỐT 25/12: chị Bích** | Sếp (đã chốt) |
| 16 | Dịch vụ nào bán theo line, shot, vùng thay vì buổi? Có quy đổi không, ai duyệt? | Sếp + chuyên môn |
| 17 | Gói hỗn hợp phân bổ giá trị cho từng thành phần theo cách nào (doanh thu đã thực hiện)? | Chị Dung |
| 18 | Lead "thắng" có tự chuyển khi có hoá đơn đủ điều kiện gắn lead, hay vẫn để người chuyển giai đoạn? | Sếp |

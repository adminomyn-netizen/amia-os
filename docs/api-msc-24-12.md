# API AMIA OS cho MSC OS: lãi lỗ thật và hiệu suất (24/12/2026)

Tài liệu này viết cho bên MSC OS (conv 12658). Mục đích là để màn CEO duy nhất của MSC ra **lãi lỗ thật**: lấy doanh thu đã làm theo buổi, trừ giá vốn, trừ quỹ lương và khấu hao. Màn đó cũng xếp hạng hiệu suất Sale và KTV theo doanh số và theo ca.

Ba cổng đều **chỉ đọc (GET)**, máy gọi máy, và xác thực y như `/api/msc/tong-hop` và `/api/msc/thu-chi-khach` đang chạy.

| Cổng | Phạm vi khoá | Tham số | Nội dung |
|---|---|---|---|
| `GET /api/msc/doanh-thu-buoi` | `msc.doanh_thu_buoi` | `tu`, `den` (YYYY-MM-DD) | Doanh thu đã thực hiện theo buổi, chia theo ngày × chi nhánh × dịch vụ (dịch vụ lẻ để riêng) |
| `GET /api/msc/gia-von` | `msc.gia_von` (**nhạy cảm**) | `tu`, `den` | Giá vốn vật tư tiêu hao theo buổi, giá vốn hàng bán |
| `GET /api/msc/hieu-suat` | `msc.hieu_suat` | `thang` (YYYY-MM) | Hiệu suất Sale/KTV theo tháng, chia theo chi nhánh × nhân viên |

## 1. Xác thực (không đổi so với các cổng đang chạy)

- Gửi tiêu đề `Authorization: Bearer <khoá MSC>`. Khoá dài 20–200 ký tự trong bộ `A-Za-z0-9._~+/=-`.
- AMIA chỉ lưu băm sha256 của khoá, trong bảng `khoa_api_ngoai` (migration 0389). Khoá phải đang bật và có **đúng phạm vi** của cổng.
- Mỗi cổng có phạm vi riêng. Khoá chỉ có `msc.tong_hop` thì **không** đọc được `gia-von`. Bên AMIA cấp phạm vi `msc.gia_von` riêng cho khoá của máy chủ MSC.
- Mỗi lần gọi hợp lệ, AMIA ghi một dòng vào `nhat_ky_truy_cap` (`hanh_dong = api_msc_doc`, `chi_tiet.cong` là tên cổng) và cập nhật `dung_lan_cuoi`.
- Mã trả về:
  - `401`: thiếu khoá, sai khoá, hoặc khoá không có phạm vi này.
  - `400`: sai tham số (có `loi`).
  - `503`: tạm thời không kiểm được khoá.
  - `500`: lỗi tính (có `loi`).
  - Mọi phản hồi đều `Cache-Control: no-store`.
- Không người dùng AMIA đăng nhập nào gọi được các cổng này. Phiên đăng nhập không thay được khoá.

## 2. Khuôn chung của JSON

```json
{
  "phien_ban": 1,
  "tu": "2026-12-01",
  "den": "2026-12-24",
  "chi_nhanh": [{ "id": "uuid", "ma": "VINH", "ten": "AMIA Vinh" }],
  "don_vi_tien": "VND",
  "...mảng dòng...": [],
  "tong_khoang": [],
  "ghi_chu": { "<tên số>": "định nghĩa" }
}
```

- Khoá viết tiếng Việt không dấu, kiểu snake_case.
- Tiền tính bằng **đồng, số nguyên**. Ngày theo **giờ Việt Nam**.
- `chi_nhanh` chỉ liệt kê chi nhánh đang hoạt động. Dòng của chi nhánh ngừng hoạt động bị bỏ.
- `ghi_chu` định nghĩa từng số và đi kèm trong mỗi phản hồi. Khi tài liệu này và `ghi_chu` khác nhau, lấy `ghi_chu`.
- `tu`/`den` mặc định là 30 ngày gần nhất tính đến hôm nay, tối đa 92 ngày. Nếu `den` sau hôm nay thì cổng lấy hôm nay.
- `phien_ban` chỉ tăng khi đổi nghĩa hoặc bỏ một trường. Thêm trường mới thì giữ nguyên `phien_ban`.
- Không trả tên, SĐT hay mã khách. Không trả tên nhân viên.

## 3. `GET /api/msc/doanh-thu-buoi`

Mảng `dong`, mỗi phần tử là một bộ (ngày, chi nhánh, dịch vụ):

| Khoá | Nghĩa |
|---|---|
| `ngay`, `chi_nhanh_id`, `dich_vu_id`, `dich_vu_ma`, `dich_vu_ten` | Ngày làm buổi (dịch vụ lẻ thì là ngày lập hoá đơn), chi nhánh, dịch vụ |
| `so_buoi` | Số buổi đã làm |
| `doanh_thu_da_thuc_hien` | **Doanh thu đã thực hiện**, tên kế toán trưởng chốt ngày 19/12/2026. Bằng tổng giá trị các buổi đã làm: buổi trừ thẻ trên AMIA lấy giá 1 buổi của thẻ (buổi huỷ không tính), dòng dùng thẻ SalonHero lấy số lượng × giá 1 buổi (thẻ không giới hạn buổi tính 0đ). Số này đúng bằng cột "Doanh thu buổi" của AMIA › Báo cáo › Doanh thu. Đã có test PGlite đối chiếu. |
| `so_dich_vu_le`, `doanh_so_dich_vu_le` | Dịch vụ lẻ (mua và làm ngay, không qua thẻ), lấy doanh số dòng sau giảm giá cả đơn. Số này **không** nằm trong `doanh_thu_da_thuc_hien`. |

`tong_khoang` là tổng của từng chi nhánh trong cả khoảng ngày.

Cổng này không tính bán thẻ/gói (đó là doanh số, chưa thực hiện), không tính sản phẩm (sản phẩm nằm ở `gia-von › hang_ban.doanh_thu`), và không tính hoá đơn số dư đầu kỳ.

## 4. `GET /api/msc/gia-von` (nhạy cảm)

Bên AMIA, chỉ vai Chủ (quyền `gia_von.xem`) xem được giá vốn. Bên MSC, cổng này chỉ nên hiện cho người tương đương.

**`vat_tu[]`**: vật tư tiêu hao, mỗi phần tử là một bộ (ngày, chi nhánh, dịch vụ):

| Khoá | Nghĩa |
|---|---|
| `so_phieu` | Số phiếu cấp vật tư có dòng sổ kho |
| `gia_von` | Tổng (số xuất ròng × đơn giá) của các dòng sổ kho theo phiếu cấp. Gồm dòng xuất cấp ca, trừ dòng hoàn trả ca, cộng dòng điều chỉnh khi sửa phiếu và dòng hoàn khi huỷ buổi. Ngày lấy theo ngày làm buổi; phiếu cũ không gắn buổi lấy ngày ghi sổ. |
| `so_dong_thieu_gia`, `so_luong_thieu_gia` | Dòng sổ kho **không có đơn giá**. Các dòng này **không** cộng vào `gia_von` và không được coi là 0đ. |
| `so_phieu_chua_tru_kho`, `gia_tri_chua_tru_kho` | Phiếu đã kết thúc buổi nhưng kho không đủ hàng nên chưa trừ kho. Giá trị là ước tính theo phiếu và **không** nằm trong `gia_von`. Khi kho trừ bù, phiếu chuyển sang `gia_von`. |

Phần vật tư không gồm hao hụt, kiểm kê, điều chỉnh tồn, chuyển kho và xuất bán.

**`hang_ban[]`**: hàng bán, mỗi phần tử là một bộ (ngày lập hoá đơn, chi nhánh):

| Khoá | Nghĩa |
|---|---|
| `so_dong`, `doanh_thu` | Số dòng sản phẩm và doanh số của chúng, trên hoá đơn hoàn thành |
| `gia_von` | Tổng (giá vốn 1 đơn vị **chốt lúc bán** × số lượng). Giá chốt có từ migration 0421; đổi giá nhập sau đó không làm đổi số cũ. |
| `doanh_thu_co_gia_von` | Doanh thu của các dòng đã có giá vốn. Lãi gộp hàng bán = `doanh_thu_co_gia_von − gia_von`. |
| `so_dong_chua_co_gia_von`, `doanh_thu_chua_co_gia_von` | Dòng bán trước 0421, hoặc sản phẩm chưa có giá nhập: **chưa có giá vốn**, không được suy ra 0. |

`tong_khoang` cộng theo chi nhánh. Số khớp `bc_ban_san_pham` (Báo cáo › Sản phẩm đã bán), đã có test.

## 5. `GET /api/msc/hieu-suat?thang=YYYY-MM`

Mặc định là tháng hiện tại; tháng đang chạy tính đến hôm nay. Tháng sau tháng hiện tại trả 400. Phản hồi có thêm khoá `thang`.

Mảng `dong`, mỗi phần tử là một bộ (chi nhánh, nhân viên). Một người làm ở 2 chi nhánh thì có 2 dòng.

| Khoá | Nghĩa |
|---|---|
| `nhan_vien_id`, `ma_nv` | id và mã nhân viên AMIA. MSC khớp người qua `nhan_su.amia_nhan_vien_id` hoặc mã NV (`src/lib/amia-nguoi.ts`). Cổng không trả tên. |
| `doanh_so_ban`, `so_dong_ban`, `so_don_ban` | Ghi công vai **Bán**: doanh số dòng × tỉ lệ, theo ngày lập hoá đơn. Đơn là số hoá đơn khác nhau. |
| `doanh_so_tu_van`, `so_don_tu_van` | Ghi công vai **Tư vấn** (gồm cả buổi có người tư vấn) |
| `so_phieu_tu_van`, `so_phieu_chot`, `so_phieu_cho_chot`, `ty_le_chot` | Lấy từ phiếu tư vấn theo ngày tư vấn. `ty_le_chot = chốt / tổng phiếu` (0..1); bằng `null` khi người đó chưa có phiếu. |
| `so_ca_phuc_vu`, `doanh_thu_buoi_ghi_cong` | Vai **Phục vụ** (KTV): số ca và doanh thu dịch vụ ghi công. Số này khớp báo cáo "Theo nhân viên" của AMIA, đã có test. |
| `so_luot_co_gio`, `gio_thuc_hien` | Giờ thực hiện dịch vụ, cộng (lúc xong − lúc bắt đầu) của các lượt chờ làm đã xong có tên người đó. Đây là giờ làm dịch vụ, **không phải giờ chấm công**. AMIA vẫn còn bảng chấm công cũ `cham_cong` (vào/ra), nhưng màn Nhân sự đã chuyển sang MSC nên cổng này không trả số đó. Nếu cần giờ chấm công thì hỏi lại bên AMIA. |

Lưu ý: cách định giá dòng SalonHero khác nhau giữa hai cổng. `doanh_thu_buoi_ghi_cong` dùng tổng tiền thẻ / tổng buổi (luật hoa hồng), còn `doanh_thu_da_thuc_hien` dùng giá 1 buổi. Vì vậy tổng số của cổng hiệu suất **không** bằng doanh thu đã thực hiện. Dùng cổng hiệu suất để xếp hạng người, không dùng để cộng lãi lỗ.

## 6. Gợi ý ghép lãi lỗ tháng bên MSC

```
Doanh thu đã làm = Σ doanh_thu_da_thuc_hien + Σ doanh_so_dich_vu_le      (doanh-thu-buoi)
                 + Σ hang_ban.doanh_thu                                   (gia-von)
Giá vốn          = Σ vat_tu.gia_von + Σ hang_ban.gia_von                  (gia-von)
Lãi gộp          = Doanh thu đã làm − Giá vốn
Lãi lỗ           = Lãi gộp − quỹ lương (MSC luong_chi_tiet) − khấu hao (MSC kt_tai_san) − chi phí khác (sổ quỹ MSC)
```

Phải hiện kèm cảnh báo "số chưa đủ" khi có một trong các số sau:

- `doanh_thu_hang_ban_chua_co_gia_von > 0`
- `vat_tu_so_dong_thieu_gia > 0`
- `vat_tu_so_phieu_chua_tru_kho > 0`

Doanh thu đã làm ở đây không gồm phần thẻ tiền đã nạp mà chưa dùng, và cũng không gồm tiền cọc.

## 7. Việc cần làm trước khi MSC gọi được

1. Bên AMIA chạy migration 0426. Migration chỉ thêm 4 hàm đọc, chỉ `service_role` được gọi.
2. Người phụ trách AMIA thêm phạm vi `msc.doanh_thu_buoi`, `msc.gia_von` và `msc.hieu_suat` vào dòng khoá của MSC trong `khoa_api_ngoai.pham_vi`. Việc này làm tay trên DB thật, không nằm trong migration. Cũng có thể cấp một khoá riêng chỉ có `msc.gia_von` nếu muốn tách.
3. MSC gọi bằng khoá đó, từ máy chủ, không gọi từ trình duyệt.

## 8. `GET /api/msc/cong-no-khach?tu=YYYY-MM-DD&den=YYYY-MM-DD` (thêm 29/12/2026)

- Phạm vi RIÊNG `msc.cong_no_khach` (khoá chỉ có `msc.tong_hop` không đọc được). Không cần migration: người phụ trách AMIA thêm phạm vi này vào `khoa_api_ngoai.pham_vi` của khoá MSC bằng tay. AMIA không có màn quản trị khoá.
- Khoảng ngày như `tong-hop`: mặc định 30 ngày đến hôm nay, tối đa 92 ngày, `den` sau hôm nay thì lấy hôm nay. Sai tham số 400, khoá sai / thiếu phạm vi 401. Nhớ đệm 5 phút.
- Nợ đầu / cuối kỳ lấy đúng hàm của màn Tài chính › Công nợ khách › Tổng hợp (`cong_no_tong_hop`, cột "Tổng nợ"), toàn bộ chi nhánh. Tăng / giảm tách theo ngày từ cùng công thức nợ.
- JSON: `tu`, `den`, `tao_luc`, `tong { dau_ky, tang, giam, cuoi_ky, so_khach_no, lech? }`, `top` (10 khách nợ cuối kỳ nhiều nhất: `ma_kh, ten, no, no_tu_ngay, so_ngay`), `dong` (mọi khách có số khác 0: `ma_kh, ten, dau_ky, tang, giam, cuoi_ky, no_tu_ngay, so_ngay, lech?`, xếp `cuoi_ky` giảm dần, cộng các dòng = `tong`), `dinh_nghia`.
- `lech` chỉ có khi `dau_ky + tang − giam ≠ cuoi_ky`; số không bị ép khớp.
- Chỉ mã và tên khách; không SĐT, email, ghi chú, bệnh án.

## 9. `GET /api/msc/can-xuat-hoa-don?ngay=YYYY-MM-DD` (thêm 29/12/2026)

- Phạm vi RIÊNG `msc.can_xuat_hd`, thêm tay vào `khoa_api_ngoai.pham_vi`, không cần migration. Mặc định hôm nay, không cho ngày sau hôm nay; sai tham số 400, khoá sai / thiếu phạm vi 401. Không nhớ đệm.
- Cùng hàm màn Tài chính › Cần xuất hoá đơn: phiếu thu vào Techcombank / Vietcombank của ngày, toàn bộ chi nhánh.
- JSON: `ngay`, `tao_luc`, `tong { so_phieu, so_tien, chua_xuat, da_xuat, dao_huy }` (mỗi nhóm `{ so_phieu, so_tien }`; `so_phieu`/`so_tien` của tổng = chưa xuất + đã xuất), `dong [ { gio, ma_phieu, ma_hd, ma_kh, ten_kh, mst, dich_vu, tai_khoan, so_tien, trang_thai, so_hd } ]`, `link_man`, `dinh_nghia`.
- Không SĐT, email, địa chỉ, ghi chú.

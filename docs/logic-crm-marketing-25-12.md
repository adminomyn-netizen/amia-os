# Logic CRM + Marketing AMIA OS (đọc theo mã thật)

Ngày viết: 25/12/2026. Người đọc: chị Lâm. Dev tra tên trong dấu `...`.

**Mục đích:** một tệp để chị thấy khách đi từ đâu tới đâu trong phần mềm, bảng nào giữ số nào, màn nào đang có, chỗ nào còn đứt, và những câu cần chị chốt.

**Cách đọc:** mỗi dòng ghi đúng theo mã trên nhánh `main` (code ở `src/`, cơ sở dữ liệu ở `supabase/migrations`, tới số 0436). Chỗ nào không đọc được từ mã (ví dụ dữ liệu thật đang nằm trong DB) thì ghi **chưa kiểm**.

### Chú giải nhãn trạng thái

| Nhãn | Nghĩa |
|---|---|
| **ĐÃ LÊN WEB** | Có trên `main`, web chạy bản `main`. Migration có trên `main`; việc đã chạy trên DB thật hay chưa thì tài liệu này **chưa kiểm** từng tệp. |
| **ĐANG LÀM** | Đã có kế hoạch, đang chờ làm vòng kế tiếp hoặc chờ chị gật; chưa có trên `main`. |
| **CHƯA LÀM** | Chưa có mã. Có thể đã có chỗ cài đặt hoặc ý tưởng, nhưng chưa chạy. |

---

## A. Nguồn khách mới

### A.1 Hiện có HAI danh sách nguồn chạy song song

Đây là lý do chị "không thấy gì": phần mềm đang giữ nguồn ở 2 nơi, đặt tên khác nhau.

**Danh sách 1, "Nguồn khách" trên hồ sơ khách:** cột `khach_hang.nguon`, có từ đầu (migration 0002). Chỉ nhận đúng 5 giá trị.

| Mã | Tên hiện trên màn | Trạng thái |
|---|---|---|
| `mkt` | Marketing | ĐÃ LÊN WEB |
| `telesale` | Telesale | ĐÃ LÊN WEB |
| `tu_van` | Tư vấn | ĐÃ LÊN WEB |
| `khach_cu_gioi_thieu` | Khách cũ giới thiệu (bắt buộc nhập người giới thiệu) | ĐÃ LÊN WEB |
| `khac` | Khác / chưa rõ | ĐÃ LÊN WEB |

Tên hiển thị lấy từ `NHAN_NGUON` (`src/app/(app)/tong-quan/bang.tsx`, `src/app/(app)/khach-hang/[id]/page.tsx`).

**Danh sách 2, "Nguồn lead" (nguồn chuẩn của Marketing):** bảng `nguon_lead` (migration 0036, thêm ở 0313 và 0381). Lead, lịch hẹn và khách đều trỏ vào bảng này.

| Mã (`nguon_lead.ma`) | Tên | Nhóm | Mã nguồn lịch cũ quy về (`ma_lich`, 0381) | Trạng thái |
|---|---|---|---|---|
| `fanpage` | Fanpage | online | MESSENGER, INSTAGRAM, AD1–AD5 | ĐÃ LÊN WEB |
| `zalo` | Zalo | online | ZALO | ĐÃ LÊN WEB (chỉ là nhãn; Zalo OA CHƯA LÀM) |
| `website` | Website | online | WEB, ONLINE, IOS, ANDROID, HANA | ĐÃ LÊN WEB |
| `google` | Google | online | GOOGLE | ĐÃ LÊN WEB |
| `tiktok` | TikTok | online | TIKTOK | ĐÃ LÊN WEB |
| `truc_tiep` | Trực tiếp tại cơ sở (walk-in) | offline | WALKIN | ĐÃ LÊN WEB |
| `hotline` | Gọi điện / Hotline | offline | PHONE, HOTLINE | ĐÃ LÊN WEB |
| `gioi_thieu` | Khách cũ giới thiệu | gioi_thieu (loại Đối tác) | REFERRAL | ĐÃ LÊN WEB |
| `ctv` | Cộng tác viên / đối tác | gioi_thieu (loại Đối tác) | — | ĐÃ LÊN WEB |
| `tai_kich_hoat` | Tái kích hoạt khách cũ | khach_cu | REPEAT | ĐÃ LÊN WEB |
| `telesale` | Telesale gọi ra | khach_cu | TELESALE | ĐÃ LÊN WEB |
| `khac` | Nguồn khác được duyệt | khac | VOUCHER, EVENT, SHOPEE, … | ĐÃ LÊN WEB |
| (Ads Meta) | Không phải một nguồn riêng: chi phí Meta gắn theo **chiến dịch** (`chien_dich`), lead quảng cáo vẫn mang nguồn Fanpage | — | — | ĐÃ LÊN WEB |
| (SalonHero) | Không phải một nguồn: dữ liệu chuyển sang mang nguồn gốc của SalonHero, quy đổi như dưới | — | — | ĐÃ LÊN WEB |

Danh sách nguồn lead sửa được trên màn **Cấu hình cột & nguồn** (`/marketing/lead/cau-hinh`). Tài liệu này **chưa kiểm** trên DB xem đã có ai thêm, tắt nguồn nào.

### A.2 Ai ghi nguồn, ở đâu

| Đường vào | Ghi vào cột nào | Ai / màn | Trạng thái |
|---|---|---|---|
| Tạo / sửa khách ở quầy | `khach_hang.nguon` (5 giá trị) + `nguoi_gioi_thieu_id` | Lễ tân, Thu ngân, Tư vấn, Marketing: `/khach-hang`, form nhanh `TaoKhachNhanh` ở lịch hẹn (`src/app/(app)/khach-hang/actions.ts`) | ĐÃ LÊN WEB |
| Khách mới, SĐT đã có lead | `khach_hang.nguon_lead_id`, `lead_dau_id`, `chien_dich_dau_id` lấy từ lead (trigger `khach_lead_gan`, 0381) | Tự động | ĐÃ LÊN WEB |
| Tạo lịch hẹn | `lich_hen.nguon` (mã kiểu SalonHero) → tự quy về `lich_hen.nguon_lead_id` (trigger `lich_hen_lead_gan`, hàm `nguon_lead_theo_ma_lich`) | Lễ tân, đặt lịch online `/dat-lich` | ĐÃ LÊN WEB |
| Link / mã QR theo dõi `/l/[ma]` | lịch hẹn mang `nguon_lead_id` + `chien_dich_id` của link (`src/app/dat-lich/actions.ts`) | Marketing tạo link ở `/marketing/link` | ĐÃ LÊN WEB |
| Link giới thiệu `/dat-lich?ref=` | `doi_tac_id` của CTV / khách giới thiệu; link mới phát bằng mã, link SĐT cũ vẫn chạy (commit CRM Đợt 2 2.4) | CTV, khách giới thiệu | ĐÃ LÊN WEB |
| Page Facebook qua Pancake (CHỈ ĐỌC) | lead nguồn Fanpage, kèm `ma_ngoai`, `the_nguon`, `ad_id`, chiến dịch theo thẻ (`scripts/pancake/dong-bo-lead.mjs`) | Tự động, chạy định kỳ trên máy văn phòng, không chạy trên máy chủ web | ĐÃ LÊN WEB |
| Tạo lead tay | `lead.nguon_id` (bắt buộc) | `/marketing/lead` | ĐÃ LÊN WEB |
| Chuyển từ SalonHero | `khach_hang.nguon` đoán theo chữ "nguồn giới thiệu" cũ: có người giới thiệu hoặc chữ "bạn bè/giới thiệu" → `khach_cu_gioi_thieu`; chữ page/facebook/zalo/ads… → `mkt`; còn lại → `khac` (`scripts/chuyen-salonhero/buoc1-khach-the.mjs`) | Đã chạy lúc chuyển dữ liệu | ĐÃ LÊN WEB |
| Zalo OA | — | Chưa có kết nối thật | CHƯA LÀM |
| Lead form Meta | — | Chưa có mã đọc lead form | CHƯA LÀM |

### A.3 Khách cũ quay lại thì tính nguồn thế nào (mã đang làm thật)

- `khach_hang.nguon`: không có luật hay trigger nào tự ghi đè, khách giữ nguồn lần đầu. Nhân viên vẫn sửa tay được trên hồ sơ (`luuKhach`).
- `khach_hang.nguon_lead_id` cũng giữ nguồn của lead đầu tiên (`coalesce`).
- Luật "cơ hội khách cũ" (hàm `lead_co_hoi_khach_cu`, 0429), **ĐÃ LÊN WEB**:
  - Khách cũ **nhắn page có để số** (Pancake) → tạo lead `loai_co_hoi = 'khach_cu'`, nguồn Fanpage, gắn hồ sơ cũ.
  - Khách cũ **đặt lịch một dịch vụ chưa từng dùng** (trigger `lich_dv_co_hoi`) → tạo cơ hội khách cũ, nguồn = nguồn của lịch.
  - Không truyền nguồn thì dùng `tai_kich_hoat`.
  - Không tạo khi: khách đang có lead mở; cùng hội thoại đã sinh lead trong 30 ngày; (riêng Pancake) khách có lịch sắp tới hoặc vừa đến trong 2 ngày.
- Khách cũ **đến lại làm dịch vụ cũ**, hoặc walk-in không đặt lịch dịch vụ mới: **không sinh lead**, nên không đo được nguồn của lần quay lại này. Luật cho trường hợp này: **CHƯA CÓ** (câu 2 ở mục 6).

---

## B. Quy hoạch màn CRM + Marketing (menu mẹ → con)

Đọc từ `src/lib/module.ts`. Mọi mục trong menu đang để `san_sang`.

| Menu mẹ | Cụm | Tên màn | Đường dẫn | Trạng thái |
|---|---|---|---|---|
| Khách hàng | Khách hàng | Danh sách khách hàng | `/khach-hang` | ĐÃ LÊN WEB |
| Khách hàng | Khách hàng | Thống kê khách hàng | `/khach-hang/thong-ke` | ĐÃ LÊN WEB |
| Khách hàng | Khách hàng | Khách hàng gần đây | `/khach-hang/gan-day` | ĐÃ LÊN WEB |
| Khách hàng | Khách hàng | Quản lý nhóm | `/khach-hang/nhom` | ĐÃ LÊN WEB |
| Khách hàng | Khách hàng | Tư vấn (phiếu tư vấn) | `/khach-hang/tu-van` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Thẻ liệu trình | `/the` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Khách dùng thẻ | `/khach-hang/dung-the` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Thẻ sắp hết | `/khach-hang/the-sap-het` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Việc gọi hôm nay | `/khach-hang/viec-goi` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Chăm sóc khách | `/khach-hang/cham-soc` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Lịch nhắc chăm sóc | `/khach-hang/nhac-nho` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Nhắc tái khám | `/khach-hang/tai-kham` | ĐÃ LÊN WEB |
| Khách hàng | Thẻ & chăm sóc | Gợi ý lịch hẹn sắp đến | `/lich-hen/goi-y` | ĐÃ LÊN WEB |
| POS / Bán hàng | Bán hàng | Gọi điện, thăm hỏi và đặt lịch trong ngày | `/bao-cao/goi-dien` | ĐÃ LÊN WEB |
| POS / Bán hàng | Bán hàng | KPI mục tiêu theo ngày | `/bao-cao/kpi` | ĐÃ LÊN WEB |
| Marketing | Khách tiềm năng | Hộp Lead | `/marketing/lead` | ĐÃ LÊN WEB |
| Marketing | Khách tiềm năng | Hộp thư đa kênh (Messenger qua Pancake) | `/marketing/hop-thu` | ĐÃ LÊN WEB |
| Marketing | Chiến dịch & nội dung | Chiến dịch | `/marketing/chien-dich` | ĐÃ LÊN WEB |
| Marketing | Chiến dịch & nội dung | Quảng cáo theo ngày | `/marketing/quang-cao` | ĐÃ LÊN WEB |
| Marketing | Chiến dịch & nội dung | Nội dung | `/marketing/noi-dung` | ĐÃ LÊN WEB |
| Marketing | Giới thiệu & theo dõi | Nguồn giới thiệu / cộng tác viên | `/marketing/doi-tac` | ĐÃ LÊN WEB |
| Marketing | Giới thiệu & theo dõi | Link / mã QR theo dõi | `/marketing/link` | ĐÃ LÊN WEB |
| Marketing | Báo cáo | Báo cáo Marketing theo kênh | `/marketing/bao-cao/kenh` | ĐÃ LÊN WEB (25/12, commit c76d0b42) |
| Marketing | Báo cáo | Phễu Lead → Doanh thu | `/marketing/pheu` | ĐÃ LÊN WEB |
| Marketing | Báo cáo | Báo cáo marketing (bản cũ) | `/marketing/bao-cao` | ĐÃ LÊN WEB |
| Marketing | Báo cáo | Hội thoại theo ngày | `/marketing/hoi-thoai` | ĐÃ LÊN WEB |
| Cài đặt | Khách hàng & đặt lịch | Điểm khách hàng | `/cai-dat/diem-thuong` | ĐÃ LÊN WEB |
| Cài đặt | Khách hàng & đặt lịch | Web đặt lịch | `/cai-dat/web-dat-lich` | ĐÃ LÊN WEB |
| Cài đặt | Khách hàng & đặt lịch | Zalo OA / SMS | `/cai-dat/zalo-sms` | Màn có; **gửi tin thật CHƯA LÀM** (không có mã gọi Zalo) |
| Tài chính - Kế toán | Công nợ phải thu | Công nợ / đặt cọc tổng hợp | `/tai-chinh/cong-no-khach/...` | ĐÃ LÊN WEB |

**Màn có nhưng không nằm trong menu** (vào bằng nút trên màn khác):

| Tên | Đường dẫn | Vào từ đâu | Trạng thái |
|---|---|---|---|
| Phiếu cọc | `/khach-hang/coc` | Nút trên đầu `/khach-hang` | ĐÃ LÊN WEB |
| Khách ngủ đông + đợt đánh thức | `/khach-hang/ngu-dong`, `/khach-hang/ngu-dong/dot/[id]` | Nút trên đầu `/khach-hang` | ĐÃ LÊN WEB |
| Cấu hình cột & nguồn, người nhận lead | `/marketing/lead/cau-hinh` | Nút trên Hộp Lead | ĐÃ LÊN WEB |
| Chi tiết lead | `/marketing/lead/[id]` | Bấm vào lead | ĐÃ LÊN WEB |
| Lịch hẹn | `/lich-hen` | Ô trên Trang chủ | ĐÃ LÊN WEB |
| Cổng CTV (đăng nhập bằng mã) | `/ctv` | Link gửi CTV | ĐÃ LÊN WEB |
| Trang đặt lịch công khai | `/dat-lich` | Link công khai | ĐÃ LÊN WEB |

**Lưu ý:** cụm Marketing › Báo cáo có **3 màn trùng ý** (theo kênh, Phễu, Báo cáo marketing cũ). Ba màn tính "thực thu" ba kiểu khác nhau (mục 4.3). Cần chị chọn một màn chính (câu 5).

---

## C. Bảng tên gọi chung (tên trên màn ↔ tên trong DB)

### C.1 Lead

| Nhóm | Tên trên màn | Tên trong DB | Ghi chú |
|---|---|---|---|
| Cột kanban (giai đoạn) | Mới · Đang liên hệ · Tiềm năng · Đã đặt lịch · Đã đến · Thắng · Thua/Đóng | `lead_giai_doan.ma`: `moi`, `dang_lien_he`, `tiem_nang`, `da_dat_lich`, `da_den`, `thang`, `thua` | SLA mặc định lúc tạo: Mới 15 phút, Đang liên hệ 1 ngày, Tiềm năng 3 ngày; sửa được ở `/marketing/lead/cau-hinh`, giá trị hiện tại chưa kiểm DB |
| Kết quả | Đang mở / Thắng / Thua | `lead.ket_qua`: `open`, `won`, `lost` | Tự suy từ cột |
| Kết quả liên hệ | Lead mới, Đã liên hệ, Đã xác nhận nhu cầu, Hẹn gọi lại, Đã đặt lịch, Không nghe máy, Sai số điện thoại, Không có nhu cầu, Không phù hợp, Trùng lead, Đã chuyển chi nhánh, Đã kết thúc | `lead.trang_thai_lien_he` (`TT_LIEN_HE` ở `src/lib/marketing.ts`) | |
| Phân bổ | Chờ tiếp nhận, Chờ kiểm tra, Chờ phân bổ, Đã phân bổ, Đã xác nhận, Chờ bổ sung, Lead trùng, Không hợp lệ | `lead.trang_thai_phan_bo` (`TT_PHAN_BO`) | |
| Loại cơ hội | Lead mới / Cơ hội khách cũ | `lead.loai_co_hoi`: `lead_moi`, `khach_cu` | |

### C.2 Lịch hẹn, thẻ, chăm sóc, nhóm khách

| Nhóm | Tên trên màn | Tên trong DB |
|---|---|---|
| Lịch hẹn | Chưa xác nhận, Đã xác nhận, Chờ phục vụ, Đang phục vụ, Hoàn thành, Đã huỷ, Khách không đến | `lich_hen.trang_thai`: `chua_xac_nhan`, `da_xac_nhan`, `cho_phuc_vu`, `dang_phuc_vu`, `hoan_thanh`, `huy`, `khong_den` |
| Thẻ (lưu) | Đang dùng / Đang khoá / Đã thu hồi | `the_khach.trang_thai`: `hoat_dong`, `khoa`, `thu_hoi` |
| Thẻ (hiển thị suy ra) | Sắp hết buổi, Đã dùng hết, Hết hạn | tính trong `src/lib/the-loc.ts`, không lưu cột |
| Loại thẻ | Thẻ lần / Thẻ tiền | `the_khach.loai`: `lan`, `tien` |
| Hàng đợi gọi | Nhắc lịch, Không đến, Huỷ lịch, Sau điều trị, Định kỳ, Sinh nhật, Đến mà không mua, Thẻ sắp hết, Cọc đến hạn, Đánh thức | `cham_soc_cuoc_goi.loai` |
| Nhóm khách (tag) | Tên tự đặt (từ SalonHero: SHOPPER, VIP…) | `nhom_khach` + `khach_nhom` |
| Hạng khách | Thường, Bạc, Vàng, Bạch kim, Kim cương | `hang_khach`, `hang_diem_cau_hinh` |
| Nhóm nợ | Nhóm 1–4 | ngưỡng ở `cau_hinh`: `no.nhom2_tu_ngay`=1, `no.nhom3_tu_ngay`=8, `no.nhom4_tu_ngay`=15 |
| Khách ngủ đông / mất khách | Ngủ đông ≥90 ngày / Mất khách 180 ngày (KPI) | `khach.ngu_dong_ngay` (cau_hinh), `ds_khach_ngu_dong`; 180 ngày ở 0347 |

### C.3 Chỉ số tiền (chị Dung chốt 19/12)

| Tên chuẩn | Nghĩa | Chỗ đang lệch tên (tệp) |
|---|---|---|
| **Doanh số** | Giá trị hoá đơn chốt trong kỳ, kể cả nợ, trừ phần trả bằng thẻ tiền | Màn theo kênh dùng cùng chữ "Doanh số" nhưng **khác phạm vi**: tính mọi hoá đơn của lead phát sinh trong kỳ, kể cả hoá đơn sau kỳ (mục 4.1) |
| **Thực thu** | Tiền thật vào quỹ trong kỳ, theo ngày thu (tiền mặt, chuyển khoản, thẻ ngân hàng), trừ hoàn; không tính thẻ tiền | Ba màn Marketing đều tính tiền của lead phát sinh trong kỳ, kể cả khoản thu sau kỳ, nên **không cộng chung được với Thực thu Kế toán**. Màn theo kênh ghi "Thực thu" (trùng chữ); `/marketing/pheu` ghi "Doanh thu thực thu" (`src/app/(app)/marketing/pheu/page.tsx`); `/marketing/bao-cao` ghi "Thực thu từ lead" (`bang.tsx`) |
| **Nợ mới** | Phần chưa thu của hoá đơn trong kỳ | Đã dùng ở Trang chủ, `/bao-cao` |
| **Doanh thu đã thực hiện** | Theo buổi đã làm (`buoi_thuc_hien.doanh_thu_buoi`) | Còn chữ "Doanh thu" kiểu cũ ở: `src/components/bao-cao/BaoCaoGap.tsx`, `BaoCaoMoi.tsx`, `BaoCaoKho.tsx`, `BaoCaoVoucher.tsx`, `src/app/(app)/marketing/doi-tac/page.tsx` ("Doanh thu", "Doanh thu tính hoa hồng"), `src/app/(app)/the/[id]/page.tsx`, `src/components/khach/LichSuGiaoDich.tsx`, `src/lib/kpi-nhan-vien-tinh.ts`, `src/lib/xep-hang.ts`, các tệp xuất `src/app/api/xuat/*`. **Chưa kiểm** từng chỗ xem nghĩa là Doanh số hay Doanh thu đã thực hiện. |
| Thẻ ngân hàng (POS) | Tên mới của "Quẹt thẻ" | Còn "Quẹt thẻ" ở `src/app/(app)/ban-hang/chot-ca/page.tsx`, `src/app/(app)/cai-dat/ngan-hang/page.tsx` |

### C.4 Tên trùng dễ nhầm

| Chữ | Nghĩa 1 | Nghĩa 2 |
|---|---|---|
| "Lead mới" | Kết quả liên hệ `lead_moi` (chưa gọi) | Loại cơ hội `lead_moi` (không phải khách cũ) |
| "Khách cũ giới thiệu" | `khach_hang.nguon = khach_cu_gioi_thieu` | `nguon_lead.ma = gioi_thieu` |
| "Telesale" | Nguồn khách `telesale` | Nguồn lead `telesale` (nhóm khách cũ) |
| "Mới" | Cột kanban `moi` | "Khách mới" của lịch hẹn (`lich_hen.khach_moi`) |

---

## 1. Sơ đồ dòng dữ liệu

### 1.1 Dòng chảy tổng (nét đứt = CHƯA LÀM)

```mermaid
flowchart LR
  subgraph NGUON["Nguồn khách"]
    PC["Page Facebook qua Pancake (chỉ đọc)"]
    META["Quảng cáo Meta (chi phí)"]
    GT["Giới thiệu: CTV / khách cũ"]
    WI["Walk-in, hotline, quầy"]
    WEB["Đặt lịch online /dat-lich"]
    SH["Dữ liệu chuyển từ SalonHero"]
    ZOA["Zalo OA"]
    MLF["Lead form Meta"]
  end
  PC --> LEAD["Lead (lead)"]
  GT --> LEAD
  WEB --> LICH
  WI --> KH
  SH --> KH
  ZOA -.-> LEAD
  MLF -.-> LEAD
  META --> CP["Chi phí QC theo ngày (chi_phi_qc_ngay)"]
  LEAD -->|"gắn theo SĐT"| KH["Khách hàng (khach_hang)"]
  KH --> LICH["Lịch hẹn (lich_hen)"]
  LICH -->|"khách mới chưa có lead: tự tạo lead"| LEAD
  LICH --> BUOI["Buổi / thẻ / gói (buoi_thuc_hien, the_khach)"]
  LICH --> HD["Hoá đơn (hoa_don)"]
  BUOI --> HD
  HD --> TT["Thanh toán (thanh_toan, chỉ thêm dòng)"]
  TT --> NO["Công nợ, cọc (con_no, phieu_coc)"]
  HD --> CS["Chăm sóc lại / tái mua (cham_soc_cuoc_goi, danh_thuc)"]
  CS -->|"cơ hội khách cũ"| LEAD
  LEAD --> BC["Báo cáo kênh /marketing/bao-cao/kenh"]
  HD --> BC
  CP --> BC
  BC -.-> MSC["Gửi số gộp sang MSC OS"]
  CS -.-> ZOA2["Nhắc khách qua Zalo OA"]
```

### 1.2 Bảng chính và khoá nối

```mermaid
erDiagram
  nguon_lead ||--o{ lead : "nguon_id"
  chien_dich ||--o{ lead : "chien_dich_id"
  chien_dich ||--o{ chi_phi_qc_ngay : "chien_dich_id"
  doi_tac_gt ||--o{ lead : "doi_tac_id"
  chi_nhanh ||--o{ lead_nguoi_nhan : "chi_nhanh_id"
  lead_giai_doan ||--o{ lead : "giai_doan_id"
  lead ||--o{ lead_hoat_dong : "lead_id"
  lead ||--o{ lead_lien_he : "lead_id"
  khach_hang ||--o{ lead : "khach_id"
  lead ||--o{ lich_hen : "lead_id"
  lead ||--o{ hoa_don : "lead_id"
  khach_hang ||--o{ lich_hen : "khach_id"
  khach_hang ||--o{ hoa_don : "khach_id"
  lich_hen ||--o{ hoa_don : "lich_hen_id"
  hoa_don ||--o{ hoa_don_dong : "hoa_don_id"
  hoa_don ||--o{ thanh_toan : "hoa_don_id"
  khach_hang ||--o{ the_khach : "khach_id"
  the_khach ||--o{ the_so_cai : "the_id"
  the_khach ||--o{ buoi_thuc_hien : "the_id"
  khach_hang ||--o{ cham_soc_cuoc_goi : "khach_id"
  khach_hang ||--o{ khach_nhom : "khach_id"
  nhom_khach ||--o{ khach_nhom : "nhom_id"
  khach_hang ||--o{ khach_diem_so : "khach_id"
  danh_thuc_dot ||--o{ danh_thuc_khach : "dot_id"
  the_khach ||--o| phieu_coc : "the_id"
```

---

## 2. Từng bảng / màn CRM

| Bảng | Cột chính | Ai nhập | Tự sinh (trigger / hàm) | Nối sang | Màn | Trạng thái |
|---|---|---|---|---|---|---|
| `lead` | `ma`, `ho_ten`, `sdt`, `nguon_id`, `chien_dich_id`, `doi_tac_id`, `chi_nhanh_id`, `owner_id`, `giai_doan_id`, `ket_qua`, `loai_co_hoi`, `khach_id`, `lien_he_dau_luc`, `so_lan_lien_he`, `ma_ngoai`, `ad_id`, `utm_*` | Sale/CSKH tạo tay; Pancake tự đổ; lịch hẹn khách mới tự tạo | `lead_gan_khach` (gắn khách theo SĐT), `lead_loai_co_hoi`, `lead_truoc_ghi` (chọn cột, giao người, Thắng/Thua) | `khach_hang` qua `khach_id`; `lich_hen`, `hoa_don` qua `lead_id` | `/marketing/lead` | ĐÃ LÊN WEB |
| | Một SĐT chỉ có **một lead đang mở** (chỉ mục chặn trùng `lead_sdt_mot_lead_mo`, 0429). Không xoá lead (SOP), chỉ chuyển Thua có lý do. | | | | | |
| `lead_giai_doan`, `lead_ly_do_thua` | cột kanban, SLA phút; danh mục lý do thua | Quản lý | — | `lead` | `/marketing/lead/cau-hinh` | ĐÃ LÊN WEB |
| `lead_hoat_dong` | dòng thời gian (chỉ thêm) | Hệ thống + người ghi | ghi khi tạo, đổi cột, gắn khách, đặt lịch, đến | `lead` | chi tiết lead | ĐÃ LÊN WEB |
| `lead_lien_he` | kênh, kết quả, hẹn tiếp (chỉ thêm) | Sale | cập nhật `lien_he_dau_luc`, `so_lan_lien_he` | `lead` | chi tiết lead | ĐÃ LÊN WEB |
| `lead_tac_vu`, `lead_nhac`, `lead_tep`, `lead_nguoi_ho_tro` | việc, nhắc, tệp, người hỗ trợ | Sale | tác vụ khớp `cong_viec` | `lead` | chi tiết lead | ĐÃ LÊN WEB |
| `khach_hang` | `ma`, `dien_thoai`, `nguon`, `nguoi_gioi_thieu_id`, `nguon_lead_id`, `lead_dau_id`, `chi_nhanh_id`, `diem_so_du`, `an_sh_xoa` | Lễ tân / Thu ngân / Tư vấn / Marketing | `khach_lead_gan`, `khach_lead_sau` (gắn lead + hộp thư theo SĐT) | `lead`, `lich_hen`, `hoa_don`, `the_khach` | `/khach-hang`, `/khach-hang/[id]` | ĐÃ LÊN WEB |
| `khach_suc_khoe` | dị ứng, thuốc, thai kỳ, từng điều trị nơi khác | Lễ tân | — | `khach_hang` | hồ sơ khách | ĐÃ LÊN WEB |
| `lich_hen` (+ `lich_hen_dich_vu`) | `khach_id`, `bat_dau`, `trang_thai`, `nguon`, `nguon_lead_id`, `lead_id`, `chien_dich_id`, `khach_moi` | Lễ tân, đặt online | `lich_hen_lead_gan` (gắn nguồn, lead; khách mới chưa có lead → tạo lead), `lich_hen_lead_sau` (đẩy lead sang Đã đặt lịch / Đã đến), `lich_dv_co_hoi` (cơ hội khách cũ) | `lead`, `hoa_don`, `buoi_thuc_hien` | `/lich-hen` | ĐÃ LÊN WEB |
| `phieu_tu_van` | nhu cầu, báo giá, chốt / không chốt + lý do | Tư vấn | — | `khach_hang` | `/khach-hang/tu-van` | ĐÃ LÊN WEB |
| `hoa_don` (+ `hoa_don_dong`, `dong_nhan_vien`) | `trang_thai` (nhap/hoan_thanh/huy), `tong_phai_thu`, `da_thu`, `con_no`, `lead_id`, `lich_hen_id`, `nguoi_gioi_thieu_id` | Thu ngân (POS `/ban-hang`) | `hoa_don_lead_gan` (gắn lead từ lịch hoặc theo khách); hoàn thành → lead sang Thắng; tự cộng điểm (0214) | `thanh_toan`, `the_khach`, `lead` | `/hoa-don` | ĐÃ LÊN WEB |
| `thanh_toan` | `loai` (thu/hoan), `phuong_thuc` (tien_mat, chuyen_khoan, quet_the, the_tien, ship_cod, vi_dien_tu), `so_tien` | Thu ngân | **chỉ thêm dòng** (trigger `thanh_toan_chi_them`) | `hoa_don` | trong hoá đơn | ĐÃ LÊN WEB |
| `the_khach`, `the_so_cai`, `the_so_du`, `buoi_thuc_hien` | thẻ lần / tiền; sổ cái chỉ thêm; số dư; buổi đã làm | Thu ngân, KTV | bán gói tạo thẻ; trừ buổi ghi sổ cái | `khach_hang`, `hoa_don` | `/the`, `/the/[id]`, `/the/cho-lam` | ĐÃ LÊN WEB |
| `phieu_coc` | hạn tất toán 14 ngày, lịch, người phụ trách | Tự tạo khi bán cọc | nhắc 7/12/14 ngày | `the_khach` (tiền cọc vẫn ở thẻ tiền) | `/khach-hang/coc` | ĐÃ LÊN WEB |
| `the_bao_luu` | bảo lưu thẻ 1 lần 90 ngày | Quản lý | chuông nhắc 14/7 ngày | `the_khach` | `/the/[id]` | ĐÃ LÊN WEB |
| `cham_soc_cuoc_goi` | `loai`, `ngay_goc`, `trang_thai`, `diem` (1–5), `y_kien` | CSKH bấm "Ghi kết quả" (chỉ thêm) | hàng đợi **tính từ dữ liệu** (0100), không có bảng hàng đợi riêng | `khach_hang` | `/khach-hang/cham-soc`, `/khach-hang/viec-goi` | ĐÃ LÊN WEB |
| `khach_nhac` | nhắc tay, lặp, người phụ trách | CSKH | quy tắc nhắc theo dịch vụ (`dich_vu.quy_tac_nhac`) | `khach_hang` | `/khach-hang/nhac-nho` | ĐÃ LÊN WEB |
| `danh_thuc_dot`, `danh_thuc_khach` | đợt đánh thức khách ngủ đông, người gọi | Quản lý tạo đợt | `danh_thuc_tao_dot` chia đều người gọi; `ds_danh_thuc` đếm đặt lịch lại / quay lại 30 ngày | `khach_hang`, `nhom_khach` | `/khach-hang/ngu-dong` | ĐÃ LÊN WEB |
| `nhom_khach`, `khach_nhom` | nhóm (tag), một khách nhiều nhóm | Quản lý | thêm theo bộ lọc | `khach_hang` | `/khach-hang/nhom` | ĐÃ LÊN WEB |
| `khach_diem_so` | sổ điểm chỉ thêm | Tự động | cộng khi chốt đơn, hoàn khi huỷ, đổi hạng (0214) | `khach_hang` | `/cai-dat/diem-thuong` | ĐÃ LÊN WEB |
| `doi_tac_gt` (+ `doi_tac_hh_muc`, `doi_tac_ref_cu`) | CTV / khách giới thiệu, mã REF, mức hoa hồng theo dịch vụ | Marketing | `doi_tac_theo_ref` tra mã | `lead.doi_tac_id`, `hoa_don_dong.gt_doi_tac_id` | `/marketing/doi-tac`, `/ctv` | ĐÃ LÊN WEB |
| Hoa hồng giới thiệu | % doanh số dòng hoặc tiền × số lượng | — | `bc_hoa_hong_gioi_thieu` (0206, 0215, 0314) | `hoa_don.nguoi_gioi_thieu_id`, `hoa_don_dong.gt_doi_tac_id` | `/marketing/doi-tac` | ĐÃ LÊN WEB |
| `hop_thu_hoi_thoai` | tin Messenger qua Pancake | Tự đổ (chỉ đọc Pancake) | gắn `lead_id`, `khach_id` theo SĐT | `lead`, `khach_hang` | `/marketing/hop-thu` | ĐÃ LÊN WEB |
| `dong_bo_nhip` | mốc mỗi lượt đồng bộ Pancake | Tự động | cảnh báo khi ngừng quá 30 phút | — | Phễu (`CanhBaoDongBo`) | ĐÃ LÊN WEB |

---

## 3. Chia lead

### 3.1 Luật đang chạy (trigger `trg_lead_truoc_ghi`, migration 0430), ĐÃ LÊN WEB

1. Lead mới **chưa có người phụ trách** và không phải lead trùng / không hợp lệ thì được giao tự động.
2. Giao xoay vòng cho người trong bảng `lead_nguoi_nhan` của chi nhánh, với điều kiện `dang_truc = true` và nhân viên còn làm (`nhan_vien.hoat_dong`). Ai lâu chưa được giao thì nhận trước (`lan_giao_cuoi`).
3. **Không ai đang trực** → lead rơi về `chi_nhanh.phu_trach_lead_id` (người "Phụ trách lead" cũ của 0313), nếu người đó còn làm.
4. Vẫn trống → lead nằm "Chờ tiếp nhận", chưa ai nhận.
5. Áp cho mọi đường tạo lead: tay, Pancake, lịch hẹn tự tạo.

### 3.2 Trạng thái hiện tại (theo chỉ đạo, chưa đổi)

| Việc | Hiện trạng | Kiểm được từ mã? |
|---|---|---|
| Người nhận lead tạm | Chỉ Thùy Dương nhận | Không. Tên này không có trong mã lead; nó là dữ liệu trong `lead_nguoi_nhan`. **Chưa kiểm trên DB.** |
| Công tắc trực | Đang TẮT (chị nghỉ sinh), Sếp dặn không bật lại | Công tắc là `lead_nguoi_nhan.dang_truc`, bấm "Bật trực / Tắt trực" ở `/marketing/lead/cau-hinh`. Giá trị thật **chưa kiểm trên DB**. |
| Trạng thái lead hiện có | Giữ nguyên, không chuyển hàng loạt | Đúng: commit 25/12 không có migration đổi lead |
| 2 hồ sơ trùng tên chủ phòng khám | Giữ cả 2, không gộp | Không có mã gộp nào chạy trên 2 hồ sơ này |

**Rủi ro cần kiểm ngay:** nếu Thùy Dương **đồng thời** là `phu_trach_lead_id` của chi nhánh Vinh, thì dù đã tắt trực, lead mới **vẫn rơi về chị ấy** theo bước 3 ở trên. Nghỉ sinh thường không đặt `nhan_vien.hoat_dong = false`, nên bước 3 vẫn chạy; `hoat_dong` của chị ấy chưa kiểm. Kết quả là lead nằm ở người đang nghỉ, không ai gọi. **Chưa kiểm trên DB** (câu 1).

### 3.3 SLA lead và chuông

| Việc | Mã | Trạng thái |
|---|---|---|
| SLA theo cột: Mới 15 phút, tính trong giờ mở cửa | `lead_giai_doan.sla_phut`, `src/lib/lead-sla-may-chu.ts`, `src/lib/sla-gio-mo-cua.ts` | ĐÃ LÊN WEB |
| Chuông "lead Mới quá SLA" (mã `leadsla`) gửi cho người giữ lead, người theo dõi chi nhánh (`lead_nguoi_theo_doi`), và vai Chủ | `src/lib/lead-sla.ts`, `src/lib/canh-bao-lead-sla.ts` | ĐÃ LÊN WEB |
| Chỉ người mở được Hộp Lead (`lead.xu_ly` hoặc `mkt.xem`) mới nhận chuông | `canhBaoLeadSla` | ĐÃ LÊN WEB |
| Chuông chỉ trên phần mềm, không gửi Lark/Zalo | 0430 | ĐÃ LÊN WEB |

**Hệ quả:** lead không có người giữ thì chuông chỉ tới người theo dõi chi nhánh và vai Chủ. Danh sách người theo dõi Vinh **chưa kiểm trên DB**.

### 3.4 Pipeline (đường đi của lead)

| Sự kiện | Lead tự chuyển sang | Nơi xử lý |
|---|---|---|
| Ghi liên hệ | Đang liên hệ / Tiềm năng / Thua (không lùi) | `trg_lead_truoc_ghi` |
| Có lịch hẹn gắn lead | Đã đặt lịch | `lich_hen_lead_sau` → `lead_day_giai_doan` |
| Khách check-in / hoàn thành lịch | Đã đến | như trên |
| Không đến / huỷ lịch | Giữ Đã đặt lịch + ghi "cần gọi hẹn lại" | như trên |
| Hoá đơn hoàn thành gắn lead | Thắng | trigger hoá đơn 0381 |

### 3.5 Quyền lead

Vai có `lead.xu_ly`: Lễ tân, Tư vấn, Marketing (`src/lib/quyen.ts`). Người gắn một chi nhánh chỉ thấy lead chi nhánh đó.

### 3.6 Chỗ cần chọn người

| Việc | Trạng thái |
|---|---|
| Người nhận lead Vinh thay Thùy Dương (thêm vào `lead_nguoi_nhan`, bật trực) | CHƯA LÀM, chờ chị chọn |
| Người theo dõi Vinh (quản lý chi nhánh, giám đốc) | **Chưa kiểm** đã thêm chưa |
| `phu_trach_lead_id` Vinh nên để ai (người đỡ khi không ai trực) | Chờ chị chọn |

---

## 4. Marketing

### 4.1 Màn mới "Báo cáo Marketing theo kênh" (`/marketing/bao-cao/kenh`), ĐÃ LÊN WEB 25/12

- Tệp: `src/app/(app)/marketing/bao-cao/kenh/page.tsx`, hàm tính `src/lib/bc-mkt-kenh.ts`, test `tests/bc-mkt-kenh.test.ts`.
- Chỉ đọc, không có migration mới.
- Mở bằng quyền `mkt.xem`.
- Lọc theo khoảng ngày, chi nhánh, và loại: Lead mới (mặc định) / Cơ hội khách cũ / Tất cả.
- Gom theo **nguồn** và theo **chiến dịch**.

**Lấy số từ đâu:**

| Số | Nguồn dữ liệu |
|---|---|
| Lead, hẹn, đến, mua | RPC `bc_pheu_lead` (mỗi lead phát sinh trong kỳ một dòng; bỏ lead trùng / không hợp lệ) |
| Doanh số | `v_hd_doanh_thu` của các hoá đơn hoàn thành có `lead_id` |
| Thực thu | `thanh_toan` của các hoá đơn đó |
| Chi phí QC | `chi_phi_qc_ngay` trong kỳ, bỏ chiến dịch giả `pancake-hoi-thoai` |
| Tên nguồn, chiến dịch | `nguon_lead`, `chien_dich` |

**Công thức từng chỉ số:**

| Chỉ số | Công thức (theo `bc-mkt-kenh.ts`) |
|---|---|
| Lead | số dòng `bc_pheu_lead` của nhóm |
| Hẹn | lead có lịch gắn `lead_id`, hoặc đang ở cột Đã đặt lịch / Đã đến / Thắng |
| Đến | lịch gắn lead ở Chờ phục vụ / Đang phục vụ / Hoàn thành / đã check-in, hoặc cột Đã đến / Thắng |
| Mua | có hoá đơn hoàn thành gắn `lead_id` |
| Lead → hẹn | Hẹn ÷ Lead |
| Hẹn → đến | (vừa hẹn vừa đến) ÷ Hẹn |
| Đến → mua | (vừa đến vừa mua) ÷ Đến. Khách mua thẳng không qua đến thì không tính vào đây, nên tỉ lệ không vượt quá số bước trước |
| Lead → mua | Mua ÷ Lead |
| Doanh số | Σ (`tong_don` − `tru_the`) của hoá đơn gắn lead |
| Thực thu | Σ thu − Σ hoàn; bỏ `the_tien` và `ship_cod` |
| **Lưu ý phạm vi** | Doanh số và Thực thu ở màn này là tiền của **lead phát sinh trong kỳ**, tính mọi hoá đơn / khoản thu gắn lead **kể cả sau kỳ** (truy vấn `hoa_don` không lọc ngày). Khác Thực thu của Kế toán (theo ngày thu trong kỳ). `bc_pheu_lead` và `bc_phieu_marketing` cũng không chặn mốc cuối kỳ. |
| Chi phí QC | Σ `chi_phi` trong kỳ. Theo nguồn = nguồn của chiến dịch. Lọc chi nhánh = chiến dịch của chi nhánh đó + chiến dịch không gắn chi nhánh |
| Giá / lead (CPL) | Chi phí ÷ Lead; chi phí 0 thì hiện "—" |
| Giá / khách mua (CAC) | Chi phí ÷ Mua; chi phí 0 thì hiện "—" |

**Ai thấy tiền:**

| Vai | Doanh số, thực thu | Chi phí, CPL, CAC |
|---|---|---|
| Tư vấn | Không (chỉ lead mình giữ) | Không |
| Có `baocao.tien` và số tổng (Chủ, Kế toán…) | Có | Có |
| Có `baocao.tien` nhưng chỉ số của mình | Không | Có |
| **Marketing** (không có `baocao.tien`) | Không | **Không** |
| Loại "Cơ hội khách cũ" | — | Không chia chi phí |

So với màn **Phễu** (`/marketing/pheu`): vai Marketing **vẫn thấy chi phí và CPL**, chỉ ẩn thực thu và ROAS (ghi chú 12/12 trong mã). Hai màn đang lệch nhau (câu 3, MKT1).

### 4.2 Màn Phễu (`/marketing/pheu`, `src/lib/pheu-lead.ts`), ĐÃ LÊN WEB

- Theo nguồn / chiến dịch / người phụ trách.
- Số: liên hệ được, đặt lịch, đến, mua, "Doanh thu thực thu", CPL, chi phí mỗi khách đến, ROAS, trung vị phút phản hồi đầu.
- Có danh sách ngoại lệ 7 ngày (`ds_ngoai_le_mkt`), cảnh báo ngày thiếu chi phí QC, cảnh báo đồng bộ Pancake ngừng.

### 4.3 Ba cách tính "thực thu từ lead" đang cùng tồn tại

| Màn | Hàm | Cách tính | Đúng chuẩn chị Dung? |
|---|---|---|---|
| `/marketing/bao-cao/kenh` | `tienTheoLead` (TypeScript) | thu − hoàn; bỏ thẻ tiền, bỏ Ship COD; theo `lead_id` | Đúng |
| `/marketing/pheu` (cả ROAS) | `bc_pheu_lead.doanh_thu` (0429) | Σ `so_tien` **không xét thu hay hoàn** (tiền hoàn bị **cộng** vào); có tính Ship COD; bỏ thẻ tiền | **Sai khi có hoàn tiền / COD** |
| `/marketing/bao-cao` (bản cũ) | `bc_phieu_marketing` (0036) | thu − hoàn; có tính COD; ghép **theo khách + thời gian**, không theo `lead_id` | Lệch |

Cùng một kỳ, ba màn có thể ra ba số khác nhau.

### 4.4 Chi phí quảng cáo Meta kéo về thế nào, ĐÃ LÊN WEB (phần mã)

- Route `src/app/api/cron/meta-ads/route.ts`, hàm thuần `src/lib/meta-ads.ts`, test `tests/meta-ads.test.ts`.
- Lịch chạy 5:30 sáng giờ VN (`vercel.json`).
- Mỗi lần kéo 3 ngày gần đây và ghi đè, vì Meta còn chỉnh số sau vài ngày.
- Kết quả ghi vào `chi_phi_qc_ngay` theo ngày × chiến dịch: chi phí, hiển thị, tiếp cận, click, tin nhắn mới, số lead.
- Chiến dịch "… - Bản sao N" được gộp theo tên. Chiến dịch chưa có thì tự tạo (nháp), chờ người phụ trách chọn mục tiêu.
- Chỉ nhận tài khoản tiền VND.
- Cần quyền chỉ đọc `ads_read` và danh sách tài khoản quảng cáo, cài trên máy chủ (`docs/huong-dan-keo-meta-ads.md`). Thiếu thì route trả lỗi và không ghi gì.
- Đã cài trên máy chủ thật hay chưa: **chưa kiểm**.
- Kênh khác (TikTok, Google…) nhập tay ở `/marketing/quang-cao`.

### 4.5 Vòng 2 Marketing, ĐANG LÀM (chưa có trên `main`; số migration là số dự kiến, chưa có tệp)

| Việc | Dự kiến | Phụ thuộc |
|---|---|---|
| Sửa `bc_pheu_lead`: thực thu = thu − hoàn, bỏ COD | migration 0440 | Chị gật (câu 4, MKT2) |
| Chi phí QC theo chi nhánh (`chi_phi_qc_ngay` chưa có cột chi nhánh) | migration 0441 | Câu 7 |
| Báo cáo kết quả đợt đánh thức theo kênh | — | — |
| Link từ Phễu sang màn theo kênh | — | — |
| Lead form Meta tự về Hộp Lead | — | Sếp cấp quyền app Meta (câu 8) |

---

## 5. Điểm nối Kế toán và Kho

Mục này chỉ nêu chỗ nối, không viết sâu.

| Điểm nối | Bảng / hàm | Luật | Trạng thái |
|---|---|---|---|
| Thanh toán | `thanh_toan` | Chỉ thêm dòng; sửa ngày / tài khoản = đảo dòng cũ + ghi dòng mới | ĐÃ LÊN WEB |
| Thẻ khách | `the_khach`, sổ `the_so_cai` (chỉ thêm), số dư `the_so_du`, buổi `buoi_thuc_hien` | Số buổi còn = Σ sổ cái; doanh thu mỗi buổi = giá thực trả ÷ số buổi (`gia_tri_buoi`) | ĐÃ LÊN WEB |
| Doanh thu đã thực hiện | `buoi_thuc_hien.doanh_thu_buoi` | Ghi nhận khi buổi đã làm | ĐÃ LÊN WEB |
| Cọc | `phieu_coc` + thẻ tiền | Tiền cọc nằm ở thẻ tiền; phiếu cọc chỉ theo dõi hạn | ĐÃ LÊN WEB |
| Hoa hồng thực thu | `bc_hoa_hong_thuc_thu`, `bc_hoa_hong_thuc_thu_nhom`, `bc_cs_hh_dong_hh` | Tính trên tiền thật theo ngày thu. Cọc chưa dùng không tính (0377). Mức xét theo giá cả gói (0378) | ĐÃ LÊN WEB |
| Kho theo buổi | `dinh_muc` (dịch vụ × vật tư), phiếu vật tư theo buổi (0310) | Bấm "Kết thúc buổi" thì trừ kho ngay (0410). Thiếu tồn thì phiếu vẫn đóng, cờ `chua_tru_kho` | ĐÃ LÊN WEB |
| Báo động | `canh_bao` (0431), quét 15 phút | Chỉ hiện trên phần mềm, không gửi Zalo | ĐÃ LÊN WEB 25/12 |
| Nhật ký sửa / xoá | `nhat_ky_sua` (0434) | Chỉ thêm, không ai sửa / xoá được | ĐÃ LÊN WEB 25/12 |
| Đối chiếu nội bộ 23h | `quet_noi_bo` (0436) | Đã thu trên hoá đơn ↔ tổng thanh toán; sổ quỹ ↔ thanh toán | ĐÃ LÊN WEB 25/12 |
| Công tắc chặn nợ / cọc | `cau_hinh` (0369): `no.khoa_dat_lich_nhom3`, `no.chan_chot_thieu_tra_truoc`, `coc.chan_khi_khong_lich` | Mặc định 0 = chỉ cảnh báo, chưa chặn ai | Bật chặn: CHƯA LÀM (Đợt 3, chờ chị) |

**CRM nối sang Kế toán ở đâu:** `hoa_don.lead_id` → báo cáo kênh đọc hoá đơn và `thanh_toan`. Marketing **không tự nhập** khách đến hay doanh thu; số đó lấy từ lịch hẹn và hoá đơn do quầy ghi (luật SOP 0036).

---

## 6. Lỗ hổng / dữ liệu chưa nối

| # | Lỗ hổng | Ảnh hưởng | Trạng thái |
|---|---|---|---|
| L1 | Hai danh sách nguồn (`khach_hang.nguon` 5 mã ↔ `nguon_lead` 12 mã), tên lệch nhau | Báo cáo khách theo nguồn và báo cáo Marketing ra số khác nhau | CHƯA LÀM |
| L2 | Khách cũ đến lại làm dịch vụ cũ / walk-in: không sinh lead, không ghi nguồn lần quay lại | Không đo được tỉ lệ quay lại theo kênh | CHƯA LÀM |
| L3 | `bc_pheu_lead` cộng tiền hoàn thành dương, tính COD | Phễu và ROAS cao hơn thật khi có hoàn / COD | ĐANG LÀM (0440) |
| L4 | Ba màn báo cáo Marketing, ba cách tính thực thu | Dễ trích nhầm số | Chờ chị chọn màn chính |
| L5 | `chi_phi_qc_ngay` không có cột chi nhánh | Lọc chi nhánh phải suy qua chiến dịch; chiến dịch dùng chung cộng vào mọi chi nhánh | ĐANG LÀM (0441) |
| L6 | Lead fallback về `phu_trach_lead_id` khi không ai trực | Lead có thể rơi vào người đang nghỉ | Chưa kiểm trên DB |
| L7 | Đồng bộ Pancake chạy trên máy văn phòng | Máy tắt thì ngừng (đã có cảnh báo khi ngừng quá 30 phút) | ĐÃ LÊN WEB (cảnh báo) |
| L8 | Bình luận page không về phần mềm, chỉ có tin Messenger | Sót khách hỏi ở bình luận | CHƯA LÀM |
| L9 | Zalo OA: có màn cài đặt, chưa gửi tin thật | Nhắc lịch, tái khám vẫn gọi tay | CHƯA LÀM (Đợt 3) |
| L10 | Lead form Meta chưa về Hộp Lead | Lead form phải nhập tay | CHƯA LÀM |
| L11 | Chưa gửi số gộp sang MSC OS | MSC không xem được phễu AMIA | CHƯA LÀM (Đợt 3) |
| L12 | Chữ "Doanh thu" kiểu cũ còn ở nhiều báo cáo (mục C.3) | Dễ hiểu nhầm Doanh số với Doanh thu đã thực hiện | CHƯA LÀM |
| L13 | "Thực thu" / "Doanh số" ở màn Marketing tính theo lead phát sinh trong kỳ (kể cả tiền thu sau kỳ), Kế toán tính theo ngày thu | Cùng chữ, khác số; không cộng chung được | Chờ chị chốt tên (câu 6) |

### CÂU CẦN SẾP CHỐT

1. **Người nhận lead Vinh thay Thùy Dương** là ai? Đồng thời: ai đang là "Phụ trách lead" (`phu_trach_lead_id`) của Vinh? Nếu là Thùy Dương thì cần đổi, kẻo lead vẫn rơi về chị ấy dù đã tắt trực. Ai là người theo dõi lead Vinh để nhận chuông quá SLA?
2. **Nguồn khách lấy danh sách nào làm gốc**: 5 mã trên hồ sơ khách hay 12 nguồn lead? Đề xuất: dùng `nguon_lead` làm gốc, 5 mã cũ quy đổi sang. Kèm theo: khách cũ quay lại làm dịch vụ cũ có cần ghi nguồn của lần quay lại không?
3. **MKT1**: cho vai Marketing thấy chi phí QC, CPL, CAC ở màn theo kênh (như màn Phễu đang cho)? Doanh số / thực thu vẫn ẩn.
4. **MKT2**: đồng ý sửa thực thu của Phễu khi có hoàn tiền / COD (migration 0440)?
5. Ba báo cáo Marketing (theo kênh, Phễu, Báo cáo marketing cũ): giữ **màn nào làm chính**, màn nào ẩn khỏi menu?
6. Đổi tên cho đúng bộ tên chị Dung: "Doanh thu thực thu" ở Phễu và "Thực thu" / "Doanh số" ở màn theo kênh → "Thực thu từ lead" / "Doanh số từ lead" (để không trùng chữ với Thực thu của Kế toán, vì phạm vi khác; màn Báo cáo marketing cũ đã dùng "Thực thu từ lead"); "Doanh thu" ở màn Đối tác, BaoCaoGap và các báo cáo cũ → "Doanh số" hoặc "Doanh thu đã thực hiện" tuỳ nghĩa; "Quẹt thẻ" → "Thẻ ngân hàng (POS)"?
7. Chi phí QC có tách theo chi nhánh không (migration 0441), hay giữ cách chia qua chiến dịch?
8. Cấp quyền app Meta để lead form tự về Hộp Lead? (Người có quyền Admin Business làm; gửi riêng, không đăng nhóm.)
9. **Đợt 3 CRM**: (a) bật Zalo OA gửi tin tới khách (tốn tiền nhà cung cấp, mẫu tin chị duyệt); (b) bật công tắc chặn `no.khoa_dat_lich_nhom3`, `no.chan_chot_thieu_tra_truoc`, `coc.chan_khi_khong_lich`; (c) gửi số gộp (không SĐT, không nội dung hội thoại) sang MSC OS. Làm cái nào trước?

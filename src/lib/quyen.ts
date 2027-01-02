// Vai trò và quyền. Một nơi duy nhất: menu, trang, Server Action đều hỏi ở đây.
// ASSUMPTION: ma trận quyền dưới đây là đề xuất mặc định theo vai trò SalonHero đang dùng (Quản lý / Leader, Thu ngân, Thủ kho, Bác sĩ, Kế toán, Tư vấn, Marketing, Nhà đầu tư) + Lễ tân + Chuyên viên trị liệu.
// Chủ chốt lại thì chỉ sửa bảng này.

import { ganSalonHero } from "@/lib/quyen-salonhero";

export const VAI_TRO = ["chu", "ky_thuat", "quan_ly", "nhan_su", "le_tan", "thu_ngan", "tu_van", "bac_si", "ktv", "thu_kho", "ke_toan", "marketing", "nha_dau_tu", "nhan_vien", "chi_xem"] as const;
export type VaiTro = (typeof VAI_TRO)[number];

export const NHAN_VAI_TRO: Record<VaiTro, string> = {
  chu: "Chủ",
  ky_thuat: "Kỹ thuật",
  quan_ly: "Quản lý / Leader",
  nhan_su: "Nhân sự (HCNS)",
  le_tan: "Lễ tân",
  thu_ngan: "Thu ngân",
  tu_van: "Tư vấn",
  bac_si: "Bác sĩ",
  ktv: "Chuyên viên trị liệu",
  thu_kho: "Thủ kho",
  ke_toan: "Kế toán",
  marketing: "Marketing",
  nha_dau_tu: "Nhà đầu tư",
  nhan_vien: "Nhân viên",
  chi_xem: "Chỉ xem (giám sát)",
};

export type Quyen =
  | "khach.xem" | "khach.sua" | "khach.nhap" | "khach.xuat" | "khach.sdt" | "khach.email"
  | "hoso.xem" | "hoso.sua" | "anh.xem" | "anh.them"
  | "lich.xem" | "lich.sua" | "lich.xuat"
  | "ban.xem" | "ban.tao" | "ban.huy" | "ban.sua" | "ban.giamgia" | "ban.sua_khoa" | "ban.toan_co_so" | "ban.tip" | "no.thu" | "no.xoa" | "hd.vat" | "hd.ke_toan" | "hd.bo_ke_toan"
  | "the.xem" | "the.thuchien" | "the.dieuchinh"
  | "danhmuc.xem" | "danhmuc.sua" | "danhmuc.them"
  | "kho.xem" | "kho.nhap" | "kho.duyet" | "ky.khoa" | "ky.mo_lai"
  | "phieu.xem" | "phieu.chidinh" | "phieu.cap" | "phieu.nhan" | "phieu.doichieu"
  | "baocao.xem" | "baocao.tien" | "baocao.tong" | "baocao.ds_tong"
  | "baocao.xem_tong" | "baocao.tien_tong" | "baocao.xem_ds_tong" // PHÁI SINH (không lưu, không cấp riêng): có cả xem + tổng / cả tiền + tổng. Để menu, thẻ chức năng (danh sách "một trong các quyền") biểu diễn được "cần cả hai".
  | "quy.xem" | "quy.ghi" | "quy.dao"
  | "mua.xem" | "mua.tao" | "mua.duyet"
  | "viec.tatca" | "dexuat.duyet" | "wiki.sua"
  | "noibo.dung"
  | "mkt.xem" | "mkt.sua" | "mkt.duyet" | "lead.xu_ly" | "vb.xem" | "vb.soan" | "vb.duyet"
  | "cong.xem" | "cong.sua" | "nghi.duyet" | "nghi.duyet_bgd" | "luong.xem" | "luong.sua" | "luong.duyet"
  | "nhanvien.quanly" | "hr.hoso" | "qt.sua"
  | "kn.ghi" | "kn.duyet" | "bc.bao" | "bc.xu_ly"
  | "tongquan.xem"
  | "ban.lui_ngay" // Lùi ngày hoá đơn ở Thu ngân (rà soát 24/12/2026, việc 5): chỉ Chủ và Kế toán; Kỹ thuật, Quản lý cũng không. Không nằm trong TAT_CA; cấp người khác bằng tích quyền riêng.
  | "gia_von.xem" // Giá vốn / giá nhập / lãi / giá trị kho (rà soát 24/12/2026): CHỈ Chủ (CEO), kể cả Kỹ thuật cũng không. Không nằm trong TAT_CA nên Quản lý không tự có; cấp người khác bằng danh sách quyền riêng hoặc VAI_XEM_GIA_VON_THEM.
  | "mkt.quan_tri" // Quản trị phòng Marketing (0486): nghiệm thu, giao KPI tháng, khoá sổ KPI, duyệt kế hoạch / thanh toán outsource. KHÔNG nằm trong TAT_CA: Quản lý / Leader chi nhánh và Kỹ thuật không tự có; chỉ cấp bằng tích quyền riêng (ánh xạ "trưởng phòng / quản lý trực tiếp" MKT).
  | "mkt.tai_tai_nguyen" // Tải tài nguyên lên Kho tài nguyên MKT (0488): như mkt.quan_tri, chỉ khi danh sách riêng ghi rõ; Chủ / quản trị phòng luôn được (tính ở nguoiThaoTac). Nhà đầu tư / Chỉ xem không bao giờ.
  | "tragop.xem" | "tragop.lap" // Trả góp theo kỳ (0481): xem lịch + tiến độ / lập, huỷ lịch. Cấp theo VAI_TRA_GOP (không nằm trong TAT_CA), xem quyenHieuLuc.
  | "hethong.phanquyen";

// Quyền quản trị hệ thống (tài khoản, vai trò, phân quyền, cài đặt) chỉ Chủ và Kỹ thuật nắm; không nằm trong TAT_CA của Quản lý / Leader.
// Chủ (chị Lâm chốt lại 28/10/2026, trước đó bỏ 26/10): người sở hữu, nhìn toàn cảnh điều hành và tự phân quyền, cài đặt hệ thống. Khác Kỹ thuật ở chỗ KHÔNG được bỏ qua quy tắc "người lập không tự duyệt".
const TAT_CA: Quyen[] = [
  "khach.xem", "khach.sua", "khach.nhap", "khach.xuat", "khach.sdt", "khach.email", "lich.xuat", "ban.giamgia", "ban.sua_khoa", "ban.toan_co_so", "ban.tip", "hoso.xem", "hoso.sua", "anh.xem", "anh.them", "lich.xem", "lich.sua",
  "ban.xem", "ban.tao", "ban.huy", "ban.sua", "no.thu", "hd.vat", "hd.ke_toan", "the.xem", "the.thuchien", "the.dieuchinh", "danhmuc.xem", "danhmuc.sua", "danhmuc.them",
  "kho.xem", "kho.nhap", "kho.duyet", "ky.khoa", "ky.mo_lai", "phieu.xem", "phieu.chidinh", "phieu.cap", "phieu.nhan", "phieu.doichieu", "baocao.xem", "baocao.tien", "baocao.tong", "baocao.ds_tong", "nhanvien.quanly", "hr.hoso", "qt.sua", "kn.ghi", "kn.duyet", "bc.bao", "bc.xu_ly", "tongquan.xem", "quy.xem", "quy.ghi", "quy.dao", "mua.xem", "mua.tao", "mua.duyet", "viec.tatca", "dexuat.duyet", "wiki.sua",
  "cong.xem", "cong.sua", "nghi.duyet", "nghi.duyet_bgd", "luong.xem", "luong.sua", "luong.duyet", "noibo.dung",
  "mkt.xem", "mkt.sua", "mkt.duyet", "lead.xu_ly", "vb.xem", "vb.soan", "vb.duyet",
];

const MAC_DINH_CU: Record<VaiTro, Quyen[]> = {
  // "no.xoa" = Xoá nợ / điều chỉnh nợ: SalonHero reportCustomer.customerDebt.delete chỉ Chủ có (câu 3, 03/11/2026). Không nằm trong TAT_CA nên Quản lý và quyền riêng không cấp được.
  // "quy.dao" = Đảo (xoá) phiếu sổ quỹ: SalonHero reportFinancial.cost.delete chỉ Kế toán + Chủ (nối đợt 2, 03/11/2026). Có trong TAT_CA (Kỹ thuật cấp riêng được) nhưng vai có bản SalonHero lấy theo ma trận → Quản lý, Thu ngân… không có, Kế toán có.
  // "hd.bo_ke_toan" = Bỏ xác nhận với Kế toán (chị Lâm 10/11/2026: "cần nút bỏ xác nhận"): chỉ Chủ và Kỹ thuật, như "no.xoa" không nằm trong TAT_CA nên Quản lý / quyền riêng không cấp được.
  chu: [...TAT_CA, "hethong.phanquyen", "no.xoa", "hd.bo_ke_toan", "gia_von.xem"],
  ky_thuat: [...TAT_CA, "hethong.phanquyen", "no.xoa", "hd.bo_ke_toan"], // KHÔNG có "gia_von.xem": giá vốn, lợi nhuận chỉ cho Chủ (Sếp, 24/12/2026)
  quan_ly: TAT_CA,
  nhan_su: ["tongquan.xem", "khach.xem", "khach.sdt", "khach.email", "lich.xem", "danhmuc.xem", "baocao.xem", "noibo.dung", "viec.tatca", "cong.xem", "cong.sua", "nghi.duyet", "luong.xem", "luong.sua", "hr.hoso", "vb.xem", "vb.soan", "mkt.xem"],
  le_tan: ["khach.xem", "khach.sdt", "khach.sua", "lich.xem", "lich.sua", "ban.xem", "the.xem", "danhmuc.xem", "noibo.dung", "lead.xu_ly", "vb.xem", "vb.soan", "kn.ghi", "bc.bao"],
  thu_ngan: ["tongquan.xem", "khach.xem", "khach.sua", "lich.xem", "lich.sua", "ban.xem", "ban.tao", "no.thu", "hd.vat", "the.xem", "danhmuc.xem", "baocao.xem", "baocao.tien", "noibo.dung", "vb.xem", "vb.soan", "kn.ghi", "bc.bao"], // SalonHero: Thu ngân đặt/sửa lịch (booking create+update)
  tu_van: ["khach.xem", "khach.sua", "lich.xem", "lich.sua", "ban.xem", "ban.tao", "the.xem", "danhmuc.xem", "noibo.dung", "lead.xu_ly", "vb.xem", "vb.soan", "kn.ghi", "bc.bao"],
  bac_si: ["khach.xem", "khach.sua", "hoso.xem", "hoso.sua", "anh.xem", "anh.them", "lich.xem", "the.xem", "the.thuchien", "danhmuc.xem", "phieu.xem", "phieu.chidinh", "noibo.dung", "bc.bao", "bc.xu_ly"], // SalonHero: Bác sĩ thêm/sửa khách (customer create+update)
  ktv: ["khach.xem", "khach.sua", "hoso.xem", "anh.xem", "anh.them", "lich.xem", "lich.sua", "the.xem", "the.thuchien", "danhmuc.xem", "phieu.xem", "phieu.nhan", "noibo.dung", "bc.bao"], // SalonHero: Nhân viên/Tư vấn đặt lịch và thêm/sửa khách (booking+customer create/update)
  thu_kho: ["tongquan.xem", "danhmuc.xem", "kho.xem", "kho.nhap", "phieu.xem", "phieu.cap", "phieu.doichieu", "mua.xem", "mua.tao", "noibo.dung"],
  ke_toan: ["tongquan.xem", "khach.xem", "khach.sua", "lich.xem", "ban.xem", "no.thu", "hd.vat", "hd.ke_toan", "danhmuc.xem", "danhmuc.them", "kho.xem", "kho.duyet", "ky.khoa", "ky.mo_lai", "baocao.xem", "baocao.tien", "phieu.xem", "quy.xem", "quy.ghi", "mua.xem", "dexuat.duyet", "cong.xem", "luong.xem", "luong.sua", "noibo.dung", "vb.xem"], // SalonHero: Kế toán xem lịch, thêm/sửa khách (booking read, customer create+update)
  marketing: ["tongquan.xem", "khach.xem", "khach.sua", "lich.xem", "danhmuc.xem", "baocao.xem", "noibo.dung", "mkt.xem", "mkt.sua", "lead.xu_ly", "vb.xem", "vb.soan"], // SalonHero: Marketing CSKH thêm/sửa khách (customer create+update)
  nha_dau_tu: ["tongquan.xem", "baocao.xem", "baocao.tien"],
  nhan_vien: ["noibo.dung"],
  // Chỉ xem (chị Lâm 9/11/2026, tài khoản anh Tú hcns@mscvn.com, giống vai "chi_xem" bên MSC OS): xem mọi màn, không ghi được gì.
  // Chỉ có quyền XEM nên mọi hành động ghi (đòi quyền sửa) tự bị từ chối; thêm lưới ở auth.ts (kiemQuyen/kiemNoiBo) và middleware (API ghi). Không có lương, không quản trị.
  // "ban.toan_co_so" (24/12/2026, việc 9): chiHoaDonCuaMinh nay chặn mọi người thiếu quyền này, nên Chỉ xem (giám sát, xem mọi màn) cần có để xem hoá đơn toàn cơ sở như trước. Chỉ là quyền đọc.
  chi_xem: ["tongquan.xem", "khach.xem", "khach.sdt", "khach.email", "hoso.xem", "anh.xem", "lich.xem", "ban.xem", "ban.toan_co_so", "the.xem", "danhmuc.xem", "kho.xem", "phieu.xem", "baocao.xem", "baocao.tien", "quy.xem", "mua.xem", "noibo.dung", "viec.tatca", "mkt.xem", "vb.xem", "cong.xem"],
};
/** Quyền vai "Chỉ xem" còn được dùng TRONG Server Action (đọc, tìm kiếm). Quyền khác trong action đều bị chặn. */
export const QUYEN_DOC: readonly Quyen[] = ["tongquan.xem", "khach.xem", "khach.sdt", "khach.email", "hoso.xem", "anh.xem", "lich.xem", "ban.xem", "ban.toan_co_so", "the.xem", "danhmuc.xem", "kho.xem", "phieu.xem", "baocao.xem", "baocao.tien", "baocao.tong", "quy.xem", "mua.xem", "viec.tatca", "mkt.xem", "vb.xem", "cong.xem"];

/** Chị Lâm 29/10: quyền các vai có bản SalonHero lấy THEO ma trận SalonHero (quyen-salonhero.ts); vai riêng của AMIA giữ mặc định. */
export const QUYEN_THEO_VAI_TRO = Object.fromEntries((Object.keys(MAC_DINH_CU) as VaiTro[]).map((v) => [v, ganSalonHero(v, MAC_DINH_CU[v])])) as Record<VaiTro, Quyen[]>;
// BẢN CHỐT 02/12/2026 (chị Lâm): "Lễ tân kiêm thu ngân" — lễ tân nhận tiền, lập phiếu thu, đối soát. Lễ tân có thêm toàn bộ quyền của Thu ngân (thêm, không bớt quyền cũ).
// Vai "Thu ngân" GIỮ NGUYÊN để tài khoản đang dùng không hỏng; chị muốn bỏ hẳn thì chuyển người sang Lễ tân rồi ẩn vai.
// Trừ quyền lương / hệ thống và hai quyền BẢN CHỐT mục I giữ cho quản trị / giám đốc chi nhánh / kế toán trưởng: xuất danh sách khách và sửa danh mục (kể cả khi thu ngân đang có theo ma trận SalonHero).
const KHONG_CHO_LE_TAN: readonly Quyen[] = ["khach.xuat", "danhmuc.sua"];
QUYEN_THEO_VAI_TRO.le_tan = [...new Set([...QUYEN_THEO_VAI_TRO.le_tan, ...QUYEN_THEO_VAI_TRO.thu_ngan.filter((q) => !KHONG_CHO_LE_TAN.includes(q) && !q.startsWith("luong.") && !q.startsWith("hethong."))])];

// "danhmuc.them" = THÊM MỚI dịch vụ / gói thẻ (chị Lâm 04/12/2026: "chỉ có chị Thúy và kế toán mới được thêm"). Mặc định chỉ vai Kế toán, Chủ, Kỹ thuật;
// chị Thúy có bằng quyền riêng. Vai khác (kể cả Quản lý) còn danhmuc.sua thì vẫn sửa dịch vụ đang có.
// Chị Lâm 11/12/2026: chỉ Chủ và Kế toán được khoá / mở lại sổ (Kỹ thuật giữ đủ quyền để gỡ lỗi), Quản lý không còn "ky.khoa", "ky.mo_lai".
const KHONG_CHO_QUAN_LY: readonly Quyen[] = ["danhmuc.them", "ky.khoa", "ky.mo_lai"];
QUYEN_THEO_VAI_TRO.quan_ly = QUYEN_THEO_VAI_TRO.quan_ly.filter((q) => !KHONG_CHO_QUAN_LY.includes(q));
// Chị Lâm 11/12/2026: Tư vấn chỉ thấy hoá đơn mình lập (ma trận SalonHero đang cho xem toàn cơ sở).
QUYEN_THEO_VAI_TRO.tu_van = QUYEN_THEO_VAI_TRO.tu_van.filter((q) => q !== "ban.toan_co_so");
// Chủ phòng khám 18/12/2026 16:5x: "cho tư vấn xem doanh số tổng luôn". Tư vấn xem được DOANH SỐ TỔNG của cơ sở ("baocao.ds_tong") nhưng KHÔNG có "baocao.tong"
// (hoa hồng mọi người, giá vốn / giá nhập, kho, chi phí, đối soát tài chính, báo cáo nhân sự vẫn đóng) và KHÔNG có "baocao.tien". Thêm SAU ganSalonHero vì "baocao.xem" nằm trong ánh xạ SalonHero
// (vai "sale" của SalonHero không có báo cáo) nên đặt ở MAC_DINH_CU sẽ bị bỏ.
QUYEN_THEO_VAI_TRO.tu_van = [...new Set([...QUYEN_THEO_VAI_TRO.tu_van, "baocao.xem", "baocao.ds_tong"] as Quyen[])];

/** "baocao.tong" = xem SỐ TỔNG của cả cơ sở / chi nhánh: doanh số tổng, giá mua / giá vốn vật tư, kho (kế toán đề nghị 12/12/2026).
 *  Chủ phòng khám chốt 12/12/2026: chỉ các vai VAI_XEM_TONG mới tự có (mặc định và khi suy cho danh sách riêng cũ). Mọi vai khác (Tư vấn, Bác sĩ, Chuyên viên trị liệu,
 *  Nhân sự, Marketing, Thủ kho, Nhân viên…) chỉ xem doanh số CÁ NHÂN; chỉ có số tổng khi danh sách riêng ghi rõ "baocao.tong" (màn Phân quyền tích tay). */
// RÀ SOÁT 24/12/2026 (việc 9, đã chốt): bỏ "thu_ngan", "le_tan" khỏi VAI_XEM_TONG — quầy không thấy hoa hồng mọi người, doanh số tổng, kho, công nợ tổng.
// Việc hằng ngày của quầy (Hoá đơn trong ngày, Theo thu ngân / đối chiếu sổ quỹ của CHI NHÁNH MÌNH, 7 ngày gần nhất) mở bằng cờ "quay" ở lib/bao-cao-muc (cần "baocao.tien" + "no.thu").
// Ai cần lại số tổng: tích tay "baocao.tong" ở màn Phân quyền cho từng người.
export const VAI_XEM_TONG: readonly VaiTro[] = ["chu", "ky_thuat", "quan_ly", "ke_toan", "nha_dau_tu", "chi_xem"];
export const AN_TONG = "baocao.an_tong";
const themTong = (vt: VaiTro, ds: Quyen[], an: boolean): Quyen[] => {
  const r = ds.filter((q) => q !== "baocao.xem_tong" && q !== "baocao.tien_tong" && q !== "baocao.xem_ds_tong" && !(an && q === "baocao.tong"));
  if (!an && VAI_XEM_TONG.includes(vt) && !r.includes("baocao.tong") && (r.includes("baocao.xem") || r.includes("baocao.tien"))) r.push("baocao.tong");
  if (r.includes("baocao.tong")) { if (r.includes("baocao.xem")) r.push("baocao.xem_tong"); if (r.includes("baocao.tien")) r.push("baocao.tien_tong"); }
  // Phái sinh cho menu / thẻ chức năng: xem báo cáo + (số tổng đầy đủ hoặc chỉ doanh số tổng).
  if (r.includes("baocao.xem") && (r.includes("baocao.tong") || r.includes("baocao.ds_tong"))) r.push("baocao.xem_ds_tong");
  return r;
};
// Kế toán trưởng 16/12/2026: "thu ngân hoặc những bộ phận khác cấm không được tự sửa hoặc hủy, mà phải thông qua kế toán".
// Sửa (mở lại về nháp) / huỷ hoá đơn đã chốt: chỉ vai Kế toán (cùng Chủ, Kỹ thuật). Quản lý, Nhà đầu tư… bỏ, kể cả khi danh sách quyền riêng có ghi.
export const CHI_KE_TOAN: readonly Quyen[] = ["ban.sua", "ban.huy"];
for (const v of VAI_TRO) if (v !== "ke_toan" && v !== "chu" && v !== "ky_thuat") QUYEN_THEO_VAI_TRO[v] = QUYEN_THEO_VAI_TRO[v].filter((q) => !CHI_KE_TOAN.includes(q));
for (const v of VAI_TRO) QUYEN_THEO_VAI_TRO[v] = themTong(v, QUYEN_THEO_VAI_TRO[v].filter((q) => VAI_XEM_TONG.includes(v) || q !== "baocao.tong"), false);

// RÀ SOÁT 24/12/2026 (chị Flora + Sếp chốt ưu tiên): đóng "cửa rút tiền tại quầy". Vai tuyến đầu không tự cấp / điều chỉnh thẻ tiền, không nhập khách (cộng điểm),
// không sửa danh mục (giá, tài khoản), không ghi sổ quỹ, không xem lương — kể cả khi ma trận SalonHero hay danh sách quyền riêng có ghi.
export const VAI_TUYEN_DAU: readonly VaiTro[] = ["thu_ngan", "le_tan", "tu_van", "ktv", "bac_si", "marketing"];
export const KHONG_CHO_TUYEN_DAU: readonly Quyen[] = ["the.dieuchinh", "khach.nhap", "danhmuc.sua", "quy.ghi", "luong.xem", "luong.sua", "luong.duyet"];
const boTuyenDau = (vt: VaiTro, ds: Quyen[]) => (VAI_TUYEN_DAU.includes(vt) ? ds.filter((q) => !KHONG_CHO_TUYEN_DAU.includes(q)) : ds);
// Nhà đầu tư THẬT SỰ chỉ xem (rà soát 24/12/2026): không lấy theo ma trận SalonHero "investor" (có sửa hoá đơn, lương…), chỉ giữ quyền đọc.
const PHAI_SINH_DOC: readonly Quyen[] = ["ban.toan_co_so", "baocao.ds_tong", "baocao.xem_tong", "baocao.tien_tong", "baocao.xem_ds_tong"];
const chiDoc = (vt: VaiTro, ds: Quyen[]) => (vt === "nha_dau_tu" ? ds.filter((q) => (QUYEN_DOC.includes(q) || PHAI_SINH_DOC.includes(q)) && !q.startsWith("luong.")) : ds);
/** Giá vốn: ngoài Chủ / Kỹ thuật, vai nào ghi vào đây thì cả vai được xem. CHỜ SẾP CHỐT 3 câu (24/12/2026) — bật bằng cách thêm "quan_ly" (QL chi nhánh),
 *  "ke_toan" (cả kế toán viên; nếu chỉ kế toán trưởng thì để trống và tích quyền riêng "gia_von.xem" cho chị ấy), "thu_kho" (thấy giá nhập khi nhập/mua). */
export const VAI_XEM_GIA_VON_THEM: readonly VaiTro[] = [];
/** Lương: Quản lý chi nhánh có xem lương không — CHỜ SẾP CHỐT (câu 1, 24/12/2026). Mặc định KHÔNG (lương đã chuyển sang MSC OS); đổi thành true để trả lại. */
export const QUAN_LY_XEM_LUONG = false;
const boLuongQuanLy = (vt: VaiTro, ds: Quyen[]) => (vt === "quan_ly" && !QUAN_LY_XEM_LUONG ? ds.filter((q) => !q.startsWith("luong.")) : ds);
for (const v of VAI_TRO) {
  QUYEN_THEO_VAI_TRO[v] = boLuongQuanLy(v, chiDoc(v, boTuyenDau(v, QUYEN_THEO_VAI_TRO[v])));
  if (VAI_XEM_GIA_VON_THEM.includes(v) && !QUYEN_THEO_VAI_TRO[v].includes("gia_von.xem")) QUYEN_THEO_VAI_TRO[v].push("gia_von.xem");
}

// Lùi ngày hoá đơn (rà soát 24/12/2026, việc 5): thêm SAU ganSalonHero và các bộ lọc (đặt ở MAC_DINH_CU sẽ bị ma trận SalonHero bỏ). Chỉ Chủ và Kế toán.
export const VAI_LUI_NGAY: readonly VaiTro[] = ["chu", "ke_toan"];
for (const v of VAI_LUI_NGAY) if (!QUYEN_THEO_VAI_TRO[v].includes("ban.lui_ngay")) QUYEN_THEO_VAI_TRO[v].push("ban.lui_ngay");

/** Trả góp theo kỳ (0481, chờ Kế toán chốt): XEM = Thu ngân, Tư vấn (chỉ khoản mình phụ trách), Kế toán, Chủ; LẬP / HUỶ lịch = Thu ngân, Kế toán, Chủ.
 *  Theo 2 luật đã chốt: Lễ tân kiêm thu ngân có mọi quyền của Thu ngân (02/12/2026) và Quản lý / Kỹ thuật có mọi quyền nghiệp vụ AMIA → cũng có cả hai.
 *  Cấp thêm người khác bằng tích quyền riêng ở màn Phân quyền. Không đụng giá vốn / lãi. */
export const VAI_TRA_GOP: Record<"tragop.xem" | "tragop.lap", readonly VaiTro[]> = {
  "tragop.xem": ["chu", "ky_thuat", "quan_ly", "ke_toan", "thu_ngan", "le_tan", "tu_van"],
  "tragop.lap": ["chu", "ky_thuat", "quan_ly", "ke_toan", "thu_ngan", "le_tan"],
};
/** Cờ màn Phân quyền tự ghi vào danh sách riêng (như AN_TONG): có cờ = quyền trả góp theo đúng ô tích; danh sách cũ chưa có cờ thì theo vai. */
export const TRA_GOP_THEO_DS = "tragop.theo_ds";
for (const [q, vs] of Object.entries(VAI_TRA_GOP) as ["tragop.xem" | "tragop.lap", readonly VaiTro[]][]) for (const v of vs) if (!QUYEN_THEO_VAI_TRO[v].includes(q)) QUYEN_THEO_VAI_TRO[v].push(q);

export const QUYEN_MAC_DINH = (vt: VaiTro): Quyen[] => QUYEN_THEO_VAI_TRO[vt];

/** Tập quyền thật của một người: Chủ và Kỹ thuật luôn đủ; người khác theo danh sách riêng (nếu Kỹ thuật đã đặt) hoặc mặc định của vai trò.
 *  "hethong.phanquyen" không bao giờ cấp được cho vai trò khác Chủ và Kỹ thuật, dù danh sách riêng có ghi.
 *  "baocao.tong" (số tổng, giá vốn, kho): vai thuộc VAI_XEM_TONG mà danh sách riêng đặt từ trước khi có quyền này đã có "Xem báo cáo" / "Xem số tiền" thì được coi là có,
 *  trừ khi danh sách ghi cờ AN_TONG ("baocao.an_tong", do màn Phân quyền tự ghi khi KHÔNG tích "Xem doanh số tổng…"). Vai khác chỉ có khi danh sách ghi rõ "baocao.tong". */
export function quyenHieuLuc(vt: VaiTro, rieng: readonly string[] | null | undefined): Quyen[] {
  if (vt === "ky_thuat" || vt === "chu") return QUYEN_THEO_VAI_TRO[vt];
  const goc = rieng ? TAT_CA.filter((q) => rieng.includes(q)) : QUYEN_THEO_VAI_TRO[vt];
  const r = themTong(vt, boLuongQuanLy(vt, chiDoc(vt, boTuyenDau(vt, goc.filter((q) => q !== "hethong.phanquyen" && q !== "ban.lui_ngay" && !q.startsWith("tragop.") && (vt === "ke_toan" || !CHI_KE_TOAN.includes(q)))))), !!rieng?.includes(AN_TONG));
  // Giá vốn: theo vai (VAI_XEM_GIA_VON_THEM) hoặc danh sách riêng ghi rõ "gia_von.xem" (Chủ tích cho từng người, ví dụ kế toán trưởng).
  if (!r.includes("gia_von.xem") && (rieng ? rieng.includes("gia_von.xem") : QUYEN_THEO_VAI_TRO[vt].includes("gia_von.xem")) && vt !== "nha_dau_tu" && vt !== "chi_xem") r.push("gia_von.xem");
  if (!rieng && VAI_XEM_GIA_VON_THEM.includes(vt) && !r.includes("gia_von.xem")) r.push("gia_von.xem");
  // Lùi ngày hoá đơn: theo vai (Kế toán) khi không có danh sách riêng, hoặc danh sách riêng ghi rõ "ban.lui_ngay" (màn Phân quyền tích). Nhà đầu tư / Chỉ xem không bao giờ có.
  if (!r.includes("ban.lui_ngay") && (rieng ? rieng.includes("ban.lui_ngay") : QUYEN_THEO_VAI_TRO[vt].includes("ban.lui_ngay")) && vt !== "nha_dau_tu" && vt !== "chi_xem") r.push("ban.lui_ngay");
  // Trả góp (0481): danh sách riêng lưu từ màn Phân quyền (có cờ TRA_GOP_THEO_DS) → đúng ô tích; danh sách cũ (đặt trước khi có quyền này) → theo vai,
  // cộng thêm nếu danh sách ghi rõ. Không có danh sách riêng → theo vai. "Lập" kéo theo "xem". Nhà đầu tư / Chỉ xem không bao giờ có.
  const theoDs = !!rieng?.includes(TRA_GOP_THEO_DS);
  for (const q of ["tragop.xem", "tragop.lap"] as const) if (!r.includes(q) && (theoDs ? rieng!.includes(q) : VAI_TRA_GOP[q].includes(vt) || !!rieng?.includes(q)) && vt !== "nha_dau_tu" && vt !== "chi_xem") r.push(q);
  if (r.includes("tragop.lap") && !r.includes("tragop.xem")) r.push("tragop.xem");
  // Quản trị phòng MKT (0486): chỉ khi danh sách riêng ghi rõ (màn Phân quyền tích). Không theo vai nào; Nhà đầu tư / Chỉ xem không bao giờ có.
  if (!!rieng?.includes("mkt.quan_tri") && !r.includes("mkt.quan_tri") && vt !== "nha_dau_tu" && vt !== "chi_xem") r.push("mkt.quan_tri");
  // Tải tài nguyên lên Kho MKT (0488): cũng chỉ khi danh sách riêng ghi rõ.
  if (!!rieng?.includes("mkt.tai_tai_nguyen") && !r.includes("mkt.tai_tai_nguyen") && vt !== "nha_dau_tu" && vt !== "chi_xem") r.push("mkt.tai_tai_nguyen");
  return r;
}

export type CoQuyen = { vaiTro: VaiTro; quyen: readonly Quyen[] };
export const coQuyen = (nd: CoQuyen | null | undefined, q: Quyen) => !!nd && nd.quyen.includes(q);
/** Tài khoản ngân hàng NHẬN TIỀN / mã QR (rà soát 24/12/2026): chỉ Chủ được thêm / sửa / ẩn / xoá / đặt mặc định.
 *  Thu ngân, Lễ tân, Quản lý, Nhà đầu tư… dù có "danhmuc.sua" (ma trận SalonHero) cũng không, kể cả quyền riêng. Mọi thay đổi ghi nhật ký trước → sau. */
// Chị Flora 24/12/2026 (bản Antigravity + chỉnh 13:4x): "chặn sửa TK ngân hàng / mã QR CHỈ Chủ". Kế toán: cờ chờ Sếp chốt, mặc định TẮT.
export const KE_TOAN_SUA_NGAN_HANG = false;
export const VAI_SUA_NGAN_HANG: readonly VaiTro[] = KE_TOAN_SUA_NGAN_HANG ? ["chu", "ke_toan"] : ["chu"];
/** Đối chiếu / tạo bù phiếu cọc (chị Flora 24/12/2026): màn quản trị riêng, chỉ Chủ và người có "kho.duyet" (kế toán). */
export const duocDoiChieuCoc = (nd: CoQuyen | null | undefined) => !!nd && (nd.vaiTro === "chu" || coQuyen(nd, "kho.duyet"));
export const xemGiaVon = (nd: CoQuyen | null | undefined) => coQuyen(nd, "gia_von.xem");
/** Lùi ngày hoá đơn ở Thu ngân (việc 5, rà soát 24/12/2026): chỉ người có "ban.lui_ngay" (mặc định Chủ, Kế toán). */
export const duocLuiNgay = (nd: CoQuyen | null | undefined) => coQuyen(nd, "ban.lui_ngay");
/** Cài đơn giá hoa hồng theo buổi (phí trị liệu bác sĩ / trị liệu viên, tab "Đơn giá phí trị liệu"): Chủ, Kỹ thuật (như trước) + Kế toán (thêm 01/01/2027).
 *  Kế toán chỉ thấy tab này. Bác sĩ / trị liệu viên chỉ xem hoa hồng của chính mình ở /thu-nhap-cua-toi. */
export const VAI_SUA_PHI_TL: readonly VaiTro[] = ["chu", "ky_thuat", "ke_toan"];
export const duocSuaPhiTl = (nd: { vaiTro: VaiTro } | null | undefined) => !!nd && VAI_SUA_PHI_TL.includes(nd.vaiTro);
export const duocSuaNganHang = (nd: { vaiTro: VaiTro } | null | undefined) => !!nd && VAI_SUA_NGAN_HANG.includes(nd.vaiTro);
/** Thêm ghi chú điều trị (chị Lâm 11/11/2026, nhân viên: "chỗ điện thoại thấy dấu cộng thêm note"): như SalonHero, ai xem được ghi chú và được sửa khách
 *  (chuyên viên trị liệu…) thì ghi thêm được. Sửa ghi chú người khác vẫn cần "hoso.sua"; ghi chú của chính mình thì tự sửa được. Vai Chỉ xem không có khach.sua. */
// Tư vấn (sửa được khách) cũng thêm được ghi chú tình trạng khách (nhóm AVI 23/12/2026).
export const duocThemGhiChu = (nd: CoQuyen | null | undefined) => coQuyen(nd, "hoso.sua") || ((coQuyen(nd, "hoso.xem") || nd?.vaiTro === "tu_van") && coQuyen(nd, "khach.sua"));
/** Tư vấn chỉ mở được hoá đơn do chính mình lập: chi tiết, bản in, Excel, ô tìm kiếm (chị Lâm 11/12/2026). Vai khác giữ nguyên như trước. */
// Rà soát 24/12/2026 (việc 9): trước chỉ chặn Tư vấn nên Marketing (có "ban.xem", không "ban.toan_co_so") tải được Excel MỌI hoá đơn 366 ngày.
// Nay giống màn /hoa-don: ai không có "xem toàn cơ sở" chỉ thấy / in / xuất hoá đơn do mình lập (Tư vấn, Marketing, Chỉ xem, danh sách riêng không tích).
export const chiHoaDonCuaMinh = (nd: CoQuyen) => !coQuyen(nd, "ban.toan_co_so");
/** Người không có số tổng ("baocao.tong") chỉ xem được doanh số của chính mình (chị Lâm 11/12/2026 cho Tư vấn; chủ phòng khám 12/12/2026 mở cho MỌI vai
 *  ngoài VAI_XEM_TONG: Bác sĩ, Chuyên viên trị liệu, Nhân sự, Marketing…). Được tích riêng số tổng thì xem như người khác. */
export const chiDoanhSoCuaMinh = (nd: CoQuyen) => !coQuyen(nd, "baocao.tong");
/** Xem DOANH SỐ TỔNG của cơ sở / chi nhánh (doanh thu, thực thu, số đơn, nợ, KPI chi nhánh): có "baocao.tong" (số tổng đầy đủ) HOẶC "baocao.ds_tong" (chủ phòng khám 18/12/2026: Tư vấn xem doanh số tổng,
 *  nhưng KHÔNG hoa hồng mọi người, giá vốn, kho, chi phí, đối soát). Chỉ dùng cho màn / dòng chỉ có doanh số; mọi chỗ khác vẫn đòi "baocao.tong". */
export const coDoanhSoTong = (nd: CoQuyen | null | undefined) => coQuyen(nd, "baocao.tong") || coQuyen(nd, "baocao.ds_tong");
export const laVaiTro = (v: unknown): v is VaiTro => (VAI_TRO as readonly unknown[]).includes(v);

/** Ai được bấm "Kết thúc (trả khách)" — bước trừ 1 buổi + ghi doanh thu buổi + ra phiếu vật tư (chị Lâm 11/11/2026: "để chuyên viên trị liệu kết thúc thôi").
 *  Chỉ chuyên viên trị liệu (vai "ktv"); Chủ và Kỹ thuật giữ quyền để gỡ lượt kẹt. Thu ngân, Lễ tân, Tư vấn, Kế toán, Quản lý… không bấm được. */
export const VAI_TRO_KET_THUC_BUOI: readonly VaiTro[] = ["ktv", "chu", "ky_thuat"];
export const duocKetThucBuoi = (nd: { vaiTro: VaiTro } | null | undefined) => !!nd && VAI_TRO_KET_THUC_BUOI.includes(nd.vaiTro);

/** Ai được TRỪ BUỔI TRỰC TIẾP (thucHienBuoi, bỏ qua hàng Chờ làm) — chỉ để chỉnh sửa / ghi bù buổi (chị Lâm 11/11/2026: "cứ theo cái luồng hôm qua mà làm").
 *  Mọi người khác (kể cả chuyên viên trị liệu) đi đúng luồng: Gửi chuyên viên làm → Bắt đầu làm → tích bước → Kết thúc mới trừ 1 buổi.
 *  Luôn là tập con của VAI_TRO_KET_THUC_BUOI. */
export const VAI_TRO_TRU_BUOI_TRUC_TIEP: readonly VaiTro[] = ["chu", "ky_thuat"];
export const duocTruBuoiTrucTiep = (nd: { vaiTro: VaiTro } | null | undefined) => !!nd && VAI_TRO_TRU_BUOI_TRUC_TIEP.includes(nd.vaiTro) && duocKetThucBuoi(nd);

/** Danh sách quyền Kỹ thuật được tích chọn cho từng người (không gồm quyền hệ thống), gom theo nhóm cho dễ đọc. */
export const NHOM_QUYEN: { nhom: string; muc: { ma: Quyen; nhan: string }[] }[] = [
  { nhom: "Tổng quan", muc: [{ ma: "tongquan.xem", nhan: "Có dashboard (Tổng quan)" }] },
  { nhom: "Khách hàng", muc: [{ ma: "khach.xem", nhan: "Xem khách" }, { ma: "khach.sua", nhan: "Thêm / sửa khách" }, { ma: "khach.nhap", nhan: "Nhập Excel khách" }, { ma: "khach.xuat", nhan: "Xuất Excel khách" }, { ma: "khach.sdt", nhan: "Xem SĐT khách" }, { ma: "khach.email", nhan: "Xem email khách" }, { ma: "hoso.xem", nhan: "Xem hồ sơ điều trị" }, { ma: "hoso.sua", nhan: "Ghi hồ sơ điều trị" }, { ma: "anh.xem", nhan: "Xem ảnh khách" }, { ma: "anh.them", nhan: "Thêm ảnh khách" }] },
  { nhom: "Lịch hẹn", muc: [{ ma: "lich.xem", nhan: "Xem lịch" }, { ma: "lich.sua", nhan: "Đặt / đổi / huỷ lịch" }, { ma: "lich.xuat", nhan: "Xuất Excel lịch hẹn" }] },
  { nhom: "Bán hàng", muc: [{ ma: "ban.xem", nhan: "Xem hoá đơn" }, { ma: "ban.tao", nhan: "Bán hàng (thu ngân)" }, { ma: "ban.huy", nhan: "Huỷ hoá đơn" }, { ma: "ban.sua", nhan: "Sửa hoá đơn đã chốt (mở lại về nháp)" }, { ma: "ban.giamgia", nhan: "Giảm giá khi bán" }, { ma: "ban.sua_khoa", nhan: "Sửa hoá đơn đã khoá" }, { ma: "ban.toan_co_so", nhan: "Xem hoá đơn toàn cơ sở" }, { ma: "ban.tip", nhan: "Nhập tiền tip" }, { ma: "ban.lui_ngay", nhan: "Lùi ngày hoá đơn (mặc định chỉ Chủ, Kế toán)" }, { ma: "no.thu", nhan: "Thu nợ" }, { ma: "hd.vat", nhan: "Ghi nhận đã xuất hoá đơn VAT" }, { ma: "hd.ke_toan", nhan: "Xác nhận hoá đơn với Kế toán" }] },
  { nhom: "Trả góp theo kỳ", muc: [{ ma: "tragop.xem", nhan: "Xem lịch trả góp (tư vấn chỉ thấy khoản mình phụ trách)" }, { ma: "tragop.lap", nhan: "Lập / huỷ lịch trả góp" }] },
  { nhom: "Thẻ liệu trình", muc: [{ ma: "the.xem", nhan: "Xem thẻ" }, { ma: "the.thuchien", nhan: "Thực hiện buổi" }, { ma: "the.dieuchinh", nhan: "Điều chỉnh / cấp thẻ tay" }] },
  { nhom: "Vật tư & kho", muc: [{ ma: "phieu.xem", nhan: "Xem phiếu cấp vật tư" }, { ma: "phieu.chidinh", nhan: "Bác sĩ chỉ định vật tư" }, { ma: "phieu.cap", nhan: "Kho cấp vật tư" }, { ma: "phieu.nhan", nhan: "Chuyên viên trị liệu nhận vật tư" }, { ma: "phieu.doichieu", nhan: "Đối chiếu phiếu" }, { ma: "kho.xem", nhan: "Xem kho" }, { ma: "kho.nhap", nhan: "Nhập / kiểm kho" }, { ma: "kho.duyet", nhan: "Duyệt kiểm kê, xử lý vật tư, hậu kiểm xuất khẩn cấp" }] },
  { nhom: "Mua hàng", muc: [{ ma: "mua.xem", nhan: "Xem đơn mua, nhà cung cấp, công nợ" }, { ma: "mua.tao", nhan: "Lập đơn mua, nhà cung cấp" }, { ma: "mua.duyet", nhan: "Duyệt / từ chối đơn mua" }] },
  { nhom: "Nơi làm việc", muc: [{ ma: "noibo.dung", nhan: "Dùng Nơi làm việc (việc, chấm công, đề xuất, phiếu của tôi)" }, { ma: "viec.tatca", nhan: "Xem việc và báo cáo ngày của mọi người" }, { ma: "dexuat.duyet", nhan: "Duyệt / từ chối đề xuất" }, { ma: "wiki.sua", nhan: "Viết, sửa Wiki công ty" }, { ma: "qt.sua", nhan: "Cập nhật tiến độ Khung vận hành Kinh doanh (giao việc, hạn, trạng thái)" }] },
  { nhom: "Nhân sự", muc: [{ ma: "cong.xem", nhan: "Xem chấm công, lịch ca, phiếu của mọi người" }, { ma: "cong.sua", nhan: "Phân ca, nhập công tay, khoá tháng, chỉnh phép" }, { ma: "nghi.duyet", nhan: "Duyệt phiếu nghỉ, tăng ca, điều chỉnh công" }, { ma: "nghi.duyet_bgd", nhan: "Duyệt nghỉ từ 4 ngày (Ban Giám đốc)" }, { ma: "luong.xem", nhan: "Xem bảng lương và điều kiện lương" }, { ma: "luong.sua", nhan: "Lập kỳ lương, sửa điều kiện lương, cộng/trừ" }, { ma: "luong.duyet", nhan: "Duyệt kỳ lương" }, { ma: "hr.hoso", nhan: "Hồ sơ nhân sự đầy đủ của mọi người (CCCD, thuế, BHXH, ngân hàng, giấy tờ), nghỉ việc, danh mục phòng ban" }] },
  { nhom: "Khiếu nại & biến chứng", muc: [{ ma: "kn.ghi", nhan: "Ghi nhận và xử lý khiếu nại, ghi làm lại bảo hành" }, { ma: "kn.duyet", nhan: "Duyệt phương án khiếu nại có chi phí, xem mọi vụ việc" }, { ma: "bc.bao", nhan: "Báo dấu hiệu bất thường / biến chứng" }, { ma: "bc.xu_ly", nhan: "Bác sĩ: khám, chẩn đoán, biên bản biến chứng" }] },
  { nhom: "Marketing", muc: [{ ma: "mkt.xem", nhan: "Xem chiến dịch, quảng cáo, nội dung, báo cáo marketing" }, { ma: "mkt.sua", nhan: "Tạo/sửa chiến dịch, quảng cáo, nội dung, link, đối tác" }, { ma: "mkt.duyet", nhan: "Duyệt chiến dịch và nội dung" }, { ma: "lead.xu_ly", nhan: "Nhận và xử lý lead (liên hệ, chuyển thành khách)" }, { ma: "mkt.quan_tri", nhan: "Quản trị phòng Marketing: nghiệm thu, giao KPI, khoá sổ KPI, duyệt kế hoạch (trưởng phòng / quản lý trực tiếp)" }, { ma: "mkt.tai_tai_nguyen", nhan: "Tải tài nguyên lên Kho tài nguyên Marketing (Sếp / quản trị phòng luôn được)" }] },
  { nhom: "Văn bản & Hợp đồng", muc: [{ ma: "vb.xem", nhan: "Xem sổ văn bản, hợp đồng, đồng ý dùng ảnh" }, { ma: "vb.soan", nhan: "Soạn, nộp duyệt, ghi nhận đã ký, lưu bản điện tử" }, { ma: "vb.duyet", nhan: "Duyệt văn bản (vượt ngưỡng chi nhánh thì cần người không gắn chi nhánh)" }] },
  { nhom: "Sổ quỹ", muc: [{ ma: "quy.xem", nhan: "Xem sổ quỹ thu/chi" }, { ma: "quy.ghi", nhan: "Ghi thu/chi, nạp/rút, chuyển quỹ" }, { ma: "quy.dao", nhan: "Đảo (xoá) phiếu thu/chi — như SalonHero chỉ Kế toán và Chủ" }, { ma: "ky.khoa", nhan: "Khoá kỳ kế toán theo tháng" }, { ma: "ky.mo_lai", nhan: "Mở lại kỳ đã khoá (phải ghi lý do)" }] },
  { nhom: "Danh mục & báo cáo", muc: [{ ma: "danhmuc.xem", nhan: "Xem danh mục" }, { ma: "danhmuc.sua", nhan: "Sửa danh mục" }, { ma: "danhmuc.them", nhan: "Thêm mới dịch vụ, gói thẻ" }, { ma: "baocao.xem", nhan: "Xem báo cáo" }, { ma: "baocao.tien", nhan: "Xem số tiền (doanh thu, hoa hồng)" }, { ma: "baocao.tong", nhan: "Xem doanh số tổng và số liệu kho của cơ sở (bỏ tích = chỉ doanh số cá nhân)" }, { ma: "gia_von.xem", nhan: "Xem giá vốn, giá nhập, lãi gộp, giá trị kho (mặc định chỉ Chủ; tích cho kế toán trưởng nếu Chủ cho phép)" }, { ma: "baocao.ds_tong", nhan: "Xem doanh số tổng cơ sở (không gồm hoa hồng, giá vốn, kho)" }, { ma: "nhanvien.quanly", nhan: "Sửa chi nhánh" }] },
];

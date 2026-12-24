// Danh mục MỘT NƠI cho mọi báo cáo: tên, nhóm, mô tả một dòng, báo cáo cần quyền gì.
// Trang Báo cáo, màn chọn báo cáo (TabNhom) và API xuất Excel cùng đọc ở đây, nên ẩn / chặn luôn khớp nhau.
import { coQuyen, type CoQuyen } from "@/lib/quyen";

export type MaNhomBaoCao = "doanh-so" | "nhan-vien" | "dich-vu" | "kho";
export type MucBaoCao = {
  ma: string;
  ten: string;
  nhom: MaNhomBaoCao;
  /** Một dòng: báo cáo này trả lời câu hỏi gì. */
  moTa: string;
  /** Từ khoá thêm (không dấu) cho ô tìm: gõ đúng cách người dùng hay nói vẫn ra. */
  goiY?: string;
  /** Không có số tiền: chỉ cần "Xem báo cáo". Còn lại cần thêm "Xem số tiền". */
  khongTien?: boolean;
  /** Cần "baocao.tong": lộ doanh số tổng của cả cơ sở, giá mua / giá vốn vật tư hoặc là báo cáo kho. */
  can_tong?: boolean;
  /** Báo cáo chỉ gồm doanh số / thu tiền của cơ sở (không hoa hồng, giá vốn, kho): người có "baocao.ds_tong" xem được dù không có "Xem số tiền" và "baocao.tong" (chủ phòng khám 18/12/2026). */
  ds_tong?: boolean;
  /** Cả báo cáo là giá nhập / giá vốn: cần "gia_von.xem" (chỉ Chủ, rà soát 24/12/2026). */
  gia_von?: boolean;
  /** Báo cáo QUẦY (rà soát 24/12/2026, việc 9): Thu ngân / Lễ tân không còn "baocao.tong" nhưng vẫn cần hằng ngày (đối chiếu sổ quỹ, kiểm khách lên đủ hoá đơn).
   *  Người có "Xem số tiền" + "Thu nợ" (no.thu) VÀ gắn một chi nhánh xem được, chỉ chi nhánh mình, chỉ QUAY_SO_NGAY ngày gần nhất (xem khoangQuay). */
  quay?: boolean;
};

export const NHOM_BAO_CAO: { ma: MaNhomBaoCao; ten: string }[] = [
  { ma: "doanh-so", ten: "Doanh số, thu tiền" },
  { ma: "nhan-vien", ten: "Nhân viên" },
  { ma: "dich-vu", ten: "Dịch vụ, thẻ" },
  { ma: "kho", ten: "Kho hàng" },
];

export const MUC_BAO_CAO: MucBaoCao[] = [
  { ma: "doanh-thu", ten: "Doanh số theo ngày", nhom: "doanh-so", moTa: "Thực thu, doanh số, tiền mặt, chuyển khoản, nợ mới theo ngày, tuần, tháng.", goiY: "doanh thu ngay thang", can_tong: true, ds_tong: true },
  { ma: "hoa-don-ngay", ten: "Hoá đơn trong ngày", nhom: "doanh-so", moTa: "Từng hoá đơn dịch vụ, bán hàng trong ngày; kiểm khách đã lên đủ chưa.", can_tong: true, quay: true },
  { ma: "chi-nhanh", ten: "Theo chi nhánh", nhom: "doanh-so", moTa: "So doanh thu, số đơn, còn nợ giữa các chi nhánh.", can_tong: true, ds_tong: true },
  { ma: "khach-hang", ten: "Theo khách hàng", nhom: "doanh-so", moTa: "Khách nào mua nhiều nhất, khách mới và khách quay lại.", can_tong: true },
  { ma: "thu-ngan", ten: "Theo thu ngân", nhom: "doanh-so", moTa: "Mỗi thu ngân thu bao nhiêu, bằng hình thức nào; đối chiếu sổ quỹ.", goiY: "so quy tien mat chuyen khoan", can_tong: true, quay: true },
  { ma: "no", ten: "Khách còn nợ", nhom: "doanh-so", moTa: "Ai đang nợ bao nhiêu, các lần trả nợ; bấm để thu nợ.", goiY: "cong no tra no thu no" },
  { ma: "nhan-vien", ten: "Theo nhân viên", nhom: "nhan-vien", moTa: "Doanh số bán và ca trị liệu của từng người.", goiY: "ktv tri lieu ban hang doanh so nhan vien", can_tong: true },
  { ma: "chi-tiet-ca", ten: "Chi tiết từng ca", nhom: "nhan-vien", moTa: "Từng ca dịch vụ: ai làm, ai bán, khách nào.", goiY: "ca su dung dich vu nhan vien thuc hien nguoi lam ktv ky thuat vien bac si tri lieu tu van" },
  { ma: "hh-thuc-thu", ten: "Hoa hồng thực thu", nhom: "nhan-vien", moTa: "Hoa hồng từng người tính trên tiền khách đã trả.", goiY: "hoa hong luong", can_tong: true },
  { ma: "hh-gioi-thieu", ten: "Hoa hồng giới thiệu", nhom: "nhan-vien", moTa: "Hoa hồng cho người giới thiệu khách." },
  { ma: "danh-gia", ten: "Đánh giá nhân viên", nhom: "nhan-vien", moTa: "Khách chấm mấy sao cho từng nhân viên.", khongTien: true },
  { ma: "ti-le-chot", ten: "Tỉ lệ chốt tư vấn", nhom: "nhan-vien", moTa: "Mỗi tư vấn viên chốt được bao nhiêu phần trăm phiếu.", khongTien: true },
  { ma: "dich-vu", ten: "Theo dịch vụ, sản phẩm", nhom: "dich-vu", moTa: "Dịch vụ, sản phẩm, thẻ nào bán chạy; bấm để xem khách.", can_tong: true },
  { ma: "dung-dich-vu", ten: "Dùng dịch vụ", nhom: "dich-vu", moTa: "Số lượt khách làm dịch vụ, bằng thẻ hay trả tiền.", goiY: "luot khach lam dich vu" },
  { ma: "dung-the-ma", ten: "Thống kê sử dụng d.vụ", nhom: "dich-vu", moTa: "Mỗi mã thẻ, dịch vụ có bao nhiêu khách dùng, bao nhiêu lần." },
  { ma: "lich-su-the", ten: "Lịch sử dùng thẻ", nhom: "dich-vu", moTa: "Từng lần trừ buổi, trừ tiền thẻ của khách.", goiY: "tru the dung the buoi" },
  { ma: "the", ten: "Thẻ còn dư", nhom: "dich-vu", moTa: "Buổi khách đã trả tiền mà chưa làm, số dư thẻ tiền.", goiY: "the con du so du goi lieu trinh" },
  { ma: "voucher", ten: "Hiệu quả voucher", nhom: "dich-vu", moTa: "Voucher nào được dùng, giảm bao nhiêu, mang về bao nhiêu đơn." },
  { ma: "dat-lich", ten: "Đặt lịch", nhom: "dich-vu", moTa: "Lịch hẹn: bao nhiêu lịch, khách đến, huỷ, chưa tới.", khongTien: true },
  { ma: "thoi-gian-dv", ten: "Thời gian dịch vụ", nhom: "dich-vu", moTa: "Ca nào làm quá giờ chuẩn, chuyên viên nào hay quá giờ.", khongTien: true },
  { ma: "chi-phi-dv", ten: "Báo cáo chi phí dịch vụ", nhom: "dich-vu", moTa: "Vật tư và giá vốn mỗi dịch vụ, mỗi ca.", goiY: "gia von vat tu chi phi", can_tong: true, gia_von: true },
  { ma: "nhap-xuat-kho", ten: "Nhập xuất kho hàng", nhom: "kho", moTa: "Tồn đầu, nhập, xuất, tồn cuối của từng mặt hàng.", can_tong: true },
  { ma: "nhap-kho", ten: "Báo cáo nhập kho", nhom: "kho", moTa: "Hàng nhập từ nhà cung cấp, giá nhập, phiếu nhập.", can_tong: true, gia_von: true },
  { ma: "xuat-kho", ten: "Xuất kho bởi nhân viên", nhom: "kho", moTa: "Ai xuất gì ra khỏi kho, vào lúc nào.", can_tong: true, gia_von: true },
  { ma: "ban-san-pham", ten: "Sản phẩm đã bán", nhom: "kho", moTa: "Sản phẩm bán ra, số lượng và tiền.", can_tong: true },
  { ma: "ton-lo", ten: "Báo cáo tồn theo lô hàng", nhom: "kho", moTa: "Còn bao nhiêu mỗi lô, lô nào sắp hết hạn.", khongTien: true, can_tong: true },
];

const THEO_MA = new Map(MUC_BAO_CAO.map((m) => [m.ma, m]));
export const timMucBaoCao = (ma: string | undefined | null) => (ma ? THEO_MA.get(ma) : undefined);

/** Số ngày gần nhất người quầy (không "baocao.tong") xem được ở báo cáo quầy: hôm nay và 6 ngày trước. */
export const QUAY_SO_NGAY = 7;
type NguoiXemBc = CoQuyen & { chiNhanhId?: string | null };
/** Người quầy: có "Xem số tiền" + "Thu nợ", gắn đúng một chi nhánh, KHÔNG có số tổng. Tài khoản không gắn chi nhánh thì không mở theo đường này (an toàn). */
export const laNguoiQuay = (nd: NguoiXemBc) => !coQuyen(nd, "baocao.tong") && coQuyen(nd, "baocao.tien") && coQuyen(nd, "no.thu") && !!nd.chiNhanhId;
const cong = (d: string, n: number) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/** Khoảng ngày thật được đọc: người có "baocao.tong" hoặc báo cáo không phải quầy thì giữ nguyên; người quầy thì kẹp vào QUAY_SO_NGAY ngày gần nhất. */
export function khoangQuay(nd: NguoiXemBc, m: MucBaoCao | undefined, tu: string, den: string, homNay: string): { tu: string; den: string; kep: boolean } {
  if (!m?.quay || coQuyen(nd, "baocao.tong")) return { tu, den, kep: false };
  const dau = cong(homNay, -(QUAY_SO_NGAY - 1));
  const d2 = den > homNay ? homNay : den < dau ? dau : den;
  const t2 = tu < dau ? dau : tu > d2 ? d2 : tu;
  return { tu: t2, den: d2, kep: t2 !== tu || d2 !== den };
}

/** Người này được mở báo cáo này không: "Xem báo cáo" (đã chặn ở đầu trang), tab có tiền cần "Xem số tiền", tab số tổng cần "baocao.tong" (riêng tab chỉ có doanh số: "baocao.ds_tong" là đủ). Dùng chung cho trang, API xuất Excel và danh sách chọn báo cáo. */
export function duocXemBaoCao(nd: NguoiXemBc, m: MucBaoCao): boolean {
  if (!coQuyen(nd, "baocao.xem")) return false;
  if (m.gia_von && !coQuyen(nd, "gia_von.xem")) return false;
  if (m.quay && laNguoiQuay(nd)) return true;   // báo cáo quầy: chi nhánh mình, 7 ngày (khoangQuay)
  if (m.ds_tong && coQuyen(nd, "baocao.ds_tong")) return true;   // chỉ doanh số tổng: không đòi "Xem số tiền" / "baocao.tong"
  // Người chỉ được mở doanh số tổng (không "Xem số tiền"): không thấy tab so sánh từng đồng nghiệp (sao đánh giá, % chốt, quá giờ).
  if (["danh-gia", "ti-le-chot", "thoi-gian-dv"].includes(m.ma) && coQuyen(nd, "baocao.ds_tong") && !coQuyen(nd, "baocao.tien")) return false;
  if (!m.khongTien && !coQuyen(nd, "baocao.tien")) return false;
  if (m.can_tong && !coQuyen(nd, "baocao.tong")) return false;
  return true;
}

export const dsBaoCaoDuocXem = (nd: NguoiXemBc) => MUC_BAO_CAO.filter((m) => duocXemBaoCao(nd, m));

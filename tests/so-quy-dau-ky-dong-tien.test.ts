import { describe, expect, it } from "vitest";
import { soDuChay } from "../src/lib/so-quy-du";
import { dungBaoCaoDongTien, luaChonKhoan, NGOAI_DANH_MUC } from "../src/lib/danh-muc-chi";

const d = (ngay: string, bien_dong: number, o: { da_dao?: boolean; nguon?: string; quy_id?: string } = {}) => ({ ngay, quy_id: o.quy_id ?? "q1", bien_dong, da_dao: o.da_dao ?? false, nguon: o.nguon ?? "thu_cong" });

describe("số dư chạy của sổ quỹ (cùng quy tắc so_quy_tong 0387)", () => {
  it("phiếu gốc trước kỳ, dòng đảo trong kỳ: số dư cuối = đầu kỳ + thu − chi (không lệch)", () => {
    // Đầu kỳ (hàm DB) đã bỏ phiếu gốc bị đảo; trong kỳ chỉ có dòng đảo + 1 phiếu thu thường.
    const kq = soDuChay([d("2026-12-05", 1000, { nguon: "dao_phieu" }), d("2026-12-06", 500)], 10_000, new Map());
    expect(kq.map((r) => r.du)).toEqual([10_000, 10_500]);
    expect(kq.map((r) => r.tinh)).toEqual([false, true]);
  });
  it("cặp gốc + đảo cùng kỳ không đổi số dư", () => {
    const kq = soDuChay([d("2026-12-02", -700, { da_dao: true }), d("2026-12-03", 700, { nguon: "dao_phieu" }), d("2026-12-04", -100)], 1000, new Map());
    expect(kq[kq.length - 1].du).toBe(900);
  });
  it("dòng trước ngày bắt đầu của quỹ không tính, quỹ khác không bị ảnh hưởng", () => {
    const kq = soDuChay([d("2026-11-30", 300), d("2026-11-30", 50, { quy_id: "q2" }), d("2026-12-01", 200)], 1000, new Map([["q1", "2026-12-01"], ["q2", null]]));
    expect(kq.map((r) => r.truocDauKy)).toEqual([true, false, false]);
    expect(kq.map((r) => r.du)).toEqual([1000, 1050, 1250]);
  });
});

describe("báo cáo dòng tiền theo tháng", () => {
  const khoan = [
    { id: "dien", ten: "Điện", hang_muc: "chi_phi", thu_tu: 121, hoat_dong: true },
    { id: "bh", ten: "Bảo hiểm", hang_muc: "chi_phi", thu_tu: 101, hoat_dong: true },
    { id: "vay", ten: "Cho vay", hang_muc: "cho_vay", thu_tu: 130, hoat_dong: true },
    { id: "vt", ten: "Thanh toán công nợ mua vật tư", hang_muc: "thanh_toan_mua_hang", thu_tu: 141, hoat_dong: true },
    { id: "ln", ten: "Trích lợi nhuận", hang_muc: "trich_loi_nhuan", thu_tu: 150, hoat_dong: true },
    { id: "cu", ten: "Khoản ngừng dùng", hang_muc: "chi_phi", thu_tu: 199, hoat_dong: false },
    { id: "khac", ten: "Chi phí khác", hang_muc: null, thu_tu: 7, hoat_dong: false },
  ];
  const chi = [
    { chi_nhanh_id: "vinh", loai_thu_chi_id: "dien", tien: 3_000_000, so_phieu: 1 },
    { chi_nhanh_id: "dl", loai_thu_chi_id: "dien", tien: 1_000_000, so_phieu: 2 },
    { chi_nhanh_id: "vinh", loai_thu_chi_id: "vt", tien: 5_000_000, so_phieu: 1 },
    { chi_nhanh_id: "vinh", loai_thu_chi_id: "khac", tien: 200_000, so_phieu: 1 },
    { chi_nhanh_id: "dl", loai_thu_chi_id: null, tien: 50_000, so_phieu: 1 },
  ];
  const kq = dungBaoCaoDongTien(khoan, khoan, chi, ["vinh", "dl"]);
  it("tổng cuối bằng tổng mọi phiếu chi (kể cả ngoài danh mục)", () => {
    expect(kq[kq.length - 1]).toMatchObject({ kieu: "tong", tong: 9_250_000, theoCn: { vinh: 8_200_000, dl: 1_050_000 } });
  });
  it("khoản xếp theo hạng mục rồi thứ tự; mỗi hạng mục có dòng tổng; khoản ngừng dùng không có chi thì ẩn", () => {
    expect(kq.filter((r) => r.kieu === "khoan" && r.hangMuc === "I. Chi phí").map((r) => r.khoan)).toEqual(["Bảo hiểm", "Điện"]);
    expect(kq.find((r) => r.kieu === "tong_hm" && r.hangMuc === "I. Chi phí")?.tong).toBe(4_000_000);
    expect(kq.find((r) => r.kieu === "tong_hm" && r.hangMuc === "III. Thanh toán mua hàng")?.tong).toBe(5_000_000);
  });
  it("loại cũ và phiếu chưa phân loại vào khối Ngoài danh mục", () => {
    expect(kq.filter((r) => r.hangMuc === NGOAI_DANH_MUC && r.kieu === "khoan").map((r) => r.khoan)).toEqual(["Chi phí khác", "Chưa phân loại"]);
  });
  it("ô chọn khoản chỉ có khoản đang dùng, nhãn Hạng mục › Khoản", () => {
    expect(luaChonKhoan(khoan).map((x) => x.nhan)).toEqual(["I. Chi phí › Bảo hiểm", "I. Chi phí › Điện", "II. Cho vay › Cho vay", "III. Thanh toán mua hàng › Thanh toán công nợ mua vật tư", "IV. Trích lợi nhuận › Trích lợi nhuận"]);
  });
});

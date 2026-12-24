import { describe, expect, it } from "vitest";
import { duSoDeTimKhacCn, goiYKhacCn, laTenTam, loiTrung, phanLoaiTrung } from "@/lib/khach-trung";
import { chonNguoiGioiThieu, goiYGioiThieu } from "@/lib/khach-gioi-thieu";
import { laNguonDat } from "@/lib/lich-hen";

const VINH = "cn-vinh", DL = "cn-dalat";
const hs = (o: Partial<{ id: string; ma: string; ho_ten: string; chi_nhanh_id: string | null; an_sh_xoa: boolean }> = {}) => ({ id: "k1", ma: "KH000001", ho_ten: "Nguyễn Thị A", chi_nhanh_id: VINH, an_sh_xoa: false, ...o });

describe("1.4 kiểm trùng số khi tạo khách: hồ sơ ẩn không báo trùng mà cho khôi phục", () => {
  it("không có ai giữ số, hoặc chính hồ sơ đang sửa: không trùng", () => {
    expect(phanLoaiTrung(null, "", VINH)).toEqual({ loai: "khong" });
    expect(phanLoaiTrung(hs(), "k1", VINH)).toEqual({ loai: "khong" });
  });
  it("hồ sơ ẩn cùng chi nhánh: loại 'an', câu báo chỉ cách khôi phục, không nói 'đã có khách'", () => {
    const p = phanLoaiTrung(hs({ an_sh_xoa: true, ho_ten: "." }), "", VINH);
    expect(p).toEqual({ loai: "an", id: "k1", ma: "KH000001", cungCn: true });
    expect(loiTrung(p)).toContain("Khôi phục hồ sơ ẩn");
    expect(loiTrung(p)).not.toContain("đã có khách");
  });
  it("hồ sơ ẩn chi nhánh khác: không cho tự khôi phục; người không gắn chi nhánh thì được", () => {
    expect(phanLoaiTrung(hs({ an_sh_xoa: true, chi_nhanh_id: DL }), "", VINH)).toMatchObject({ loai: "an", cungCn: false });
    expect(phanLoaiTrung(hs({ an_sh_xoa: true, chi_nhanh_id: DL }), "", null)).toMatchObject({ loai: "an", cungCn: true });
  });
  it("khách thường cùng chi nhánh: báo trùng có tên + mã; chi nhánh khác: không lộ tên, chỉ đường Tiếp nhận", () => {
    expect(loiTrung(phanLoaiTrung(hs(), "", VINH))).toBe("Số này đã có khách: Nguyễn Thị A (KH000001).");
    const khac = loiTrung(phanLoaiTrung(hs({ chi_nhanh_id: DL }), "", VINH));
    expect(khac).toContain("Tiếp nhận khách tại chi nhánh này");
    expect(khac).not.toContain("Nguyễn Thị A");
  });
  it("tên tạm của hồ sơ dựng lại ('.', '..', rỗng) mới được thay bằng tên vừa nhập", () => {
    expect([".", "..", "", null, " . "].map(laTenTam)).toEqual([true, true, true, true, true]);
    expect(laTenTam("Lan")).toBe(false);
  });
});

describe("1.6 khách khác chi nhánh ở quầy: chỉ lộ khi gõ đủ 10 số", () => {
  it("đủ đúng 10 số di động mới tìm sang chi nhánh khác", () => {
    expect(duSoDeTimKhacCn("0912345678")).toBe(true);
    expect(duSoDeTimKhacCn("091234567")).toBe(false);
    expect(duSoDeTimKhacCn("09123456789")).toBe(false);
    expect(duSoDeTimKhacCn("912345678")).toBe(false);
  });
  it("gợi ý chỉ có tên, mã, chi nhánh gốc (không id, không số)", () => {
    const g = goiYKhacCn({ ma: "KH9", ho_ten: "B" }, "Đà Lạt");
    expect(g).toEqual({ ma: "KH9", ho_ten: "B", chi_nhanh: "Đà Lạt" });
    expect(Object.keys(g)).not.toContain("id");
    expect(goiYKhacCn({ ma: "KH9", ho_ten: "B" }, null).chi_nhanh).toBe("chi nhánh khác");
  });
});

describe("1.5 người giới thiệu tìm theo tên, nguồn lịch tay trong danh mục", () => {
  it("một người khớp thì nhận; nhiều người thì nêu tên + mã (không số); không ai thì báo", () => {
    expect(chonNguoiGioiThieu([{ id: "a", ma: "KH1", ho_ten: "Lan" }])).toEqual({ id: "a" });
    const nhieu = chonNguoiGioiThieu([{ id: "a", ma: "KH1", ho_ten: "Lan", dien_thoai: "0911111111" }, { id: "b", ma: "KH2", ho_ten: "Lan Anh", dien_thoai: "0922222222" }]);
    expect("loi" in nhieu && nhieu.loi).toContain("Lan (KH1), Lan Anh (KH2)");
    expect("loi" in nhieu && nhieu.loi).not.toContain("0911111111");
    expect(chonNguoiGioiThieu([])).toHaveProperty("loi");
  });
  it("gợi ý che số khi không có quyền khach.sdt", () => {
    const ds = [{ id: "a", ma: "KH1", ho_ten: "Lan", dien_thoai: "0911111111" }];
    expect(goiYGioiThieu(ds, false)[0].dien_thoai).toBe("");
    expect(goiYGioiThieu(ds, true)[0].dien_thoai).toBe("0911111111");
  });
  it("nguồn lịch: mã trong danh mục mới hợp lệ (có Khách cũ giới thiệu = REFERRAL)", () => {
    expect(laNguonDat("REFERRAL")).toBe(true);
    expect(laNguonDat("PHONE")).toBe(true);
    expect(laNguonDat("chu tu do")).toBe(false);
    expect(laNguonDat("toString")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { chiaMucTieuNgay, daDat, demChuoi, gioGhiNhan, phanTramDat, svgThe, thanhTienDo, trieu, type TheThanhTich } from "@/lib/khen-thuong-tinh";

const tong = (a: number[]) => a.reduce((s, x) => s + x, 0);

describe("chia mục tiêu tháng ra ngày", () => {
  it("cộng đúng bằng mục tiêu tháng, lẻ dồn ngày cuối", () => {
    const r = chiaMucTieuNgay(100_000_000, 31, new Map());
    expect(tong(r)).toBe(100_000_000);
    expect(r[0]).toBe(3_225_806);
    expect(r[30]).toBe(3_225_820);
  });
  it("ngày sửa tay giữ nguyên, ngày nghỉ = 0, phần còn lại chia lại", () => {
    const r = chiaMucTieuNgay(100, 5, new Map([[0, 0], [1, 40]]));
    expect(r).toEqual([0, 40, 20, 20, 20]);
    expect(chiaMucTieuNgay(100, 4, new Map([[3, 1]]))).toEqual([33, 33, 33, 1]);
  });
  it("sửa tay vượt mục tiêu thì ngày tự động = 0; sửa hết thì giữ số tay", () => {
    expect(chiaMucTieuNgay(100, 3, new Map([[0, 150]]))).toEqual([150, 0, 0]);
    expect(chiaMucTieuNgay(100, 2, new Map([[0, 10], [1, 20]]))).toEqual([10, 20]);
  });
});

describe("đạt mục tiêu", () => {
  it("không có mục tiêu thì không bao giờ đạt; % làm tròn xuống", () => {
    expect(daDat(5, 0)).toBe(false);
    expect(phanTramDat(5, 0)).toBe(0);
    expect(daDat(996, 1000)).toBe(false);
    expect(phanTramDat(996, 1000)).toBe(99);
    expect(phanTramDat(1060, 1000)).toBe(106);
    expect(daDat(1000, 1000)).toBe(true);
  });
  it("chuỗi ngày: bỏ qua ngày nghỉ, dừng ở ngày hụt", () => {
    const mt = (d: string) => (d === "2026-12-21" ? 0 : 10);
    expect(demChuoi("2026-12-23", new Set(["2026-12-22", "2026-12-20"]), mt)).toBe(3);
    expect(demChuoi("2026-12-23", new Set(["2026-12-20"]), mt)).toBe(1);
    expect(demChuoi("2027-01-01", new Set(["2026-12-31"]), mt)).toBe(2);
  });
});

describe("thẻ thành tích", () => {
  const t: TheThanhTich = { id: "1", nhanVienId: "n", ten: "Nguyễn <An> & Bình", anh: null, thuc: 12_560_000, mucTieu: 11_800_000, thuTu: 2, chuoi: 3, datLuc: "2026-12-23T11:05:00Z", chucMung: [], daChuc: false };
  it("đủ các dòng theo yêu cầu, chữ được mã hoá an toàn", () => {
    const s = svgThe(t);
    for (const x of ["HIỆU SUẤT BÁN HÀNG", "23/12/2026 18:05", "đạt target hôm nay", ">106</tspan>", "12,5 tr", "cần 11,8 tr", "Người thứ 2<", "đạt hôm nay", "3 ngày<", "liên tiếp"]) expect(s).toContain(x);
    expect(s).not.toContain("<An>");
    expect(s).not.toMatch(/giá vốn|lợi nhuận/i);
  });
  it("thanh tiến độ: vượt mục tiêu thì đầy, vạch 100% lùi vào", () => {
    expect(thanhTienDo(200, 100)).toEqual({ day: 880, vach: 440 });
    expect(thanhTienDo(100, 100)).toEqual({ day: 880, vach: 880 });
  });
  it("định dạng giờ và triệu", () => {
    expect(gioGhiNhan("2026-12-31T18:30:00Z")).toBe("01/01/2027 01:30");
    expect(trieu(999_999)).toBe("0,9 tr");
  });
});

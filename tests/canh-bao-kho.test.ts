import { describe, expect, it } from "vitest";
import { docSoCanhBao, dongSoCanhBao, duocBoQua, loiSoCanhBao } from "@/lib/canh-bao-kho-tinh";
import { goiYDatHang } from "@/lib/goi-y-dat-hang";

describe("số tạm cảnh báo", () => {
  it("thiếu cấu hình thì về số tạm, Kế toán trưởng trống, chặn lô tắt", () => {
    expect(docSoCanhBao([])).toEqual({ hanMucChi: 5_000_000, kiemKePct: 2, kiemKeTien: 500_000, tranTienMat: 10_000_000, keToanTruong: "", chanLoQuaHan: false });
  });
  it("ghi rồi đọc lại giữ nguyên; số sai bị từ chối", () => {
    const s = { hanMucChi: 1, kiemKePct: 3.5, kiemKeTien: 0, tranTienMat: 2, keToanTruong: "", chanLoQuaHan: true };
    expect(docSoCanhBao(dongSoCanhBao(s))).toEqual(s);
    expect(loiSoCanhBao(s)).toBeNull();
    expect(loiSoCanhBao({ ...s, kiemKePct: 0 })).toBeTruthy();
    expect(loiSoCanhBao({ ...s, hanMucChi: -1 })).toBeTruthy();
    expect(loiSoCanhBao({ ...s, keToanTruong: "abc" })).toBeTruthy();
  });
  it("Bỏ qua chỉ Chủ hoặc Kế toán trưởng; trống thì kế toán thường không được", () => {
    expect(duocBoQua("chu", "a", "")).toBe(true);
    expect(duocBoQua("ke_toan", "a", "a")).toBe(true);
    expect(duocBoQua("ke_toan", "a", "")).toBe(false);
    expect(duocBoQua("quan_ly", "a", "b")).toBe(false);
  });
});

describe("gợi ý đặt hàng", () => {
  const d = (ton: number, toiThieu = 0, toiDa: number | null = null, xuatBq = 0) => ({ san_pham_id: "x", ton, toiThieu, toiDa, xuatBq, ngayGiao: 3 });
  it("đủ hàng thì không gợi ý; dưới mức thì đặt tới tối đa, không có tối đa thì tới tối thiểu", () => {
    expect(goiYDatHang([d(20, 10, 40)])).toEqual([]);
    expect(goiYDatHang([d(4, 10, 40)])[0]).toMatchObject({ lyDo: "duoi_muc", soLuong: 36 });
    expect(goiYDatHang([d(4, 10)])[0].soLuong).toBe(6);
    expect(goiYDatHang([d(-2, 10)])[0].soLuong).toBe(10);
  });
  it("sắp hết theo tốc độ xuất", () => {
    expect(goiYDatHang([d(5, 0, null, 2)])[0]).toMatchObject({ lyDo: "sap_het", soLuong: 29 });
  });
});

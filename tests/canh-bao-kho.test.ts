import { describe, expect, it } from "vitest";
import { docSoCanhBao, dongSoCanhBao, duocBoQua, loiSoCanhBao } from "@/lib/canh-bao-kho-tinh";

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

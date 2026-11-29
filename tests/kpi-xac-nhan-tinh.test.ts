import { describe, expect, it } from "vitest";
import { HAN_XAC_NHAN_NGAY, demXacNhan, hanXacNhan, quaHanXacNhan, trangThaiXacNhan } from "@/lib/kpi-xac-nhan-tinh";

describe("xác nhận chỉ tiêu tháng", () => {
  it("chưa có dấu = chưa; có dấu cùng số = đã; chỉ tiêu đổi sau khi xác nhận = cần xác nhận lại", () => {
    expect(trangThaiXacNhan(1_000_000_000, null)).toBe("chua");
    expect(trangThaiXacNhan(1_000_000_000, { mucTieu: 1_000_000_000, luc: "2026-11-29T01:00:00Z" })).toBe("da");
    expect(trangThaiXacNhan(1_200_000_000, { mucTieu: 1_000_000_000, luc: "2026-11-29T01:00:00Z" })).toBe("can_lai");
  });
  it("hạn mặc định ngày 2 hằng tháng; quá hạn chỉ khi chưa xác nhận hoặc cần xác nhận lại", () => {
    expect(HAN_XAC_NHAN_NGAY).toBe(2); expect(hanXacNhan(2026, 11)).toBe("2026-11-02");
    expect(quaHanXacNhan(2026, 11, "2026-11-02", "chua")).toBe(false);
    expect(quaHanXacNhan(2026, 11, "2026-11-03", "chua")).toBe(true);
    expect(quaHanXacNhan(2026, 11, "2026-11-03", "can_lai")).toBe(true);
    expect(quaHanXacNhan(2026, 11, "2026-11-29", "da")).toBe(false);
    expect(quaHanXacNhan(2026, 12, "2026-11-29", "chua")).toBe(false);   // tháng tương lai chưa tới hạn
  });
  it("đếm đã / chưa / cần xác nhận lại", () => {
    expect(demXacNhan([{ trangThai: "da" }, { trangThai: "chua" }, { trangThai: "can_lai" }, { trangThai: "da" }])).toEqual({ tong: 4, da: 2, chua: 1, canLai: 1 });
  });
});

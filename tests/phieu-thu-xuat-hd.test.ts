import { describe, expect, it } from "vitest";
import { docLocTrangThai, docNgay, khoangNhac, khopLoc, NGAN_HANG_XUAT_HD, NGAY_BAT_DAU_NHAC, trangThaiPhieu } from "@/lib/phieu-thu-xuat-hd-tinh";
import { COT_MEINVOICE, dongMeinvoice, tachVat, tenDongHang } from "@/lib/phieu-thu-xuat-hd-excel";

describe("Cần xuất hoá đơn: phần tính", () => {
  it("chỉ TCB và VCB theo tên danh mục, không có OCB", () => {
    expect(Object.values(NGAN_HANG_XUAT_HD).sort()).toEqual(["TCB", "VCB"]);
    expect(NGAN_HANG_XUAT_HD["Ngân hàng OCB"]).toBeUndefined();
  });
  it("trạng thái: đảo/huỷ thắng đã xuất", () => {
    expect(trangThaiPhieu({ biDao: true, hoaDonHuy: false, daXuat: true })).toBe("huy");
    expect(trangThaiPhieu({ biDao: false, hoaDonHuy: true, daXuat: false })).toBe("huy");
    expect(trangThaiPhieu({ biDao: false, hoaDonHuy: false, daXuat: true })).toBe("da");
    expect(trangThaiPhieu({ biDao: false, hoaDonHuy: false, daXuat: false })).toBe("chua");
    expect(khopLoc("huy", "tat_ca")).toBe(true);
    expect(khopLoc("da", "chua")).toBe(false);
    expect(docLocTrangThai("xyz")).toBe("tat_ca");
  });
  it("chuông: trước 17h nhắc đến hôm qua, sau 17h gồm hôm nay, không nhắc trước ngày bắt đầu", () => {
    expect(khoangNhac("2026-12-31", 9, "2026-12-30")).toEqual({ tu: NGAY_BAT_DAU_NHAC, den: "2026-12-30" });
    expect(khoangNhac("2026-12-31", 17, "2026-12-30")).toEqual({ tu: NGAY_BAT_DAU_NHAC, den: "2026-12-31" });
    expect(khoangNhac(NGAY_BAT_DAU_NHAC, 9, "2026-12-28")).toBeNull();
  });
  it("ngày lạ thì về mặc định", () => {
    expect(docNgay("2026-12-28", "x")).toBe("2026-12-28");
    expect(docNgay("28/12", "2026-12-29")).toBe("2026-12-29");
  });
  it("tách VAT: tổng bằng số tiền phiếu; không thuế suất thì để trống", () => {
    const t = tachVat(1_080_000, 8);
    expect(t.truocThue + (t.thue ?? 0)).toBe(1_080_000);
    expect(t).toEqual({ truocThue: 1_000_000, thue: 80_000 });
    expect(tachVat(500_000, 0)).toEqual({ truocThue: 500_000, thue: null });
  });
  it("dòng meInvoice đủ cột, tên dịch vụ gọn", () => {
    expect(tenDongHang(["A", "B", "A", "C", "D"], "HD1")).toBe("A, B, C, …");
    expect(tenDongHang([], "HD1")).toBe("Thanh toán hoá đơn HD1");
    const d = dongMeinvoice({ ngay: "2026-12-28", khachTen: "Khách lẻ", nguoiMua: "Khách lẻ", mst: "", diaChi: "", email: "", phuongThuc: "quet_the", dichVu: ["X"], maHoaDon: "HD1", soTien: 100, vatPct: 0 }, 1);
    expect(d).toHaveLength(COT_MEINVOICE.length);
    expect(d[2]).toBe("28/12/2026");
    expect(d[6]).toBe("");
    expect(d[8]).toBe("Chuyển khoản");
  });
});

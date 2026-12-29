import { describe, expect, it } from "vitest";
import { ghepCanXuatHd, PHAM_VI_CAN_XUAT_HD, type PhieuVao } from "../src/lib/api-msc-can-xuat-hd";

// Dữ liệu giả hoàn toàn.
const p = (o: Partial<PhieuVao>): PhieuVao => ({ taoLuc: "2026-03-10T02:05:00.000Z", maPhieu: "PT000001", maHoaDon: "HD-GIA-1", khachMa: "KH1", khachTen: "Khách giả", mst: "", dichVu: ["Dịch vụ A"], nganHang: "TCB", soTien: 1000, trangThai: "chua", xuat: null, ...o });

describe("cổng cần xuất hoá đơn", () => {
  it("phạm vi riêng", () => expect(PHAM_VI_CAN_XUAT_HD).toBe("msc.can_xuat_hd"));
  it("ghép dòng + tổng, đảo/huỷ tính riêng", () => {
    const kq = ghepCanXuatHd("2026-03-10", "2026-03-10T09:00:00.000Z", [
      p({}), p({ maPhieu: "PT000002", nganHang: "VCB", soTien: 2000, trangThai: "da", xuat: { soHoaDon: "123" }, mst: "0100000000", dichVu: ["A", "B"] }),
      p({ maPhieu: "PT000003", soTien: 500, trangThai: "huy", khachMa: "" }),
    ]);
    expect(kq.dong[0]).toEqual({ gio: "09:05", ma_phieu: "PT000001", ma_hd: "HD-GIA-1", ma_kh: "KH1", ten_kh: "Khách giả", mst: null, dich_vu: "Dịch vụ A", tai_khoan: "TCB", so_tien: 1000, trang_thai: "chua_xuat", so_hd: null });
    expect(kq.dong[1]).toMatchObject({ tai_khoan: "VCB", trang_thai: "da_xuat", so_hd: "123", mst: "0100000000", dich_vu: "A, B" });
    expect(kq.dong[2]).toMatchObject({ trang_thai: "dao_huy", ma_kh: null });
    expect(kq.tong).toEqual({ so_phieu: 2, so_tien: 3000, chua_xuat: { so_phieu: 1, so_tien: 1000 }, da_xuat: { so_phieu: 1, so_tien: 2000 }, dao_huy: { so_phieu: 1, so_tien: 500 } });
    expect(kq.link_man).toBe("https://lammec.mscvn.com/tai-chinh/can-xuat-hoa-don?ngay=2026-03-10");
    expect(JSON.stringify(kq)).not.toMatch(/dien_thoai|email|dia_chi/);
  });
});

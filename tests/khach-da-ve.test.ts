import { describe, expect, it } from "vitest";
import { dongThieu, gopKhachDaVe, xemTienKhachVe } from "@/lib/khach-da-ve";
import { QUYEN_MAC_DINH, VAI_TUYEN_DAU, type VaiTro } from "@/lib/quyen";

const nd = (v: VaiTro) => ({ vaiTro: v, quyen: QUYEN_MAC_DINH(v) });

describe("Khách đã về (Seoul Spa mục 1)", () => {
  it("gộp lịch hoàn thành + buổi đã xong thành một dòng mỗi khách, giờ xong muộn nhất, cờ đỏ chưa hẹn / thiếu ghi chú / còn nợ", () => {
    const ds = gopKhachDaVe({
      lich: [
        { khachId: "A", xongLuc: "2026-12-24T03:00:00Z", dichVu: ["Laser"], nv: ["Chuyên viên 1"] },
        { khachId: "C", xongLuc: null, dichVu: ["Soi da"], nv: [] },
      ],
      buoi: [
        { khachId: "A", xongLuc: "2026-12-24T05:00:00Z", dichVu: "Laser", nv: ["Chuyên viên 1", "Chuyên viên 2"], ghiChu: "Da đỏ nhẹ", keTiepNgay: null },
        { khachId: "A", xongLuc: "2026-12-24T04:00:00Z", dichVu: "Peel", nv: ["Chuyên viên 2"], ghiChu: "   ", keTiepNgay: "2027-01-07" },
        { khachId: "B", xongLuc: "2026-12-24T02:00:00Z", dichVu: "Chăm sóc da", nv: ["Chuyên viên 3"], ghiChu: "Ổn", keTiepNgay: null },
      ],
      hoaDon: [
        { khachId: "A", trangThai: "hoan_thanh", tong: 500000 }, { khachId: "A", trangThai: "hoan_thanh", tong: 200000 }, { khachId: "A", trangThai: "nhap", tong: 1 },
        { khachId: "Z", trangThai: "hoan_thanh", tong: 999 }, // khách không về hôm nay: bỏ
      ],
      noTheoKhach: new Map([["A", 150000]]),
      henTheoKhach: new Map([["B", "2027-01-02"]]),
      tenKhach: new Map([["A", "Khách A"], ["B", "Khách B"]]),
    });
    expect(ds.map((d) => d.khachId)).toEqual(["A", "B", "C"]);
    const [a, b, c] = ds;
    expect(a.gioXong).toBe("2026-12-24T05:00:00Z");
    expect(a.dichVu).toEqual(["Laser", "Peel"]);
    expect(a.nv).toEqual(["Chuyên viên 1", "Chuyên viên 2"]);
    expect([a.soHoaDon, a.tongHoaDon, a.coNhap, a.conNo]).toEqual([2, 700000, true, 150000]);
    expect([a.soBuoi, a.buoiThieuGhiChu, a.keTiepGhi]).toEqual([2, 1, "2027-01-07"]);
    expect(a.co).toEqual({ chuaHen: true, thieuGhiChu: true, conNo: true, chuaHoaDon: false });
    expect(b.co).toEqual({ chuaHen: false, thieuGhiChu: false, conNo: false, chuaHoaDon: true });
    expect(dongThieu(b)).toBe(false);
    // Khách chỉ có lịch hoàn thành (không có buổi): không bị cờ thiếu ghi chú, tên chưa đọc được thì "Khách".
    expect(c.khachTen).toBe("Khách");
    expect(c.co.thieuGhiChu).toBe(false);
    expect(dongThieu(c)).toBe(true); // chưa hẹn lại
  });

  it("cột tiền: tuyến đầu không có quyền tiền (chuyên viên, bác sĩ, tư vấn, marketing) bị ẩn; quản lý, thu ngân, kế toán thấy", () => {
    for (const v of ["ktv", "bac_si", "tu_van", "marketing"] as VaiTro[]) expect(xemTienKhachVe(nd(v)), v).toBe(false);
    for (const v of ["chu", "quan_ly", "thu_ngan", "le_tan", "ke_toan"] as VaiTro[]) expect(xemTienKhachVe(nd(v)), v).toBe(true);
    expect(VAI_TUYEN_DAU).toContain("ktv");
    expect(xemTienKhachVe(null)).toBe(false);
  });
});

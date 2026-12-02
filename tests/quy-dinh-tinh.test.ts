import { describe, expect, it } from "vitest";
import { denMuonQuaGio, docDanhSachSo, duoiGiaToiThieu, hanTatToanCoc, kiemTraTraTruoc, ngayConLaiBaoLuu, ngayNhacCoc, ngayQuaHan, nguDong, nhomNoKhach, nhomNoTheoQuaHan, trangThaiCoc } from "@/lib/quy-dinh-tinh";

describe("nhóm nợ 1–4 (BẢN CHỐT mục H)", () => {
  it("hạn = ngày hoá đơn + hạn ngày; chưa đến hạn hoặc đúng hạn thì 0 ngày quá hạn", () => {
    expect(ngayQuaHan("2026-11-01", 20, "2026-11-21")).toBe(0);
    expect(ngayQuaHan("2026-11-01", 20, "2026-11-10")).toBe(0);
    expect(ngayQuaHan("2026-11-01", 20, "2026-11-22")).toBe(1);
  });
  it("mốc: 1–7 nhóm 2, 8–14 nhóm 3, trên 14 nhóm 4", () => {
    expect(nhomNoTheoQuaHan(0)).toBe(1);
    expect(nhomNoTheoQuaHan(1)).toBe(2);
    expect(nhomNoTheoQuaHan(7)).toBe(2);
    expect(nhomNoTheoQuaHan(8)).toBe(3);
    expect(nhomNoTheoQuaHan(14)).toBe(3);
    expect(nhomNoTheoQuaHan(15)).toBe(4);
  });
  it("mốc cấu hình sai thứ tự thì ép tăng dần, không ra nhóm vô lý", () => {
    expect(nhomNoTheoQuaHan(5, { nhom2: 10, nhom3: 3, nhom4: 2 })).toBe(1);
    expect([10, 11, 12].map((q) => nhomNoTheoQuaHan(q, { nhom2: 10, nhom3: 3, nhom4: 2 }))).toEqual([2, 3, 4]);
  });
  it("khách lấy nhóm nặng nhất, bỏ hoá đơn hết nợ; không nợ thì null", () => {
    const hom = "2026-12-02";
    const r = nhomNoKhach([{ ngayHd: "2026-11-30", conNo: 1_000_000 }, { ngayHd: "2026-10-01", conNo: 500_000 }, { ngayHd: "2026-01-01", conNo: 0 }], 20, hom);
    expect(r).toEqual({ nhom: 4, tongNo: 1_500_000, quaHanMax: 42 });
    expect(nhomNoKhach([{ ngayHd: "2026-11-30", conNo: 0 }], 20, hom)).toBeNull();
    expect(nhomNoKhach([{ ngayHd: "2026-11-30", conNo: 100 }], 20, hom)?.nhom).toBe(1);
  });
});

describe("trả trước tối thiểu (PL11)", () => {
  const base = { khachMuaLanDau: false, pctToiThieu: 30, pctNoToiDaLanDau: 50 };
  it("đơn không nợ luôn đạt", () => expect(kiemTraTraTruoc({ ...base, phai: 10_000_000, thu: 10_000_000 })).toBeNull());
  it("trả đúng 30% đạt, dưới 30% không đạt", () => {
    expect(kiemTraTraTruoc({ ...base, phai: 10_000_000, thu: 3_000_000 })).toBeNull();
    expect(kiemTraTraTruoc({ ...base, phai: 10_000_000, thu: 2_999_999 })).toMatch(/30%/);
  });
  it("khách mua lần đầu nợ quá 50% thì không đạt (kể cả khi trả trước đủ 30%)", () => {
    expect(kiemTraTraTruoc({ ...base, khachMuaLanDau: true, phai: 10_000_000, thu: 4_000_000 })).toMatch(/lần đầu/);
    expect(kiemTraTraTruoc({ ...base, khachMuaLanDau: true, phai: 10_000_000, thu: 5_000_000 })).toBeNull();
  });
});

describe("giá tối thiểu", () => {
  it("không đặt giá tối thiểu thì không kiểm", () => {
    expect(duoiGiaToiThieu({ donGia: 100, soLuong: 1, giam: 99, giaToiThieu: null })).toBe(false);
    expect(duoiGiaToiThieu({ donGia: 100, soLuong: 1, giam: 99, giaToiThieu: 0 })).toBe(false);
  });
  it("tính theo thành tiền sau giảm chia số lượng", () => {
    expect(duoiGiaToiThieu({ donGia: 1_000_000, soLuong: 2, giam: 300_000, giaToiThieu: 850_000 })).toBe(false);
    expect(duoiGiaToiThieu({ donGia: 1_000_000, soLuong: 2, giam: 400_001, giaToiThieu: 800_000 })).toBe(true);
  });
});

describe("cọc", () => {
  it("hạn tất toán 14 ngày, nhắc ngày 7/12/14", () => {
    expect(hanTatToanCoc("2026-12-01", 14)).toBe("2026-12-15");
    expect(ngayNhacCoc("2026-12-01", "2026-12-08", [7, 12, 14])).toBe(7);
    expect(ngayNhacCoc("2026-12-01", "2026-12-13", [7, 12, 14])).toBe(12);
    expect(ngayNhacCoc("2026-12-01", "2026-12-10", [7, 12, 14])).toBeNull();
  });
  it("qua ngày 14 chưa tất toán thì chờ xử lý; đã dùng hết thì đã tất toán", () => {
    const co = { ngayCoc: "2026-12-01", hanTatToan: "2026-12-15" };
    expect(trangThaiCoc({ ...co, hom: "2026-12-15", daDung: false })).toBe("dang_giu");
    expect(trangThaiCoc({ ...co, hom: "2026-12-16", daDung: false })).toBe("cho_xu_ly");
    expect(trangThaiCoc({ ...co, hom: "2026-12-16", daDung: true })).toBe("da_tat_toan");
    expect(trangThaiCoc({ ...co, hom: "2026-12-16", daDung: false, baoLuuDen: "2027-01-10" })).toBe("bao_luu");
    expect(trangThaiCoc({ ...co, hom: "2027-01-11", daDung: false, baoLuuDen: "2027-01-10" })).toBe("het_hieu_luc");
  });
  it("đọc danh sách ngày nhắc, rỗng thì lấy mặc định", () => {
    expect(docDanhSachSo("7, 12,14", [1])).toEqual([7, 12, 14]);
    expect(docDanhSachSo("", [7, 12, 14])).toEqual([7, 12, 14]);
    expect(docDanhSachSo("abc", [14, 7])).toEqual([14, 7]);
  });
});

describe("bảo lưu, ngủ đông, giữ lịch", () => {
  it("còn bao nhiêu ngày đến hạn bảo lưu", () => expect(ngayConLaiBaoLuu("2026-12-02", "2026-12-16")).toBe(14));
  it("ngủ đông đủ 90 ngày kể từ mốc cuối; chưa có mốc thì không", () => {
    expect(nguDong({ hom: "2026-12-02", moCuoi: "2026-09-03T05:00:00Z", ngay: 90 })).toBe(true);
    expect(nguDong({ hom: "2026-12-02", moCuoi: "2026-09-04T05:00:00Z", ngay: 90 })).toBe(false);
    expect(nguDong({ hom: "2026-12-02", moCuoi: null, ngay: 90 })).toBe(false);
  });
  it("đến muộn quá 15 phút", () => {
    const bd = "2026-12-02T03:00:00Z";
    expect(denMuonQuaGio(bd, Date.parse("2026-12-02T03:15:00Z"), 15)).toBe(false);
    expect(denMuonQuaGio(bd, Date.parse("2026-12-02T03:15:01Z"), 15)).toBe(true);
  });
});

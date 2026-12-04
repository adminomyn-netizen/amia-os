import { describe, expect, it, vi } from "vitest";
vi.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f, revalidateTag: () => {}, revalidatePath: () => {} }));
vi.mock("server-only", () => ({}));
import { dungFileThang, type DuLieuThang } from "../src/lib/xuat-thang-ke-toan";
import { ghepDongGoi } from "../src/lib/cs-gia-goi";

const duLieu = (o: Partial<DuLieuThang>): DuLieuThang => ({
  nam: 2026, thang: 11, den: "2026-11-30", tenCn: "tất cả chi nhánh", layLuc: "lúc 10:00", nhom: new Map([["a", "tu_van"]]), ca: [], chot: null,
  ban: [{ dongId: "d1", hoaDonId: "h1", maHd: "HD1", ngay: "2026-11-05", khach: "A", ten: "Dịch vụ", loai: "goi_the", soLuong: 1, doanhSo: 10_000_000, thucThu: 6_000_000, truTheHd: 0, nguoi: [{ nv: "a", ten: "A", vai: "ban", tl: 100 }] }],
  bang: { tamTinh: false, phi: { bs: { tong: 0, tran: 0, heSo: 1 }, tlv: { tong: 0, tran: 0, heSo: 1 } } as never, nhanVien: [{ id: "a", ten: "A", chucDanh: "", khoan: [{ ma: "ban.the", nhan: "Hoa hồng", ds: 6_000_000, tien: 90_000 }, { ma: "phi_tl", nhan: "Phí", tien: 15_000 }, { ma: "telesale", nhan: "Telesale", tien: 5_000 }], tong: 110_000 } as never] },
  ...o,
});
const trang = (d: DuLieuThang, t: string) => dungFileThang(d).find((b) => b.ten.startsWith(t))!;
const ghiChu = (d: DuLieuThang) => String(trang(d, "Ghi chú").dong.find((r) => r.m === "Tiền được hưởng")?.n);

describe("file tháng cho kế toán", () => {
  it("năm trang, trang đầu là tổng từng người cả tháng, không tách theo mốc", () => {
    const ds = dungFileThang(duLieu({}));
    expect(ds.map((b) => b.ten)).toEqual(["Tổng hợp T11", "Chi tiết bán hàng", "Chi tiết trị liệu", "Cách tính tiền", "Ghi chú"]);
    expect(ds[0].dong[0]).toMatchObject({ ten: "A", ds: 10_000_000, ttHh: 6_000_000, hhBan: 90_000, phi: 15_000, khac: 5_000, tong: 110_000 });
    expect(ds[0].dong.at(-1)).toMatchObject({ ten: "CỘNG", ds: 10_000_000, tong: 110_000 });
    expect(ds[0].cot.map((c) => c.nhan).join()).not.toContain("17/11");
  });
  it("một cột tiền hàng: dòng có tư vấn chỉ tính cho tư vấn, không cộng hai lần", () => {
    const goc = duLieu({}).ban[0];
    const d = duLieu({ ban: [{ ...goc, nguoi: [{ nv: "a", ten: "A", vai: "ban", tl: 100 }, { nv: "b", ten: "B", vai: "tu_van", tl: 100 }] }, { ...goc, dongId: "d2", hoaDonId: "h2", nguoi: [{ nv: "b", ten: "B", vai: "tu_van", tl: 100 }] }] });
    expect(trang(d, "Tổng hợp").dong.at(-1)).toMatchObject({ ten: "CỘNG", ds: 20_000_000 });
    expect(trang(d, "Chi tiết bán hàng").dong.map((r) => [r.nv, r.ds])).toEqual([["A", ""], ["B", 10_000_000], ["B", 10_000_000]]);
  });
  it("dịch vụ lẻ không có thẻ lấy tiền sau giảm; dòng 0đ, sản phẩm và thẻ chưa nối vẫn trống; có thẻ thì giữ giá trị thẻ", () => {
    const goc = duLieu({}).ban[0], dv = { ...goc, loai: "dich_vu" };
    const d = duLieu({
      ban: [{ ...dv, doanhSo: 33_035_714.29 }, { ...dv, dongId: "d2", doanhSo: 0 }, { ...goc, dongId: "d3", loai: "san_pham" }, { ...goc, dongId: "d4" }, { ...dv, dongId: "d5" }],
      theDong: new Map([["d1", { soBuoi: 1, giaTri: null, giaBuoi: null }], ["d5", { soBuoi: 1, giaTri: 7_000_000, giaBuoi: null }]]),
    });
    expect(trang(d, "Chi tiết bán hàng").dong.map((r) => r.giaThe)).toEqual([33_035_714, "", "", "", 7_000_000]);
  });
  it("trả nợ đơn cũ: ghi ngày thu trong tháng và ghi chú; đơn trong tháng chỉ có ngày thu; dòng không thu để trống", () => {
    const goc = duLieu({}).ban[0];
    const d = duLieu({
      ban: [goc, { ...goc, dongId: "d2", hoaDonId: "h2", ngay: "2026-10-10", doanhSo: 0, thucThu: 10_000_000 }, { ...goc, dongId: "d3", hoaDonId: "h3", thucThu: 0 }],
      ngayThu: new Map([["h1", ["05/11/2026", "20/11/2026"]], ["h2", ["02/11/2026"]]]),
    });
    expect(trang(d, "Chi tiết bán hàng").dong.map((r) => [r.ngay, r.ngayThu, r.ghiChu])).toEqual([
      ["05/11/2026", "05/11/2026, 20/11/2026", ""], ["10/10/2026", "02/11/2026", "Trả nợ đơn cũ (hoá đơn ngày 10/10/2026)"], ["05/11/2026", "", ""],
    ]);
  });
  it("tháng 11 nhắc trừ phần đã tính tay", () => {
    expect(ghiChu(duLieu({}))).toContain("tránh trả hai lần");
    expect(trang(duLieu({}), "Tổng hợp").cot.at(-1)!.nhan).toContain("chưa trừ phần đã trả tay");
  });
  it("tháng 12 đang chạy ghi tạm tính; tháng đã chốt lấy số chốt", () => {
    const t12 = duLieu({ thang: 12, den: "2026-12-03", bang: { ...duLieu({}).bang, tamTinh: true } });
    expect(ghiChu(t12)).toContain("TẠM TÍNH đến 03/12/2026");
    const chot = { ...t12, chot: { luc: "01/01", dong: [{ nv: "a", ten: "A", chucDanh: "", ma: "ban.the", nhan: "Hoa hồng", ds: 5_000_000, tien: 75_000, ghiChu: "" }] } };
    expect(trang(chot, "Tổng hợp").dong[0]).toMatchObject({ hhBan: 75_000, tong: 75_000 });
    expect(ghiChu(chot)).toContain("ĐÃ CHỐT");
  });
  it("trang gói: giá cả gói, số buổi, phần trả ở hoá đơn khác, thu trong kỳ, còn nợ, mức", () => {
    const tho = { dongId: "d1", cn: "c", ngay: "2026-11-30", loai: "goi_the", soLuong: 10, giaHd: 10_000_000, thu: 10_000_000, khoan: "dv_km" as const, tl: 0.015, nguoi: [{ ten: "A", trongDien: true }], buoiDonVi: 1, nhap: { giaCaGoi: 15_000_000, soBuoi: 10, ghiChu: "trả trước 5tr" } };
    const them = { maHd: "HD1", khach: "K", ten: "Gói", conNo: 0, buoiThe: 10 };
    const t = trang(duLieu({ goi: [ghepDongGoi(tho, them), ghepDongGoi({ ...tho, dongId: "d2", nhap: null }, them)] }), "Gói và mức");
    expect(t.dong[0]).toMatchObject({ giaGoi: 15_000_000, soBuoi: 10, giaBuoi: 1_500_000, giaHd: 10_000_000, traTruoc: 5_000_000, thu: 10_000_000, tl: 1.5 });
    expect(t.dong[1]).toMatchObject({ giaGoi: 10_000_000, soBuoi: 10, traTruoc: "", nhap: "" });
  });
});

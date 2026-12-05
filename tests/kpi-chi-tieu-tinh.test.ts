import { describe, expect, it } from "vitest";
import { bangTheoGio, canhBaoNam, chuoiXacNhan, luyKeTaiGio, mucBaoDong, mucXauNhat, NGUONG_BAO_DONG, tinhChiTieu, tinhMoc, tinhTrongSoGio, type VaoChiTieu } from "@/lib/kpi-chi-tieu-tinh";

const deu = (a: number, b: number) => Array.from({ length: 24 }, (_, g) => (g >= a && g < b ? 1 / (b - a) : 0));

describe("báo động xanh / vàng / đỏ", () => {
  it("so với tiến độ bằng hằng số cấu hình (90% / 70%)", () => {
    expect(NGUONG_BAO_DONG).toEqual({ vang: 0.9, do: 0.7 });
    expect(mucBaoDong(100, 100, 1000)).toBe("xanh");
    expect(mucBaoDong(90, 100, 1000)).toBe("xanh");
    expect(mucBaoDong(89, 100, 1000)).toBe("vang");
    expect(mucBaoDong(70, 100, 1000)).toBe("vang");
    expect(mucBaoDong(69, 100, 1000)).toBe("do");
    expect(mucBaoDong(0, 100, 1000)).toBe("do");
  });
  it("chưa có chỉ tiêu = chua; lũy kế 0 = xanh; còn quá sớm thì chưa đỏ nhưng chậm vẫn ghi Chậm", () => {
    expect(mucBaoDong(0, 0, null)).toBe("chua"); expect(mucBaoDong(5, 5, 0)).toBe("chua");
    expect(mucBaoDong(0, 0, 1000)).toBe("xanh");
    expect(mucBaoDong(0, 50, 1000, 0.1)).toBe("vang");     // mới 5% chỉ tiêu ngày: chưa báo đỏ, nhưng không ghi Kịp tiến độ
    expect(mucBaoDong(48, 50, 1000, 0.1)).toBe("xanh");
    expect(mucBaoDong(0, 150, 1000, 0.1)).toBe("do");
  });
  it("mức xấu nhất", () => { expect(mucXauNhat("xanh", "do", "vang")).toBe("do"); expect(mucXauNhat("chua", "xanh")).toBe("xanh"); expect(mucXauNhat("chua", "chua")).toBe("chua"); });
});

describe("tỉ trọng theo giờ", () => {
  it("đủ hoá đơn thì chia theo lịch sử, tổng = 1", () => {
    const r = tinhTrongSoGio([{ gio: 9, tien: 300, so_hd: 30 }, { gio: 10, tien: 700, so_hd: 30 }]);
    expect(r.cach).toBe("lich_su"); expect(r.trongSo[9]).toBeCloseTo(0.3); expect(r.trongSo[10]).toBeCloseTo(0.7);
    expect(r.trongSo.reduce((s, x) => s + x, 0)).toBeCloseTo(1);
  });
  it("thiếu dữ liệu thì chia đều giờ mở cửa (8h đến trước 20h = 12 giờ)", () => {
    const r = tinhTrongSoGio([{ gio: 9, tien: 300, so_hd: 5 }]);
    expect(r.cach).toBe("deu"); expect(r.trongSo[8]).toBeCloseTo(1 / 12); expect(r.trongSo[19]).toBeCloseTo(1 / 12); expect(r.trongSo[20]).toBe(0); expect(r.trongSo[7]).toBe(0);
    expect(tinhTrongSoGio([]).trongSo.reduce((s, x) => s + x, 0)).toBeCloseTo(1);
  });
  it("lũy kế tới giờ:phút", () => {
    const w = deu(8, 20);
    expect(luyKeTaiGio(w, 7, 30)).toBe(0);
    expect(luyKeTaiGio(w, 8, 30)).toBeCloseTo(1 / 24);
    expect(luyKeTaiGio(w, 14, 0)).toBeCloseTo(0.5);
    expect(luyKeTaiGio(w, 23, 59)).toBeCloseTo(1);
  });
  it("bảng theo giờ: lũy kế và trạng thái từng giờ", () => {
    const thu = Array.from({ length: 24 }, () => 0); thu[8] = 100; thu[9] = 0; thu[10] = 400;
    const b = bangTheoGio({ chiTieuNgay: 1200, trongSo: deu(8, 20), thucTheoGio: thu, gioVN: 10, phutVN: 30 });
    expect(b[0]).toMatchObject({ gio: 8, chiTieuGio: 100, luyKeChiTieu: 100, luyKeThuc: 100, mau: "xanh", trangThai: "qua" });
    expect(b[1]).toMatchObject({ gio: 9, luyKeChiTieu: 200, luyKeThuc: 100, mau: "do", trangThai: "qua" });   // 100/200 = 50%
    expect(b[2]).toMatchObject({ gio: 10, trangThai: "dang", luyKeThuc: 500 });
    expect(b[2].mau).toBe("xanh");   // tới 10h30 cần 250, đã có 500
    expect(b[3]).toMatchObject({ gio: 11, trangThai: "chua", mau: "chua" });
    expect(b.length).toBe(12);
  });
});

describe("chỉ tiêu 4 kỳ", () => {
  const vao = (o: Partial<VaoChiTieu> = {}): VaoChiTieu => ({
    hom: "2026-11-15", gioVN: 14, phutVN: 0, soNgayLam: 30,
    mtThang: { 10: { cn: 3000, nv: { A: 1000 } }, 11: { cn: 3000, nv: { A: 1000, B: 500 } }, 12: { cn: null, nv: { A: 900 } } },
    mtNam: { cn: 36000, nv: { A: 12000 } },
    dsDenHomQua: { 1: { A: 100, cn: 200 }, 10: { A: 800, cn: 2500 }, 11: { A: 300, B: 100, cn: 450 } },
    thuHomNay: [{ gio: 9, nv: "A", tien: 50 }, { gio: 13, nv: "A", tien: 30 }, { gio: 9, nv: null, tien: 90 }],
    trongSo: deu(8, 20), nguoi: [{ id: "A", ten: "An", pbId: "p", pb: "P" }, { id: "B", ten: "Bình", pbId: "p", pb: "P" }, { id: "C", ten: "Chi", pbId: null, pb: "Chưa xếp phòng" }], ...o });
  const r = tinhChiTieu(vao());
  const a = r.nguoi[0];
  it("ngày = chỉ tiêu tháng / ngày làm việc, tiến độ theo giờ", () => {
    expect(a.ngay.chiTieu).toBeCloseTo(1000 / 30);
    expect(a.ngay.thuc).toBe(80);
    expect(a.ngay.luyKe).toBeCloseTo(1000 / 30 * 0.5);
    expect(a.ngay.conThieu).toBe(0);   // đã vượt chỉ tiêu ngày
  });
  it("tháng cộng thực tới hôm qua + hôm nay, lũy kế tính cả phần hôm nay đã qua", () => {
    expect(a.thang.thuc).toBe(380);
    expect(a.thang.luyKe).toBeCloseTo(1000 * 14.5 / 30);
    expect(a.thang.conNgay).toBe(15);
    expect(a.thang.canMoiNgay).toBeCloseTo((1000 - 380) / 15);
  });
  it("quý 4 = tổng 3 tháng (10, 11, 12); tháng chưa đặt tính 0, quý chưa có tháng nào đặt thì null", () => {
    expect(a.quy.chiTieu).toBe(2900);
    expect(a.quy.thuc).toBe(800 + 300 + 80);
    expect(a.quy.luyKe).toBeCloseTo(1000 + 1000 * 14.5 / 30);
    expect(r.cn.quy.chiTieu).toBe(3000 + 3000 + 900);   // T12 cn chưa đặt dòng riêng: dùng tổng người 900
  });
  it("năm: chỉ tiêu năm riêng, thực = 12 tháng + hôm nay, tiến độ theo ngày lịch", () => {
    expect(a.nam.chiTieu).toBe(12000);
    expect(a.nam.thuc).toBe(100 + 800 + 300 + 80);
    expect(a.nam.luyKe).toBeCloseTo(12000 * (318 + 0.5) / 365, 3);
    expect(r.nguoi[1].nam.chiTieu).toBeNull(); expect(r.nguoi[1].nam.mau).toBe("chua");
  });
  it("người không có chỉ tiêu: mọi kỳ chua, không báo động", () => {
    const c = r.nguoi[2];
    expect(c.ngay.chiTieu).toBeNull(); expect(c.thang.mau).toBe("chua"); expect(c.mau).toBe("chua");
  });
  it("cả chi nhánh lấy dòng 'cn'", () => {
    expect(r.cn.ngay.thuc).toBe(90); expect(r.cn.thang.thuc).toBe(450 + 90); expect(r.cn.thang.chiTieu).toBe(3000);
  });
  it("đầu tháng: dsDenHomQua chỉ cần tháng trước, tháng này = hôm nay", () => {
    const x = tinhChiTieu(vao({ hom: "2026-12-01", dsDenHomQua: { 11: { A: 300 } }, thuHomNay: [{ gio: 9, nv: "A", tien: 10 }] }));
    expect(x.nguoi[0].thang.thuc).toBe(10);
  });
});

describe("cảnh báo năm, chuỗi xác nhận", () => {
  it("tháng chưa đặt, tổng 12 tháng lệch năm, tổng người lệch chi nhánh", () => {
    const c = canhBaoNam({ hom: "2026-03-10", mtThang: { 1: { cn: 100, nv: {} }, 2: { cn: 100, nv: {} } }, mtNam: { cn: 1000, nv: { A: 300, B: 300 } }, tenNguoi: { A: "An", B: "Bình" } });
    const ma = c.map((x) => x.ma);
    expect(ma).toContain("thang-chua-dat"); expect(ma).toContain("nam-lech-12-thang"); expect(ma).toContain("nam-lech-nguoi");
    expect(c.find((x) => x.ma === "thang-chua-dat")!.chu).toContain("Tháng 3/2026");
  });
  it("đủ và khớp thì không cảnh báo", () => {
    const mt = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, { cn: 100, nv: { A: 100 } }]));
    expect(canhBaoNam({ hom: "2026-03-10", mtThang: mt, mtNam: { cn: 1200, nv: { A: 1200 } }, tenNguoi: {} })).toEqual([]);
  });
  it("chuỗi xác nhận tính ngược, hôm nay chưa bấm thì chuỗi vẫn còn", () => {
    expect(chuoiXacNhan(["2026-11-28", "2026-11-27", "2026-11-25"], "2026-11-29")).toBe(2);
    expect(chuoiXacNhan(["2026-11-29", "2026-11-28"], "2026-11-29")).toBe(2);
    expect(chuoiXacNhan(["2026-11-25"], "2026-11-29")).toBe(0);
    expect(chuoiXacNhan([], "2026-11-29")).toBe(0);
  });
  it("tinhMoc: cần mỗi ngày còn lại", () => {
    const m = tinhMoc({ chiTieu: 1000, thuc: 400, luyKe: 500, conNgay: 6 });
    expect(m.canMoiNgay).toBe(100); expect(m.pct).toBe(0.4); expect(m.chenh).toBe(-100); expect(m.conThieu).toBe(600);
    expect(tinhMoc({ chiTieu: 1000, thuc: 1200, luyKe: 500, conNgay: 6 }).canMoiNgay).toBe(0);
    expect(tinhMoc({ chiTieu: 1000, thuc: 400, luyKe: 500, conNgay: 0 }).canMoiNgay).toBeNull();
  });
});

import { cauHomNay, gonTien } from "@/lib/kpi-chi-tieu-tinh";
describe("câu hiển thị", () => {
  it("tiền gọn kiểu vi-VN", () => { expect(gonTien(1_234_000_000)).toBe("1,23 tỷ"); expect(gonTien(12_300_000)).toBe("12,3 triệu"); expect(gonTien(450_000)).toBe("450.000đ"); expect(gonTien(0)).toBe("0đ"); });
  it("hôm nay bạn đạt X/Y, còn cần Z", () => {
    expect(cauHomNay({ chiTieu: 40_000_000, thuc: 12_000_000, conThieu: 28_000_000 })).toBe("Hôm nay bạn đạt 12 triệu/40 triệu, còn cần 28 triệu.");
    expect(cauHomNay({ chiTieu: 40_000_000, thuc: 45_000_000, conThieu: 0 })).toContain("đã đủ chỉ tiêu ngày");
    expect(cauHomNay({ chiTieu: null, thuc: 0, conThieu: 0 })).toBe("Hôm nay bạn đạt 0đ.");
  });
});

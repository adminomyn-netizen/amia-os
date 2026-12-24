import { describe, expect, it } from "vitest";
import { canhBaoCaNam, cauChiNhanh, docSoTienNhap, gonMoc, gopMoc, thangCanDienNhanh, thangChuaDat, tienDoThoiGianNam, tinhCaNam, tinhNgayTuan } from "@/lib/kpi-dai-tinh";
import { tinhMoc } from "@/lib/kpi-chi-tieu-tinh";

const moc = (chiTieu: number | null, thuc: number, luyKe = 0) => tinhMoc({ chiTieu, thuc, luyKe, conNgay: 5 });

describe("gộp chi nhánh và che số tiền", () => {
  it("chỉ cộng chi nhánh có chỉ tiêu", () => {
    const g = gopMoc([moc(1000, 400, 500), moc(null, 999), moc(3000, 600, 1500)]);
    expect(g.chiTieu).toBe(4000); expect(g.thuc).toBe(1000); expect(g.luyKe).toBe(2000); expect(g.pct).toBeCloseTo(0.25);
  });
  it("không chi nhánh nào có chỉ tiêu: không % và không màu", () => {
    const g = gopMoc([moc(null, 5), moc(null, 7)]);
    expect(g.chiTieu).toBeNull(); expect(g.thuc).toBe(12); expect(g.mau).toBe("chua");
  });
  // ĐỔI CÓ CHỦ Ý 24/12/2026 (rà soát, việc 9): "còn cần" cũng là VNĐ, kèm % thì tính ngược ra doanh số chi nhánh → không quyền tiền thì conThieu = null.
  it("không quyền xem tiền: bỏ chỉ tiêu, thực đạt, chênh, còn cần; chỉ còn %", () => {
    const m = moc(1000, 400, 500);
    const an = gonMoc(m, false);
    expect(an.chiTieu).toBeNull(); expect(an.thuc).toBeNull(); expect(an.chenh).toBeNull();
    expect(an.pct).toBeCloseTo(0.4); expect(an.conThieu).toBeNull(); expect(gonMoc(m, true).conThieu).toBe(600);
    expect(JSON.stringify(an)).not.toContain("1000"); expect(gonMoc(m, true).thuc).toBe(400);
  });
  it("câu chi nhánh theo quyền", () => {
    const m = gonMoc(moc(10_000_000, 4_000_000), true);
    expect(cauChiNhanh("AMIA Vinh", m, true)).toContain("4 triệu/10 triệu");
    const k = cauChiNhanh("AMIA Vinh", gonMoc(moc(10_000_000, 4_000_000), false), false);
    expect(k).toContain("40%"); expect(k).not.toMatch(/triệu\//);
    expect(cauChiNhanh("X", gonMoc(moc(null, 0), false), false)).toContain("chưa đặt chỉ tiêu");
  });
});

describe("timeline cả năm", () => {
  const vao = (o: Partial<Parameters<typeof tinhCaNam>[0]> = {}) => ({
    nam: 2026, hom: "2026-11-29", frac: 0.5, mtThang: { 10: { cn: 3_000_000_000, nv: {} }, 11: { cn: 3_000_000_000, nv: {} } }, mtNam: { cn: null, nv: {} },
    dsCn: { 1: 3_400_000_000, 2: 2_000_000_000, 10: 1_400_000_000, 11: 1_600_000_000 } as Record<number, number | undefined>, thucHomNay: 50_000_000, soNgayLam: null, ...o,
  });
  it("đủ 12 dòng, tháng không có dòng dữ liệu = chưa có dữ liệu (null, không phải 0), tháng chưa tới = null", () => {
    const k = tinhCaNam(vao());
    expect(k.dong).toHaveLength(12);
    expect(k.dong[0].thuc).toBe(3_400_000_000);
    expect(k.dong[2].thuc).toBeNull(); expect(k.dong[2].coDuLieu).toBe(false); expect(k.dong[2].trangThai).toBe("qua");
    expect(k.dong[11].thuc).toBeNull(); expect(k.dong[11].trangThai).toBe("chua-toi");
    expect(k.dong[10].thuc).toBe(1_650_000_000); expect(k.dong[10].trangThai).toBe("dang");
  });
  it("không bịa chỉ tiêu: tháng chưa đặt và không có chỉ tiêu năm thì chiTieu và chiTieuTam đều null, màu chưa", () => {
    const k = tinhCaNam(vao());
    expect(k.dong[0].chiTieu).toBeNull(); expect(k.dong[0].chiTieuTam).toBeNull(); expect(k.dong[0].mau).toBe("chua");
    expect(k.soThangChuaDat).toBe(10); expect(k.soThangDaDat).toBe(2); expect(k.coSo).toBe("tong-thang"); expect(k.chiTieuNam).toBeNull();
  });
  it("có chỉ tiêu năm: tháng chưa đặt hiện chỉ tiêu TẠM chia theo ngày, tổng 12 tháng = chỉ tiêu năm (làm tròn)", () => {
    const k = tinhCaNam(vao({ mtThang: {}, mtNam: { cn: 36_500_000_000, nv: {} } }));
    expect(k.dong[0].chiTieu).toBeNull(); expect(k.dong[0].chiTieuTam).toBe(3_100_000_000);   // 31/365
    expect(k.dong[1].chiTieuTam).toBe(2_800_000_000);
    const tong = k.dong.reduce((s, d) => s + (d.chiTieuTam ?? 0), 0);
    expect(Math.abs(tong - 36_500_000_000)).toBeLessThan(20);
    expect(k.coSo).toBe("nam"); expect(k.soThangDaDat).toBe(0);
  });
  it("tháng đã qua so với chỉ tiêu đủ tháng; tháng đang chạy so với tiến độ", () => {
    const k = tinhCaNam(vao());
    expect(k.dong[9].pct).toBeCloseTo(1_400_000_000 / 3_000_000_000); expect(k.dong[9].mau).toBe("do");   // 46,7% chỉ tiêu
    expect(k.dong[10].luyKe).toBeCloseTo(3_000_000_000 * (28 + 0.5) / 30, 0);
    expect(k.dong[10].mau).toBe("do");                                                                   // 1,65 tỷ / 2,85 tỷ = 58%
  });
  it("năm quá khứ: mọi tháng 'qua', năm tương lai: mọi tháng 'chưa tới'", () => {
    expect(tinhCaNam(vao({ nam: 2025, dsCn: { 3: 10 } })).dong.map((d) => d.trangThai)).toEqual(Array(12).fill("qua"));
    expect(tinhCaNam(vao({ nam: 2027 })).dong.every((d) => d.trangThai === "chua-toi" && d.thuc === null)).toBe(true);
  });
  it("cơ sở cả năm: chỉ tiêu năm thì tiến độ theo ngày", () => {
    const k = tinhCaNam(vao({ mtNam: { cn: 36_500_000_000, nv: {} } }));
    expect(k.moc.chiTieu).toBe(36_500_000_000);
    expect(k.moc.luyKe).toBeCloseTo(36_500_000_000 * (332 + 0.5) / 365, -2);
  });
  it("tiến độ thời gian của năm", () => {
    expect(tienDoThoiGianNam("2026-01-01", 2026, 0)).toBe(0); expect(tienDoThoiGianNam("2026-07-02", 2026, 0)).toBeCloseTo(182 / 365);
    expect(tienDoThoiGianNam("2026-11-29", 2025, 0)).toBe(1); expect(tienDoThoiGianNam("2026-11-29", 2027, 0)).toBe(0);
  });
});

describe("tuần và ngày", () => {
  it("tháng 11/2026: 30 ngày, tuần Thứ Hai đến Chủ nhật, tổng tuần = tổng ngày, chỉ tiêu tuần = chỉ tiêu ngày x số ngày", () => {
    const thu: Record<string, number> = { "2026-11-02": 100, "2026-11-10": 50, "2026-11-28": 70 };
    const r = tinhNgayTuan({ nam: 2026, thang: 11, hom: "2026-11-29", frac: 0.5, chiTieuThang: 3000, soNgayLam: null, thuTheoNgay: thu, thangCoDuLieu: true });
    expect(r.ngay).toHaveLength(30);
    expect(r.tuan[0].tu).toBe("2026-11-01"); expect(r.tuan[0].soNgay).toBe(1);   // 1/11/2026 là Chủ nhật
    expect(r.tuan[1].tu).toBe("2026-11-02"); expect(r.tuan[1].soNgay).toBe(7);
    expect(r.tuan.reduce((s, t) => s + t.soNgay, 0)).toBe(30);
    expect(r.tuan.reduce((s, t) => s + (t.thuc ?? 0), 0)).toBe(220);
    expect(r.tuan[1].chiTieu).toBe(700);
    expect(r.ngay[29].trangThai).toBe("chua-toi"); expect(r.ngay[29].thuc).toBeNull();
    expect(r.ngay[28].trangThai).toBe("nay");
  });
  it("tháng không có dữ liệu: thực đạt null (không phải 0)", () => {
    const r = tinhNgayTuan({ nam: 2026, thang: 3, hom: "2026-11-29", frac: 0, chiTieuThang: null, soNgayLam: null, thuTheoNgay: {}, thangCoDuLieu: false });
    expect(r.ngay.every((d) => d.thuc === null && d.mau === "chua")).toBe(true); expect(r.tuan.every((t) => t.thuc === null)).toBe(true);
  });
  it("số ngày làm việc đặt trước thì chia chỉ tiêu theo số đó", () => {
    const r = tinhNgayTuan({ nam: 2026, thang: 10, hom: "2026-11-29", frac: 0, chiTieuThang: 2600, soNgayLam: 26, thuTheoNgay: {}, thangCoDuLieu: true });
    expect(r.ngay[0].chiTieu).toBe(100);
  });
});

describe("điền nhanh và cảnh báo", () => {
  it("chỉ điền tháng hoàn toàn trống, không đè tháng đã có dòng chi nhánh hoặc chỉ tiêu từng người", () => {
    const trong = thangCanDienNhanh({ 1: { cn: 5, nv: {} }, 2: { cn: null, nv: { a: 10 } }, 3: { cn: 0, nv: {} } });
    expect(trong).not.toContain(1); expect(trong).not.toContain(2); expect(trong).not.toContain(3);
    expect(trong).toHaveLength(9);
  });
  it("đọc số tiền nhập", () => {
    expect(docSoTienNhap("3.000.000.000")).toBe(3_000_000_000); expect(docSoTienNhap("3 000 000 000đ")).toBe(3_000_000_000); expect(docSoTienNhap("3000000000")).toBe(3_000_000_000);
    expect(docSoTienNhap("0")).toBeNull(); expect(docSoTienNhap("-5")).toBeNull(); expect(docSoTienNhap("abc")).toBeNull(); expect(docSoTienNhap("")).toBeNull(); expect(docSoTienNhap("99999999999999")).toBeNull();
  });
  it("tháng chưa đặt cả năm (nhiều chi nhánh: chưa ai đặt)", () => {
    expect(thangChuaDat([{ 1: { cn: 1, nv: {} } }, { 2: { cn: 1, nv: {} } }])).toHaveLength(10);
    expect(thangChuaDat([{}])).toHaveLength(12);
  });
  it("cảnh báo: chưa chỉ tiêu năm + số tháng chưa đặt, mã riêng", () => {
    const c = canhBaoCaNam({ nam: 2026, mtThang: { 10: { cn: 3e9, nv: {} }, 11: { cn: 3e9, nv: {} } }, mtNam: { cn: null, nv: {} } });
    expect(c.map((x) => x.ma)).toEqual(["nam-chua-co-chi-tieu-nam", "nam-thieu-thang"]);
    expect(c[0].chu).toBe("Chưa đặt chỉ tiêu năm 2026."); expect(c[1].chu).toContain("10/12 tháng");
    expect(canhBaoCaNam({ nam: 2026, mtThang: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, { cn: 1, nv: {} }])), mtNam: { cn: 12, nv: {} } })).toEqual([]);
  });
});

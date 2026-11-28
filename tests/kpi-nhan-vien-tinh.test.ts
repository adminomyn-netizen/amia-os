import { describe, expect, it } from "vitest";
import { docCanDat, gopChiSo, hienChiSo, phanTramDat, suyRaTyLe, tinhChiSoNhanVien, CHI_SO_THEO_MA, MA_CHI_SO } from "@/lib/kpi-nhan-vien-tinh";

const vao = (dong: { nv: string; khach: string | null; kl: "my" | "dv" | "the"; tien: number }[], cu: string[], them: Record<string, string[]> = {}, hd: Record<string, { lich: number; lead: number }> = {}) => ({
  dong, daCoThuTruoc: new Set(cu), khachTiepThem: new Map(Object.entries(them).map(([k, v]) => [k, new Set(v)])), hoatDong: new Map(Object.entries(hd)),
});

describe("KPI từng nhân viên: tính chỉ số", () => {
  const r = tinhChiSoNhanVien(vao([
    { nv: "A", khach: "k1", kl: "dv", tien: 1_000_000 },     // cũ, mua DV
    { nv: "A", khach: "k1", kl: "the", tien: 500_000 },       // cùng khách, thẻ/gói tính vào DV
    { nv: "A", khach: "k1", kl: "my", tien: 200_000 },        // cùng khách, mua cả MP
    { nv: "A", khach: "k2", kl: "dv", tien: 800_000 },        // mới
    { nv: "A", khach: null, kl: "my", tien: 100_000 },        // khách lẻ: chỉ vào tổng
    { nv: "A", khach: "k3", kl: "dv", tien: 300_000 }, { nv: "A", khach: "k3", kl: "dv", tien: -300_000 }, // hoàn hết: không tính lượt mua
  ], ["k1", "k3"], { A: ["k4", "k1"], B: ["k9"] }, { A: { lich: 4, lead: 10 } }));
  const a = r.A;
  it("doanh thu: DV = dịch vụ + thẻ/gói, tổng gồm cả khách lẻ", () => {
    expect(a.dt_mp).toBe(300_000);
    expect(a.dt_dv).toBe(2_300_000);
    expect(a.dt_tong).toBe(2_600_000);
    expect(a.cu_dt_tong).toBe(1_700_000);
    expect(a.moi_dt_tong).toBe(800_000);
    expect(a.cu_dt_tong! + a.moi_dt_tong! + 100_000).toBe(a.dt_tong);   // phần lẻ = chênh lệch
  });
  it("khách mới / cũ không trùng nhau; lượt mua ≤ lượt tiếp", () => {
    expect(a.cd_cu).toBe(1);        // k1 (k3 hoàn hết)
    expect(a.cd_moi).toBe(1);       // k2
    expect(a.cu_tiep).toBe(1);      // chỉ k1: k3 hoàn hết nên không là khách mua; k4 chưa có thu trước => mới
  });
  it("tiếp = khách mua + khách phục vụ/lịch đã đến, không đếm đôi", () => {
    expect(a.cu_tiep! + a.moi_tiep!).toBe(3);   // k1, k2, k4
    expect(a.cu_mua_mp).toBe(1); expect(a.cu_mua_dv).toBe(1);
    expect(a.moi_mua_dv).toBe(1); expect(a.moi_mua_mp).toBe(0);
    for (const nv of Object.keys(r)) { expect(r[nv].cu_tiep!).toBeGreaterThanOrEqual(r[nv].cd_cu!); expect(r[nv].moi_tiep!).toBeGreaterThanOrEqual(r[nv].cd_moi!); }
  });
  it("TLCĐ và GTTB suy ra từ gốc, mẫu số 0 thì null", () => {
    expect(a.tlcd_moi).toBe(50);            // 1 / 2 (k2, k4)
    expect(a.gttb_cu).toBe(1_700_000);       // 1 khách CĐ cũ
    expect(a.tlcd1).toBe(40);                // 4 / 10
    expect(r.B.cu_tiep).toBe(0); expect(r.B.moi_tiep).toBe(1);
    expect(r.B.tlcd_cu).toBeNull(); expect(r.B.gttb_moi).toBeNull(); expect(r.B.tlcd1).toBeNull();
  });
  it("mọi chỉ số của mẫu đều có trong kết quả", () => { for (const m of MA_CHI_SO) expect(m in a).toBe(true); });
});

describe("KPI từng nhân viên: dòng tổng phòng và hiển thị", () => {
  it("tổng cộng thẳng chỉ số gốc, tính lại tỉ lệ từ tổng", () => {
    const x = suyRaTyLe({ cu_tiep: 10, cd_cu: 5, cu_dt_tong: 5_000_000, moi_tiep: 4, cd_moi: 1, moi_dt_tong: 900_000, tiep_can: 20, dat_lich: 5 });
    const y = suyRaTyLe({ cu_tiep: 10, cd_cu: 1, cu_dt_tong: 1_000_000, moi_tiep: 0, cd_moi: 0, moi_dt_tong: 0, tiep_can: 0, dat_lich: 0 });
    const t = gopChiSo([x, y]);
    expect(t.cu_tiep).toBe(20); expect(t.cd_cu).toBe(6);
    expect(t.tlcd_cu).toBe(30);               // 6 / 20, không phải trung bình 50% và 10%
    expect(t.gttb_cu).toBe(1_000_000);        // 6.000.000 / 6
    expect(t.tlcd1).toBe(25);
  });
  it("% đạt: chưa đặt Cần đạt thì null", () => {
    expect(phanTramDat(50, 200)).toBe(0.25);
    expect(phanTramDat(50, null)).toBeNull(); expect(phanTramDat(50, 0)).toBeNull(); expect(phanTramDat(null, 10)).toBeNull();
  });
  it("hiển thị số kiểu vi-VN", () => {
    expect(hienChiSo(CHI_SO_THEO_MA.get("tlcd1")!, 12.5)).toBe("12,5%");
    expect(hienChiSo(CHI_SO_THEO_MA.get("dt_tong")!, 1234567)).toBe("1.234.567");
    expect(hienChiSo(CHI_SO_THEO_MA.get("dt_tong")!, null)).toBe("—");
  });
  it("đọc ô nhập Cần đạt", () => {
    expect(docCanDat("")).toBeNull(); expect(docCanDat("  ")).toBeNull();
    expect(docCanDat("1.000.000")).toBe(1_000_000); expect(docCanDat("12,5")).toBe(12.5); expect(docCanDat("25")).toBe(25); expect(docCanDat("1000000")).toBe(1_000_000);
    expect(docCanDat("-5")).toBeUndefined(); expect(docCanDat("abc")).toBeUndefined();
  });
});

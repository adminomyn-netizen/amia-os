import { describe, expect, it } from "vitest";
import { cauCanhBaoNhap, quyVeDonViDung, tinhGiaBinhQuan } from "../src/lib/gia-nhap-binh-quan";

// Rà soát 24/12/2026 hạng 4: nhập kho không ghi đè giá nhập bằng giá lần cuối mà tính bình quân gia quyền.
describe("quy về đơn vị dùng", () => {
  const goc = { soLuong: 2, nhapTheo: "mua" as const, heSo: 10, tongTien: 1_000_000, hangTang: false };
  it("nhập theo đơn vị mua: nhân hệ số, đơn giá chia theo đơn vị dùng", () => {
    expect(quyVeDonViDung(goc)).toEqual({ ok: { slDung: 20, donGiaDung: 50_000, tongKhong: false } });
  });
  it("nhập theo đơn vị dùng: giữ nguyên số, đơn giá = tổng / số", () => {
    expect(quyVeDonViDung({ ...goc, nhapTheo: "dung", soLuong: 20 })).toEqual({ ok: { slDung: 20, donGiaDung: 50_000, tongKhong: false } });
  });
  it("chưa khai hệ số mà chọn đơn vị mua: báo lỗi", () => {
    expect(quyVeDonViDung({ ...goc, heSo: null })).toHaveProperty("loi");
    expect(quyVeDonViDung({ ...goc, heSo: 0 })).toHaveProperty("loi");
  });
  it("không nhập tổng tiền: không có đơn giá; hàng tặng: đơn giá 0", () => {
    expect(quyVeDonViDung({ ...goc, tongTien: null })).toEqual({ ok: { slDung: 20, donGiaDung: null, tongKhong: false } });
    expect(quyVeDonViDung({ ...goc, tongTien: 500_000, hangTang: true })).toEqual({ ok: { slDung: 20, donGiaDung: 0, tongKhong: false } });
  });
  it("tổng tiền 0đ không đánh dấu hàng tặng: coi như chưa có giá, gắn cờ để báo", () => {
    expect(quyVeDonViDung({ ...goc, tongTien: 0 })).toEqual({ ok: { slDung: 20, donGiaDung: null, tongKhong: true } });
    expect(cauCanhBaoNhap(tinhGiaBinhQuan({ tonHienCo: 50, giaCu: 1000, slNhap: 20, donGia: null, hangTang: false }), { xemGia: false, giaCu: 1000, donGia: null, tongKhong: true })).toContain("chưa cập nhật giá vốn");
  });
  it("số lượng ≤ 0 hoặc tổng tiền âm: báo lỗi", () => {
    expect(quyVeDonViDung({ ...goc, soLuong: 0 })).toHaveProperty("loi");
    expect(quyVeDonViDung({ ...goc, tongTien: -1 })).toHaveProperty("loi");
  });
});

describe("giá bình quân gia quyền", () => {
  it("(tồn × giá cũ + nhập × đơn giá) / (tồn + nhập)", () => {
    // 50 × 1.000.000 + 50 × 1.200.000 = 110.000.000 / 100 = 1.100.000 (lệch 20% → không cảnh báo)
    expect(tinhGiaBinhQuan({ tonHienCo: 50, giaCu: 1_000_000, slNhap: 50, donGia: 1_200_000, hangTang: false }))
      .toEqual({ giaMoi: 1_100_000, lechPct: null, giaKhongKhongDanhDau: false });
  });
  it("có quy đổi: 2 hộp × 10 ống, tổng 1 triệu → 50.000/ống rồi mới bình quân", () => {
    const qd = quyVeDonViDung({ soLuong: 2, nhapTheo: "mua", heSo: 10, tongTien: 1_000_000, hangTang: false });
    if (!("ok" in qd)) throw new Error("phải quy đổi được");
    expect(tinhGiaBinhQuan({ tonHienCo: 30, giaCu: 45_000, slNhap: qd.ok.slDung, donGia: qd.ok.donGiaDung, hangTang: false }).giaMoi).toBe(47_000);
  });
  it("tồn âm hoặc bằng 0: lấy đơn giá lần này", () => {
    expect(tinhGiaBinhQuan({ tonHienCo: -5, giaCu: 1000, slNhap: 10, donGia: 1100, hangTang: false }).giaMoi).toBe(1100);
    expect(tinhGiaBinhQuan({ tonHienCo: 0, giaCu: 1000, slNhap: 10, donGia: 1100, hangTang: false }).giaMoi).toBe(1100);
  });
  it("giá cũ chưa có: lấy đơn giá lần này, không cảnh báo lệch", () => {
    expect(tinhGiaBinhQuan({ tonHienCo: 40, giaCu: null, slNhap: 10, donGia: 900, hangTang: false })).toEqual({ giaMoi: 900, lechPct: null, giaKhongKhongDanhDau: false });
  });
  it("không nhập tổng tiền: giữ giá cũ", () => {
    expect(tinhGiaBinhQuan({ tonHienCo: 40, giaCu: 1000, slNhap: 10, donGia: null, hangTang: false }).giaMoi).toBeNull();
  });
  it("hàng tặng có đánh dấu: giữ giá cũ, không cảnh báo", () => {
    expect(tinhGiaBinhQuan({ tonHienCo: 50, giaCu: 1_000_000, slNhap: 5, donGia: 0, hangTang: true })).toEqual({ giaMoi: null, lechPct: null, giaKhongKhongDanhDau: false });
  });
  it("công thức thuần: đơn giá 0 đưa thẳng vào thì vẫn vào bình quân (không về 0) và bật cảnh báo", () => {
    const kq = tinhGiaBinhQuan({ tonHienCo: 50, giaCu: 1_000_000, slNhap: 5, donGia: 0, hangTang: false });
    expect(kq.giaMoi).toBe(909_090.9091);
    expect(kq.giaKhongKhongDanhDau).toBe(true);
    expect(kq.lechPct).toBe(100);
    expect(cauCanhBaoNhap(kq, { xemGia: true, giaCu: 1_000_000, donGia: 0 })).toContain("Hàng tặng");
  });
  it("lệch > 30%: báo % lệch; đúng 30% thì không báo", () => {
    expect(tinhGiaBinhQuan({ tonHienCo: 10, giaCu: 1000, slNhap: 10, donGia: 10_000, hangTang: false }).lechPct).toBe(900);
    expect(tinhGiaBinhQuan({ tonHienCo: 10, giaCu: 1000, slNhap: 10, donGia: 600, hangTang: false }).lechPct).toBe(40);
    expect(tinhGiaBinhQuan({ tonHienCo: 10, giaCu: 1000, slNhap: 10, donGia: 1300, hangTang: false }).lechPct).toBeNull();
  });
});

describe("câu cảnh báo không lộ giá vốn", () => {
  const kq = tinhGiaBinhQuan({ tonHienCo: 10, giaCu: 1000, slNhap: 10, donGia: 10_000, hangTang: false });
  it("người xem được giá vốn: có số", () => {
    const c = cauCanhBaoNhap(kq, { xemGia: true, giaCu: 1000, donGia: 10_000 })!;
    expect(c).toContain("900%");
    expect(c).toContain((1000).toLocaleString("vi-VN"));
  });
  it("người không xem giá vốn: câu chung, không có số", () => {
    const c = cauCanhBaoNhap(kq, { xemGia: false, giaCu: 1000, donGia: 10_000 })!;
    expect(c).toContain("hơn 30%");
    expect(c).not.toMatch(/900|1\.000|10\.000/);
  });
  it("không lệch, không giá 0: không có cảnh báo", () => {
    expect(cauCanhBaoNhap(tinhGiaBinhQuan({ tonHienCo: 10, giaCu: 1000, slNhap: 10, donGia: 1100, hangTang: false }), { xemGia: true, giaCu: 1000, donGia: 1100 })).toBeUndefined();
  });
});

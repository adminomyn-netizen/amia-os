import { describe, expect, it } from "vitest";
import { chotTheoTuVan, dung5Ways, gonSo, ngayDaQua, tiLeChot, tienDo, trongSoThang, type DongSql } from "@/lib/kpi-5ways-tinh";

const d = (thang: number, o: Partial<DongSql> = {}): DongSql => ({ thang, ds_tong: 0, ds_moi: 0, khach_moi: 0, moi_mua: 0, cu_ve: 0, khach_den: 0, ...o });
const dong = Array.from({ length: 12 }, (_, i) => d(i + 1));
const mt = { 1: 3000, 2: 1000, 3: 2000, 4: 2000, 5: 2000, 6: 2000, 7: 2000, 8: 2000, 9: 2000, 10: 3000, 11: 3000, 12: 3000 }; // tổng 27000

describe("5 ways: tỉ trọng mùa và tiến độ", () => {
  it("tỉ trọng theo chỉ tiêu doanh số, tổng = 1; không có chỉ tiêu thì chia đều", () => {
    const w = trongSoThang(mt);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    expect(w[0]).toBeCloseTo(3000 / 27000, 9);
    expect(trongSoThang({})[5]).toBeCloseTo(1 / 12, 9);
  });
  it("tiến độ và số ngày đã qua của tháng đang chạy / đã qua / chưa tới", () => {
    expect(tienDo(2026, 12, "2026-12-02")).toBeCloseTo(1 / 31, 9);
    expect(tienDo(2026, 11, "2026-12-02")).toBe(1);
    expect(tienDo(2027, 1, "2026-12-02")).toBe(0);
    expect(ngayDaQua(2026, 12, "2026-12-02")).toBe(1);
    expect(ngayDaQua(2026, 11, "2026-12-02")).toBe(30);
  });
});

describe("5 ways: dựng kết quả", () => {
  const hom = "2026-12-02";
  it("khách mới: chỉ tiêu tháng = 1200 × tỉ trọng; đủ tiến độ thì xanh, quá thấp thì đỏ", () => {
    const xanh = dung5Ways({ dong: dong.map((x) => (x.thang === 11 ? d(11, { khach_moi: 130, ds_tong: 3000 }) : x)), mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: true });
    const c = xanh.cach.find((x) => x.ma === "khach_moi")!;
    expect(c.thang.chiTieu).toBeCloseTo(1200 * 3000 / 27000, 6);
    expect(c.thang.mau).toBe("xanh");
    const do_ = dung5Ways({ dong: dong.map((x) => (x.thang === 11 ? d(11, { khach_moi: 10 }) : x)), mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: true });
    expect(do_.cach.find((x) => x.ma === "khach_moi")!.thang.mau).toBe("do");
  });
  it("giá trị đơn khách mới = doanh số khách mới / số khách có mua; không có khách thì null, không phải 0", () => {
    const r = dung5Ways({ dong: dong.map((x) => (x.thang === 11 ? d(11, { ds_moi: 360_000_000, moi_mua: 20 }) : x)), mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: true });
    expect(r.cach.find((x) => x.ma === "gia_tri_don")!.thang.thuc).toBe(18_000_000);
    expect(r.cach.find((x) => x.ma === "gia_tri_don")!.thang.mau).toBe("xanh");
    const trong = dung5Ways({ dong, mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: true });
    expect(trong.cach.find((x) => x.ma === "gia_tri_don")!.thang.thuc).toBeNull();
    expect(trong.cach.find((x) => x.ma === "gia_tri_don")!.thang.mau).toBe("chua");
  });
  it("khách đến mỗi ngày chia cho số ngày đã qua; đầu tháng chưa có ngày nào thì null", () => {
    const r = dung5Ways({ dong: dong.map((x) => (x.thang === 11 ? d(11, { khach_den: 600 }) : x)), mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: true });
    expect(r.cach.find((x) => x.ma === "khach_den_ngay")!.thang.thuc).toBe(20);
    const dau = dung5Ways({ dong, mtDs: mt, nam: 2026, thang: 12, hom: "2026-12-01", coChiTieu: true });
    expect(dau.cach.find((x) => x.ma === "khach_den_ngay")!.thang.thuc).toBeNull();
  });
  it("đầu tháng có ân hạn: doanh số 0 ngày mùng 2 không báo đỏ", () => {
    const r = dung5Ways({ dong, mtDs: mt, nam: 2026, thang: 12, hom, coChiTieu: true });
    expect(r.dsThang.mau).toBe("vang");   // chưa đỏ, nhưng chậm thì ghi Chậm (chị Lâm 5/12)
  });
  it("chi nhánh không có bộ chỉ tiêu slide thì mọi dòng chưa có chỉ tiêu", () => {
    const r = dung5Ways({ dong, mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: false });
    expect(r.cach.every((x) => x.thang.chiTieu == null && x.thang.mau === "chua")).toBe(true);
  });
  it("doanh số khách cũ = tổng trừ khách mới", () => {
    const r = dung5Ways({ dong: dong.map((x) => (x.thang === 11 ? d(11, { ds_tong: 1500, ds_moi: 400 }) : x)), mtDs: mt, nam: 2026, thang: 11, hom, coChiTieu: true });
    expect(r.dsThang.cu).toBe(1100);
  });
  it("giá trị đơn khách mới chưa tính khi dưới 3 khách mới có mua; đủ mẫu thì chia bình thường", () => {
    const it1 = dung5Ways({ dong: dong.map((x) => (x.thang === 12 ? d(12, { ds_tong: 226, ds_moi: 76, moi_mua: 1 }) : x)), mtDs: mt, nam: 2026, thang: 12, hom, coChiTieu: true });
    expect(it1.cach.find((c) => c.ma === "gia_tri_don")!.thang.thuc).toBeNull();
    const it3 = dung5Ways({ dong: dong.map((x) => (x.thang === 12 ? d(12, { ds_tong: 226, ds_moi: 90, moi_mua: 3 }) : x)), mtDs: mt, nam: 2026, thang: 12, hom, coChiTieu: true });
    expect(it3.cach.find((c) => c.ma === "gia_tri_don")!.thang.thuc).toBe(30);
  });
  it("doanh số tháng lấy số của KPI (dsKpi), khách mới chia theo tỷ lệ hoá đơn, mới + cũ = tổng", () => {
    const r = dung5Ways({ dong: dong.map((x) => (x.thang === 12 ? d(12, { ds_tong: 200, ds_moi: 50 }) : x)), mtDs: mt, nam: 2026, thang: 12, hom, coChiTieu: true, dsKpi: 160 });
    expect(r.dsThang.thuc).toBe(160);
    expect(r.dsThang.moi).toBe(40);
    expect(r.dsThang.moi + r.dsThang.cu).toBe(160);
  });
  it("khách đến/ngày: tháng đang chạy mới vài ngày thì không báo đỏ", () => {
    const r = dung5Ways({ dong: dong.map((x) => (x.thang === 12 ? d(12, { khach_den: 10 }) : x)), mtDs: mt, nam: 2026, thang: 12, hom, coChiTieu: true });
    expect(r.cach.find((c) => c.ma === "khach_den_ngay")!.thang.mau).toBe("vang");
  });
});

describe("5 ways: tỉ lệ chốt đọc từ Đến mà không mua (CRM Đợt 1, 1.7)", () => {
  const ch = [
    { thang: 11, tu_van_id: "a", den: 6, chot: 3 }, { thang: 11, tu_van_id: null, den: 2, chot: 0 },
    { thang: 12, tu_van_id: "a", den: 2, chot: 2 }, { thang: 12, tu_van_id: "b", den: 4, chot: 1 },
  ];
  it("tỉ lệ tháng và luỹ kế, không còn mục \"chưa đo được\", chưa có mốc thì mức = chưa có chỉ tiêu", () => {
    const k = dung5Ways({ dong, mtDs: mt, nam: 2026, thang: 12, hom: "2026-12-20", coChiTieu: true, chot: ch });
    const c = k.cach.find((x) => x.ma === "ti_le_chot")!;
    expect(c.stt).toBe(2);
    expect(c.bo).toBe("Tư vấn bán");
    expect(c.thang.thuc).toBeCloseTo(3 / 6, 9);
    expect(c.nam.thuc).toBeCloseTo(6 / 14, 9);
    expect(c.thang.chiTieu).toBeNull();
    expect(c.thang.mau).toBe("chua");
    expect(gonSo(c.thang.thuc, "%")).toBe("50%");
  });
  it("dưới 3 lượt đến thì chưa đủ mẫu; không truyền dữ liệu chốt thì null", () => {
    expect(tiLeChot([{ thang: 1, tu_van_id: null, den: 2, chot: 2 }]).tiLe).toBeNull();
    expect(dung5Ways({ dong, mtDs: mt, nam: 2026, thang: 12, hom: "2026-12-20", coChiTieu: true }).cach.find((x) => x.ma === "ti_le_chot")!.thang.thuc).toBeNull();
  });
  it("theo tư vấn viên: gom theo tháng, người không có phiếu tư vấn vào khoá rỗng, nhiều lượt trước", () => {
    expect(chotTheoTuVan(ch, 11)).toEqual([{ tuVanId: "a", den: 6, chot: 3, tiLe: 0.5 }, { tuVanId: "", den: 2, chot: 0, tiLe: null }]);
    expect(chotTheoTuVan(ch, 12).map((x) => x.tuVanId)).toEqual(["b", "a"]);
  });
});

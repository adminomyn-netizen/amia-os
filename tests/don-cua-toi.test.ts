import { describe, expect, it } from "vitest";
import { phanDoanhSoCuaToi, type DongKpi } from "../src/lib/don-cua-toi-tinh";

const d = (id: string, ngayHd: string, tt: number, nguoi: DongKpi["nguoi"]): DongKpi => ({ dongId: id, hoaDonId: "h" + id, ngayHd, loai: "goi_the", tt, nguoi });

describe("phanDoanhSoCuaToi: đúng luật doanh số KPI", () => {
  const ds = [
    d("1", "2026-12-01", 8_000_000, [{ nv: "T", vai: "ban", tl: 100 }]),
    d("2", "2026-12-01", 14_900_000, [{ nv: "T", vai: "ban", tl: 50 }, { nv: "A", vai: "ban", tl: 50 }]),
    d("3", "2026-11-06", 5_000_000, [{ nv: "T", vai: "ban", tl: 50 }, { nv: "H", vai: "ban", tl: 50 }]),
    d("4", "2026-12-02", 6_000_000, [{ nv: "T", vai: "ban", tl: 100 }, { nv: "V", vai: "tu_van", tl: 100 }]),
    d("5", "2026-12-03", 1_000_000, [{ nv: "V", vai: "tu_van", tl: 50 }, { nv: "T", vai: "tu_van", tl: 50 }]),
  ];
  it("chia theo %, có tư vấn thì tính cho tư vấn, tách thu nợ đơn cũ", () => {
    const kq = phanDoanhSoCuaToi(ds, "T", "2026-12-01");
    expect(kq.dong.map((x) => x.dongId)).toEqual(["1", "2", "3", "5"]);
    expect(kq.tong).toBe(8_000_000 + 7_450_000 + 2_500_000 + 500_000);
    expect(kq.thuNo).toBe(2_500_000);
    expect(kq.dong.find((x) => x.dongId === "3")?.thuNo).toBe(true);
  });
  it("người tư vấn nhận cả dòng có người bán", () => {
    expect(phanDoanhSoCuaToi(ds, "V", "2026-12-01").tong).toBe(6_000_000 + 500_000);
  });
});

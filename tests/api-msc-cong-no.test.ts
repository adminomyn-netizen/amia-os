import { describe, expect, it } from "vitest";
import { ghepCongNoKhach, noTuNgay, tachTangGiam, truNgay, PHAM_VI_CONG_NO_KHACH, type GiaoDichNo, type HoaDonNo } from "../src/lib/api-msc-cong-no";

// Dữ liệu giả hoàn toàn.
const TU = "2026-03-09", DEN = "2026-03-15";
const hd: HoaDonNo[] = [
  { id: "cu1", khach_id: "A", ngay_hd: "2026-02-01", tpt: 1000 },   // hoá đơn cũ, thu nợ trong kỳ
  { id: "moi1", khach_id: "A", ngay_hd: "2026-03-10", tpt: 500 },   // hoá đơn mới, trả 200 cùng ngày, 100 hôm sau
  { id: "moi2", khach_id: "B", ngay_hd: "2026-03-12", tpt: 300 },   // trả trước 50 từ trước kỳ
  { id: "sau", khach_id: "B", ngay_hd: "2026-03-20", tpt: 999 },    // sau den: bỏ
];
const gd: GiaoDichNo[] = [
  { hoa_don_id: "cu1", ngay: "2026-03-11", so: 400 },
  { hoa_don_id: "cu1", ngay: "2026-03-13", so: 100 },               // xoá nợ
  { hoa_don_id: "moi1", ngay: "2026-03-10", so: 200 },
  { hoa_don_id: "moi1", ngay: "2026-03-11", so: 100 },
  { hoa_don_id: "moi2", ngay: "2026-03-01", so: 50 },
  { hoa_don_id: "sau", ngay: "2026-03-14", so: 10 },
  { hoa_don_id: "cu1", ngay: "2026-03-16", so: 999 },               // sau den: bỏ
];

describe("cổng công nợ khách", () => {
  it("phạm vi riêng, không dùng chung msc.tong_hop", () => expect(PHAM_VI_CONG_NO_KHACH).toBe("msc.cong_no_khach"));
  it("trừ ngày", () => { expect(truNgay("2026-03-01", 1)).toBe("2026-02-28"); expect(truNgay("2027-01-01", 1)).toBe("2026-12-31"); });

  it("tách tăng / giảm theo ngày lập hoá đơn", () => {
    const k = tachTangGiam(TU, DEN, hd, gd);
    expect(k.get("A")).toEqual({ tang: 300, giam: 600 });
    expect(k.get("B")).toEqual({ tang: 250, giam: 0 });
  });

  it("ngày hoá đơn cũ nhất còn nợ tại den", () => {
    const m = noTuNgay(DEN, hd, gd);
    expect(m.get("A")).toBe("2026-02-01");
    expect(noTuNgay(DEN, hd, [...gd, { hoa_don_id: "cu1", ngay: "2026-03-14", so: 500 }]).get("A")).toBe("2026-03-10");
    expect(m.get("B")).toBe("2026-03-12");
  });

  it("ghép: dòng khớp, tổng = cộng dòng, top giảm dần, lệch không ép", () => {
    const tangGiam = tachTangGiam(TU, DEN, hd, gd);
    const kq = ghepCongNoKhach({
      tu: TU, den: DEN, taoLuc: "2026-03-15T00:00:00.000Z",
      dau: [{ khach_id: "A", ma: "KH1", ho_ten: "Khách giả A", con_no: 1000 }, { khach_id: "C", ma: "KH3", ho_ten: "Khách giả C", con_no: 0 }],
      cuoi: [{ khach_id: "A", ma: "KH1", ho_ten: "Khách giả A", con_no: 700 }, { khach_id: "B", ma: "KH2", ho_ten: "Khách giả B", con_no: 260 }],
      tangGiam, tuNgay: noTuNgay(DEN, hd, gd),
    });
    expect(kq.dong.map((r) => r.ma_kh)).toEqual(["KH1", "KH2"]);
    expect(kq.dong[0]).toEqual({ ma_kh: "KH1", ten: "Khách giả A", dau_ky: 1000, tang: 300, giam: 600, cuoi_ky: 700, no_tu_ngay: "2026-02-01", so_ngay: 42 });
    expect(kq.dong[1].lech).toBe(10);
    expect(kq.tong).toEqual({ dau_ky: 1000, tang: 550, giam: 600, cuoi_ky: 960, so_khach_no: 2, lech: 10 });
    expect(kq.top.map((r) => r.no)).toEqual([700, 260]);
    expect(JSON.stringify(kq)).not.toMatch(/dien_thoai|email|ghi_chu/);
  });
});

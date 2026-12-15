import { describe, expect, it } from "vitest";
import { bamKhoa, docKhoang, ghepTongHop, khoaTuTieuDe, timKhoaKhop } from "../src/lib/api-msc-tinh";

const KHOA = "a".repeat(43);

describe("khoá API MSC", () => {
  it("đọc Bearer, từ chối rỗng/ngắn/lạ", () => {
    expect(khoaTuTieuDe(`Bearer ${KHOA}`)).toBe(KHOA);
    expect(khoaTuTieuDe(null)).toBeNull();
    expect(khoaTuTieuDe("Bearer ngan")).toBeNull();
    expect(khoaTuTieuDe(`Basic ${KHOA}`)).toBeNull();
    expect(khoaTuTieuDe(`Bearer ${KHOA} x`)).toBeNull();
  });
  it("khớp theo băm và phải đúng phạm vi", () => {
    const dong = [{ id: "1", hash: bamKhoa("khac".repeat(10)), pham_vi: ["msc.tong_hop"] }, { id: "2", hash: bamKhoa(KHOA), pham_vi: ["msc.tong_hop"] }];
    expect(timKhoaKhop(KHOA, dong, "msc.tong_hop")?.id).toBe("2");
    expect(timKhoaKhop(KHOA, [{ ...dong[1], pham_vi: [] }], "msc.tong_hop")).toBeNull();
    expect(timKhoaKhop("b".repeat(43), dong, "msc.tong_hop")).toBeNull();
    expect(timKhoaKhop(KHOA, [{ id: "x", hash: "hong", pham_vi: ["msc.tong_hop"] }], "msc.tong_hop")).toBeNull();
  });
});

describe("khoảng ngày", () => {
  it("mặc định 30 ngày đến hôm nay", () => expect(docKhoang(null, null, "2026-12-15")).toEqual({ ok: true, tu: "2026-11-16", den: "2026-12-15" }));
  it("den sau hôm nay thì lấy hôm nay", () => expect(docKhoang("2026-12-01", "2027-01-05", "2026-12-15")).toEqual({ ok: true, tu: "2026-12-01", den: "2026-12-15" }));
  it("tối đa 92 ngày", () => {
    expect(docKhoang("2026-09-15", "2026-12-15", "2026-12-15").ok).toBe(true);
    expect(docKhoang("2026-09-14", "2026-12-15", "2026-12-15").ok).toBe(false);
  });
  it("sai định dạng / ngược", () => {
    expect(docKhoang("2026-02-30", null, "2026-12-15").ok).toBe(false);
    expect(docKhoang("15/12/2026", null, "2026-12-15").ok).toBe(false);
    expect(docKhoang("2026-12-10", "2026-12-01", "2026-12-15").ok).toBe(false);
  });
});

describe("ghép tổng hợp", () => {
  it("chỉ có trường số, cộng tổng khoảng, lấy khách riêng biệt của cả khoảng", () => {
    const r = ghepTongHop({
      tu: "2026-12-14", den: "2026-12-15", hom: "2026-12-15",
      chiNhanh: [{ id: "c1", ma: "VINH", ten: "Vinh", thu_tu: 1, hoat_dong: true } as { id: string; ma: string; ten: string }],
      bcNgay: { c1: [{ ngay: "2026-12-14", so_don: 3, doanh_thu: "1000", thuc_thu: 800, ho_ten: "X" } as never, { ngay: "2026-12-15", so_don: 1, doanh_thu: 500, thuc_thu: "200" }] },
      khach: [{ ngay: "2026-12-14", chi_nhanh_id: "c1", khach_den: 3, khach_le: 0 }, { ngay: "2026-12-15", chi_nhanh_id: "c1", khach_den: 1, khach_le: 1 }, { ngay: null, chi_nhanh_id: "c1", khach_den: 3, khach_le: 1 }],
      kpi: { c1: { chiTieu: 1000, thuc: 250.4, pct: 0.2504 } },
    });
    expect(r.ngay[0]).toEqual({ ngay: "2026-12-14", chi_nhanh_id: "c1", doanh_so: 1000, thuc_thu: 800, so_hoa_don: 3, khach_den: 3, khach_le: 0 });
    expect(r.tong_khoang[0]).toEqual({ chi_nhanh_id: "c1", doanh_so: 1500, thuc_thu: 1000, so_hoa_don: 4, khach_den: 3, luot_khach: 4, khach_le: 1 });
    expect(r.kpi_thang[0]).toEqual({ chi_nhanh_id: "c1", nam: 2026, thang: 12, chi_tieu: 1000, thuc_dat: 250, ty_le: 0.2504, co_so: true });
    expect(r.chi_nhanh[0]).toEqual({ id: "c1", ma: "VINH", ten: "Vinh" });
    expect(JSON.stringify(r)).not.toContain("ho_ten");
  });
});

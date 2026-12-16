import { describe, expect, it } from "vitest";
import { LOAI_THU_CHI_KHACH, anhXaThuChiKhach, bamKhoa, docKhoang, docNgay, docTheo, ghepTongHop, khoaTuTieuDe, timKhoaKhop, tongThuChiKhach, type DongThanhToanDb } from "../src/lib/api-msc-tinh";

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


describe("thu chi khách", () => {
  it("đọc ngày / theo", () => {
    expect(docNgay(null, "2026-12-16")).toEqual({ ok: true, ngay: "2026-12-16" });
    expect(docNgay("2026-12-13", "2026-12-16")).toEqual({ ok: true, ngay: "2026-12-13" });
    expect(docNgay("2026-12-17", "2026-12-16").ok).toBe(false);
    expect(docNgay("2026-02-30", "2026-12-16").ok).toBe(false);
    expect(docTheo(null)).toBe("ngay_thu");
    expect(docTheo("ngay_nhap")).toBe("ngay_nhap");
    expect(docTheo("x")).toBeNull();
  });

  const hd = (ngay_hd: string) => ({ ma: "HD000001", sh_ma: null, ngay_hd, chi_nhanh_id: "cn1", khach_hang: { ho_ten: " Khách A " } });
  const tt = (o: Partial<DongThanhToanDb> & { id: string }): DongThanhToanDb => ({
    ngay: "2026-12-13", loai: "thu", phuong_thuc: "chuyen_khoan", so_tien: 1000, tai_khoan_id: "tk1", dao_cua_id: null, so_phieu: 1, hoa_don_id: "h1", hoa_don: hd("2026-12-13"), ...o,
  });

  it("phân loại, bỏ thẻ tiền / COD, giữ nguyên dòng đảo, ròng tự đúng", () => {
    const r = anhXaThuChiKhach([
      tt({ id: "a", phuong_thuc: "tien_mat", so_tien: "500", so_phieu: 1 }),
      tt({ id: "b", so_phieu: 2 }),
      tt({ id: "c", phuong_thuc: "quet_the", so_phieu: 3 }),
      tt({ id: "d", hoa_don_id: "hcoc", so_phieu: 4 }),
      tt({ id: "e", hoa_don: hd("2026-11-28"), so_phieu: 5 }),
      tt({ id: "f", loai: "hoan", dao_cua_id: "b", so_phieu: 6 }),
      tt({ id: "g", so_phieu: 7, tai_khoan_id: "tk2" }),
      tt({ id: "h", loai: "hoan", phuong_thuc: "tien_mat", so_tien: 200, so_phieu: 8 }),
      tt({ id: "i", phuong_thuc: "the_tien", so_phieu: 9 }),
      tt({ id: "j", phuong_thuc: "ship_cod", so_phieu: 10 }),
      tt({ id: "k", phuong_thuc: "vi_dien_tu", so_phieu: 11, tai_khoan_id: null }),
    ], { chiNhanhMa: { cn1: "VINH" }, hoaDonChiCoc: new Set(["hcoc"]) });
    expect(r.map((x) => [x.id, x.loai, x.huong, x.quy_loai])).toEqual([
      ["a", "khach_tra_tien_mat", "thu", "tien_mat"],
      ["b", "khach_chuyen_khoan", "thu", "ngan_hang"],
      ["c", "khach_quet_the", "thu", "ngan_hang"],
      ["d", "tien_coc", "thu", "ngan_hang"],
      ["e", "tra_no_cu", "thu", "ngan_hang"],
      ["f", "dao_khoan_thu", "chi", "ngan_hang"],
      ["g", "khach_chuyen_khoan", "thu", "ngan_hang"],
      ["h", "hoan_khach", "chi", "tien_mat"],
      ["k", "khach_vi_dien_tu", "thu", "ngan_hang"],
    ]);
    expect(r[0]).toEqual({ id: "a", ngay: "2026-12-13", huong: "thu", loai: "khach_tra_tien_mat", hinh_thuc: "tien_mat", quy_loai: "tien_mat", tai_khoan_id: null, chi_nhanh_ma: "VINH", so_tien: 500, ma_hoa_don: "HD000001", ten_khach: "Khách A", so_phieu: 1, dao_cua_id: null });
    expect(anhXaThuChiKhach([tt({ id: "z", hoa_don: { ...hd("2026-12-13"), khach_hang: null } })], { chiNhanhMa: {}, hoaDonChiCoc: new Set() })[0].ten_khach).toBeNull();
    expect(r[5].dao_cua_id).toBe("b");
    // Nợ của đơn CÙNG THÁNG (lập 01/12, trả 13/12) = tiền khách trả theo hình thức, không phải trả nợ cũ (Kế toán trưởng 16/12/2026)
    expect(anhXaThuChiKhach([tt({ id: "y", hoa_don: hd("2026-12-01") })], { chiNhanhMa: {}, hoaDonChiCoc: new Set() })[0].loai).toBe("khach_chuyen_khoan");
    // Chỉ đúng các trường này (không SĐT, ghi chú, nhân viên)
    for (const x of r) expect(Object.keys(x).sort()).toEqual(["chi_nhanh_ma", "dao_cua_id", "hinh_thuc", "huong", "id", "loai", "ma_hoa_don", "ngay", "quy_loai", "so_phieu", "so_tien", "tai_khoan_id", "ten_khach"]);
    expect(tongThuChiKhach(r)).toEqual([
      { chi_nhanh_ma: "VINH", quy_loai: "ngan_hang", thu: 6000, chi: 1000, rong: 5000 },
      { chi_nhanh_ma: "VINH", quy_loai: "tien_mat", thu: 500, chi: 200, rong: 300 },
    ]);
    expect(new Set(r.map((x) => x.loai)).size).toBeLessThanOrEqual(LOAI_THU_CHI_KHACH.length);
  });
});

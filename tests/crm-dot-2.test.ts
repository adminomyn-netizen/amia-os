import { describe, expect, it } from "vitest";
import { chonChiNhanhLead, chienDichTheoThe, chuanSdt, lucUtc } from "../scripts/pancake/luat-lead.mjs";
import { tinhTrangDongBo, thoiGianDep } from "@/lib/dong-bo-pancake";
import { ngayCuoiDenHan, ngayGon, ngayThieuChiPhi, type CdChiPhi } from "@/lib/chi-phi-qc-thieu";
import { linkDatLich, maLinkGioiThieu } from "@/lib/ctv";
import { conPhaiGoi, ptDot, tongDot, type DongDanhThuc } from "@/lib/danh-thuc";
import { nhanHang, tomTatDiem, LOAI_GOI_THEM } from "@/lib/cham-soc-hang-doi";
import { truongGoiTheoLoai } from "@/lib/truong-goi";
import { gopDongThoiGian, tuCuocGoi, tuGhiChuLead, tuLienHeLead, tuPhieuTuVan } from "@/lib/dong-thoi-gian";

// CRM Đợt 2 — phần thuần: cơ sở cho lead (2.3), cảnh báo đồng bộ Pancake (2.5), ngày thiếu chi phí QC (2.8).

describe("2.3 chọn cơ sở cho lead Pancake", () => {
  const dsCn = [
    { id: "vinh", ma: "VINH", ten: "AMIA Vinh", hoat_dong: true },
    { id: "dl", ma: "DALAT", ten: "AMIA Đà Lạt", hoat_dong: false },
    { id: "hn", ma: "HN", ten: "AMIA Hà Nội", hoat_dong: true },
  ];
  it("thẻ khách chọn đứng trước chiến dịch, chiến dịch trước hồ sơ khách, cuối cùng là mặc định", () => {
    expect(chonChiNhanhLead({ the: ["Hà Nội"], chienDichCn: "vinh", khachCn: "vinh", dsCn, macDinhMa: "VINH" })).toBe("hn");
    expect(chonChiNhanhLead({ the: ["ha noi"], dsCn, macDinhMa: "VINH" })).toBe("hn");
    expect(chonChiNhanhLead({ the: ["Khuyến mãi"], chienDichCn: "hn", khachCn: "vinh", dsCn, macDinhMa: "VINH" })).toBe("hn");
    expect(chonChiNhanhLead({ khachCn: "hn", dsCn, macDinhMa: "VINH" })).toBe("hn");
    expect(chonChiNhanhLead({ dsCn, macDinhMa: "VINH" })).toBe("vinh");
  });
  it("chi nhánh đã dừng (Đà Lạt) không nhận lead mới dù thẻ / chiến dịch / hồ sơ chỉ vào", () => {
    expect(chonChiNhanhLead({ the: ["Đà Lạt"], chienDichCn: "dl", khachCn: "dl", dsCn, macDinhMa: "VINH" })).toBe("vinh");
    expect(chonChiNhanhLead({ dsCn: dsCn.map((c) => ({ ...c, hoat_dong: false })), macDinhMa: "VINH" })).toBeNull();
  });
  it("chiến dịch khớp thẻ theo tên hoặc mã; SĐT và giờ Pancake chuẩn hoá", () => {
    const cds = [{ id: "c1", ma: "tet-2027", ten: "Tết 2027" }];
    expect(chienDichTheoThe(["TET-2027"], cds)?.id).toBe("c1");
    expect(chienDichTheoThe(["tết 2027"], cds)?.id).toBe("c1");
    expect(chienDichTheoThe([], cds)).toBeNull();
    expect(chuanSdt("+84 912.345.678")).toBe("0912345678");
    expect(chuanSdt("12345")).toBeNull();
    expect(lucUtc("2026-12-24T03:00:00")?.toISOString()).toBe("2026-12-24T03:00:00.000Z");
    expect(lucUtc(null)).toBeNull();
  });
});

describe("2.5 cảnh báo đồng bộ Pancake ngừng quá 30 phút", () => {
  const bay = Date.parse("2026-12-24T10:00:00Z");
  const luc = (phut: number) => new Date(bay - phut * 60e3).toISOString();
  it("dưới 30 phút: ổn; quá 30 phút hoặc chưa chạy được lần nào: ngừng; lượt lỗi vẫn tính từ lần chạy được cuối", () => {
    const tt = tinhTrangDongBo([
      { ten: "pancake-lead", lan_chay: luc(1), lan_ok: luc(29), loi: null },
      { ten: "pancake-hop-thu", lan_chay: luc(1), lan_ok: luc(31), loi: "Pancake 500" },
      { ten: "khac", lan_chay: luc(1), lan_ok: null, loi: null },
    ], bay);
    expect(tt.map((x) => [x.ten, x.ngung, x.phutTuLanOk])).toEqual([["pancake-hop-thu", true, 31], ["pancake-lead", false, 29]]);
    expect(tinhTrangDongBo([{ ten: "pancake-lead", lan_chay: luc(1), lan_ok: null, loi: "x" }], bay)[0]).toMatchObject({ ngung: true, phutTuLanOk: null });
    expect(tinhTrangDongBo([], bay)).toEqual([]);
  });
  it("hiện thời gian gọn", () => {
    expect(thoiGianDep(45)).toBe("45 phút");
    expect(thoiGianDep(150)).toBe("2,5 giờ");
    expect(thoiGianDep(3000)).toBe("2 ngày");
  });
});

describe("2.8 ngày thiếu chi phí quảng cáo", () => {
  const cd = (id: string, ma: string, trang_thai: string, bat_dau: string | null = null, ket_thuc: string | null = null): CdChiPhi => ({ id, ma, ten: id, trang_thai, bat_dau, ket_thuc });
  it("hạn nhập 10:00 sáng hôm sau (giờ Việt Nam)", () => {
    expect(ngayCuoiDenHan("2026-12-24T02:59:00Z")).toBe("2026-12-22"); // 09:59 VN
    expect(ngayCuoiDenHan("2026-12-24T03:00:00Z")).toBe("2026-12-23"); // 10:00 VN
  });
  it("kênh khác: ngày chạy không có dòng là thiếu, dòng 0 đ là đã nhập; nháp / tạm dừng / kết thúc không rõ ngày không tính", () => {
    const cds = [cd("tiktok", "tt-1", "dang_chay", "2026-12-20"), cd("nhap", "x", "nhap"), cd("dung", "y", "tam_dung"), cd("xong", "z", "ket_thuc"),
      cd("xong2", "z2", "ket_thuc", "2026-12-01", "2026-12-02"), cd("pancake", "pancake-hoi-thoai", "dang_chay")];
    const cp = [{ chien_dich_id: "tiktok", ngay: "2026-12-20" }, { chien_dich_id: "tiktok", ngay: "2026-12-22" }, { chien_dich_id: "xong2", ngay: "2026-12-01" }];
    const r = ngayThieuChiPhi(cds, cp, "2026-12-01", "2026-12-24", "2026-12-24T05:00:00Z");
    expect(r.denNgay).toBe("2026-12-23");
    expect(r.khac.map((x) => [x.cd.id, x.ngay])).toEqual([["tiktok", ["2026-12-21", "2026-12-23"]], ["xong2", ["2026-12-02"]]]);
    expect(r.meta).toEqual([]);
  });
  it("Meta: chỉ báo ngày trống cả Meta kể từ ngày có số Meta đầu tiên trong kỳ", () => {
    const cds = [cd("m1", "meta-1", "dang_chay"), cd("m2", "meta-n-tet", "dang_chay")];
    const cp = [{ chien_dich_id: "m1", ngay: "2026-12-10" }, { chien_dich_id: "m2", ngay: "2026-12-11" }, { chien_dich_id: "m1", ngay: "2026-12-13" }];
    expect(ngayThieuChiPhi(cds, cp, "2026-12-01", "2026-12-14", "2026-12-24T05:00:00Z").meta).toEqual(["2026-12-12", "2026-12-14"]);
    expect(ngayThieuChiPhi(cds, [], "2026-12-01", "2026-12-14", "2026-12-24T05:00:00Z").meta).toEqual([]);
  });
  it("kỳ chưa tới hạn thì không báo; danh sách ngày gọn", () => {
    expect(ngayThieuChiPhi([cd("a", "a", "dang_chay")], [], "2026-12-24", "2026-12-24", "2026-12-24T05:00:00Z")).toEqual({ meta: [], khac: [], denNgay: null });
    expect(ngayGon(["2026-12-01", "2026-12-02", "2026-12-03"], 2)).toBe("01/12, 02/12 +1 ngày");
  });
});

describe("2.4 link giới thiệu phát mới dùng mã, không lộ SĐT", () => {
  it("mã GT hợp lệ → link theo mã (viết hoa); mã trông như SĐT / sai dạng → tạm dùng SĐT; không có gì → null", () => {
    expect(maLinkGioiThieu({ ma_gioi_thieu: "gtab12c", ma_ref: "0912345678" })).toEqual({ ref: "GTAB12C", laSdt: false });
    expect(maLinkGioiThieu({ ma_gioi_thieu: "0912345678", ma_ref: "0912345678" })).toEqual({ ref: "0912345678", laSdt: true });
    expect(maLinkGioiThieu({ ma_gioi_thieu: "GT84912345678", ma_ref: null })).toBeNull();
    expect(maLinkGioiThieu({ ma_gioi_thieu: "CTV.HA", ma_ref: "0912345678" })).toEqual({ ref: "0912345678", laSdt: true });
    expect(maLinkGioiThieu({ ma_gioi_thieu: null, ma_ref: null })).toBeNull();
    const lk = linkDatLich("https://amia.vn/", maLinkGioiThieu({ ma_gioi_thieu: "GT3683", ma_ref: "0912345678" })!.ref);
    expect(lk).toBe("https://amia.vn/dat-lich?ref=GT3683");
    expect(lk).not.toMatch(/0912345678/);
  });
});

describe("2.6 đợt đánh thức: đếm và còn phải gọi", () => {
  const d = (o: Partial<DongDanhThuc>): DongDanhThuc => ({ khach_id: "k", goi_tt: null, goi_luc: null, ngay_goi_lai: null, khong_can_goi_lai: false, dat_lich_ngay: null, quay_lai_ngay: null, ...o });
  const hom = "2026-12-24";
  it("đếm khách, đã gọi, liên lạc được, đặt lịch lại (gồm đã quay lại), quay lại", () => {
    const t = tongDot([d({}), d({ goi_tt: "khong_nghe_may" }), d({ goi_tt: "tu_choi" }), d({ goi_tt: "da_dat_lich", dat_lich_ngay: hom }), d({ quay_lai_ngay: hom })]);
    expect(t).toEqual({ khach: 5, daGoi: 3, lienLac: 2, datLich: 2, quayLai: 1 });
    expect(ptDot(1, 4)).toBe("25%");
    expect(ptDot(0, 0)).toBe("–");
  });
  it("còn phải gọi: chưa gọi; không nghe máy từ hôm qua; hẹn gọi lại đến ngày; đã đặt lịch / quay lại / đã liên lạc thì thôi", () => {
    expect(conPhaiGoi(d({}), hom)).toBe(true);
    expect(conPhaiGoi(d({ goi_tt: "khong_nghe_may", goi_luc: "2026-12-23T03:00:00Z" }), hom)).toBe(true);
    expect(conPhaiGoi(d({ goi_tt: "khong_nghe_may", goi_luc: "2026-12-24T03:00:00Z" }), hom)).toBe(false);
    expect(conPhaiGoi(d({ goi_tt: "hen_goi_lai", ngay_goi_lai: "2026-12-26" }), hom)).toBe(false);
    expect(conPhaiGoi(d({ goi_tt: "hen_goi_lai", ngay_goi_lai: "2026-12-24" }), hom)).toBe(true);
    expect(conPhaiGoi(d({ goi_tt: "da_lien_lac", goi_luc: "2026-12-20T03:00:00Z" }), hom)).toBe(false);
    expect(conPhaiGoi(d({ dat_lich_ngay: hom }), hom)).toBe(false);
    expect(conPhaiGoi(d({ quay_lai_ngay: hom }), hom)).toBe(false);
  });
  it("loại gọi 'danh_thuc' ghi được bằng nút Ghi kết quả chung và có nhãn", () => {
    expect(LOAI_GOI_THEM).toContain("danh_thuc");
    expect(nhanHang("danh_thuc")).toBe("Đánh thức khách ngủ đông");
  });
});

describe("2.7 điểm hài lòng khi gọi Sau điều trị", () => {
  it("chỉ biểu mẫu Sau điều trị có ô điểm + ý kiến", () => {
    const ten = (l: string) => truongGoiTheoLoai(l).map((t) => t.ten);
    expect(ten("sau_dieu_tri")).toEqual(expect.arrayContaining(["diem", "y_kien", "trang_thai", "ngay_goi_lai"]));
    expect(ten("nhac_lich")).not.toContain("diem");
    expect(ten("danh_thuc")).not.toContain("diem");
  });
  it("tóm tắt điểm: trung bình 1 số lẻ, số lượt, lượt thấp; bỏ giá trị lạ", () => {
    expect(tomTatDiem([5, 4, 2, null, 7])).toEqual({ tb: 3.7, n: 3, thap: 1 });
    expect(tomTatDiem([])).toBeNull();
  });
});

describe("2.2 dòng thời gian chung", () => {
  const ma = new Map([["L1", "LD000001"]]);
  it("gộp liên hệ lead, ghi chú tay, gọi chăm sóc, phiếu tư vấn — mới nhất trước, bỏ dòng hệ thống, không có báo giá", () => {
    const ds = gopDongThoiGian([
      tuLienHeLead([{ id: 1, lead_id: "L1", kenh: "goi", ket_qua: "hen_goi_lai", ghi_chu: "Chị hẹn tối gọi lại", han_tiep: "2026-12-25T01:00:00Z", nguoi_id: "nv1", tao_luc: "2026-12-20T02:00:00Z" }], ma),
      tuGhiChuLead([{ id: 2, lead_id: "L1", loai: "doi_giai_doan", noi_dung: "Mới → Đang liên hệ", nguoi_id: null, tao_luc: "2026-12-20T02:01:00Z" },
                    { id: 3, lead_id: "L1", loai: "ghi_chu", noi_dung: "Đã hứa tặng 1 buổi soi da", nguoi_id: "nv1", tao_luc: "2026-12-21T02:00:00Z" }], ma),
      tuCuocGoi([{ id: "c1", loai: "sau_dieu_tri", ngay_goc: "2026-12-22", trang_thai: "da_lien_lac", chi_tiet: "Khách hài lòng", noi_dung: null, ngay_goi_lai: null, diem: 5, y_kien: "Da đỡ hẳn", nguoi_id: "nv2", tao_luc: "2026-12-23T02:00:00Z" }], "K1"),
      tuPhieuTuVan([{ id: "p1", ma: "TV01", ngay_tu_van: "2026-12-22", ket_qua: "khong_chot", goi_quan_tam: "Trị nám", ly_do_khong_chot: "Cần hỏi chồng", ngay_hen_lai: "2026-12-30", tu_van_vien_id: "nv3", tao_luc: "2026-12-22T05:00:00Z" }], "K1"),
    ]);
    expect(ds.map((x) => x.nguon)).toEqual(["cham_soc", "tu_van", "lead", "lead"]);
    expect(ds[0].chiTiet).toMatch(/Điểm hài lòng 5\/5/);
    expect(ds[1].tieuDe).toMatch(/TV01 · Không chốt/);
    expect(ds[1].chiTiet).toMatch(/Cần hỏi chồng/);
    expect(ds[2].chiTiet).toBe("Đã hứa tặng 1 buổi soi da");
    expect(ds[3].tieuDe).toMatch(/Gọi điện · Hẹn gọi lại \(lead LD000001\)/);
    expect(ds.some((x) => /Đổi giai đoạn|Mới → Đang liên hệ/.test(`${x.tieuDe} ${x.chiTiet}`))).toBe(false);
    expect(JSON.stringify(ds)).not.toMatch(/bao_gia|báo giá/i);
  });
  it("bỏ trùng theo khoá và cắt số dòng", () => {
    const a = tuCuocGoi([{ id: "c1", loai: "nhac_lich", ngay_goc: "2026-12-22", trang_thai: "khong_nghe_may", chi_tiet: null, noi_dung: null, ngay_goi_lai: null, nguoi_id: null, tao_luc: "2026-12-23T02:00:00Z" }], "K1");
    expect(gopDongThoiGian([a, a]).length).toBe(1);
    expect(gopDongThoiGian([a], 0).length).toBe(0);
  });
});

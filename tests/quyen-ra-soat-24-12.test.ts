import { describe, expect, it } from "vitest";
import { duocSuaNganHang, KHONG_CHO_TUYEN_DAU, quyenHieuLuc, VAI_TRO, VAI_TUYEN_DAU, xemGiaVon, type Quyen, type VaiTro } from "@/lib/quyen";
import { duocXemBaoCao, timMucBaoCao } from "@/lib/bao-cao-muc";
import { dungExcelKhoHangBan } from "@/lib/kho-hang-ban-xlsx";
import type { SanPhamKho } from "@/lib/kho-hang-ban-doc";

// Rà soát 24/12/2026 — 4 lỗi nặng AMIA OS: (1) giá vốn / lương chỉ đúng người, (2) tài khoản ngân hàng nhận tiền chỉ Chủ, tuyến đầu không còn "cửa rút tiền".
const nd = (vt: VaiTro, rieng: string[] | null = null) => ({ vaiTro: vt, quyen: quyenHieuLuc(vt, rieng) });
const co = (vt: VaiTro, q: Quyen, rieng: string[] | null = null) => quyenHieuLuc(vt, rieng).includes(q);

describe("gia_von.xem: giá vốn / giá nhập / lãi / giá trị kho chỉ Chủ", () => {
  it("chỉ Chủ có mặc định, Kỹ thuật cũng không (giá vốn, lợi nhuận chỉ cho Sếp)", () => {
    expect(VAI_TRO.filter((v) => xemGiaVon(nd(v)))).toEqual(["chu"]);
  });
  it("thu ngân, lễ tân, thủ kho, quản lý, nhà đầu tư, kế toán, chỉ xem: không có dù vẫn xem số tổng", () => {
    for (const v of ["thu_ngan", "le_tan", "thu_kho", "quan_ly", "nha_dau_tu", "ke_toan", "chi_xem"] as VaiTro[]) expect(xemGiaVon(nd(v)), v).toBe(false);
    // ĐỔI CÓ CHỦ Ý 24/12/2026 (việc 9): Thu ngân / Lễ tân ra khỏi VAI_XEM_TONG (không hoa hồng mọi người / doanh số tổng); Kế toán, Quản lý vẫn giữ số tổng.
    expect(co("thu_ngan", "baocao.tong")).toBe(false);
    expect(co("ke_toan", "baocao.tong")).toBe(true); // doanh số tổng vẫn giữ, chỉ tách vốn ra
  });
  it("Chủ tích quyền riêng cho từng người (ví dụ kế toán trưởng) thì có; danh sách riêng cũ không có thì không", () => {
    expect(co("ke_toan", "gia_von.xem", ["baocao.xem", "baocao.tien", "gia_von.xem"])).toBe(true);
    expect(co("ke_toan", "gia_von.xem", ["baocao.xem", "baocao.tien", "baocao.tong"])).toBe(false);
    expect(co("quan_ly", "gia_von.xem", ["baocao.xem", "baocao.tien"])).toBe(false);
    expect(co("nha_dau_tu", "gia_von.xem", ["gia_von.xem"])).toBe(false);
  });
  it("báo cáo toàn giá (nhập kho, xuất kho, chi phí dịch vụ) chặn người không có; báo cáo lẫn vẫn mở", () => {
    for (const ma of ["nhap-kho", "xuat-kho", "chi-phi-dv"]) {
      expect(duocXemBaoCao(nd("quan_ly"), timMucBaoCao(ma)!), ma).toBe(false);
      expect(duocXemBaoCao(nd("chu"), timMucBaoCao(ma)!), ma).toBe(true);
    }
    expect(duocXemBaoCao(nd("quan_ly"), timMucBaoCao("ban-san-pham")!)).toBe(true);
  });
  it("Excel kho hàng bán: người không có quyền giữ cột nhưng ô Giá nhập trống", () => {
    const sp = { id: "1", ma: "SP1", ma_vach: null, ten: "Kem", nhan_hieu: null, nhom: null, ton: 3, ton_toi_thieu: 0, gia_nhap_don_vi: 120000, gia_ban: 300000 } as unknown as SanPhamKho;
    const giaNhap = (an: boolean) => dungExcelKhoHangBan([sp], "Vinh", an).getWorksheet("Sheet1")!.getRow(6).getCell(6).value;
    expect(giaNhap(false)).toBe(120000);
    expect(giaNhap(true)).toBeNull();
  });
});

describe("lương: thu ngân, lễ tân, quản lý, nhà đầu tư không xem", () => {
  it("chỉ Chủ, Kỹ thuật, Nhân sự, Kế toán còn luong.xem", () => {
    expect(VAI_TRO.filter((v) => co(v, "luong.xem"))).toEqual(["chu", "ky_thuat", "nhan_su", "ke_toan"]);
  });
  it("danh sách quyền riêng cũ có luong.xem cũng bị bỏ với thu ngân / quản lý / nhà đầu tư", () => {
    for (const v of ["thu_ngan", "quan_ly", "nha_dau_tu"] as VaiTro[]) expect(co(v, "luong.xem", ["luong.xem", "baocao.xem"]), v).toBe(false);
  });
});

describe("cửa rút tiền tại quầy", () => {
  it("tài khoản ngân hàng / mã QR: CHỈ Chủ sửa; Kỹ thuật, Thu ngân, Kế toán (cờ tắt), Quản lý, Nhà đầu tư không", () => {
    expect(VAI_TRO.filter((v) => duocSuaNganHang({ vaiTro: v }))).toEqual(["chu"]);
    expect(duocSuaNganHang(null)).toBe(false);
  });
  it("tuyến đầu không tự cấp thẻ tiền, cộng điểm (nhập khách), sửa danh mục, ghi quỹ — kể cả quyền riêng có ghi", () => {
    for (const v of VAI_TUYEN_DAU) for (const q of KHONG_CHO_TUYEN_DAU) {
      expect(co(v, q), `${v} ${q}`).toBe(false);
      expect(co(v, q, [q, "khach.xem"]), `${v} ${q} riêng`).toBe(false);
    }
  });
  it("tuyến đầu vẫn làm việc hằng ngày: thu ngân bán + thu nợ, KTV thực hiện thẻ", () => {
    expect(co("thu_ngan", "ban.tao") && co("thu_ngan", "no.thu")).toBe(true);
    expect(co("ktv", "the.thuchien")).toBe(true);
  });
  it("nhà đầu tư thật sự chỉ xem: không có quyền ghi nào, kể cả danh sách riêng", () => {
    const ghi = (ds: Quyen[]) => ds.filter((q) => !/\.(xem|tien|tong|ds_tong|xem_tong|tien_tong|xem_ds_tong)$/.test(q) && q !== "khach.sdt" && q !== "khach.email" && q !== "viec.tatca" && q !== "ban.toan_co_so");
    expect(ghi(quyenHieuLuc("nha_dau_tu", null))).toEqual([]);
    expect(ghi(quyenHieuLuc("nha_dau_tu", ["ban.sua", "ban.tao", "quy.ghi", "baocao.xem"]))).toEqual([]);
  });
  it("Kế toán vẫn giữ thẻ, quỹ, danh mục của mình", () => {
    expect(co("ke_toan", "quy.ghi")).toBe(true);
  });
});

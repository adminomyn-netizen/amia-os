import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DON_VI_TIEN, PHAM_VI_DOANH_THU_BUOI, PHAM_VI_GIA_VON, PHAM_VI_HIEU_SUAT, docThang, ghepDoanhThuBuoi, ghepGiaVon, ghepHieuSuat,
} from "../src/lib/api-msc-lai-lo";
import { PHAM_VI_TONG_HOP, bamKhoa, timKhoaKhop } from "../src/lib/api-msc-tinh";

const CN = [{ id: "cn-v", ma: "VINH", ten: "AMIA Vinh" }, { id: "cn-d", ma: "DALAT", ten: "AMIA Đà Lạt" }];
const DV = [{ id: "dv1", ma: "PEEL", ten: "Peel da" }];

describe("tháng", () => {
  it("mặc định tháng hiện tại, tính đến hôm nay", () => expect(docThang(null, "2026-12-24")).toEqual({ ok: true, thang: "2026-12", tu: "2026-12-01", den: "2026-12-24" }));
  it("tháng cũ lấy đủ tháng (cả tháng 2, năm nhuận)", () => {
    expect(docThang("2026-11", "2026-12-24")).toEqual({ ok: true, thang: "2026-11", tu: "2026-11-01", den: "2026-11-30" });
    expect(docThang("2028-02", "2028-03-05")).toMatchObject({ den: "2028-02-29" });
    expect(docThang("2025-12", "2026-01-10")).toMatchObject({ tu: "2025-12-01", den: "2025-12-31" });
  });
  it("sai dạng / tháng tương lai", () => {
    expect(docThang("2026-13", "2026-12-24").ok).toBe(false);
    expect(docThang("2026-1", "2026-12-24").ok).toBe(false);
    expect(docThang("2027-01", "2026-12-24").ok).toBe(false);
  });
});

describe("doanh thu đã thực hiện", () => {
  const ra = ghepDoanhThuBuoi({
    tu: "2026-12-01", den: "2026-12-02", chiNhanh: CN, dichVu: DV,
    dong: [
      { ngay: "2026-12-02", chi_nhanh_id: "cn-v", dich_vu_id: "dv1", so_buoi: "3", doanh_thu_buoi: "900000", so_dv_le: 1, doanh_so_dv_le: "499999.6" },
      { ngay: "2026-12-01", chi_nhanh_id: "cn-v", dich_vu_id: null, so_buoi: 1, doanh_thu_buoi: 0, so_dv_le: 0, doanh_so_dv_le: 0 },
      { ngay: "2026-12-01", chi_nhanh_id: "cn-ngung", dich_vu_id: "dv1", so_buoi: 9, doanh_thu_buoi: 9, so_dv_le: 0, doanh_so_dv_le: 0 },
    ],
  });
  it("khung chung: phien_ban, tu, den, chi_nhanh, don_vi_tien VND, ghi_chu", () => {
    expect(ra).toMatchObject({ phien_ban: 1, tu: "2026-12-01", den: "2026-12-02", don_vi_tien: "VND" });
    expect(ra.chi_nhanh).toEqual(CN);
    expect(Object.keys(ra.ghi_chu)).toEqual(expect.arrayContaining(["doanh_thu_da_thuc_hien", "so_buoi", "doanh_so_dich_vu_le"]));
    expect(DON_VI_TIEN).toBe("VND");
  });
  it("số nguyên, sắp theo ngày, gắn mã/tên dịch vụ, bỏ chi nhánh ngừng hoạt động; tổng theo chi nhánh", () => {
    expect(ra.dong.map((d) => [d.ngay, d.dich_vu_ma, d.so_buoi, d.doanh_thu_da_thuc_hien, d.doanh_so_dich_vu_le])).toEqual([
      ["2026-12-01", null, 1, 0, 0], ["2026-12-02", "PEEL", 3, 900000, 500000],
    ]);
    expect(ra.tong_khoang).toEqual([
      { chi_nhanh_id: "cn-v", so_buoi: 4, doanh_thu_da_thuc_hien: 900000, so_dich_vu_le: 1, doanh_so_dich_vu_le: 500000 },
      { chi_nhanh_id: "cn-d", so_buoi: 0, doanh_thu_da_thuc_hien: 0, so_dich_vu_le: 0, doanh_so_dich_vu_le: 0 },
    ]);
  });
});

describe("giá vốn", () => {
  const ra = ghepGiaVon({
    tu: "2026-12-01", den: "2026-12-31", chiNhanh: CN, dichVu: DV,
    vatTu: [{ ngay: "2026-12-10", chi_nhanh_id: "cn-v", dich_vu_id: "dv1", so_phieu: 2, gia_von: "5000.4", so_dong_thieu_gia: 1, so_luong_thieu_gia: "2.5000", so_phieu_chua_tru_kho: 1, gia_tri_chua_tru_kho: null }],
    hangBan: [
      { ngay: "2026-12-10", chi_nhanh_id: "cn-v", so_dong: 3, doanh_thu: 700000, doanh_thu_co_gia_von: 400000, gia_von: 160000, so_dong_chua_co_gia_von: 1, doanh_thu_chua_co_gia_von: 300000 },
      { ngay: "2026-12-11", chi_nhanh_id: "cn-d", so_dong: 1, doanh_thu: 100000, doanh_thu_co_gia_von: 100000, gia_von: 40000, so_dong_chua_co_gia_von: 0, doanh_thu_chua_co_gia_von: 0 },
    ],
  });
  it("dòng thiếu giá / chưa có giá vốn giữ riêng, không gộp vào giá vốn", () => {
    expect(ra.vat_tu[0]).toMatchObject({ dich_vu_ma: "PEEL", gia_von: 5000, so_dong_thieu_gia: 1, so_luong_thieu_gia: 2.5, so_phieu_chua_tru_kho: 1, gia_tri_chua_tru_kho: 0 });
    expect(ra.tong_khoang[0]).toEqual({
      chi_nhanh_id: "cn-v", gia_von_vat_tu: 5000, vat_tu_so_dong_thieu_gia: 1, vat_tu_so_phieu_chua_tru_kho: 1, vat_tu_gia_tri_chua_tru_kho: 0,
      doanh_thu_hang_ban: 700000, doanh_thu_hang_ban_co_gia_von: 400000, gia_von_hang_ban: 160000, hang_ban_so_dong_chua_co_gia_von: 1, doanh_thu_hang_ban_chua_co_gia_von: 300000,
    });
    expect(ra.tong_khoang[1]).toMatchObject({ chi_nhanh_id: "cn-d", gia_von_vat_tu: 0, gia_von_hang_ban: 40000 });
    expect(ra).toMatchObject({ phien_ban: 1, don_vi_tien: "VND" });
    expect(Object.keys(ra.ghi_chu)).toEqual(expect.arrayContaining(["vat_tu_gia_von", "vat_tu_thieu_gia", "hang_ban_chua_co_gia_von", "nhay_cam"]));
  });
});

describe("hiệu suất", () => {
  const ra = ghepHieuSuat({
    thang: "2026-12", tu: "2026-12-01", den: "2026-12-24", chiNhanh: CN, nhanVien: [{ id: "nv-s", ma_nv: "S01" }],
    dong: [
      { chi_nhanh_id: "cn-v", nhan_vien_id: "nv-k", ds_ban: 0, so_dong_ban: 0, so_don_ban: 0, ds_tu_van: 0, so_don_tu_van: 0, so_ca_phuc_vu: 5, ds_phuc_vu: 1500000, so_phieu_tu_van: 0, so_phieu_chot: 0, so_phieu_cho_chot: 0, so_luot_co_gio: 2, phut_thuc_hien: 100 },
      { chi_nhanh_id: "cn-v", nhan_vien_id: "nv-s", ds_ban: "550000", so_dong_ban: 2, so_don_ban: 1, ds_tu_van: 500000, so_don_tu_van: 1, so_ca_phuc_vu: 0, ds_phuc_vu: 0, so_phieu_tu_van: 3, so_phieu_chot: 1, so_phieu_cho_chot: 1, so_luot_co_gio: 0, phut_thuc_hien: 0 },
    ],
  });
  it("tỉ lệ chốt 0..1, null khi chưa có phiếu; giờ = phút/60; chỉ id + mã NV, không tên", () => {
    expect(ra).toMatchObject({ thang: "2026-12", tu: "2026-12-01", den: "2026-12-24", don_vi_tien: "VND", phien_ban: 1 });
    expect(ra.dong[0]).toMatchObject({ nhan_vien_id: "nv-s", ma_nv: "S01", doanh_so_ban: 550000, so_don_ban: 1, ty_le_chot: 0.3333 });
    expect(ra.dong[1]).toMatchObject({ nhan_vien_id: "nv-k", ma_nv: null, ty_le_chot: null, so_ca_phuc_vu: 5, doanh_thu_buoi_ghi_cong: 1500000, gio_thuc_hien: 1.67 });
    expect(JSON.stringify(ra.dong)).not.toMatch(/ho_ten|ten_nv|khach/);
  });
});

describe("phạm vi khoá", () => {
  it("mỗi cổng một phạm vi riêng; khoá chỉ có msc.tong_hop không đọc được giá vốn", () => {
    expect(new Set([PHAM_VI_DOANH_THU_BUOI, PHAM_VI_GIA_VON, PHAM_VI_HIEU_SUAT, PHAM_VI_TONG_HOP]).size).toBe(4);
    const khoa = "k".repeat(43);
    const dong = [{ id: "1", hash: bamKhoa(khoa), pham_vi: [PHAM_VI_TONG_HOP, PHAM_VI_DOANH_THU_BUOI] }];
    expect(timKhoaKhop(khoa, dong, PHAM_VI_GIA_VON)).toBeNull();
    expect(timKhoaKhop(khoa, dong, PHAM_VI_DOANH_THU_BUOI)?.id).toBe("1");
  });
  it("route dùng đúng phạm vi và được middleware cho qua (không có phiên vẫn tới route để route tự kiểm khoá)", () => {
    const doc = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
    expect(doc("src/app/api/msc/gia-von/route.ts")).toMatch(/phamVi: PHAM_VI_GIA_VON/);
    expect(doc("src/app/api/msc/doanh-thu-buoi/route.ts")).toMatch(/phamVi: PHAM_VI_DOANH_THU_BUOI/);
    expect(doc("src/app/api/msc/hieu-suat/route.ts")).toMatch(/phamVi: PHAM_VI_HIEU_SUAT/);
    const mw = doc("src/lib/supabase/middleware.ts");
    for (const p of ["/api/msc/doanh-thu-buoi", "/api/msc/gia-von", "/api/msc/hieu-suat"]) expect(mw).toContain(`"${p}"`);
  });
});

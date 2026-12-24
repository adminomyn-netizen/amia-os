import { describe, expect, it } from "vitest";
import { duocVaoChotCa, duocXemMoiCa, goiYTienDauCa, loiChotCa, tienMatLyThuyet } from "../src/lib/ca-thu-ngan";
import { tachCodThucThu } from "../src/lib/cod-cho-ve";
import { quyenHieuLuc } from "../src/lib/quyen";

const nd = (vt: Parameters<typeof quyenHieuLuc>[0]) => ({ vaiTro: vt, quyen: quyenHieuLuc(vt, null) });

describe("chốt ca thu ngân (thuần)", () => {
  it("thu ngân vào được màn nhưng chỉ xem ca của mình; Chủ và kế toán xem mọi ca", () => {
    expect(duocVaoChotCa(nd("thu_ngan"))).toBe(true);
    expect(duocXemMoiCa(nd("thu_ngan"))).toBe(false);
    expect(duocXemMoiCa(nd("chu"))).toBe(true);
    expect(duocXemMoiCa(nd("ke_toan"))).toBe(true);
    expect(duocVaoChotCa(nd("ke_toan"))).toBe(true);
    expect(duocVaoChotCa(nd("nhan_vien"))).toBe(false);
    expect(duocVaoChotCa(null)).toBe(false);
  });
  it("tiền mặt lý thuyết, gợi ý đầu ca, lệch phải ghi chú", () => {
    expect(tienMatLyThuyet(500000, { tien_mat: 1000000, hoan_tien_mat: 100000 })).toBe(1400000);
    expect(goiYTienDauCa({ tien_mat_dem: 1350000 })).toBe(1350000);
    expect(goiYTienDauCa(null)).toBe(0);
    expect(loiChotCa(-50000, "")).toMatch(/lệch -50\.000/);
    expect(loiChotCa(-50000, "Thiếu tiền lẻ")).toBeNull();
    expect(loiChotCa(0, "")).toBeNull();
  });
});

describe("Ship COD không vào Thực thu (tachCodThucThu)", () => {
  it("trừ COD khỏi thu đơn mới / nợ cũ / thực thu, giữ tổng hai phần = thực thu", () => {
    const r = tachCodThucThu({ ngay: "2026-12-01", thuc_thu: 1500000, thu_don_moi: 1000000, thu_no_cu: 500000 }, { cod_moi: "300000", cod_no_cu: 200000 });
    expect(r).toEqual({ ngay: "2026-12-01", thuc_thu: 1000000, thu_don_moi: 700000, thu_no_cu: 300000, cod_cho_ve: 500000 });
    expect(r.thu_don_moi + r.thu_no_cu).toBe(r.thuc_thu);
  });
  it("ngày không có COD giữ nguyên", () => {
    expect(tachCodThucThu({ thuc_thu: 10, thu_don_moi: 10, thu_no_cu: 0 }, undefined)).toEqual({ thuc_thu: 10, thu_don_moi: 10, thu_no_cu: 0, cod_cho_ve: 0 });
  });
});

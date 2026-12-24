import { QUYEN_TU_SH } from "../../src/lib/quyen-salonhero";
import { describe, expect, it } from "vitest";
import { QUAN_LY_XEM_LUONG, QUYEN_THEO_VAI_TRO, VAI_TRO, coQuyen, quyenHieuLuc, type VaiTro } from "../../src/lib/quyen";

const nguoi = (vaiTro: VaiTro, rieng?: string[] | null) => ({ vaiTro, quyen: quyenHieuLuc(vaiTro, rieng) });

describe("ma trận quyền", () => {
  it("chỉ Chủ và Kỹ thuật nắm phân quyền hệ thống, và có mọi quyền khác", () => {
    const nam = VAI_TRO.filter((v) => coQuyen(nguoi(v), "hethong.phanquyen"));
    expect(nam).toEqual(["chu", "ky_thuat"]);
    for (const q of QUYEN_THEO_VAI_TRO.quan_ly) { expect(coQuyen(nguoi("ky_thuat"), q)).toBe(true); expect(coQuyen(nguoi("chu"), q)).toBe(true); }
  });

  it("Quản lý / Leader có mọi quyền nghiệp vụ AMIA-only (không có trong SalonHero), trừ phân quyền hệ thống; quyền có trong SalonHero theo đúng ma trận", () => {
    // 29/10: quyền có ánh xạ SalonHero thì BẰNG ma trận (xem quyen-theo-salonhero.test.ts); quyền chỉ AMIA có thì giữ mặc định cũ.
    for (const q of QUYEN_THEO_VAI_TRO.ky_thuat) {
      // hd.bo_ke_toan (Bỏ xác nhận với Kế toán, chị Lâm 10/11/2026): chỉ Chủ và Kỹ thuật.
      // danhmuc.them (04/12): chỉ Kế toán và Chủ. ky.khoa, ky.mo_lai (11/12): chỉ Chủ và Kế toán khoá / mở lại sổ.
      // gia_von.xem (rà soát 24/12/2026): chỉ Chủ. luong.* : Quản lý không xem lương khi QUAN_LY_XEM_LUONG = false (chờ Sếp chốt).
      if (q === "gia_von.xem" || (q.startsWith("luong.") && !QUAN_LY_XEM_LUONG)) { expect(coQuyen(nguoi("quan_ly"), q), q).toBe(false); continue; }
      if (q === "hethong.phanquyen" || q === "hd.bo_ke_toan" || q === "danhmuc.them" || q === "ky.khoa" || q === "ky.mo_lai" || q in QUYEN_TU_SH) continue;
      expect(coQuyen(nguoi("quan_ly"), q), q).toBe(true);
    }
    expect(coQuyen(nguoi("quan_ly"), "hethong.phanquyen")).toBe(false);
    expect(coQuyen(nguoi("quan_ly"), "hd.bo_ke_toan")).toBe(false);
    for (const q of ["danhmuc.them", "ky.khoa", "ky.mo_lai"] as const) expect(coQuyen(nguoi("quan_ly"), q), q).toBe(false);
  });

  it("danh sách riêng thay hẳn mặc định; không ghi thì theo vai trò", () => {
    expect(coQuyen(nguoi("ktv"), "tongquan.xem")).toBe(false);
    expect(coQuyen(nguoi("ktv", ["tongquan.xem", "khach.xem"]), "tongquan.xem")).toBe(true);
    expect(coQuyen(nguoi("ktv", ["tongquan.xem", "khach.xem"]), "the.thuchien")).toBe(false);
    expect(coQuyen(nguoi("ktv", null), "the.thuchien")).toBe(true);
  });

  it("không ai ngoài Kỹ thuật có quyền hệ thống dù danh sách riêng ghi vào; Kỹ thuật không bị cắt quyền", () => {
    expect(coQuyen(nguoi("quan_ly", ["hethong.phanquyen", "khach.xem"]), "hethong.phanquyen")).toBe(false);
    expect(coQuyen(nguoi("ky_thuat", []), "hethong.phanquyen")).toBe(true);
    expect(coQuyen(nguoi("chu", []), "hethong.phanquyen")).toBe(true);
    expect(coQuyen(nguoi("ky_thuat", ["khach.xem"]), "kho.nhap")).toBe(true);
  });
});

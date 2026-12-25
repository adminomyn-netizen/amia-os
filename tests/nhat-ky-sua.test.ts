import { describe, expect, it } from "vitest";
import { cheGiaVon, dongThayDoi, duocXemNhatKy, giaTriDauVet, loiLyDo } from "@/lib/nhat-ky-sua";

describe("nhật ký sửa/xoá: phần thuần", () => {
  it("chỉ Chủ và Kế toán trưởng được xem", () => {
    expect(duocXemNhatKy("chu", "a", "")).toBe(true);
    expect(duocXemNhatKy("ke_toan", "a", "a")).toBe(true);
    for (const v of ["ke_toan", "ky_thuat", "quan_ly", "thu_ngan"]) expect(duocXemNhatKy(v, "a", "b")).toBe(false);
    expect(duocXemNhatKy("ke_toan", "", "")).toBe(false);
  });

  it("che giá vốn khi thiếu quyền, giữ giá bán", () => {
    expect(cheGiaVon("san_pham", { gia_ban: 1, gia_nhap_don_vi: 2 }, false)).toEqual({ gia_ban: 1 });
    expect(cheGiaVon("kho_so_cai", { don_gia: 1, so_luong: 2 }, false)).toEqual({ so_luong: 2 });
    expect(cheGiaVon("hoa_don_dong", { don_gia: 1, gia_von_luc_ban: 2 }, false)).toEqual({ don_gia: 1 });
    expect(cheGiaVon("san_pham", { gia_nhap_don_vi: 2 }, true)).toEqual({ gia_nhap_don_vi: 2 });
  });

  it("lý do phải đủ 10 ký tự, không tính khoảng trắng đầu cuối", () => {
    expect(loiLyDo("   sai giá   ", "huỷ")).toMatch(/ít nhất 10/);
    expect(loiLyDo("Sai đơn giá", "huỷ")).toBeNull();
  });

  it("header là base64 của JSON tiếng Việt", () => {
    const h = giaTriDauVet("u1", " Khách đổi ý ", null);
    expect(/^[A-Za-z0-9+/=]+$/.test(h)).toBe(true);
    expect(JSON.parse(Buffer.from(h, "base64").toString("utf8"))).toEqual({ nguoi: "u1", ly_do: "Khách đổi ý" });
  });

  it("dựng dòng thay đổi", () => {
    expect(dongThayDoi({ a: 1 }, { a: null }, false)).toEqual([{ cot: "a", cu: "1", moi: "(trống)" }]);
    expect(dongThayDoi({ id: "x", a: 1 }, null, true)).toEqual([{ cot: "a", cu: "1", moi: null }]);
  });
});

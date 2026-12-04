import { describe, expect, it } from "vitest";
import { QUYEN_THEO_VAI_TRO, VAI_TRO, quyenHieuLuc } from "@/lib/quyen";

describe("Thêm mới dịch vụ / gói thẻ (chị Lâm 04/12/2026)", () => {
  it("mặc định chỉ Kế toán, Chủ, Kỹ thuật; vai khác không có", () => {
    expect(VAI_TRO.filter((v) => QUYEN_THEO_VAI_TRO[v].includes("danhmuc.them")).sort()).toEqual(["chu", "ke_toan", "ky_thuat"]);
  });
  it("quản lý vẫn sửa được danh mục, và được cấp riêng quyền thêm", () => {
    expect(quyenHieuLuc("quan_ly", null)).toContain("danhmuc.sua");
    expect(quyenHieuLuc("quan_ly", [...QUYEN_THEO_VAI_TRO.quan_ly, "danhmuc.them"])).toContain("danhmuc.them");
  });
});

import { describe, expect, it } from "vitest";
import { QUYEN_THEO_VAI_TRO } from "@/lib/quyen";

describe("Lễ tân kiêm thu ngân (BẢN CHỐT 02/12/2026)", () => {
  it("lễ tân có đủ quyền của thu ngân, không mất quyền cũ, và không có quyền quản trị", () => {
    const le = QUYEN_THEO_VAI_TRO.le_tan, thu = QUYEN_THEO_VAI_TRO.thu_ngan;
    for (const q of thu.filter((x) => x !== "khach.xuat" && x !== "danhmuc.sua" && !x.startsWith("luong.") && !x.startsWith("hethong."))) expect(le).toContain(q);
    for (const q of ["lead.xu_ly", "khach.sdt", "kn.ghi"] as const) expect(le).toContain(q);
    for (const q of ["hethong.phanquyen", "khach.xuat", "danhmuc.sua", "luong.xem"] as const) expect(le).not.toContain(q);
  });
});

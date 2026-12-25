import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { QUYEN_THEO_VAI_TRO, xemGiaVon } from "@/lib/quyen";

/** Màn Phiếu cấp vật tư: giá trị cấp / dùng tính theo giá nhập, chỉ người có "gia_von.xem". */
describe("giá vốn ở phiếu cấp vật tư", () => {
  it("thủ kho, chuyên viên, bác sĩ xem được phiếu nhưng không có quyền giá vốn", () => {
    for (const vt of ["thu_kho", "ktv", "bac_si"] as const) {
      expect(QUYEN_THEO_VAI_TRO[vt]).toContain("phieu.xem");
      expect(xemGiaVon({ vaiTro: vt, quyen: QUYEN_THEO_VAI_TRO[vt] })).toBe(false);
    }
  });
  it.each(["src/app/(app)/phieu-cap/page.tsx", "src/app/(app)/phieu-cap/[id]/page.tsx"])("%s: mọi nhãn Giá trị nằm sau xemGiaVon", (tep) => {
    const dong = readFileSync(tep, "utf8").split("\n").filter((d) => /nhan: "Giá trị/.test(d));
    expect(dong.length).toBeGreaterThan(0);
    for (const d of dong) expect(d).toContain("xemGiaVon(nd)");
  });
});

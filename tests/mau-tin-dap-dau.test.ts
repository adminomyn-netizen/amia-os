import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Việc 1.8 Đợt 1 CRM: mẫu tin đáp đầu cho trực page (tài liệu để Sếp duyệt, phần mềm không ghi vào Pancake).
const md = readFileSync(join(__dirname, "..", "docs", "mau-tin-dap-dau-24-12.md"), "utf8");
const mau = md.split("\n").filter((d) => /^\s*>\s/.test(d)).map((d) => d.replace(/^\s*>\s*/, "").trim());
const soChu = (s: string) => s.split(/\s+/).filter(Boolean).length;
const thuong = (s: string) => s.toLowerCase();

describe("mẫu tin đáp đầu 24/12", () => {
  it("có 5 đến 8 mẫu", () => {
    expect(mau.length).toBeGreaterThanOrEqual(5);
    expect(mau.length).toBeLessThanOrEqual(8);
  });
  it("mỗi mẫu tối đa 40 chữ, gọi khách là chị", () => {
    for (const m of mau) {
      expect(soChu(m), m).toBeLessThanOrEqual(40);
      expect(thuong(m), m).toMatch(/(^|[^\p{L}])chị([^\p{L}]|$)/u);
    }
  });
  it("không dùng từ cấm: nhất, duy nhất, 100%, hết nám, bạn", () => {
    for (const m of mau) {
      const t = thuong(m);
      expect(t, m).not.toMatch(/nhất|100\s*%|hết nám|(^|[^\p{L}])bạn([^\p{L}]|$)/u);
    }
  });
});

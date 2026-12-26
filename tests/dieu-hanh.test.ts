import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { phanTram } from "@/lib/dieu-hanh";

describe("phanTram (màn Điều hành)", () => {
  it("tăng / giảm làm tròn 1 chữ số", () => {
    expect(phanTram(14, 29)).toBe(-51.7);
    expect(phanTram(12, 10)).toBe(20);
  });
  it("kỳ trước bằng 0 thì không tính được", () => {
    expect(phanTram(5, 0)).toBeNull();
  });
});

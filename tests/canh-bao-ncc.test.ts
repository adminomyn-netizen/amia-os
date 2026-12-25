import { describe, expect, it } from "vitest";
import { canhBaoNcc } from "@/lib/canh-bao-ncc";

describe("nhắc MST / SĐT nhà cung cấp", () => {
  it("trống hoặc đúng dạng thì im", () => {
    expect(canhBaoNcc(null, null)).toBeNull();
    expect(canhBaoNcc("0123456789-001", "0912 345 678")).toBeNull();
    expect(canhBaoNcc("040123456789", "+84912345678")).toBeNull();
  });
  it("sai dạng thì nhắc", () => {
    expect(canhBaoNcc("123", "0912")).toMatch(/Mã số thuế[\s\S]*Số điện thoại/);
  });
});

import { describe, expect, it } from "vitest";
import { dsSoTrang } from "../src/lib/so-trang";

describe("dsSoTrang", () => {
  it("ít trang thì hiện đủ", () => {
    expect(dsSoTrang(1, 1)).toEqual([1]);
    expect(dsSoTrang(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it("nhiều trang thì lược giữa", () => {
    expect(dsSoTrang(1, 13)).toEqual([1, 2, 3, null, 13]);
    expect(dsSoTrang(7, 13)).toEqual([1, null, 5, 6, 7, 8, 9, null, 13]);
    expect(dsSoTrang(13, 13)).toEqual([1, null, 11, 12, 13]);
  });
  it("chỉ thiếu một trang thì không dùng dấu lược", () => {
    expect(dsSoTrang(5, 13)).toEqual([1, 2, 3, 4, 5, 6, 7, null, 13]);
  });
});

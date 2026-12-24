import { describe, expect, it } from "vitest";
import { theoLo } from "@/lib/theo-lo";

describe("theoLo: truy vấn .in() theo lô", () => {
  it("chia lô 100 mã, gộp kết quả, rỗng thì không gọi", async () => {
    const goi: number[] = [];
    const ids = Array.from({ length: 250 }, (_, i) => `id${i}`);
    const kq = await theoLo(ids, async (lo) => { goi.push(lo.length); return { data: lo.map((x) => ({ x })) }; });
    expect(goi).toEqual([100, 100, 50]);
    expect(kq.length).toBe(250);
    goi.length = 0;
    expect(await theoLo([], async (lo) => { goi.push(lo.length); return { data: [] }; })).toEqual([]);
    expect(goi).toEqual([]);
  });
});

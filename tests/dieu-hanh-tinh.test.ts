import { describe, expect, it } from "vitest";
import { gioTuChu, mocChoTraLoi, phutTrongGioLam } from "@/lib/dieu-hanh-tinh";

const vn = (s: string) => Date.parse(`${s}+07:00`);

describe("phutTrongGioLam", () => {
  it("trong giờ làm tính đủ", () => expect(phutTrongGioLam(vn("2026-12-26T09:00:00"), vn("2026-12-26T09:12:00"))).toBe(12));
  it("khách nhắn đêm, 8:05 sáng mới tính 5 phút", () => expect(phutTrongGioLam(vn("2026-12-25T22:30:00"), vn("2026-12-26T08:05:00"))).toBe(5));
  it("qua đêm cộng phần cuối ngày + đầu ngày", () => expect(phutTrongGioLam(vn("2026-12-25T19:55:00"), vn("2026-12-26T08:10:00"))).toBe(15));
  it("ngoài giờ = 0", () => expect(phutTrongGioLam(vn("2026-12-25T21:00:00"), vn("2026-12-25T23:00:00"))).toBe(0));
  it("giờ khai riêng", () => expect(phutTrongGioLam(vn("2026-12-26T07:00:00"), vn("2026-12-26T08:00:00"), 7.5, 17.5)).toBe(30));
});

describe("gioTuChu", () => {
  it("đọc HH:MM", () => { expect(gioTuChu("08:30", 8)).toBe(8.5); expect(gioTuChu(null, 20)).toBe(20); expect(gioTuChu("xx", 8)).toBe(8); });
});

describe("mocChoTraLoi", () => {
  it("lấy tin khách đầu tiên sau lần page trả lời cuối; page trả lời rồi thì bỏ", () => {
    const m = mocChoTraLoi([
      { hoi_thoai_id: "a", huong: "den", tao_luc: "2026-12-26T01:00:00Z" },
      { hoi_thoai_id: "a", huong: "di", tao_luc: "2026-12-26T01:01:00Z" },
      { hoi_thoai_id: "a", huong: "den", tao_luc: "2026-12-26T01:05:00Z" },
      { hoi_thoai_id: "a", huong: "den", tao_luc: "2026-12-26T01:07:00Z" },
      { hoi_thoai_id: "b", huong: "den", tao_luc: "2026-12-26T01:00:00Z" },
      { hoi_thoai_id: "b", huong: "di", tao_luc: "2026-12-26T01:02:00Z" },
    ]);
    expect(m.get("a")).toBe(Date.parse("2026-12-26T01:05:00Z"));
    expect(m.has("b")).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { goiYLoiMeta, tinhTrangMeta } from "@/lib/dong-bo-meta";

const bay = Date.parse("2026-12-25T08:00:00Z");
describe("tinhTrangMeta", () => {
  it("chưa có mốc thì không báo", () => expect(tinhTrangMeta(null, bay)).toBeNull());
  it("chạy được trong 36 giờ, không lỗi → không ngừng", () => {
    expect(tinhTrangMeta({ ten: "meta-ads", lan_chay: "2026-12-24T22:30:00Z", lan_ok: "2026-12-24T22:30:00Z", loi: null }, bay)?.ngung).toBe(false);
  });
  it("có lỗi quyền → ngừng, có gợi ý", () => {
    const t = tinhTrangMeta({ ten: "meta-ads", lan_chay: "2026-12-24T22:30:00Z", lan_ok: "2026-11-15T22:30:00Z", loi: "(#200) Ad account owner has NOT grant ads_management or ads_read permission" }, bay)!;
    expect(t.ngung).toBe(true);
    expect(t.gioTuLanOk).toBeGreaterThan(36);
    expect(t.goiY).toMatch(/mất quyền/);
  });
  it("không lỗi nhưng quá 36 giờ chưa chạy được → ngừng", () => {
    expect(tinhTrangMeta({ ten: "meta-ads", lan_chay: "2026-12-23T00:00:00Z", lan_ok: "2026-12-23T00:00:00Z", loi: null }, bay)?.ngung).toBe(true);
  });
  it("chưa từng chạy được → ngừng", () => {
    expect(tinhTrangMeta({ ten: "meta-ads", lan_chay: "2026-12-25T00:00:00Z", lan_ok: null, loi: null }, bay)?.ngung).toBe(true);
  });
  it("gợi ý lỗi khoá hết hạn", () => expect(goiYLoiMeta("Error validating access token (#190)")).toMatch(/hết hạn/));
});

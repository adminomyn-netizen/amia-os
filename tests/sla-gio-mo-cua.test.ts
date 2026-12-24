import { describe, expect, it } from "vitest";
import { hanSla, quaSlaGio } from "@/lib/sla-gio-mo-cua";
import { gioBaThu } from "@/lib/gio-lam-viec";

// Giờ chung 08:00–20:00, nghỉ Chủ nhật. 24/12/2026 là thứ Năm, 26/12 thứ Bảy, 27/12 Chủ nhật.
const gio = gioBaThu(null, { mo: "08:00", dong: "20:00", nghi: ["cn"] });
const vn = (s: string) => new Date(`${s}+07:00`);
const isoVn = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16);

describe("SLA 15 phút theo giờ mở cửa (câu 2 Đợt 1)", () => {
  it("trong giờ: cộng thẳng 15 phút", () => {
    expect(isoVn(hanSla(vn("2026-12-24T10:00:00"), 15, gio))).toBe("2026-12-24T10:15");
  });
  it("sau giờ đóng cửa: tính từ đầu ca sáng hôm sau", () => {
    expect(isoVn(hanSla(vn("2026-12-24T21:30:00"), 15, gio))).toBe("2026-12-25T08:15");
  });
  it("trước giờ mở cửa cùng ngày: hạn là giờ mở cửa hôm đó + 15, không phải hôm sau", () => {
    expect(isoVn(hanSla(vn("2026-12-24T06:10:00"), 15, gio))).toBe("2026-12-24T08:15");
  });
  it("ngày nghỉ (Chủ nhật) bỏ qua: lead tối thứ Bảy, hạn là sáng thứ Hai", () => {
    expect(isoVn(hanSla(vn("2026-12-26T20:30:00"), 15, gio))).toBe("2026-12-28T08:15");
    expect(isoVn(hanSla(vn("2026-12-27T10:00:00"), 15, gio))).toBe("2026-12-28T08:15");
  });
  it("5 phút trước giờ đóng cửa: 10 phút còn lại dời sang đầu ca kế tiếp", () => {
    expect(isoVn(hanSla(vn("2026-12-24T19:55:00"), 15, gio))).toBe("2026-12-25T08:10");
  });
  it("giờ riêng của chi nhánh được ưu tiên hơn giờ chung", () => {
    const rieng = gioBaThu({ t5: { mo: "09:00", dong: "18:00" } }, { mo: "08:00", dong: "20:00", nghi: ["cn"] });
    expect(isoVn(hanSla(vn("2026-12-24T08:30:00"), 15, rieng))).toBe("2026-12-24T09:15");
  });
  it("quaSlaGio: có giờ mở cửa thì lead nhắn đêm chưa quá hạn trước 8:15 sáng; không có giờ thì như đồng hồ thường", () => {
    const luc = vn("2026-12-24T22:00:00").toISOString();
    expect(quaSlaGio(luc, 15, "open", vn("2026-12-25T07:00:00").getTime(), gio)).toBe(false);
    expect(quaSlaGio(luc, 15, "open", vn("2026-12-25T08:16:00").getTime(), gio)).toBe(true);
    expect(quaSlaGio(luc, 15, "open", vn("2026-12-24T22:16:00").getTime())).toBe(true);
    expect(quaSlaGio(luc, 15, "won", vn("2026-12-26T00:00:00").getTime(), gio)).toBe(false);
    expect(quaSlaGio(luc, null, "open", vn("2026-12-26T00:00:00").getTime(), gio)).toBe(false);
  });
});

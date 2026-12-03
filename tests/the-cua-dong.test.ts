import { describe, expect, it } from "vitest";
import { giaTriThe } from "../src/lib/dinh-dang";
import { ghepTheVaoDong, type TheTho } from "../src/lib/the-cua-dong";

const the = (o: Partial<TheTho>): TheTho => ({ ma: "T1", loai: "lan", hoa_don_dong_id: "d1", khach_id: "k", ngay_cap: "2026-11-24", goi_id: "g", trang_thai: "hoat_dong", so_buoi_tong: 12, tong_tien: null, gia_tri_buoi: 2_583_333, ...o });
const dong = { id: "d1", loai: "goi_the", khachId: "k", ngay: "2026-11-24", goiId: "g", soLuong: 12 };

describe("giá trị thẻ", () => {
  it("thẻ bán trên AMIA OS chỉ có giá buổi thì nhân số buổi, làm tròn", () => {
    expect(giaTriThe(the({}))).toBe(31_000_000);
  });
  it("có tổng tiền thì lấy tổng tiền; không giới hạn buổi và không có tổng tiền thì chưa ghi", () => {
    expect(giaTriThe(the({ tong_tien: 6_000_000, gia_tri_buoi: 65_217, so_buoi_tong: 92 }))).toBe(6_000_000);
    expect(giaTriThe(the({ so_buoi_tong: 999999 }))).toBeNull();
  });
});

describe("ghép thẻ vào dòng bán", () => {
  it("nhiều thẻ một dòng thì cộng, bỏ thẻ thu hồi", () => {
    const a = the({ so_buoi_tong: 2, gia_tri_buoi: 6_000_000 });
    const r = ghepTheVaoDong([dong], [a, { ...a, ma: "T2" }, { ...a, ma: "T3", trang_thai: "thu_hoi" }]).get("d1");
    expect(r).toEqual({ soBuoi: 4, giaTri: 24_000_000, giaBuoi: 6_000_000 });
  });
  it("thẻ chuyển từ SalonHero chỉ ghép khi đúng một thẻ cùng khách, gói, ngày", () => {
    const a = the({ hoa_don_dong_id: null, so_buoi_tong: 2, tong_tien: 10_000_000 });
    expect(ghepTheVaoDong([dong], [a]).get("d1")?.giaTri).toBe(10_000_000);
    expect(ghepTheVaoDong([dong], [a, { ...a, ma: "T2" }]).has("d1")).toBe(false);
  });
  it("dịch vụ lẻ: số buổi là số lượng", () => {
    expect(ghepTheVaoDong([{ ...dong, loai: "dich_vu", soLuong: 5 }], []).get("d1")).toEqual({ soBuoi: 5, giaTri: null, giaBuoi: null });
  });
});

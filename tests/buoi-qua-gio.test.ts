import { describe, expect, it } from "vitest";
import { docNguongQuaGio, locBuoiQuaGio, loiNguongQuaGio, mocQuaGio, nhanThoiLuong, NGUONG_QUA_GIO_MAC_DINH, xemDaiQuaGio } from "@/lib/buoi-qua-gio-tinh";
import { VAI_TRO } from "@/lib/quyen";

const bayGio = new Date("2026-12-24T10:00:00Z");
const dong = (id: string, batDau: string | null, tt = "dang_lam", chuyen = "2026-12-24T01:00:00Z") => ({ id, trang_thai: tt, bat_dau_luc: batDau, chuyen_luc: chuyen });

describe("dải đỏ buổi đang làm quá giờ (Seoul Spa mục 1)", () => {
  it("ngưỡng mặc định 3 giờ; chỉ nhận số nguyên 1..24", () => {
    expect(NGUONG_QUA_GIO_MAC_DINH).toBe(3);
    expect(docNguongQuaGio(undefined)).toBe(3);
    expect(docNguongQuaGio("")).toBe(3);
    expect(docNguongQuaGio("abc")).toBe(3);
    expect(docNguongQuaGio("0")).toBe(3);
    expect(docNguongQuaGio("25")).toBe(3);
    expect(docNguongQuaGio("2.5")).toBe(3);
    expect(docNguongQuaGio(" 4 ")).toBe(4);
    expect(loiNguongQuaGio(2)).toBe("");
    expect(loiNguongQuaGio(0)).not.toBe("");
    expect(loiNguongQuaGio(1.5)).not.toBe("");
    expect(loiNguongQuaGio(48)).not.toBe("");
  });

  it("chỉ lượt đang làm đã bắt đầu quá ngưỡng, lâu nhất lên đầu, bỏ lượt trước mốc SalonHero", () => {
    const ds = locBuoiQuaGio([
      dong("vua", "2026-12-24T08:00:00Z"),          // 2 giờ: chưa quá 3 giờ
      dong("dung", "2026-12-24T07:00:00Z"),         // đúng 3 giờ: quá
      dong("lau", "2026-12-23T07:00:00Z"),          // hôm qua quên bấm
      dong("xong", "2026-12-24T01:00:00Z", "xong"), // đã xong: bỏ
      dong("cho", null, "cho_lam"),                 // chưa bắt đầu: bỏ
      dong("cu", "2026-11-15T01:00:00Z", "dang_lam", "2026-11-15T00:00:00Z"), // trước 17/11: đã trừ trên SalonHero
    ], 3, bayGio);
    expect(ds.map((r) => r.id)).toEqual(["lau", "dung"]);
    expect(ds[0].phutQua).toBe(27 * 60);
    expect(ds[1].phutQua).toBe(180);
    expect(locBuoiQuaGio([dong("vua", "2026-12-24T08:00:00Z")], 2, bayGio).map((r) => r.id)).toEqual(["vua"]);
  });

  it("mốc truy vấn = bây giờ trừ ngưỡng", () => {
    expect(mocQuaGio(3, bayGio)).toBe("2026-12-24T07:00:00.000Z");
  });

  it("nhãn thời lượng", () => {
    expect(nhanThoiLuong(45)).toBe("45 phút");
    expect(nhanThoiLuong(180)).toBe("3 giờ");
    expect(nhanThoiLuong(185)).toBe("3 giờ 05 phút");
    expect(nhanThoiLuong(27 * 60)).toBe("1 ngày 3 giờ");
    expect(nhanThoiLuong(-5)).toBe("0 phút");
  });

  it("chỉ quản lý, thu ngân, lễ tân, Chủ, Kỹ thuật thấy dải cả chi nhánh; chuyên viên / bác sĩ dùng chuông riêng", () => {
    const thay = VAI_TRO.filter((v) => xemDaiQuaGio({ vaiTro: v }));
    expect(thay.sort()).toEqual(["chu", "ky_thuat", "le_tan", "quan_ly", "thu_ngan"]);
    expect(xemDaiQuaGio(null)).toBe(false);
  });
});

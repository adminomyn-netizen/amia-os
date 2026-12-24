import { describe, expect, it } from "vitest";
import { chuanKhoangGhiChu, demThieuTheoKtv, thieuGhiChu, xemBaoCaoGhiChu } from "@/lib/ghi-chu-ktv";
import { QUYEN_MAC_DINH, VAI_TRO } from "@/lib/quyen";

describe("Báo cáo ghi chú KTV (Seoul Spa mục 1)", () => {
  it("ghi chú trống hoặc chỉ khoảng trắng là thiếu", () => {
    expect(thieuGhiChu({ ghi_chu: null })).toBe(true);
    expect(thieuGhiChu({ ghi_chu: "  \n " })).toBe(true);
    expect(thieuGhiChu({ ghi_chu: "Da ổn" })).toBe(false);
  });

  it("đếm buổi thiếu ghi chú theo từng chuyên viên (buổi nhiều người tính cho mỗi người), nhiều thiếu lên đầu", () => {
    const d = demThieuTheoKtv([
      { nv_ids: ["A"], ghi_chu: "ok" },
      { nv_ids: ["A", "B"], ghi_chu: "" },
      { nv_ids: ["B"], ghi_chu: null },
      { nv_ids: ["B", "B"], ghi_chu: "trùng người chỉ tính 1" },
      { nv_ids: [], ghi_chu: null },
    ]);
    expect(d).toEqual([{ nvId: "B", tong: 3, thieu: 2 }, { nvId: "A", tong: 2, thieu: 1 }]);
  });

  it("khoảng ngày: mặc định 7 ngày tới hôm nay, không quá hôm nay, tối đa 31 ngày, đảo ngược thì kéo về", () => {
    const h = "2026-12-24";
    expect(chuanKhoangGhiChu(undefined, undefined, h)).toEqual({ tu: "2026-12-18", den: h });
    expect(chuanKhoangGhiChu("2026-12-01", "2026-12-31", h)).toEqual({ tu: "2026-12-01", den: h });
    expect(chuanKhoangGhiChu("2026-01-01", "2026-12-20", h)).toEqual({ tu: "2026-11-20", den: "2026-12-20" });
    expect(chuanKhoangGhiChu("2026-12-22", "2026-12-20", h)).toEqual({ tu: "2026-12-20", den: "2026-12-20" });
    expect(chuanKhoangGhiChu("rac", "x", h)).toEqual({ tu: "2026-12-18", den: h });
  });

  it("ai xem: Chủ, Kỹ thuật, Quản lý, Bác sĩ, Chỉ xem; chuyên viên, thu ngân, tư vấn thì không", () => {
    const thay = VAI_TRO.filter((v) => xemBaoCaoGhiChu({ vaiTro: v, quyen: QUYEN_MAC_DINH(v) }));
    expect(thay.sort()).toEqual(["bac_si", "chi_xem", "chu", "ky_thuat", "quan_ly"]);
  });
});

import { describe, expect, it } from "vitest";
import { demSoiDa, demTheoKhu, KHU_CHUA_XEP, laDichVuSoiDa, thuTuKhu } from "@/lib/lich-hen-dem";

describe("Sơ đồ chỗ: Tổng / Khách mới theo khu (Seoul Spa mục 2)", () => {
  const cho = [{ ten: "Giường 1", khu: "Da" }, { ten: "Giường 2", khu: " Da " }, { ten: "Phòng laser", khu: "Thẩm mỹ" }, { ten: "Phòng 9", khu: null }];
  const l = (phong: string | null, trang_thai = "da_xac_nhan", khach_moi: boolean | null = false) => ({ phong, trang_thai, khach_moi });

  it("gom theo khu của chỗ (tên chỗ không phân biệt hoa thường), lịch huỷ / không đến không tính, đã hoàn thành vẫn tính", () => {
    const { tong, theoKhu } = demTheoKhu(cho, [
      l("giường 1 ", "dang_phuc_vu", true), l("Giường 2", "hoan_thanh"), l("Giường 1", "huy", true), l("Giường 2", "khong_den"),
      l("Phòng laser", "chua_xac_nhan", true),
      l("Phòng 9"), l(null, "cho_phuc_vu", true), l("  "), l("Phòng lạ ghi tay"),
    ]);
    expect(theoKhu.get("Da")).toEqual({ tong: 2, moi: 1 });
    expect(theoKhu.get("Thẩm mỹ")).toEqual({ tong: 1, moi: 1 });
    // Chỗ chưa gắn khu, lịch chưa xếp chỗ, chỗ chỉ có trong chữ ghi ở lịch → "Chưa xếp khu".
    expect(theoKhu.get(KHU_CHUA_XEP)).toEqual({ tong: 4, moi: 1 });
    expect(tong).toEqual({ tong: 7, moi: 3 });
  });

  it("thứ tự khu theo danh mục, Chưa xếp khu cuối và chỉ khi có", () => {
    expect(thuTuKhu(["Da", "Thẩm mỹ", "Da"], false)).toEqual(["Da", "Thẩm mỹ"]);
    expect(thuTuKhu(["Da", "", "Thẩm mỹ"], false)).toEqual(["Da", "Thẩm mỹ", KHU_CHUA_XEP]);
    expect(thuTuKhu(["Da"], true)).toEqual(["Da", KHU_CHUA_XEP]);
    expect(thuTuKhu([], false)).toEqual([]);
  });
});

describe("Đếm soi da trên lịch ngày (Seoul Spa mục 3)", () => {
  it("nhận diện tên dịch vụ soi da: không dấu, không phân biệt hoa thường", () => {
    for (const t of ["Soi da", "SOI DA 3D", "Soi Da + tư vấn", "Tư vấn & soi da miễn phí", "Sói dạ", "soi-da", "Soi  da"]) expect(laDichVuSoiDa(t), t).toBe(true);
    for (const t of ["Soi đáy", "Sơ đồ da", "Laser da", "", null, undefined, "Soidang"]) expect(laDichVuSoiDa(t), String(t)).toBe(false);
  });

  it("đếm lịch soi da: đã đến = chờ phục vụ / đang phục vụ / hoàn thành; huỷ và không đến không tính", () => {
    const lich = [
      { id: "1", trang_thai: "chua_xac_nhan", dv: ["Soi da"] },
      { id: "2", trang_thai: "da_xac_nhan", dv: ["Laser", "SOI DA"] },
      { id: "3", trang_thai: "cho_phuc_vu", dv: ["Soi da"] },
      { id: "4", trang_thai: "dang_phuc_vu", dv: [null, "Soi da 3D"] },
      { id: "5", trang_thai: "hoan_thanh", dv: ["Soi da"] },
      { id: "6", trang_thai: "huy", dv: ["Soi da"] },
      { id: "7", trang_thai: "khong_den", dv: ["Soi da"] },
      { id: "8", trang_thai: "hoan_thanh", dv: ["Peel da"] },
    ];
    expect(demSoiDa(lich, (l) => l.dv)).toEqual({ tong: 5, daDen: 3, chua: 2 });
    expect(demSoiDa([], () => [])).toEqual({ tong: 0, daDen: 0, chua: 0 });
  });
});

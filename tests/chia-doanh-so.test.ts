import { describe, expect, it } from "vitest";
import { bangBanChia, CHUA_GHI, gomBanChia, mocTrongKy, trongDienHhBan, locBan, phanChia, type DongBan } from "../src/lib/chia-doanh-so";
import { gomCa, gomNguoiLam } from "../src/lib/ca-tri-lieu";
import { docCauHinh, type CaDichVu, type DongDonGia } from "../src/lib/cs-hoa-hong";

const dong = (o: Partial<DongBan>): DongBan => ({ dongId: "d1", hoaDonId: "h1", maHd: "HD1", ngay: "2026-11-20", khach: "Khách A", ten: "Dịch vụ A", loai: "goi_the", soLuong: 1, doanhSo: 10_000_000, thucThu: 6_000_000, truTheHd: 0, nguoi: [], ...o });
const ban = (nv: string, tl: number) => ({ nv, ten: nv, vai: "ban" as const, tl });
const tv = (nv: string, tl: number) => ({ nv, ten: nv, vai: "tu_van" as const, tl });

describe("chia doanh số bán", () => {
  it("10 triệu chia đôi thì mỗi người 5 triệu, người bán được tính hoa hồng trên tiền đã thu", () => {
    const g = gomBanChia([dong({ nguoi: [ban("Thương", 50), ban("Mây", 50)] })]);
    expect(g.nguoi.map((r) => [r.ten, r.dsBan, r.ttHh])).toEqual([["Mây", 5_000_000, 3_000_000], ["Thương", 5_000_000, 3_000_000]]);
    expect(g.chuaGhi.dsBan).toBe(0);
  });
  it("Excel chia từng người: cộng vai Bán luôn ra đúng tiền hàng, kể cả dòng chỉ ghi tư vấn", () => {
    const [, chia] = bangBanChia([dong({ nguoi: [ban("A", 100)] }), dong({ dongId: "d2", nguoi: [tv("T", 100)] }), dong({ dongId: "d3" })], {});
    expect(chia.dong.filter((r) => r.vai === "Bán").reduce((s, r) => s + Number(r.ds), 0)).toBe(30_000_000);
  });
  it("mốc 17/11 cắt theo ngày hoá đơn, không theo ngày thu; chỉ tư vấn và trị liệu viên trong diện", () => {
    const g = gomBanChia([dong({ ngay: "2026-11-05", nguoi: [ban("A", 100)] }), dong({ dongId: "d2", ngay: "2026-11-20", nguoi: [ban("A", 100)] })], mocTrongKy("2026-11-01", "2026-11-30"));
    expect([g.nguoi[0].ttHh, g.nguoi[0].ttHhMoc]).toEqual([12_000_000, 6_000_000]);
    expect(mocTrongKy("2026-11-17", "2026-11-30")).toBeUndefined();
    expect(["tu_van", "tri_lieu", "bac_si", null].map(trongDienHhBan)).toEqual([true, true, false, false]);
  });
  it("dòng có tư vấn thì hoa hồng tính cho tư vấn, doanh số bán vẫn của người bán", () => {
    const p = phanChia(dong({ nguoi: [ban("B", 100), tv("T", 100)] }));
    expect(p.map((x) => [x.nv, x.huongHh])).toEqual([["B", false], ["T", true]]);
  });
  it("dòng chưa ghi người bán gom riêng, tổng vẫn khớp tiền hàng, trừ thẻ tính một lần mỗi hoá đơn", () => {
    const ds = [dong({ nguoi: [ban("A", 100)], truTheHd: 2_000_000 }), dong({ dongId: "d2", loai: "dich_vu", truTheHd: 2_000_000 })];
    const g = gomBanChia(ds);
    expect(g.nguoi[0].dsBan + g.chuaGhi.dsBan).toBe(g.tienDong);
    expect(g.chuaGhi.dvLe).toBe(10_000_000);
    expect(g.doanhSo).toBe(18_000_000);
    expect(locBan(ds, { nv: CHUA_GHI }).map((d) => d.dongId)).toEqual(["d2"]);
  });
});

describe("ca trị liệu", () => {
  const donGia: DongDonGia[] = [{ id: "g", doiTuong: "bac_si", stt: 1, ten: "Laser", dvt: "ca", donGia: 100_000, dvIds: new Set(["dv"]), tenGhep: new Set() }];
  const ca = (o: Partial<CaDichVu>): CaDichVu => ({ dongId: "c1", ngay: "2026-11-20", maHd: "Thẻ M1", khach: "Khách A", dvId: "dv", ten: "Laser", soLuong: 1, nguoi: [{ nv: "bs", tl: 100 }, { nv: "ktv", tl: 100 }], loaiTru: null, ...o });
  const chay = (ds: CaDichVu[]) => gomCa(ds, new Map(), donGia, (id) => (id === "bs" ? "bac_si" : id === "ktv" ? "tri_lieu" : null), (id) => id, () => docCauHinh(undefined));
  it("một dòng có cả bác sĩ và trị liệu viên, kèm phí từng người", () => {
    const [c] = chay([ca({})]);
    expect(c.bacSi.map((p) => p.phi)).toEqual([100_000]);
    expect(c.triLieu[0].phu).toBe(true);
    expect(c.ghiChu).toBe("");
    expect(c.truocMoc).toBe(false);
  });
  it("nêu rõ ca chưa tính được phí và tách mốc 17/11", () => {
    const ds = chay([ca({ dongId: "a", dvId: "khac", ten: "Khác", nguoi: [{ nv: "bs", tl: 100 }] }), ca({ dongId: "b", nguoi: [] }), ca({ dongId: "c", ngay: "2026-11-05" })]);
    expect(ds.map((c) => c.ghiChu)).toEqual(["Chưa có đơn giá phí", "Chưa ghi người làm", ""]);
    expect(gomNguoiLam(ds).find((r) => r.id === "bs")).toMatchObject({ soCa: 2, soCaCoPhi: 1, phiTruocMoc: 100_000, phiTuMoc: 0 });
  });
});

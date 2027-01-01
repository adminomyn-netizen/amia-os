import { describe, expect, it } from "vitest";
import { bangBanChia, CHUA_GHI, gomBanChia, trongDienHhBan, locBan, phanChia, type DongBan } from "../src/lib/chia-doanh-so";
import { bangCaTriLieu, gomCa, gomNguoiLam, type CaTriLieu, type NguoiCa } from "../src/lib/ca-tri-lieu";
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
    expect(chia.dong.reduce((s, r) => s + Number(r.dsBan), 0)).toBe(30_000_000);
  });
  it("tư vấn, trị liệu viên, bác sĩ trong diện hoa hồng bán", () => {
    expect(["tu_van", "tri_lieu", "bac_si", null].map(trongDienHhBan)).toEqual([true, true, true, false]);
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

describe("trang chia từng người phải khớp trang từng dòng (13 đơn chị Dung 3/12)", () => {
  const ds: DongBan[] = [
    // thu nợ tháng trước, chia đôi số lẻ (SH-26100715)
    dong({ dongId: "a", hoaDonId: "h1", maHd: "HD1", doanhSo: 0, thucThu: 7_821_553, nguoi: [ban("A", 50), ban("B", 50)] }),
    dong({ dongId: "b", hoaDonId: "h1", maHd: "HD1", doanhSo: 0, thucThu: 5_214_368, nguoi: [ban("A", 50), ban("B", 50)] }),
    dong({ dongId: "c", hoaDonId: "h1", maHd: "HD1", doanhSo: 0, thucThu: 1_964_079, nguoi: [ban("A", 100)] }),
    dong({ dongId: "d", hoaDonId: "h2", maHd: "HD2", nguoi: [tv("T", 100)] }),
    dong({ dongId: "e", hoaDonId: "h3", maHd: "HD3", nguoi: [ban("A", 100), tv("T", 100)] }),
    dong({ dongId: "f", hoaDonId: "h4", maHd: "HD4", doanhSo: 1_000_000, thucThu: 1_000_000 / 3, nguoi: [ban("A", 33.33), ban("B", 33.33), ban("C", 33.34)] }),
    dong({ dongId: "g", hoaDonId: "h4", maHd: "HD4", doanhSo: 1_000_000, thucThu: 2_000_000 / 3, nguoi: [tv("T", 50), tv("U", 50)] }),
    dong({ dongId: "h", hoaDonId: "h5", maHd: "HD5" }),
  ];
  const [, chia, tung] = bangBanChia(ds, {});
  const cong = (r: Record<string, unknown>[], ma: string, k: string) => r.filter((x) => x.maHd === ma).reduce((s, x) => s + Number(x[k]), 0);
  it("mỗi hoá đơn: cột bán và cột hoa hồng cộng đúng từng đồng với trang từng dòng", () => {
    for (const ma of ["HD1", "HD2", "HD3", "HD4", "HD5"]) {
      expect([cong(chia.dong, ma, "dsBan"), cong(chia.dong, ma, "ttBan"), cong(chia.dong, ma, "ttHh")]).toEqual([cong(tung.dong, ma, "caDong"), cong(tung.dong, ma, "ttDong"), cong(tung.dong, ma, "ttDong")]);
    }
    expect(cong(tung.dong, "HD1", "ttDong")).toBe(15_000_000);
    expect(cong(tung.dong, "HD4", "ttDong")).toBe(1_000_000);
  });
  it("tư vấn nằm ở cột riêng, không nhân đôi doanh số bán", () => {
    const t = chia.dong.filter((r) => r.maHd === "HD3");
    expect(t.map((r) => [r.nv, r.dsBan, r.ttBan, r.dsTv, r.ttHh, r.tinh])).toEqual([["A", 10_000_000, 6_000_000, "", "", ""], ["T", "", "", 10_000_000, 6_000_000, "Có"]]);
    expect(chia.dong.filter((r) => r.maHd === "HD5").map((r) => [r.nv, r.ttHh, r.tinh])).toEqual([["Chưa ghi người bán", 6_000_000, "Chưa ai"]]);
  });
});

describe("ca trị liệu", () => {
  const donGia: DongDonGia[] = [{ id: "g", doiTuong: "bac_si", stt: 1, ten: "Laser", dvt: "ca", donGia: 100_000, dvIds: new Set(["dv"]), tenGhep: new Set() }];
  const ca = (o: Partial<CaDichVu>): CaDichVu => ({ dongId: "c1", ngay: "2026-11-20", maHd: "Thẻ M1", khach: "Khách A", dvId: "dv", ten: "Laser", soLuong: 1, nguoi: [{ nv: "bs", tl: 100 }, { nv: "ktv", tl: 100 }], loaiTru: null, ...o });
  const chay = (ds: CaDichVu[]) => gomCa(ds, new Map(), donGia, (id) => (id === "bs" ? "bac_si" : id === "ktv" ? "tri_lieu" : null), (id) => id, () => docCauHinh(undefined));
  it("một dòng có cả bác sĩ và trị liệu viên, kèm phí từng người", () => {
    const [c] = chay([ca({})]);
    expect(c.bacSi.map((p) => p.phi)).toEqual([100_000]);
    expect(c.triLieu[0].phu).toBe("phụ bác sĩ");
    expect(c.ghiChu).toBe("");
  });
  it("0484: ca nhập lịch sử SalonHero vẫn hiện người làm, không có phí", () => {
    const ds = chay([ca({ dongId: "ls", laLichSu: true })]);
    expect(ds[0].phi).toBe(0); expect(ds[0].ghiChu).toBe("Không tính phí: nhập lịch sử SalonHero");
    expect([...ds[0].bacSi, ...ds[0].triLieu].every((p) => p.phi === null)).toBe(true);
  });
  it("nêu rõ ca chưa tính được phí, phí cộng cả tháng", () => {
    const ds = chay([ca({ dongId: "a", dvId: "khac", ten: "Khác", nguoi: [{ nv: "bs", tl: 100 }] }), ca({ dongId: "b", nguoi: [] }), ca({ dongId: "c", ngay: "2026-11-05" })]);
    expect(ds.map((c) => c.ghiChu)).toEqual(["Chưa có đơn giá phí", "Chưa ghi người làm", ""]);
    expect(gomNguoiLam(ds).find((r) => r.id === "bs")).toMatchObject({ soCa: 2, soCaCoPhi: 1, phi: 100_000 });
  });
});

describe("bangCaTriLieu: ca nhiều người làm", () => {
  const ng = (ten: string, phi: number | null): NguoiCa => ({ nv: ten, ten, phi, phu: "", ngoaiNhom: false });
  const ca = (triLieu: NguoiCa[]): CaTriLieu => ({ id: triLieu.map((p) => p.ten).join(), ngay: "2026-11-22", hoaDonId: null, maHd: "Thẻ M1", khach: "K", ten: "Vita", soLuong: 1, bacSi: [], triLieu, phi: 0, ghiChu: "" });
  const ds = [ca([ng("Huế", 30000), ng("Mơ", null)]), ca([ng("Mây", 30000)])];
  it("đánh dấu người được tính phí khi có từ 2 người, 1 người thì giữ nguyên", () => {
    expect(bangCaTriLieu(ds, {}, true)[1].dong.map((r) => r.tlv)).toEqual(["Huế (tính phí), Mơ", "Mây"]);
  });
  it("không có quyền xem phí thì không đánh dấu", () => {
    expect(bangCaTriLieu(ds, {}, false)[1].dong.map((r) => r.tlv)).toEqual(["Huế, Mơ", "Mây"]);
  });
});

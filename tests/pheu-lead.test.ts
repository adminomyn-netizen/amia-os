import { describe, expect, it } from "vitest";
import { chiPhiTheo, chiTieuTheoTuan, dauTuanVN, gomPheu, tiLe, tongPheu, trungVi, type DongPheu } from "@/lib/pheu-lead";

const d = (x: Partial<DongPheu>): DongPheu => ({ nguon_id: null, chien_dich_id: null, owner_id: null, da_lien_he: false, dat_lich: false, da_den: false, da_mua: false, doanh_thu: 0, phut_phan_hoi: null, ...x });

describe("phễu lead → doanh thu", () => {
  it("trung vị: lẻ, chẵn, rỗng", () => {
    expect(trungVi([5, 1, 3])).toBe(3);
    expect(trungVi([4, 1, 3, 2])).toBe(2.5);
    expect(trungVi([])).toBeNull();
    expect(tiLe(1, 0)).toBeNull();
    expect(tiLe(1, 4)).toBe(0.25);
  });

  it("gom theo nguồn: đếm từng bước, doanh thu (chuỗi số từ DB), chi phí, CPL, chi phí/khách đến, ROAS", () => {
    const ds = [
      d({ nguon_id: "fb", da_lien_he: true, dat_lich: true, da_den: true, da_mua: true, doanh_thu: "3000000", phut_phan_hoi: 4 }),
      d({ nguon_id: "fb", da_lien_he: true, dat_lich: true, da_den: true, phut_phan_hoi: "10" }),
      d({ nguon_id: "fb", da_lien_he: true, phut_phan_hoi: -30 }), // dữ liệu cũ âm: bỏ khỏi trung vị
      d({ nguon_id: "fb" }),
      d({ nguon_id: "zalo", da_lien_he: true, dat_lich: true, phut_phan_hoi: 60 }),
      d({ nguon_id: null }),
    ];
    const cp = new Map([["fb", 1_000_000], ["tiktok", 500_000]]);
    const g = gomPheu(ds, (x) => x.nguon_id, cp);
    const fb = g.find((x) => x.khoa === "fb")!;
    expect(fb).toMatchObject({ lead: 4, lienHe: 3, datLich: 2, daDen: 2, mua: 1, doanhThu: 3_000_000, chiPhi: 1_000_000, cpl: 250_000, cpDen: 500_000, roas: 3, phanHoiTrungVi: 7 });
    expect(g[0].khoa).toBe("fb"); // nhiều lead nhất lên đầu
    // Nguồn có chi phí mà không có lead vẫn hiện; nguồn không có chi phí → 0, CPL/ROAS không tính được.
    expect(g.find((x) => x.khoa === "tiktok")).toMatchObject({ lead: 0, chiPhi: 500_000, cpl: null, cpDen: null, roas: 0 });
    expect(g.find((x) => x.khoa === "zalo")).toMatchObject({ chiPhi: 0, cpl: 0, roas: null, phanHoiTrungVi: 60 });
    expect(g.find((x) => x.khoa === "")?.lead).toBe(1);
  });

  it("gom theo người phụ trách: không có chi phí → null", () => {
    const g = gomPheu([d({ owner_id: "a" }), d({ owner_id: "a", da_mua: true, doanh_thu: 100 })], (x) => x.owner_id);
    expect(g).toEqual([expect.objectContaining({ khoa: "a", lead: 2, mua: 1, doanhThu: 100, chiPhi: null, cpl: null, roas: null, phanHoiTrungVi: null })]);
  });

  it("chi phí theo chiến dịch / theo nguồn của chiến dịch; tổng kỳ", () => {
    const cp = [{ chien_dich_id: "c1", chi_phi: 100 }, { chien_dich_id: "c1", chi_phi: "50" }, { chien_dich_id: "c2", chi_phi: 30 }];
    expect(chiPhiTheo(cp, (id) => id)).toEqual(new Map([["c1", 150], ["c2", 30]]));
    expect(chiPhiTheo(cp, (id) => (id === "c1" ? "fb" : null))).toEqual(new Map([["fb", 150], ["", 30]]));
    const t = tongPheu([d({ da_den: true, da_mua: true, doanh_thu: 360 }), d({})], 180);
    expect(t).toMatchObject({ lead: 2, daDen: 1, cpl: 90, cpDen: 180, roas: 2 });
  });
});

describe("Chỉ tiêu Đợt 1 theo tuần (câu 10)", () => {
  it("tuần bắt đầu thứ Hai theo giờ Việt Nam (23:30 Chủ nhật giờ VN vẫn thuộc tuần trước)", () => {
    expect(dauTuanVN("2026-12-24T03:00:00Z")).toBe("2026-12-21");
    expect(dauTuanVN("2026-12-27T16:30:00Z")).toBe("2026-12-21"); // CN 23:30 VN
    expect(dauTuanVN("2026-12-27T17:30:00Z")).toBe("2026-12-28"); // T2 00:30 VN
  });
  it("3 số mỗi tuần: trung vị phản hồi, ra lịch = có lịch / liên hệ được, đến = đã đến / có lịch; tuần mới trước", () => {
    const d = (phat_sinh: string, phut: number | null, lh: boolean, lich: boolean, den: boolean) => ({ phat_sinh, phut_phan_hoi: phut, da_lien_he: lh, dat_lich: lich, da_den: den });
    const r = chiTieuTheoTuan([
      d("2026-12-22T02:00:00Z", 10, true, true, true), d("2026-12-23T02:00:00Z", 30, true, true, false), d("2026-12-23T05:00:00Z", 50, true, false, false), d("2026-12-24T05:00:00Z", null, false, false, false),
      d("2026-12-15T02:00:00Z", 5, true, false, false), d("2026-12-15T02:00:00Z", -3, false, false, false),
    ]);
    expect(r.map((x) => x.tuan)).toEqual(["2026-12-21", "2026-12-14"]);
    expect(r[0]).toMatchObject({ lead: 4, lienHe: 3, datLich: 2, daDen: 1, phanHoiTrungVi: 30 });
    expect(r[0].tiLeRaLich).toBeCloseTo(2 / 3, 9);
    expect(r[0].tiLeDen).toBeCloseTo(1 / 2, 9);
    expect(r[1]).toMatchObject({ lead: 2, phanHoiTrungVi: 5, tiLeRaLich: 0, tiLeDen: null });
  });
});

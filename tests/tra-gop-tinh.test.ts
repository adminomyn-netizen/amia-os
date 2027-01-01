import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chiaKy, congThang, gomLich, ngayCacKy, tienDenHan, type DongKy } from "@/lib/tra-gop-tinh";
import { quyenHieuLuc, QUYEN_THEO_VAI_TRO, TRA_GOP_THEO_DS } from "@/lib/quyen";

const mig = (t: string) => readFileSync(join(__dirname, "../supabase/migrations", t), "utf8");

const k = (o: Partial<DongKy>): DongKy => ({
  lich_id: "L1", hoa_don_id: "h1", ma: "HD1", khach_id: "k1", chi_nhanh_id: "c1", ngay_hd: "2026-12-01", so_ky: 3, tao_luc: "2026-12-01T00:00:00Z",
  no_lap: 3_000_000, thu_them: 0, xoa_them: 0, no_nay: 3_000_000, lech: false, ky: 1, den_han: "2027-01-01", so_tien: 1_000_000, da_tra: 0, con_lai: 1_000_000, trang_thai: "chua_den", ...o,
});

describe("chia kỳ", () => {
  it("chia đều, làm tròn nghìn, kỳ cuối nhận phần dư, tổng đúng bằng nợ", () => {
    const r = chiaKy(10_000_000, 3);
    expect(r).toEqual({ tien: [3_333_000, 3_333_000, 3_334_000] });
  });
  it("kỳ đầu cố định, phần còn lại chia đều", () => {
    const r = chiaKy(5_000_000, 3, 2_000_000);
    expect(r).toEqual({ tien: [2_000_000, 1_500_000, 1_500_000] });
  });
  it("một kỳ = cả số nợ", () => expect(chiaKy(1_234_567, 1)).toEqual({ tien: [1_234_567] }));
  it("từ chối số kỳ sai, kỳ đầu ≥ nợ, nợ quá nhỏ", () => {
    expect("loi" in chiaKy(1_000_000, 0)).toBe(true);
    expect("loi" in chiaKy(1_000_000, 37)).toBe(true);
    expect("loi" in chiaKy(1_000_000, 2, 1_000_000)).toBe(true);
    expect("loi" in chiaKy(1_500, 3)).toBe(true);
    expect("loi" in chiaKy(0, 2)).toBe(true);
  });
  it("tổng luôn bằng nợ với mọi số kỳ", () => {
    for (let n = 1; n <= 36; n++) {
      const r = chiaKy(47_891_234, n);
      if ("loi" in r) throw new Error(r.loi);
      expect(r.tien.reduce((s, x) => s + x, 0)).toBe(47_891_234);
      expect(r.tien).toHaveLength(n);
    }
  });
});

describe("ngày các kỳ", () => {
  it("cộng tháng giữ ngày, ngày 31 về cuối tháng ngắn", () => {
    expect(congThang("2027-01-31", 1)).toBe("2027-02-28");
    expect(congThang("2028-01-31", 1)).toBe("2028-02-29");
    expect(congThang("2026-12-15", 1)).toBe("2027-01-15");
    expect(congThang("2026-11-30", 3)).toBe("2027-02-28");
  });
  it("hằng tháng / 2 tuần / hằng tuần", () => {
    expect(ngayCacKy("2027-01-10", 3, "thang")).toEqual(["2027-01-10", "2027-02-10", "2027-03-10"]);
    expect(ngayCacKy("2027-01-10", 3, "2tuan")).toEqual(["2027-01-10", "2027-01-24", "2027-02-07"]);
    expect(ngayCacKy("2027-01-10", 2, "tuan")).toEqual(["2027-01-10", "2027-01-17"]);
  });
});

describe("gom lịch", () => {
  it("kỳ tới = kỳ sớm nhất còn lại; quá hạn cộng riêng; lịch quá hạn lên đầu", () => {
    const ds = [
      k({ ky: 1, den_han: "2026-12-20", da_tra: 1_000_000, con_lai: 0, trang_thai: "da_tra" }),
      k({ ky: 2, den_han: "2026-12-30", da_tra: 400_000, con_lai: 600_000, trang_thai: "qua_han" }),
      k({ ky: 3, den_han: "2027-01-30", con_lai: 1_000_000 }),
      k({ lich_id: "L2", hoa_don_id: "h2", ma: "HD2", ky: 1, so_ky: 1, den_han: "2027-01-02", so_tien: 500_000, con_lai: 500_000, trang_thai: "sap_den" }),
    ];
    const [a, b] = gomLich(ds);
    expect(a.lich_id).toBe("L1");
    expect(a.ky_toi?.ky).toBe(2);
    expect(a.so_ky_qua_han).toBe(1);
    expect(a.tien_qua_han).toBe(600_000);
    expect(a.da_tra).toBe(1_400_000);
    expect(a.con_lai).toBe(1_600_000);
    expect(a.ky_xong).toBe(1);
    expect(tienDenHan(a, "2027-01-01")).toBe(600_000);
    expect(b.ky_toi?.den_han).toBe("2027-01-02");
  });
  it("trả hết thì không còn kỳ tới", () => {
    const [a] = gomLich([k({ ky: 1, so_ky: 1, con_lai: 0, da_tra: 1_000_000, trang_thai: "da_tra" })]);
    expect(a.ky_toi).toBeNull();
    expect(a.con_lai).toBe(0);
  });
});

describe("quyền trả góp", () => {
  it("thu ngân, kế toán, chủ (và lễ tân kiêm thu ngân, quản lý) lập được; tư vấn chỉ xem; vai khác không có", () => {
    expect(QUYEN_THEO_VAI_TRO.thu_ngan).toEqual(expect.arrayContaining(["tragop.xem", "tragop.lap"]));
    expect(QUYEN_THEO_VAI_TRO.ke_toan).toEqual(expect.arrayContaining(["tragop.xem", "tragop.lap"]));
    expect(QUYEN_THEO_VAI_TRO.chu).toEqual(expect.arrayContaining(["tragop.xem", "tragop.lap"]));
    expect(QUYEN_THEO_VAI_TRO.tu_van).toContain("tragop.xem");
    expect(QUYEN_THEO_VAI_TRO.tu_van).not.toContain("tragop.lap");
    expect(QUYEN_THEO_VAI_TRO.le_tan).toContain("tragop.lap");
    for (const v of ["bac_si", "ktv", "marketing", "nhan_su", "thu_kho", "nha_dau_tu", "nhan_vien", "chi_xem"] as const) expect(QUYEN_THEO_VAI_TRO[v], v).not.toContain("tragop.xem");
  });
  it("danh sách quyền riêng cũ (chưa biết quyền này) vẫn có theo vai", () => {
    expect(quyenHieuLuc("thu_ngan", ["ban.xem", "no.thu"])).toEqual(expect.arrayContaining(["tragop.xem", "tragop.lap"]));
    expect(quyenHieuLuc("ke_toan", ["ban.xem"])).toContain("tragop.lap");
    expect(quyenHieuLuc("marketing", ["khach.xem"])).not.toContain("tragop.xem");
    expect(quyenHieuLuc("marketing", ["khach.xem", "tragop.lap"])).toEqual(expect.arrayContaining(["tragop.xem", "tragop.lap"]));
    expect(quyenHieuLuc("chi_xem", null)).not.toContain("tragop.xem");
    // Danh sách lưu từ màn Phân quyền (có cờ): bỏ tích là mất, tích thì có.
    expect(quyenHieuLuc("thu_ngan", ["ban.xem", "no.thu", TRA_GOP_THEO_DS])).not.toContain("tragop.lap");
    expect(quyenHieuLuc("thu_ngan", ["ban.xem", "no.thu", TRA_GOP_THEO_DS])).not.toContain("tragop.xem");
    expect(quyenHieuLuc("thu_ngan", ["ban.xem", "tragop.xem", TRA_GOP_THEO_DS])).toEqual(expect.arrayContaining(["tragop.xem"]));
    expect(quyenHieuLuc("thu_ngan", ["ban.xem", "tragop.xem", TRA_GOP_THEO_DS])).not.toContain("tragop.lap");
    expect(quyenHieuLuc("thu_ngan", null)).not.toContain("gia_von.xem");
  });
});

describe("migration 0481 / 0482", () => {
  const a = mig("0481_tra_gop_ky.sql"), b = mig("0482_nhac_tra_gop.sql");
  it("không tự có begin/commit, không ghi thanh_toan", () => {
    for (const s of [a, b]) {
      expect(/^\s*(begin|commit)\s*;/im.test(s)).toBe(false);
      expect(/insert\s+into\s+public\.thanh_toan/i.test(s)).toBe(false);
      expect(/update\s+public\.(thanh_toan|hoa_don|cong_no_khach_xu_ly)\b/i.test(s)).toBe(false);
    }
  });
  it("kỳ chỉ thêm dòng, lịch chỉ huỷ, nợ lấy từ cong_no_dong", () => {
    expect(a).toMatch(/tra_gop_ky_chi_them before update or delete on public\.tra_gop_ky for each row execute function public\.chi_them_dong/);
    expect(a).toMatch(/tra_gop_lich_chi_huy before update or delete/);
    expect(a).toMatch(/cong_no_dong\(/);
    expect(b).toMatch(/no_den_han\(null, 30\)/);
    expect(b).not.toMatch(/thong_bao_trang_thai_ma_check/);
  });
});

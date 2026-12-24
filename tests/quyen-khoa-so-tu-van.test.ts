import { beforeEach, describe, expect, it, vi } from "vitest";
import { QUYEN_THEO_VAI_TRO, VAI_TRO, VAI_XEM_TONG, chiDoanhSoCuaMinh, chiHoaDonCuaMinh, quyenHieuLuc, type Quyen, type VaiTro } from "@/lib/quyen";

type Nd = { nhanVienId: string; chiNhanhId: string | null; vaiTro: VaiTro; quyen: Quyen[] };
let nguoiDung: Nd;
const loc: string[] = [];
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ kiemQuyen: async (q: Quyen) => (nguoiDung.quyen.includes(q) ? nguoiDung : null) }));
vi.mock("@/lib/db", () => {
  const chuoi: unknown = new Proxy({}, { get: (_, ten) => ten === "then"
    ? (xong: (v: unknown) => void) => xong({ data: [], count: 0, error: null })
    : (...thamSo: unknown[]) => { if (ten === "eq") loc.push(`${thamSo[0]}=${thamSo[1]}`); return chuoi; } });
  return { sb: () => ({ from: () => chuoi, rpc: () => chuoi }) };
});

const nd = (vaiTro: VaiTro, rieng: string[] | null = null): Nd => ({ nhanVienId: "nv-1", chiNhanhId: null, vaiTro, quyen: quyenHieuLuc(vaiTro, rieng) });
const aiCo = (q: Quyen) => VAI_TRO.filter((v) => QUYEN_THEO_VAI_TRO[v].includes(q)).sort();

describe("Khoá / mở lại sổ chỉ Chủ và Kế toán (chị Lâm 11/12/2026)", () => {
  it("mặc định: Chủ, Kế toán, Kỹ thuật; Quản lý không còn", () => {
    expect(aiCo("ky.khoa")).toEqual(["chu", "ke_toan", "ky_thuat"]);
    expect(aiCo("ky.mo_lai")).toEqual(["chu", "ke_toan", "ky_thuat"]);
  });
});

describe("Tư vấn chỉ thấy hoá đơn và doanh số của mình", () => {
  beforeEach(() => { loc.length = 0; });
  it("bỏ quyền xem toàn cơ sở của riêng vai Tư vấn", () => {
    expect(QUYEN_THEO_VAI_TRO.tu_van).not.toContain("ban.toan_co_so");
    expect(QUYEN_THEO_VAI_TRO.tu_van).toContain("ban.xem");
    for (const v of ["quan_ly", "ke_toan", "thu_ngan", "le_tan", "chu"] as const) expect(QUYEN_THEO_VAI_TRO[v]).toContain("ban.toan_co_so");
  });
  it("giới hạn chỉ áp cho Tư vấn; được cấp riêng thì xem như thường", () => {
    expect(chiHoaDonCuaMinh(nd("tu_van"))).toBe(true);
    expect(chiDoanhSoCuaMinh(nd("tu_van"))).toBe(true);
    // Doanh số cá nhân: mọi vai KHÔNG thuộc VAI_XEM_TONG (từ 12/12/2026).
    // Hoá đơn của mình: ĐỔI CÓ CHỦ Ý 24/12/2026 (rà soát, việc 9) — trước chỉ riêng Tư vấn nên Marketing tải được Excel mọi hoá đơn 366 ngày;
    // nay mọi người KHÔNG có "ban.toan_co_so" (giống màn /hoa-don): Tư vấn, Marketing, và vai không có "ban.xem". Chỉ xem có "ban.toan_co_so" (đọc) nên vẫn xem toàn cơ sở.
    for (const v of VAI_TRO.filter((x) => x !== "tu_van")) expect([v, chiHoaDonCuaMinh(nd(v)), chiDoanhSoCuaMinh(nd(v))]).toEqual([v, !QUYEN_THEO_VAI_TRO[v].includes("ban.toan_co_so"), !VAI_XEM_TONG.includes(v)]);
    for (const v of ["marketing"] as const) expect([v, chiHoaDonCuaMinh(nd(v))]).toEqual([v, true]);
    for (const v of ["thu_ngan", "le_tan", "ke_toan", "quan_ly", "chi_xem"] as const) expect([v, chiHoaDonCuaMinh(nd(v))]).toEqual([v, false]);
    expect(chiHoaDonCuaMinh(nd("tu_van", ["ban.xem", "ban.toan_co_so"]))).toBe(false);
    expect(chiDoanhSoCuaMinh(nd("tu_van", ["ban.xem", "baocao.xem"]))).toBe(true);   // xem báo cáo mà không có số tổng vẫn chỉ doanh số của mình
    expect(chiDoanhSoCuaMinh(nd("tu_van", ["ban.xem", "baocao.xem", "baocao.tong"]))).toBe(false);
  });
  it("xuất Excel hoá đơn lọc theo người lập khi là Tư vấn", async () => {
    const { GET } = await import("@/app/api/xuat/hoa-don/route");
    const goi = () => GET(new Request("http://x/api/xuat/hoa-don?tu=2026-12-01&den=2026-12-11"));
    nguoiDung = nd("tu_van");
    expect((await goi()).status).toBe(200);
    expect(loc).toContain("nguoi_lap_id=nv-1");
    loc.length = 0;
    nguoiDung = nd("ke_toan");
    expect((await goi()).status).toBe(200);
    expect(loc).not.toContain("nguoi_lap_id=nv-1");
  });
});

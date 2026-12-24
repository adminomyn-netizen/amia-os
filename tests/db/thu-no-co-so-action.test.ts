import { beforeEach, describe, expect, it, vi } from "vitest";

// T01 (rà soát 24/12/2026): thuNo đơn lẻ chặn người thu gắn chi nhánh khác với hoá đơn, như nhánh nhiều đơn. Không ghi gì khi bị chặn.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("../../src/app/(app)/ban-hang/actions", () => ({ boSuaHoaDon: vi.fn() }));
vi.mock("@/lib/hoa-don-gtgt-may-chu", () => ({ coGtgtDangXuat: async () => false }));
vi.mock("@/lib/vat-bo-sung-truy-van", () => ({ kyDaKhoa: async () => false }));
let chiNhanhNguoi: string | null;
vi.mock("@/lib/auth", () => ({ kiemQuyen: async (q: string) => (q === "no.thu" ? { chiNhanhId: chiNhanhNguoi, nhanVienId: "nv1", vaiTro: "thu_ngan", quyen: ["no.thu"] } : null), KHONG_DU_QUYEN: "Không đủ quyền" }));
const ghi: unknown[] = [];
vi.mock("@/lib/db", () => ({
  thongBaoLoi: (e: unknown) => String(e),
  sb: () => ({
    from: (bang: string) => {
      const b: Record<string, unknown> = {
        select: () => b, eq: () => b,
        maybeSingle: async () => ({ data: bang === "hoa_don" ? { ma: "HD9", trang_thai: "hoan_thanh", con_no: 500000, chi_nhanh_id: "cn1", la_lich_su: false, khach_id: "k1" } : null }),
        insert: async (du: unknown) => { ghi.push(du); return { error: null }; },
      };
      return b;
    },
  }),
}));
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
beforeEach(() => { ghi.length = 0; });

describe("thuNo đơn lẻ kiểm cơ sở người thu", () => {
  it("người thu gắn chi nhánh khác: chặn, không ghi thanh toán", async () => {
    chiNhanhNguoi = "cn2";
    const { thuNo } = await import("../../src/app/(app)/hoa-don/actions");
    expect(await thuNo(fd({ hoa_don_id: "h1", phuong_thuc: "tien_mat", so_tien: "100000" }))).toEqual({ loi: "Không tìm thấy hoá đơn." });
    expect(ghi).toEqual([]);
  });
  it("cùng chi nhánh hoặc không gắn chi nhánh: thu như cũ; vẫn chặn thu vượt nợ", async () => {
    const { thuNo } = await import("../../src/app/(app)/hoa-don/actions");
    for (const cn of ["cn1", null]) {
      chiNhanhNguoi = cn;
      expect(await thuNo(fd({ hoa_don_id: "h1", phuong_thuc: "tien_mat", so_tien: "100000" }))).toEqual({ ok: true });
    }
    expect(ghi).toHaveLength(2);
    expect(await thuNo(fd({ hoa_don_id: "h1", phuong_thuc: "tien_mat", so_tien: "600000" }))).toEqual({ loi: "Số thu lớn hơn số còn nợ." });
  });
});

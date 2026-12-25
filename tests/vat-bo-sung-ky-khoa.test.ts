import { beforeEach, describe, expect, it, vi } from "vitest";
import { thangVatBoSung } from "../src/lib/vat-bo-sung-thang";

// Máy chủ: ghi nhận HĐ VAT ở trang hoá đơn phải dừng khi tháng khoá sổ / số do app cấp; VAT bổ sung chỉ người có quyền HĐ VAT + khoá kỳ.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
let nguoiDung: { chiNhanhId: string | null; nhanVienId: string; vaiTro: string; quyen: string[] };
vi.mock("@/lib/auth", () => ({ kiemQuyen: async (q: string) => (nguoiDung.quyen.includes(q) ? nguoiDung : null), KHONG_DU_QUYEN: "Không đủ quyền." }));

const HD: Record<string, Record<string, unknown>> = {
  mo: { trang_thai: "hoan_thanh", chi_nhanh_id: "cn", ngay_hd: "2026-12-01", vat_hd_so: null },
  khoa: { trang_thai: "hoan_thanh", chi_nhanh_id: "cn", ngay_hd: "2026-11-20", vat_hd_so: "0000001" },
  app: { trang_thai: "hoan_thanh", chi_nhanh_id: "cn", ngay_hd: "2026-12-02", vat_hd_so: "7" },
};
const capNhat: unknown[] = [], goiRpc: [string, Record<string, unknown>][] = [];
vi.mock("@/lib/db", () => ({
  thongBaoLoi: (e: unknown) => String(e),
  sb: () => ({
    rpc: async (ten: string, ts: Record<string, unknown>) => { goiRpc.push([ten, ts]); return { error: null }; },
    from: (bang: string) => {
      const loc: Record<string, unknown> = {};
      const b: Record<string, unknown> = {
        select: () => b, setHeader: () => b, eq: (c: string, v: unknown) => { loc[c] = v; return b; },
        maybeSingle: async () => {
          if (bang === "hoa_don") return { data: HD[String(loc.id)] ?? null };
          if (bang === "ky_ke_toan") return { data: loc.thang === "2026-11" ? { trang_thai: "da_khoa" } : null };
          return { data: null };
        },
        update: (d: unknown) => { capNhat.push(d); return b; },
        insert: async () => ({ error: null }),
        then: (ok: (r: { error: null; count: number }) => unknown) => ok({ error: null, count: bang === "hoa_don_gtgt" && loc.hoa_don_id === "app" ? 1 : 0 }),
      };
      return b;
    },
  }),
}));

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const hanhDong = () => import("../src/app/(app)/hoa-don/actions");
beforeEach(() => { capNhat.length = 0; goiRpc.length = 0; nguoiDung = { chiNhanhId: null, nhanVienId: "nv", vaiTro: "ke_toan", quyen: ["hd.vat", "ban.sua_khoa", "ky.khoa"] }; });

describe("ghi nhận HĐ VAT ở trang hoá đơn", () => {
  it("tháng khoá sổ: không ghi, không gỡ", async () => {
    const { ghiNhanVat } = await hanhDong();
    for (const so of ["0000009", ""]) expect((await ghiNhanVat(fd({ hoa_don_id: "khoa", vat_hd_so: so }))).loi).toMatch(/^Tháng 11\/2026 đã khoá sổ/);
    expect(capNhat).toEqual([]);
  });
  it("số do app cấp: không sửa/gỡ tay; đơn tháng mở ghi như cũ", async () => {
    const { ghiNhanVat } = await hanhDong();
    expect((await ghiNhanVat(fd({ hoa_don_id: "app", vat_hd_so: "" }))).loi).toMatch(/do app cấp/);
    expect(capNhat).toEqual([]);
    expect((await ghiNhanVat(fd({ hoa_don_id: "mo", vat_hd_so: "0000009" }))).ok).toBe(true);
    expect(capNhat).toHaveLength(1);
  });
});

describe("ghi VAT bổ sung", () => {
  const hop = { hoa_don_id: "khoa", huong: "giam", so_tien: "30.000", ly_do: "Sai thuế suất", so_chung_tu: "12", ky_hieu: "" };
  it("thiếu một trong hai quyền thì chặn, không gọi DB", async () => {
    const { ghiVatBoSung } = await hanhDong();
    for (const quyen of [["hd.vat", "ban.sua_khoa"], ["ky.khoa"]]) {
      nguoiDung.quyen = quyen;
      expect((await ghiVatBoSung(fd(hop))).loi).toBe("Không đủ quyền.");
    }
    expect(goiRpc).toEqual([]);
  });
  it("kê giảm gửi số âm kèm chi nhánh người ghi; số 0 và thiếu lý do bị chặn", async () => {
    const { ghiVatBoSung } = await hanhDong();
    nguoiDung.chiNhanhId = "cn";
    expect((await ghiVatBoSung(fd(hop))).ok).toBe(true);
    expect(goiRpc).toEqual([["ghi_vat_bo_sung", { p_hoa_don: "khoa", p_chenh: -30000, p_so_ct: "12", p_ky_hieu: "", p_ly_do: "Sai thuế suất", p_nguoi: "nv", p_cn: "cn" }]]);
    expect((await ghiVatBoSung(fd({ ...hop, so_tien: "0" }))).loi).toMatch(/lớn hơn 0/);
    expect((await ghiVatBoSung(fd({ ...hop, ly_do: "" }))).loi).toMatch(/lý do/);
    expect((await ghiVatBoSung(fd({ ...hop, huong: "" }))).loi).toMatch(/kê thêm hay kê giảm/);
    expect(goiRpc).toHaveLength(1);
  });
});

describe("tháng ghi đang xem", () => {
  it("lấy đúng ngày cuối tháng; sai dạng thì về tháng hiện tại", () => {
    expect(thangVatBoSung("2027-02", "2026-12-14")).toEqual({ thang: "2027-02", tu: "2027-02-01", den: "2027-02-28" });
    expect(thangVatBoSung("2026-13", "2026-12-14")).toEqual({ thang: "2026-12", tu: "2026-12-01", den: "2026-12-31" });
    expect(thangVatBoSung(undefined, "2026-12-14").thang).toBe("2026-12");
  });
});

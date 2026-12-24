import { beforeEach, describe, expect, it, vi } from "vitest";

// CRM Đợt 1: 1.4 khôi phục hồ sơ ẩn khi tạo khách (luuKhach) và 1.6 tiếp nhận khách chi nhánh khác ở quầy (timKhach / tiepNhanKhach).
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), unstable_cache: (f: unknown) => f }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
let nguoi: { chiNhanhId: string | null; nhanVienId: string; vaiTro: string; quyen: string[] };
vi.mock("@/lib/auth", () => ({ kiemQuyen: async (q: string) => (nguoi.quyen.includes(q) ? nguoi : null), KHONG_DU_QUYEN: "Không đủ quyền" }));

type Ghi = { bang: string; kieu: "insert" | "update"; du: unknown; loc: [string, unknown][] };
const ghi: Ghi[] = [];
/** Bảng giả: mỗi bảng trả một danh sách dòng; eq/neq lọc thật trên các dòng đó để kiểm đúng điều kiện truy vấn. */
let bangGia: Record<string, Record<string, unknown>[]> = {};
vi.mock("@/lib/db", () => ({
  thongBaoLoi: (e: unknown) => String(e),
  sb: () => ({
    rpc: async () => ({ data: 1, error: null }),
    from: (bang: string) => {
      const loc: [string, unknown, "eq" | "neq"][] = [];
      let kieu: "select" | "insert" | "update" = "select", du: unknown = null;
      const dong = () => (bangGia[bang] ?? []).filter((r) => loc.every(([k, v, op]) => (op === "eq" ? r[k] === v : r[k] !== v)));
      const b: Record<string, unknown> = {
        select: () => b, or: () => b, order: () => b, limit: () => b, in: () => b, ilike: () => b, is: () => b,
        eq: (k: string, v: unknown) => { loc.push([k, v, "eq"]); return b; },
        neq: (k: string, v: unknown) => { loc.push([k, v, "neq"]); return b; },
        maybeSingle: async () => ({ data: dong()[0] ?? null, error: null }),
        single: async () => ({ data: { id: "moi" }, error: null }),
        insert: (d: unknown) => { kieu = "insert"; du = d; ghi.push({ bang, kieu, du, loc: [] }); return Object.assign(Promise.resolve({ error: null }), b); },
        update: (d: unknown) => { kieu = "update"; du = d; return b; },
        then: (ok: (v: unknown) => void) => {
          if (kieu === "update") ghi.push({ bang, kieu, du, loc: loc.map(([k, v]) => [k, v]) });
          return Promise.resolve(kieu === "select" ? { data: dong(), error: null } : { error: null }).then(ok);
        },
      };
      return b;
    },
  }),
}));
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const VINH = "11111111-1111-1111-1111-111111111111", DL = "22222222-2222-2222-2222-222222222222";
beforeEach(() => {
  ghi.length = 0;
  nguoi = { chiNhanhId: VINH, nhanVienId: "nv1", vaiTro: "le_tan", quyen: ["khach.xem", "khach.sua"] };
  bangGia = {
    khach_hang: [
      { id: "k-an", ma: "KH000097", ho_ten: ".", dien_thoai: "0911000001", chi_nhanh_id: VINH, an_sh_xoa: true, nguoi_phu_trach_id: null, nguon: "khac" },
      { id: "k-dl", ma: "KHDL0001", ho_ten: "Chị Đà Lạt", dien_thoai: "0911000002", chi_nhanh_id: DL, an_sh_xoa: false, nguoi_phu_trach_id: "nv9", ngay_sinh: null, doi_tac_id: null },
    ],
    chi_nhanh: [{ id: DL, ten: "Đà Lạt" }],
  };
});
const tao = (o: Record<string, string> = {}) => fd({ ho_ten: "Trần Thị Mai", dien_thoai: "0911000001", nguon: "mkt", nguoi_phu_trach_id: "nv1", chi_nhanh_id: VINH, ...o });

describe("1.4 luuKhach gặp hồ sơ ẩn", () => {
  it("chưa tích khôi phục: không báo 'đã có khách', trả mã hồ sơ ẩn để form hiện nút Khôi phục; không ghi gì", async () => {
    const { luuKhach } = await import("../../src/app/(app)/khach-hang/actions");
    const kq = await luuKhach(tao());
    expect(kq.loi).toContain("Khôi phục hồ sơ ẩn");
    expect(kq.hoSoAn).toBe("KH000097");
    expect(ghi).toEqual([]);
  });
  it("tích khôi phục: gỡ cờ ẩn, thay tên tạm, ghi nhật ký kèm tên cũ; không tạo hồ sơ mới", async () => {
    const { luuKhach } = await import("../../src/app/(app)/khach-hang/actions");
    const kq = await luuKhach(tao({ khoi_phuc_an: "1" }));
    expect(kq).toMatchObject({ ok: true, id: "k-an" });
    const up = ghi.find((g) => g.bang === "khach_hang" && g.kieu === "update")!;
    expect(up.du).toMatchObject({ an_sh_xoa: false, ho_ten: "Trần Thị Mai", nguoi_phu_trach_id: "nv1", nguon: "mkt" });
    expect(up.loc).toEqual(expect.arrayContaining([["id", "k-an"], ["an_sh_xoa", true]]));
    expect(ghi.some((g) => g.bang === "khach_hang" && g.kieu === "insert")).toBe(false);
    expect(ghi.find((g) => g.bang === "nhat_ky_truy_cap")!.du).toMatchObject({ hanh_dong: "khoi_phuc_ho_so_an", doi_tuong_id: "k-an", chi_tiet: { ho_ten_cu: "." } });
  });
  it("số của khách chi nhánh khác: không lộ tên, chỉ đường Tiếp nhận", async () => {
    const { luuKhach } = await import("../../src/app/(app)/khach-hang/actions");
    const kq = await luuKhach(tao({ dien_thoai: "0911000002" }));
    expect(kq.loi).toContain("Tiếp nhận");
    expect(kq.loi).not.toContain("Chị Đà Lạt");
  });
});

describe("1.6 quầy: khách gốc chi nhánh khác", () => {
  it("timKhach: gõ đủ 10 số mới hiện tên + mã + chi nhánh gốc, không id, không số; gõ thiếu số thì không thấy", async () => {
    const { timKhach } = await import("../../src/app/(app)/ban-hang/actions");
    bangGia.khach_hang = bangGia.khach_hang.filter((k) => k.chi_nhanh_id === DL); // ô tìm chi nhánh Vinh không ra ai
    const r = await timKhach("0911 000 002");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ id: "", dien_thoai: "", khacChiNhanh: { ma: "KHDL0001", ho_ten: "Chị Đà Lạt", chi_nhanh: "Đà Lạt" } });
    bangGia.khach_hang = [];
    expect(await timKhach("091100000")).toEqual([]);
  });
  it("tiepNhanKhach: tra lại theo số, đổi chi nhánh khách về chi nhánh người dùng, ghi nhật ký; cần quyền sửa khách", async () => {
    const { tiepNhanKhach } = await import("../../src/app/(app)/ban-hang/actions");
    const kq = await tiepNhanKhach("0911000002");
    expect(kq.khach).toMatchObject({ id: "k-dl", ma: "KHDL0001", dien_thoai: "" });
    const up = ghi.find((g) => g.bang === "khach_hang" && g.kieu === "update")!;
    expect(up.du).toMatchObject({ chi_nhanh_id: VINH });
    expect(Object.keys(up.du as object)).toEqual(["chi_nhanh_id", "cap_nhat_luc"]);
    expect(ghi.find((g) => g.bang === "nhat_ky_truy_cap")!.du).toMatchObject({ hanh_dong: "tiep_nhan_khach_chi_nhanh", chi_tiet: { tu_chi_nhanh: DL, den_chi_nhanh: VINH } });
    nguoi = { ...nguoi, quyen: ["khach.xem"] };
    expect(await tiepNhanKhach("0911000002")).toEqual({ loi: "Không đủ quyền" });
    nguoi = { ...nguoi, quyen: ["khach.sua"] };
    expect((await tiepNhanKhach("091100000")).loi).toContain("đủ 10 số");
  });
});

describe("1.2 Ghi kết quả ở Việc gọi hôm nay dùng đúng hành động màn Chăm sóc", () => {
  const K = "33333333-3333-3333-3333-333333333333";
  it("nhận loại thẻ sắp hết / cọc đến hạn, vẫn chặn loại lạ", async () => {
    bangGia.khach_hang = [{ id: K, chi_nhanh_id: VINH }];
    const { ghiKetQuaGoi } = await import("../../src/app/(app)/khach-hang/cham-soc/goi-actions");
    for (const loai of ["the_sap_het", "coc_den_han"]) {
      expect(await ghiKetQuaGoi(fd({ khach_id: K, loai, ngay_goc: "2026-12-01", trang_thai: "da_lien_lac" }))).toEqual({ ok: true });
    }
    expect(ghi.filter((g) => g.bang === "cham_soc_cuoc_goi").map((g) => (g.du as { loai: string }).loai)).toEqual(["the_sap_het", "coc_den_han"]);
    expect(await ghiKetQuaGoi(fd({ khach_id: K, loai: "loai_la", ngay_goc: "2026-12-01", trang_thai: "da_lien_lac" }))).toEqual({ loi: "Dữ liệu cuộc gọi không hợp lệ." });
  });
});

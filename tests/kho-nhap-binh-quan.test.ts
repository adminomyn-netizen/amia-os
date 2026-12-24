import { beforeEach, describe, expect, it, vi } from "vitest";
import { taoSbGia, type KhoGia } from "./gia-lap-sb";

// nhapKho (rà soát 24/12/2026 hạng 4): ép chi nhánh của người nhập, quy đổi đơn vị mua, giá bình quân, cảnh báo lệch không lộ giá vốn.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
let nd: { chiNhanhId: string | null; nhanVienId: string; vaiTro: string; quyen: string[] };
vi.mock("@/lib/auth", () => ({ kiemQuyen: async () => nd, KHONG_DU_QUYEN: "Không đủ quyền." }));
let kho: KhoGia;
vi.mock("@/lib/db", () => ({ thongBaoLoi: (e: unknown) => String(e), sb: () => taoSbGia(kho) }));

const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const nhap = async (o: Record<string, string>) => (await import("../src/app/(app)/kho/actions")).nhapKho(fd({ san_pham_id: "sp", ...o }));
const gia = () => kho.san_pham[0].gia_nhap_don_vi;

beforeEach(() => {
  nd = { chiNhanhId: "cnA", nhanVienId: "nv", vaiTro: "thu_kho", quyen: ["kho.nhap"] };
  kho = {
    san_pham: [{ id: "sp", ten: "Ống A", bat_buoc_han_dung: false, he_so_quy_doi: 10, gia_nhap_don_vi: 1000 }],
    v_ton_kho: [{ chi_nhanh_id: "cnA", san_pham_id: "sp", ton: 30 }, { chi_nhanh_id: "cnB", san_pham_id: "sp", ton: 20 }],
    kho_so_cai: [],
  };
});

describe("nhapKho — chi nhánh", () => {
  it("người gắn chi nhánh A gửi chi_nhanh_id B: vẫn ghi vào kho A", async () => {
    expect(await nhap({ chi_nhanh_id: "cnB", so_luong: "5" })).toEqual({ ok: true });
    expect(kho.kho_so_cai).toHaveLength(1);
    expect(kho.kho_so_cai[0].chi_nhanh_id).toBe("cnA");
  });
  it("quản lý chung (không gắn chi nhánh) phải chọn chi nhánh", async () => {
    nd = { ...nd, chiNhanhId: null };
    expect(await nhap({ so_luong: "5" })).toEqual({ loi: "Chọn chi nhánh nhập kho." });
    expect(await nhap({ chi_nhanh_id: "cnB", so_luong: "5" })).toEqual({ ok: true });
    expect(kho.kho_so_cai[0].chi_nhanh_id).toBe("cnB");
  });
});

describe("nhapKho — giá bình quân", () => {
  it("tồn mọi chi nhánh 50 × 1.000 + 50 × 1.200 → 1.100, không ghi đè bằng giá lần cuối", async () => {
    expect(await nhap({ so_luong: "50", tong_tien: "60000" })).toEqual({ ok: true });
    expect(gia()).toBe(1100);
    expect(kho.kho_so_cai[0]).toMatchObject({ so_luong: 50, don_gia: 1200 });
  });
  it("nhập theo đơn vị mua: 5 hộp × 10 = 50 ống, đơn giá theo ống", async () => {
    expect(await nhap({ so_luong: "5", nhap_theo: "mua", tong_tien: "60000" })).toEqual({ ok: true });
    expect(kho.kho_so_cai[0]).toMatchObject({ so_luong: 50, don_gia: 1200 });
    expect(gia()).toBe(1100);
  });
  it("hàng tặng: ghi sổ đơn giá 0, giữ giá vốn", async () => {
    expect(await nhap({ so_luong: "5", tong_tien: "0", hang_tang: "1" })).toEqual({ ok: true });
    expect(gia()).toBe(1000);
    expect(kho.kho_so_cai[0]).toMatchObject({ don_gia: 0, ghi_chu: "Hàng tặng" });
  });
  it("tổng tiền 0đ không đánh dấu hàng tặng: giữ giá vốn, ghi sổ chưa có đơn giá, có cảnh báo", async () => {
    const kq = await nhap({ so_luong: "5", tong_tien: "0" });
    expect(kq.ok).toBe(true);
    expect(kq.canhBao).toContain("chưa cập nhật giá vốn");
    expect(gia()).toBe(1000);
    expect(kho.kho_so_cai[0].don_gia).toBeNull();
  });
  it("không nhập tổng tiền: giữ giá vốn", async () => {
    await nhap({ so_luong: "5" });
    expect(gia()).toBe(1000);
  });
  it("lệch > 30%: vẫn nhập, trả cảnh báo; thủ kho không xem giá vốn thì cảnh báo không có số", async () => {
    const kq = await nhap({ so_luong: "50", tong_tien: "500000" }); // 10.000/ống so với 1.000
    expect(kq.ok).toBe(true);
    expect(kq.canhBao).toContain("hơn 30%");
    expect(kq.canhBao!.replace("30%", "")).not.toMatch(/\d/);
    expect(gia()).toBe(5500);
  });
  it("Chủ (có gia_von.xem) thấy số trong cảnh báo", async () => {
    nd = { ...nd, quyen: ["kho.nhap", "gia_von.xem"] };
    expect((await nhap({ so_luong: "50", tong_tien: "500000" })).canhBao).toContain("900%");
  });
});

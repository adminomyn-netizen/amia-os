import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { taoSbGia, type KhoGia } from "./gia-lap-sb";
import type { BuoiCho } from "../src/lib/buoi-cho-lam";

// 0383: thẻ của lượt đã thu hồi mà chốt lại đơn không tự ghép được → thu ngân chọn thẻ thay thế ở "Sửa dịch vụ / chuyên viên".
// Máy chủ là chốt chặn: chỉ đổi khi thẻ cũ đã thu hồi, thẻ mới đúng khách + chi nhánh, còn hạn, đủ buổi chưa bị giữ, người bấm có quyền chọn thẻ.
const h = vi.hoisted(() => ({ kho: {} as Record<string, Record<string, unknown>[]>, nd: { nhanVienId: "tn", chiNhanhId: "cn", hoTen: "Thu Ngân", quyen: [] as string[] } }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), unstable_rethrow: vi.fn() }));
vi.mock("@/lib/push", () => ({ guiChoNhanVien: vi.fn(async () => null) }));
vi.mock("@/lib/auth", () => ({ KHONG_DU_QUYEN: "Không đủ quyền.", kiemQuyen: vi.fn(async (q: string) => (h.nd.quyen.includes(q) ? h.nd : null)) }));
vi.mock("@/lib/db", () => ({ sb: () => taoSbGia(h.kho), thongBaoLoi: (e: { message?: string }) => e?.message ?? "", tuyChon: (v: string) => v || null }));

const { suaLuotCho } = await import("../src/app/(app)/the/cho-lam/actions");
const { KhachChoLam } = await import("../src/components/the/KhachChoLam");

const the = (id: string, o: Record<string, unknown> = {}) => ({ id, khach_id: "kh", chi_nhanh_id: "cn", goi_id: "g", loai: "lan", trang_thai: "hoat_dong", tinh_trang: "hoat_dong", so_buoi_con: 2, ...o });
const taoKho = (): KhoGia => {
  const ds = [
    the("cu", { trang_thai: "thu_hoi", tinh_trang: "thu_hoi", so_buoi_con: 0 }),
    the("moi"),
    the("khach_khac", { khach_id: "kh2" }),
    the("cn_khac", { chi_nhanh_id: "cn2" }),
    the("het_han", { tinh_trang: "het_han" }),
    the("tien", { loai: "tien" }),
    the("goi_khac", { goi_id: "g2" }),
  ];
  return {
    the_khach: ds, v_the_khach: ds,
    buoi_cho_lam: [{ id: "l1", the_id: "cu", khach_id: "kh", chi_nhanh_id: "cn", dich_vu_id: "dv", nv_ids: ["cv"], bac_si_id: null, trang_thai: "dang_lam", so_luong: 1, chuyen_boi: "tn" }],
    dich_vu: [{ id: "dv", ten: "Dịch vụ A" }],
    nhan_vien: [{ id: "cv", ho_ten: "Chuyên Viên" }, { id: "cv2", ho_ten: "Chuyên Viên Hai" }],
    goi_the_dich_vu: [{ goi_id: "g", dich_vu_id: "dv" }, { goi_id: "g2", dich_vu_id: "dv_khac" }],
    khach_hang: [{ id: "kh", ho_ten: "Khách" }],
  };
};
const luot = () => h.kho.buoi_cho_lam[0];
const sua = (o: { the?: string; nv?: string } = {}) => {
  const fd = new FormData();
  fd.set("id", "l1"); fd.set("dich_vu_id", "dv"); fd.append("nv_ids", o.nv ?? "cv"); fd.set("bac_si_id", "");
  if (o.the !== undefined) fd.set("the_id", o.the);
  return suaLuotCho(fd);
};

beforeEach(() => {
  h.kho = taoKho();
  h.nd.nhanVienId = "tn";
  h.nd.quyen = ["ban.tao"];
});

describe("suaLuotCho đổi thẻ khi thẻ cũ đã thu hồi", () => {
  it("đổi hợp lệ: ghi the_id mới", async () => {
    expect(await sua({ the: "moi" })).toEqual({ ok: true });
    expect(luot().the_id).toBe("moi");
  });
  it("người chỉ có the.dieuchinh (cùng quyền thực hiện) cũng đổi được", async () => {
    h.nd.quyen = ["the.thuchien", "the.dieuchinh"];
    expect(await sua({ the: "moi" })).toEqual({ ok: true });
    expect(luot().the_id).toBe("moi");
  });
  it.each([
    ["khach_khac", /không phải của khách này/],
    ["cn_khac", /Không tìm thấy thẻ thay thế/],
    ["khong_co", /Không tìm thấy thẻ thay thế/],
    ["het_han", /hết hạn/],
    ["tien", /thẻ liệu trình/],
    ["goi_khac", /không nằm trong thẻ/],
  ])("từ chối thẻ %s", async (id, loi) => {
    expect((await sua({ the: id })).loi).toMatch(loi);
    expect(luot().the_id).toBe("cu");
  });
  it("chủ xem mọi chi nhánh vẫn không gắn được thẻ chi nhánh khác", async () => {
    h.nd.chiNhanhId = null as unknown as string;
    try { expect((await sua({ the: "cn_khac" })).loi).toMatch(/chi nhánh khác/); } finally { h.nd.chiNhanhId = "cn"; }
  });
  it("từ chối khi thẻ mới không đủ buổi vì lượt khác đang giữ", async () => {
    h.kho.buoi_cho_lam.push({ id: "l2", the_id: "moi", dich_vu_id: "dv2", so_luong: 2, trang_thai: "cho_lam" });
    expect((await sua({ the: "moi" })).loi).toMatch(/không đủ buổi/);
    expect(luot().the_id).toBe("cu");
  });
  it("từ chối khi thẻ cũ còn hoạt động", async () => {
    luot().the_id = "moi";
    expect((await sua({ the: "goi_khac" })).loi).toMatch(/vẫn còn dùng được/);
    expect(luot().the_id).toBe("moi");
  });
  it("chuyên viên được giao (chỉ the.thuchien): không đổi được thẻ, vẫn sửa được người làm", async () => {
    h.nd.nhanVienId = "cv"; h.nd.quyen = ["the.thuchien"];
    expect((await sua({ the: "moi" })).loi).toMatch(/Chỉ thu ngân hoặc quản lý/);
    expect(luot()).toMatchObject({ the_id: "cu", nv_ids: ["cv"] });
    expect(await sua({ nv: "cv2" })).toEqual({ ok: true });
    expect(luot()).toMatchObject({ the_id: "cu", nv_ids: ["cv2"] });
  });
  it.each([undefined, ""])("form không chọn thẻ (%j): giữ thẻ đang có", async (the) => {
    expect(await sua({ the, nv: "cv2" })).toEqual({ ok: true });
    expect(luot()).toMatchObject({ the_id: "cu", nv_ids: ["cv2"] });
  });
});

describe("KhachChoLam khi thẻ của lượt đã thu hồi", () => {
  const dong = (o: Partial<BuoiCho>): BuoiCho => ({
    id: "l1", trangThai: "dang_lam", khachId: "kh", khachTen: "Khách", khachMa: "", theId: "cu", theMa: "THE-CU", theThuHoi: false, soLuong: 1,
    hoaDonId: null, hoaDonMa: "", goiTen: "Gói", conBuoi: 0, tongBuoi: 1, dichVuId: "dv", dichVuTen: "Dịch vụ A", nvIds: ["cv"], nvTen: ["CV"], bacSiId: null,
    tuVanIds: [], tuVanTen: [], tuVanTinhTrang: null, tuVanDeXuat: null, ghiChu: null, vung: "", shot: "", line: "", keTiepNgay: null, keTiepNoiDung: null,
    ngayGui: "2026-01-01", quaNgay: false, chuyenLuc: "2026-01-01T01:00:00Z", chuyenBoiTen: "", batDauLuc: null, xongLuc: null, buocXong: null, buocTong: null, lyDo: null, lichHenId: null, chuyenBoi: null, ...o,
  });
  const ve = (o: Partial<BuoiCho>) => renderToStaticMarkup(createElement(KhachChoLam, { ds: [dong(o)], nhanVien: [], bacSi: [], thaoTacIds: [], ketThuc: false }));
  const CANH_BAO = "Thẻ này đã bị thu hồi, cần chọn lại thẻ ở Thu ngân → Sửa dịch vụ / chuyên viên.";
  it("hiện dòng cảnh báo cho lượt đang mở", () => expect(ve({ theThuHoi: true })).toContain(CANH_BAO));
  it("thẻ còn dùng hoặc lượt đã đóng thì không cảnh báo", () => {
    expect(ve({})).not.toContain(CANH_BAO);
    expect(ve({ theThuHoi: true, trangThai: "huy" })).not.toContain(CANH_BAO);
  });
});

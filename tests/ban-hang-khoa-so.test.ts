import { beforeEach, describe, expect, it, vi } from "vitest";
import { taoSbGia, type KhoGia } from "./gia-lap-sb";

// Kỳ đã khoá sổ: chốt đơn phải dừng TRƯỚC khi đụng dữ liệu (đơn đang sửa không bị xoá dòng hàng cũ).
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/auth", () => ({ kiemQuyen: async () => ({ chiNhanhId: "cn", nhanVienId: "nv", vaiTro: "ke_toan", quyen: ["ban.tao", "ban.lui_ngay"] }), KHONG_DU_QUYEN: "Không đủ quyền." }));
let kho: KhoGia;
vi.mock("@/lib/db", () => ({ thongBaoLoi: (e: unknown) => String(e), sb: () => taoSbGia(kho) }));

const HD = "00000000-0000-0000-0000-000000000001";
beforeEach(() => {
  kho = {
    dich_vu: [{ id: "dv", ten: "Dịch vụ A", gia: 500000, hoat_dong: true, cho_sua_gia: false, gia_toi_thieu: null }],
    hoa_don: [{ id: HD, ma: "HD000001", chi_nhanh_id: "cn", trang_thai: "nhap", mo_lai_luc: "2026-01-20T00:00:00Z", la_lich_su: false, ngay_hd: "2026-01-15" }],
    hoa_don_dong: [{ id: "dong-cu", hoa_don_id: HD }],
    dong_nhan_vien: [{ id: "nh-cu", dong_id: "dong-cu" }],
    ky_ke_toan: [{ thang: "2026-01", trang_thai: "da_khoa" }],
  };
});

// Giờ ra trước giờ vào = điểm dừng ngay SAU bước kiểm kỳ: ra được câu này nghĩa là đã qua bước kiểm kỳ.
const GIO_SAI = { gioVao: "10:00", gioRa: "09:00" };
async function chot(them: Record<string, unknown>) {
  const { chotDonBanHang } = await import("../src/app/(app)/ban-hang/actions");
  return chotDonBanHang(JSON.stringify({
    khachId: null, lichId: null, chiNhanhId: "cn", dong: [{ loai: "dich_vu", ref: "dv", sl: 1, giam: 0, nv: { phuc_vu: [], tu_van: [], ban: [] } }],
    giamDon: 0, vatPct: 0, phuPhi: 0, tip: 0, nguoiGioiThieu: "", ghiChu: "", thu: [{ phuong_thuc: "tien_mat", so_tien: 500000 }], doiDiem: 0, voucher: "", ngayHd: "", ...them,
  }));
}

describe("chốt đơn khi kỳ đã khoá sổ", () => {
  it("đơn đang sửa thuộc kỳ khoá: báo lỗi, dòng hàng cũ còn nguyên", async () => {
    expect(await chot({ hoaDonId: HD })).toEqual({ loi: "Tháng 01/2026 đã khoá sổ, không chốt lại hoá đơn HD000001 được." });
    expect(kho.hoa_don_dong).toEqual([{ id: "dong-cu", hoa_don_id: HD }]);
    expect(kho.dong_nhan_vien).toHaveLength(1);
  });
  it("đơn lùi ngày vào kỳ khoá: giữ câu lỗi cũ", async () => {
    expect(await chot({ ngayHd: "2026-01-15T10:00" })).toEqual({ loi: "Tháng 01/2026 đã khoá sổ, không lùi ngày hoá đơn vào tháng này được." });
  });
  it("kỳ đã mở lại: cả hai đường đi qua bước kiểm kỳ", async () => {
    kho.ky_ke_toan = [{ thang: "2026-01", trang_thai: "mo_lai" }];
    expect(await chot({ hoaDonId: HD, ...GIO_SAI })).toEqual({ loi: "Giờ ra phải sau giờ vào." });
    expect(await chot({ ngayHd: "2026-01-15T10:00", ...GIO_SAI })).toEqual({ loi: "Giờ ra phải sau giờ vào." });
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { taoSbGia, type KhoGia } from "./gia-lap-sb";

// Việc 5 (rà soát 24/12/2026, AGY 10.1): chạy thật chotDonBanHang trên DB giả lập. Lùi ngày cần quyền ban.lui_ngay và KHÔNG bỏ qua chốt chặn nào.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ after: vi.fn() }));
let nd: { chiNhanhId: string; nhanVienId: string; vaiTro: string; quyen: string[] };
vi.mock("@/lib/auth", () => ({ kiemQuyen: async () => nd, KHONG_DU_QUYEN: "Không đủ quyền." }));
let kho: KhoGia;
vi.mock("@/lib/db", () => ({ thongBaoLoi: (e: unknown) => String(e), sb: () => taoSbGia(kho) }));

const KH = "00000000-0000-0000-0000-0000000000aa";
const NV = "00000000-0000-0000-0000-0000000000bb";
const KE_TOAN = { chiNhanhId: "cn", nhanVienId: "nv", vaiTro: "ke_toan", quyen: ["ban.tao", "ban.lui_ngay"] };
beforeEach(() => {
  nd = KE_TOAN;
  kho = {
    dich_vu: [{ id: "dv", ten: "Laser CO2", gia: 500000, hoat_dong: true, cho_sua_gia: false, gia_toi_thieu: null, chong_chi_dinh_thai: false }],
    khach_hang: [{ id: KH, chi_nhanh_id: "cn", ngay_sinh: "1990-01-01" }],
    hoa_don: [], cau_hinh: [], khach_suc_khoe: [], goi_the_dich_vu: [], ky_ke_toan: [],
  };
});
const CO_NGUOI = { phuc_vu: [{ id: NV }], tu_van: [], ban: [] };
async function chot(them: Record<string, unknown>, nv: unknown = CO_NGUOI) {
  const { chotDonBanHang } = await import("../src/app/(app)/ban-hang/actions");
  return (await chotDonBanHang(JSON.stringify({
    khachId: KH, lichId: null, chiNhanhId: "cn", dong: [{ loai: "dich_vu", ref: "dv", sl: 1, giam: 0, nv }],
    giamDon: 0, vatPct: 0, phuPhi: 0, tip: 0, nguoiGioiThieu: "", ghiChu: "", thu: [{ phuong_thuc: "tien_mat", so_tien: 500000 }], doiDiem: 0, voucher: "",
    ngayHd: "2026-12-20T10:00", gioVao: "10:00", gioRa: "09:00", ...them, // giờ ra trước giờ vào = điểm dừng SAU mọi chốt chặn (chưa ghi gì)
  }))) as { loi?: string };
}
const QUA_HET = { loi: "Giờ ra phải sau giờ vào." };

describe("chốt đơn lùi ngày", () => {
  it("thu ngân (không có ban.lui_ngay) lùi ngày: máy chủ chặn; không lùi thì chốt bình thường", async () => {
    nd = { ...KE_TOAN, vaiTro: "thu_ngan", quyen: ["ban.tao"] };
    expect((await chot({})).loi).toMatch(/không có quyền lùi ngày/);
    expect(await chot({ ngayHd: "" })).toEqual(QUA_HET);
  });
  it("kế toán lùi ngày: qua được khi đủ điều kiện", async () => expect(await chot({})).toEqual(QUA_HET));
  it("lùi ngày vẫn bắt buộc người Phục vụ cho dòng dịch vụ", async () => {
    expect((await chot({}, { phuc_vu: [], tu_van: [], ban: [] })).loi).toMatch(/chưa chọn người Phục vụ: Laser CO2/);
  });
  it("lùi ngày vẫn chặn bán dưới giá tối thiểu khi công tắc bật", async () => {
    kho.cau_hinh = [{ khoa: "ban.chan_duoi_gia_toi_thieu", gia_tri: "1" }];
    kho.dich_vu[0].gia_toi_thieu = 600000;
    expect((await chot({})).loi).toMatch(/Bán dưới giá tối thiểu: Laser CO2/);
    nd = { ...KE_TOAN, vaiTro: "chu" }; // Chủ (duocBoQuaChan) vẫn qua như trước
    expect(await chot({})).toEqual(QUA_HET);
  });
  it("lùi ngày vẫn kiểm trả trước tối thiểu khi công tắc bật", async () => {
    kho.cau_hinh = [{ khoa: "no.chan_chot_thieu_tra_truoc", gia_tri: "1" }];
    expect((await chot({ thu: [{ phuong_thuc: "tien_mat", so_tien: 50000 }], dong: [{ loai: "dich_vu", ref: "dv", sl: 1, giam: 0, nv: CO_NGUOI, no: 450000 }] })).loi).toMatch(/Cần trưởng phòng \/ quản lý duyệt/);
  });
  it("lùi ngày vẫn chặn nhận cọc khi khách chưa có lịch hẹn (công tắc bật)", async () => {
    kho.cau_hinh = [{ khoa: "coc.chan_khi_khong_lich", gia_tri: "1" }];
    kho.goi_the = [{ id: "coc", ten: "Phiếu cọc", gia: 500000, hoat_dong: true, cho_sua_gia: false, loai: "lan", gia_toi_thieu: null, la_coc: true }];
    kho.lich_hen = [];
    const dongCoc = { dong: [{ loai: "goi_the", ref: "coc", sl: 1, giam: 0, nv: { phuc_vu: [], tu_van: [], ban: [] } }] };
    expect((await chot(dongCoc)).loi).toMatch(/Chỉ nhận cọc khi khách đã có lịch hẹn cụ thể/);
    kho.cau_hinh = [];
    expect(await chot(dongCoc)).toEqual(QUA_HET);
  });
  it("chống chỉ định thai kỳ (công tắc bật): chặn cả đơn lùi ngày; Quản lý / Chủ phải ghi lý do", async () => {
    kho.cau_hinh = [{ khoa: "suc_khoe.chan_thai_ky", gia_tri: "1" }];
    kho.khach_suc_khoe = [{ khach_id: KH, thai_ky: "mang_thai", di_ung: null }];
    kho.dich_vu[0].chong_chi_dinh_thai = true;
    expect((await chot({})).loi).toMatch(/mang thai, dịch vụ chống chỉ định: Laser CO2/);
    nd = { ...KE_TOAN, vaiTro: "quan_ly", quyen: ["ban.tao"] };
    expect((await chot({ ngayHd: "" })).loi).toMatch(/ghi lý do bỏ qua/);
    expect(await chot({ ngayHd: "", lyDoYKhoa: "Bác sĩ đã khám và đồng ý" })).toEqual(QUA_HET);
  });
  it("công tắc thai kỳ tắt: không chặn (chỉ cảnh báo trên màn)", async () => {
    kho.khach_suc_khoe = [{ khach_id: KH, thai_ky: "mang_thai", di_ung: null }];
    kho.dich_vu[0].chong_chi_dinh_thai = true;
    expect(await chot({})).toEqual(QUA_HET);
  });
});

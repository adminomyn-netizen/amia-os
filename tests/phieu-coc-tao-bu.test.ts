import { beforeEach, describe, expect, it, vi } from "vitest";
import { taoSbGia, type KhoGia } from "./gia-lap-sb";

// Rà soát T02: lỗi tạo phiếu cọc ngay sau khi nhận cọc không nuốt im; đối chiếu bắt được; tạo bù không sinh thu mới, không trùng phiếu.
vi.mock("server-only", () => ({}));
vi.mock("@/lib/quy-dinh", () => ({ docQuyDinh: async () => ({ cocTatToanNgay: 14, cocNhacNgay: [7, 12, 14] }) }));
let kho: KhoGia;
let loiPhieu: { message: string; code?: string } | null = null;
vi.mock("@/lib/db", () => ({
  thongBaoLoi: (e: unknown) => String(e),
  sb: () => {
    const goc = taoSbGia(kho);
    return {
      from: (bang: string) => {
        const b = goc.from(bang);
        if (bang !== "phieu_coc" || !loiPhieu) return b;
        const e = loiPhieu;
        return { ...b, insert: () => ({ then: (ok: (r: unknown) => unknown) => Promise.resolve({ data: null, error: e }).then(ok) }) };
      },
    };
  },
}));

const BAY_GIO = Date.parse("2026-12-24T03:00:00.000Z");
const gio = (h: number) => new Date(BAY_GIO + h * 3600e3).toISOString();
const lich = (id: string, cn: string, h: number, them: Record<string, unknown> = {}) => ({ id, khach_id: "k1", chi_nhanh_id: cn, bat_dau: gio(h), trang_thai: "da_xac_nhan", huy_luc: null, la_lich_su: false, ...them });

beforeEach(() => {
  loiPhieu = null;
  kho = {
    goi_the: [{ id: "gCoc", la_coc: true }, { id: "gThuong", la_coc: false }],
    hoa_don: [{ id: "h1", ma: "HD000101", khach_id: "k1", chi_nhanh_id: "cnA", ngay_hd: "2026-12-24", trang_thai: "hoan_thanh", huy_luc: null, lich_hen_id: null, nguoi_lap_id: "nvThuNgan" }],
    hoa_don_dong: [{ id: "d1", hoa_don_id: "h1", goi_id: "gCoc", don_gia: 2000000, so_luong: 1, giam_gia: 0 }, { id: "d2", hoa_don_id: "h1", goi_id: "gThuong", don_gia: 500000, so_luong: 1, giam_gia: 0 }],
    the_khach: [{ id: "t1", hoa_don_dong_id: "d1" }, { id: "t2", hoa_don_dong_id: "d2" }],
    dong_nhan_vien: [{ dong_id: "d1", nhan_vien_id: "nvTuVan", vai: "tu_van" }],
    thanh_toan: [{ id: "tt1", hoa_don_id: "h1", loai: "thu", so_tien: 2500000 }],
    phieu_coc: [],
    nhat_ky_truy_cap: [],
    lich_hen: [lich("lB", "cnB", 2), lich("lA", "cnA", 24), lich("lHuy", "cnA", 5, { huy_luc: gio(-1) })],
  };
});

const ql = async () => import("../src/lib/phieu-coc");
const QD = { cocTatToanNgay: 14 } as never;

describe("chọn lịch khi chốt đơn cọc (đọc DB)", () => {
  it("hai lịch khác cơ sở + một lịch huỷ: gắn lịch đúng cơ sở hoá đơn", async () => {
    const { docLichChoCoc } = await ql();
    expect(await docLichChoCoc({ khachId: "k1", chiNhanhId: "cnA", lichDonId: null, bayGioMs: BAY_GIO })).toEqual({ lichId: "lA", lyDo: "mot_lich", soUngVien: 1 });
    expect(await docLichChoCoc({ khachId: "k1", chiNhanhId: "cnB", lichDonId: null, bayGioMs: BAY_GIO })).toMatchObject({ lichId: "lB" });
  });
  it("đổi lịch: thêm lịch thứ hai cùng cơ sở → không tự chọn", async () => {
    kho.lich_hen.push(lich("lA2", "cnA", 30));
    const { docLichChoCoc } = await ql();
    expect(await docLichChoCoc({ khachId: "k1", chiNhanhId: "cnA", lichDonId: null, bayGioMs: BAY_GIO })).toEqual({ lichId: null, lyDo: "nhieu_lich", soUngVien: 2 });
  });
  it("lịch trên đơn thuộc cơ sở khác: không gắn, không lấy lịch khác", async () => {
    const { docLichChoCoc } = await ql();
    expect(await docLichChoCoc({ khachId: "k1", chiNhanhId: "cnA", lichDonId: "lB", bayGioMs: BAY_GIO })).toMatchObject({ lichId: null, lyDo: "lich_don_sai" });
  });
  it("lịch trên đơn đã huỷ: không gắn", async () => {
    const { docLichChoCoc } = await ql();
    expect((await docLichChoCoc({ khachId: "k1", chiNhanhId: "cnA", lichDonId: "lHuy", bayGioMs: BAY_GIO })).lichId).toBeNull();
  });
});

describe("lỗi tạo phiếu ngay sau khi nhận cọc → đối chiếu → tạo bù", () => {
  const sauChot = async () => {
    const { taoPhieuCocSauChot } = await ql();
    return taoPhieuCocSauChot({ hoaDonId: "h1", khachId: "k1", chiNhanhId: "cnA", nguoiId: "nvThuNgan", ngay: "2026-12-24", qd: QD,
      dong: [{ dongId: "d1", soTien: 2000000, tuVanId: "nvTuVan" }], lich: { lichId: "lA", lyDo: "mot_lich", soUngVien: 1 } });
  };

  it("chốt đơn bình thường: tạo đúng một phiếu, không câu báo", async () => {
    expect(await sauChot()).toBe("");
    expect(kho.phieu_coc).toHaveLength(1);
    expect(kho.phieu_coc[0]).toMatchObject({ the_id: "t1", lich_hen_id: "lA", so_tien: 2000000, han_tat_toan: "2027-01-07" });
  });

  it("lỗi chèn phiếu: trả câu báo + ghi nhật ký, tiền giữ nguyên; đối chiếu thấy; tạo bù 1 phiếu, chạy lại không trùng", async () => {
    loiPhieu = { message: "mất kết nối", code: "08006" };
    const bao = await sauChot();
    expect(bao).toMatch(/Chưa tạo được 1 phiếu theo dõi cọc/);
    expect(kho.phieu_coc).toHaveLength(0);
    expect(kho.nhat_ky_truy_cap).toEqual([expect.objectContaining({ hanh_dong: "loi_tao_phieu_coc", doi_tuong_id: "h1" })]);
    expect(kho.thanh_toan).toHaveLength(1);

    loiPhieu = null;
    const { dsCocThieuPhieu, taoBuPhieuCoc } = await ql();
    expect(await dsCocThieuPhieu({ chiNhanhId: "cnA" })).toEqual([expect.objectContaining({ dongId: "d1", theId: "t1", thieu: "phieu", maHd: "HD000101", soTien: 2000000 })]);
    expect(await dsCocThieuPhieu({ chiNhanhId: "cnB" })).toEqual([]);

    const r = await taoBuPhieuCoc({ maHoacId: "hd000101", nguoiId: "nvKeToan", chiNhanhId: null });
    expect(r).toMatchObject({ ok: true, kq: { tao: 1, daCo: 0, thieuThe: 0, loi: [] } });
    expect(kho.phieu_coc).toHaveLength(1);
    // Ngày cọc / hạn theo hoá đơn gốc, tư vấn theo dòng, không gắn lịch tự chọn (hoá đơn không có lịch).
    expect(kho.phieu_coc[0]).toMatchObject({ the_id: "t1", hoa_don_id: "h1", ngay_coc: "2026-12-24", han_tat_toan: "2027-01-07", tu_van_id: "nvTuVan", tao_boi: "nvKeToan", lich_hen_id: null });
    expect(kho.thanh_toan).toHaveLength(1);
    expect(kho.nhat_ky_truy_cap.at(-1)).toMatchObject({ hanh_dong: "tao_bu_phieu_coc", doi_tuong_id: "h1" });
    expect(await dsCocThieuPhieu({ chiNhanhId: "cnA" })).toEqual([]);

    const lan3 = await taoBuPhieuCoc({ maHoacId: "HD000101", nguoiId: "nvKeToan", chiNhanhId: null });
    expect(lan3).toMatchObject({ ok: true, kq: { tao: 0, daCo: 1 } });
    expect(kho.phieu_coc).toHaveLength(1);
    expect(kho.thanh_toan).toHaveLength(1);
  });

  it("thiếu thẻ cọc: báo + nhật ký, đối chiếu ghi 'thiếu thẻ', tạo bù không tạo được phiếu", async () => {
    kho.the_khach = kho.the_khach.filter((t) => t.id !== "t1");
    expect(await sauChot()).toMatch(/chưa thấy thẻ tiền/);
    expect(kho.nhat_ky_truy_cap).toEqual([expect.objectContaining({ hanh_dong: "loi_tao_phieu_coc", chi_tiet: expect.objectContaining({ buoc: "thieu_the" }) })]);
    const { dsCocThieuPhieu, taoBuPhieuCoc } = await ql();
    expect(await dsCocThieuPhieu({ chiNhanhId: null })).toEqual([expect.objectContaining({ dongId: "d1", thieu: "the", theId: null })]);
    expect(await taoBuPhieuCoc({ maHoacId: "HD000101", nguoiId: "nvKeToan", chiNhanhId: null })).toMatchObject({ ok: true, kq: { tao: 0, thieuThe: 1 } });
    expect(kho.phieu_coc).toHaveLength(0);
  });

  it("tạo bù: chặn hoá đơn chi nhánh khác, hoá đơn huỷ, hoá đơn có phiếu mất liên kết thẻ", async () => {
    const { taoBuPhieuCoc } = await ql();
    expect(await taoBuPhieuCoc({ maHoacId: "HD000101", nguoiId: "x", chiNhanhId: "cnB" })).toEqual({ loi: "Không tìm thấy hoá đơn." });
    kho.phieu_coc.push({ id: "p-mo", hoa_don_id: "h1", the_id: null, huy_luc: null });
    expect(await taoBuPhieuCoc({ maHoacId: "HD000101", nguoiId: "x", chiNhanhId: null })).toMatchObject({ loi: expect.stringMatching(/mất liên kết thẻ/) });
    kho.hoa_don[0].huy_luc = gio(-1);
    expect(await taoBuPhieuCoc({ maHoacId: "HD000101", nguoiId: "x", chiNhanhId: null })).toMatchObject({ loi: expect.stringMatching(/đã huỷ/) });
    expect(kho.phieu_coc).toHaveLength(1);
  });

  it("tạo bù gắn lịch trên hoá đơn chỉ khi đúng khách + cơ sở", async () => {
    const { taoBuPhieuCoc } = await ql();
    kho.hoa_don[0].lich_hen_id = "lB";
    await taoBuPhieuCoc({ maHoacId: "HD000101", nguoiId: "x", chiNhanhId: null });
    expect(kho.phieu_coc[0]).toMatchObject({ lich_hen_id: null });
    expect(String(kho.phieu_coc[0].ghi_chu)).toMatch(/không thuộc khách/);
  });
});

describe("chuông cọc: lịch đã gắn mà bị huỷ sau đó", () => {
  it("phiếu gắn lịch đã huỷ được đếm là chưa gắn lịch", async () => {
    kho.v_the_khach = [{ id: "t1", so_du_tien: 2000000, tinh_trang: "hoat_dong" }, { id: "t9", so_du_tien: 1000000, tinh_trang: "hoat_dong" }];
    kho.phieu_coc = [
      { id: "p1", the_id: "t1", khach_id: "k1", chi_nhanh_id: "cnA", ngay_coc: "2026-12-24", han_tat_toan: "2027-01-07", lich_hen_id: "lHuy", bao_luu_den: null, tu_van_id: "nv", huy_luc: null },
      { id: "p2", the_id: "t9", khach_id: "k1", chi_nhanh_id: "cnA", ngay_coc: "2026-12-24", han_tat_toan: "2027-01-07", lich_hen_id: "lA", bao_luu_den: null, tu_van_id: "nv", huy_luc: null },
    ];
    const { themCanhBaoCoc } = await ql();
    const ra: { ma: string; nhan: string }[] = [];
    await themCanhBaoCoc({ vaiTro: "quan_ly", quyen: [], chiNhanhId: "cnA" } as never, ra as never, "2026-12-24");
    expect(ra.find((x) => x.ma === "coclich")?.nhan).toMatch(/^1 phiếu cọc/);
  });
});


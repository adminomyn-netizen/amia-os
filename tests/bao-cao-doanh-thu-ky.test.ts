import { describe, expect, it } from "vitest";
import { gomChiTietKy, type HdKy, type TtKy } from "@/lib/bao-cao-doanh-thu-ky";

const kh = { id: "k1", ten: "Khách A", ma: "KH01", dienThoai: null };
const hd = (id: string, ngay: string, tong: number, truThe = 0): HdKy => ({ id, ma: `HD-${id}`, ngay_hd: ngay, tao_luc: `${ngay}T02:00:00Z`, tong_phai_thu: tong, tru_the: truThe, khach: kh, nhanVien: "NV" });
const tt = (id: string, hoaDon: string, ngayHd: string, ngay: string, pt: string, so: number, o: Partial<TtKy> = {}): TtKy => ({ id, hoa_don_id: hoaDon, loai: "thu", phuong_thuc: pt, so_tien: so, ngay, tao_luc: `${ngay}T03:00:00Z`, loai_vi: null, so_phieu: 1, nguoiThu: "NV", hd: { ma: `HD-${hoaDon}`, ngay_hd: ngayHd, khach: kh }, ...o });

describe("chi tiết một dòng báo cáo Doanh số theo ngày", () => {
  it("đơn mới kèm tiền cùng ngày, phiếu thu nợ cũ tách dòng, tổng đúng các cột", () => {
    const { dong, tong } = gomChiTietKy(
      [hd("a", "2026-12-10", 1_000_000, 200_000)],
      [
        tt("1", "a", "2026-12-10", "2026-12-10", "quet_the", 500_000),
        tt("2", "a", "2026-12-10", "2026-12-10", "the_tien", 200_000),
        tt("3", "b", "2026-12-01", "2026-12-10", "tien_mat", 300_000),
        tt("4", "b", "2026-12-01", "2026-12-10", "tien_mat", 100_000, { loai: "hoan" }),
        tt("5", "c", "2026-12-01", "2026-12-10", "ship_cod", 50_000),
        tt("6", "c", "2026-12-01", "2026-12-10", "vi_dien_tu", 70_000, { loai_vi: "MOMO" }),
        tt("7", "c", "2026-12-01", "2026-12-10", "vi_dien_tu", 10_000),
      ],
    );
    expect(dong.filter((d) => d.loai === "don_moi")).toHaveLength(1);
    expect(dong.filter((d) => d.loai === "thu_no_cu")).toHaveLength(5);
    expect(tong).toMatchObject({ so_don: 1, doanh_thu: 800_000, no_moi: 300_000, thu_don_moi: 500_000, thu_no_cu: 280_000, thuc_thu: 780_000, quet_the: 500_000, tien_mat: 200_000, tru_the_tien: 200_000, cod_cho_ve: 50_000, momo: 70_000, vi_khac: 0 });
  });

  it("thu cùng ngày trên đơn chưa hoàn thành và thu trước ngày lập đơn có dòng riêng", () => {
    const { dong, tong } = gomChiTietKy([], [
      tt("1", "x", "2026-12-10", "2026-12-10", "chuyen_khoan", 400_000),
      tt("2", "y", "2026-12-12", "2026-12-10", "chuyen_khoan", 100_000),
    ]);
    expect(dong.map((d) => d.loai).sort()).toEqual(["thu_don_khac", "thu_truoc_ngay_don"]);
    expect(tong).toMatchObject({ so_don: 0, thu_don_moi: 400_000, thu_no_cu: 0, thuc_thu: 400_000, chuyen_khoan: 500_000 });
  });
});

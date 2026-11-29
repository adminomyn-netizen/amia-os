import { describe, expect, it } from "vitest";
import type { BangKpi, DongKpi } from "@/lib/kpi-muc-tieu";
import type { NguoiGiao } from "@/lib/kpi-giao-tinh";
import { hienNguoi, locBangKpi, locNguoiTheoDoi } from "@/lib/kpi-xem-nguoi";

const A = "cn-a", P1 = "pb-1", P2 = "pb-2";
const nguoi = (o: Partial<NguoiGiao> & Pick<NguoiGiao, "vaiTro">): NguoiGiao => ({ nhanVienId: "x", quyen: [], chiNhanhId: A, nhomHh: null, truongPhongIds: [], ...o });
const dong = (id: string, pb: string, pbId: string | null, o: Partial<DongKpi> = {}): DongKpi => ({ id, ten: `Ten ${id}`, chucDanh: "", nhom: null, pbId, pb, mucTieu: null, ngay: [1, 2], tong: 0, my: 0, dv: 0, the: 0, lich: 0, den: 0, lead: 0, chot: 0, ...o });
const bang = (): BangKpi => ({
  nam: 2026, thang: 11, cn: { id: A, ten: "A" }, ngayThang: ["2026-11-01", "2026-11-02"], ngayLich: 2, ngayLam: 2, soNgayLamDat: false, ngayQua: 2, homNay: "2026-11-02",
  mucTieuCnRieng: 1000, soDongMucTieu: 3, choXacNhan: false, ghiChu: null,
  toanCn: { mucTieu: 1000, tong: 600, ngay: [300, 300], soDon: [1, 1], chuaGanNguoi: 0, coCau: { my: 0, dv: 600, the: 0 } },
  phong: [
    { id: P1, ten: "Tư vấn", mucTieu: 500, tong: 300, ngay: [150, 150], nguoi: [dong("n1", "Tư vấn", P1, { mucTieu: 300, tong: 200, ngay: [100, 100] }), dong("n2", "Tư vấn", P1, { mucTieu: 200, tong: 100, ngay: [50, 50] })] },
    { id: P2, ten: "Tiếp thị", mucTieu: null, tong: 0, ngay: [0, 0], nguoi: [dong("t1", "Tiếp thị", P2, { lead: 3 })] },
    { id: null, ten: "Chưa xếp phòng", mucTieu: null, tong: 300, ngay: [150, 150], nguoi: [dong("x1", "Chưa xếp phòng", null, { tong: 300, ngay: [150, 150] }), dong("x2", "Chưa xếp phòng", null)] },
  ],
  tongMucTieuNguoi: 500, chiSoNv: { n1: {}, n2: {}, t1: {}, x1: {}, x2: {} }, canDatNv: { n1: { dt_tong: 1 }, t1: { dt_tong: 2 } },
});
const ids = (b: BangKpi) => b.phong.flatMap((p) => p.nguoi.map((x) => x.id)).sort();

describe("locBangKpi: phạm vi kinh doanh + ai xem từng người", () => {
  it("Chủ/Giám đốc/Quản lý/Kế toán: thấy mọi người trong phạm vi, bỏ Tiếp thị và người chưa phòng không số; tổng chi nhánh giữ nguyên", () => {
    for (const u of [nguoi({ vaiTro: "chu", quyen: ["hethong.phanquyen"] }), nguoi({ vaiTro: "quan_ly", nhomHh: "gd_chi_nhanh" }), nguoi({ vaiTro: "quan_ly" }), nguoi({ vaiTro: "ke_toan" }), nguoi({ vaiTro: "chi_xem" })]) {
      const { b, kieu } = locBangKpi(bang(), u);
      expect(kieu).toBe("tat_ca"); expect(ids(b)).toEqual(["n1", "n2", "x1"]);
      expect(b.toanCn).toEqual(bang().toanCn); expect(Object.keys(b.chiSoNv).sort()).toEqual(["n1", "n2", "x1"]); expect(Object.keys(b.canDatNv)).toEqual(["n1"]);
    }
  });
  it("thu ngân / marketing / nhân sự có baocao.xem: không thấy người nào khác, vẫn thấy tổng chi nhánh", () => {
    for (const vai of ["thu_ngan", "marketing", "nhan_su"] as const) {
      const { b, kieu } = locBangKpi(bang(), nguoi({ vaiTro: vai, quyen: ["baocao.xem"], nhanVienId: "z" }));
      expect(kieu).toBe("minh"); expect(ids(b)).toEqual([]); expect(b.toanCn.tong).toBe(600); expect(b.chiSoNv).toEqual({}); expect(b.canDatNv).toEqual({});
    }
  });
  it("nhân viên có baocao.xem chỉ thấy dòng của mình (không dòng tổng phòng)", () => {
    const { b, kieu } = locBangKpi(bang(), nguoi({ vaiTro: "tu_van", quyen: ["baocao.xem"], nhanVienId: "n2" }));
    expect(kieu).toBe("minh"); expect(ids(b)).toEqual(["n2"]);
    expect(b.phong).toHaveLength(1); expect(b.phong[0].ten).toBe("Của bạn"); expect(b.phong[0].nguoi.map((x) => x.id)).toEqual(["n2"]);
    expect(Object.keys(b.chiSoNv)).toEqual(["n2"]); expect(JSON.stringify(b)).not.toContain("Ten n1");
  });
  it("trưởng phòng: phòng mình đủ người, phòng khác không", () => {
    const { b, kieu } = locBangKpi(bang(), nguoi({ vaiTro: "nhan_vien", truongPhongIds: [P1], nhanVienId: "n1" }));
    expect(kieu).toBe("phong"); expect(ids(b)).toEqual(["n1", "n2"]); expect(b.phong[0].tong).toBe(300);
  });
  it("người của chính mình ở phòng ngoài phạm vi vẫn thấy dòng mình", () => {
    const { b } = locBangKpi(bang(), nguoi({ vaiTro: "marketing", quyen: ["baocao.xem"], nhanVienId: "t1" }));
    expect(ids(b)).toEqual(["t1"]);
  });
  it("hienNguoi và locNguoiTheoDoi cùng luật", () => {
    const quanLy = nguoi({ vaiTro: "quan_ly" });
    expect(hienNguoi(quanLy, A, { id: "a", pbId: P2, pb: "Hành chính - Nhân sự", coSo: true })).toBe(false);
    expect(hienNguoi(quanLy, A, { id: "a", pbId: null, pb: "Chưa xếp phòng", coSo: true })).toBe(true);
    const ds = [{ id: "a", pbId: P1, pb: "Tư vấn" }, { id: "b", pbId: P2, pb: "Tiếp thị" }, { id: "c", pbId: null, pb: "Chưa xếp phòng" }];
    expect(locNguoiTheoDoi(ds, quanLy, A).map((x) => x.id)).toEqual(["a", "c"]);
    expect(locNguoiTheoDoi(ds, nguoi({ vaiTro: "thu_ngan", quyen: ["baocao.xem"], nhanVienId: "a" }), A).map((x) => x.id)).toEqual(["a"]);
  });
});

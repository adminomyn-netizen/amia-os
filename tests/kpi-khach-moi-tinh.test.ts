import { describe, expect, it } from "vitest";
import type { NguoiGiao } from "@/lib/kpi-giao-tinh";
import { hienKhachMoi, quyenKhachMoi, tomTatKenh, type DongKm } from "@/lib/kpi-khach-moi-tinh";

const A = "cn-a", P1 = "pb-1";
const nguoi = (o: Partial<NguoiGiao> & Pick<NguoiGiao, "vaiTro">): NguoiGiao => ({ nhanVienId: "x", quyen: [], chiNhanhId: A, nhomHh: null, truongPhongIds: [], ...o });
const chu = nguoi({ vaiTro: "chu", quyen: ["hethong.phanquyen"], chiNhanhId: null }), gd = nguoi({ vaiTro: "quan_ly", nhomHh: "gd_chi_nhanh" }), tp = nguoi({ vaiTro: "nhan_vien", truongPhongIds: [P1] });
const ktv = nguoi({ vaiTro: "ktv", nhanVienId: "n1" }), kt = nguoi({ vaiTro: "ke_toan" }), thuNgan = nguoi({ vaiTro: "thu_ngan", quyen: ["baocao.xem"] });
const dong = (o: Partial<DongKm>): DongKm => ({ id: "r", cnId: A, kenh: "TikTok cá nhân", nvId: "n1", ten: "An", pbId: P1, chiTieu: 1, thucDat: null, ghiChu: null, ...o });

describe("khách hàng mới: quyền xem và sửa", () => {
  it("dòng của một người: chính mình, trưởng phòng đó, giám đốc, chủ, kế toán thấy; thu ngân có baocao.xem và nhân viên khác thì không; dòng chung của kênh ai cũng thấy", () => {
    const r = dong({});
    for (const u of [ktv, tp, gd, chu, kt]) expect(hienKhachMoi(u, r)).toBe(true);
    expect(hienKhachMoi(thuNgan, r)).toBe(false); expect(hienKhachMoi(nguoi({ vaiTro: "ktv", nhanVienId: "n2" }), r)).toBe(false);
    expect(hienKhachMoi(nguoi({ vaiTro: "nhan_vien", truongPhongIds: ["pb-khac"] }), r)).toBe(false);
    expect(hienKhachMoi(thuNgan, dong({ nvId: null, ten: null, pbId: null }))).toBe(true);
  });
  it("chỉ tiêu: cấp trên giao (chủ, giám đốc, trưởng phòng của người đó); người đó chỉ nhập số đã có; kế toán không sửa", () => {
    const r = dong({});
    expect(quyenKhachMoi(chu, r)).toEqual({ giao: true, thuc: true });
    expect(quyenKhachMoi(gd, r)).toEqual({ giao: true, thuc: true });
    expect(quyenKhachMoi(tp, r)).toEqual({ giao: true, thuc: true });
    expect(quyenKhachMoi(ktv, r)).toEqual({ giao: false, thuc: true });
    expect(quyenKhachMoi(kt, r)).toEqual({ giao: false, thuc: false });
    expect(quyenKhachMoi(thuNgan, r)).toEqual({ giao: false, thuc: false });
    expect(quyenKhachMoi(nguoi({ vaiTro: "ktv", nhanVienId: "n2" }), r)).toEqual({ giao: false, thuc: false });
  });
  it("dòng chung của kênh: chỉ chủ/kỹ thuật và giám đốc sửa; trưởng phòng và nhân viên không", () => {
    const r = dong({ nvId: null, ten: null, pbId: null, kenh: "Facebook cá nhân Thúy & Giới thiệu", chiTieu: 10 });
    expect(quyenKhachMoi(chu, r).giao).toBe(true); expect(quyenKhachMoi(gd, r).giao).toBe(true);
    expect(quyenKhachMoi(tp, r)).toEqual({ giao: false, thuc: false }); expect(quyenKhachMoi(ktv, r)).toEqual({ giao: false, thuc: false });
  });
});

describe("khách hàng mới: gom theo kênh", () => {
  it("cộng chỉ tiêu, thực đạt đã nhập; chưa nhập không tính là 0", () => {
    const ds = [dong({ id: "1", kenh: "TikTok cá nhân", chiTieu: 1, thucDat: 1 }), dong({ id: "2", kenh: "TikTok cá nhân", chiTieu: 1, thucDat: null }), dong({ id: "3", kenh: "Page riêng", nvId: "n9", chiTieu: 30, thucDat: null })];
    const { kenh, tong } = tomTatKenh(ds);
    expect(kenh.map((k) => k.kenh)).toEqual(["TikTok cá nhân", "Page riêng"]);
    expect(kenh[0]).toMatchObject({ chiTieu: 2, thucDat: 1, chuaNhap: 1, pct: 0.5 });
    expect(kenh[1]).toMatchObject({ chiTieu: 30, thucDat: 0, chuaNhap: 1, pct: null });
    expect(tong).toMatchObject({ chiTieu: 32, thucDat: 1, chuaNhap: 2 });
  });
});

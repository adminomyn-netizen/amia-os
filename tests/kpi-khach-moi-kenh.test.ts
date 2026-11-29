import { describe, expect, it } from "vitest";
import type { NguoiGiao } from "@/lib/kpi-giao-tinh";
import { boGhiChuCho, chonDongSaoChep, duocSuaDong, duocThemXoaDong, ghiChuSaoChep, khoaKenh, kiemChiTieuKm, kiemGhiChuKm, kiemTenKenh, nhanVienChonDuoc, trungDong } from "@/lib/kpi-khach-moi-tinh";

const A = "cn-a", B = "cn-b", P1 = "pb-1", P2 = "pb-2";
const nguoi = (o: Partial<NguoiGiao> & Pick<NguoiGiao, "vaiTro">): NguoiGiao => ({ nhanVienId: "x", quyen: [], chiNhanhId: A, nhomHh: null, truongPhongIds: [], ...o });
const chu = nguoi({ vaiTro: "chu", quyen: ["hethong.phanquyen"], chiNhanhId: null }), gd = nguoi({ vaiTro: "quan_ly", nhomHh: "gd_chi_nhanh" }), tp = nguoi({ vaiTro: "nhan_vien", truongPhongIds: [P1] });
const ktv = nguoi({ vaiTro: "ktv", nhanVienId: "n1" }), kt = nguoi({ vaiTro: "ke_toan" }), thuNgan = nguoi({ vaiTro: "thu_ngan", quyen: ["baocao.xem"] });
const gdB = nguoi({ vaiTro: "quan_ly", nhomHh: "gd_chi_nhanh", chiNhanhId: B });
const nguoiP1 = { cnId: A, nvId: "n1", pbId: P1 }, nhom = { cnId: A, nvId: null, pbId: null };

describe("khách mới: kiểm tên kênh, chỉ tiêu, ghi chú", () => {
  it("tên kênh 2–60 ký tự, gọn khoảng trắng", () => {
    expect(kiemTenKenh("  TikTok   cá nhân ")).toEqual({ ten: "TikTok cá nhân" });
    expect(kiemTenKenh("A")).toHaveProperty("loi");
    expect(kiemTenKenh("   ")).toHaveProperty("loi");
    expect(kiemTenKenh("ab")).toEqual({ ten: "ab" });
    expect(kiemTenKenh("a".repeat(60))).toHaveProperty("ten");
    const dai = kiemTenKenh("a".repeat(61)); expect(dai).toHaveProperty("loi"); expect((dai as { loi: string }).loi).toContain("60");
    expect(kiemTenKenh("Kênh <b>")).toHaveProperty("loi");
  });
  it("chỉ tiêu số nguyên từ 0, có thể có dấu chấm nghìn; chữ, số âm, số thập phân, trống đều lỗi", () => {
    expect(kiemChiTieuKm("0")).toEqual({ so: 0 });
    expect(kiemChiTieuKm(" 30 ")).toEqual({ so: 30 });
    expect(kiemChiTieuKm("1.200")).toEqual({ so: 1200 });
    for (const x of ["", "  ", "-1", "2,5", "abc", "1e3", "1234567"]) expect(kiemChiTieuKm(x)).toHaveProperty("loi");
  });
  it("ghi chú trống thành null, quá dài thì lỗi", () => {
    expect(kiemGhiChuKm("  ")).toEqual({ ghiChu: null });
    expect(kiemGhiChuKm(" Nhóm A + B ")).toEqual({ ghiChu: "Nhóm A + B" });
    expect(kiemGhiChuKm("x".repeat(301))).toHaveProperty("loi");
  });
});

describe("khách mới: trùng (kênh, người, tháng)", () => {
  const ds = [{ id: "1", kenh: "TikTok cá nhân", nvId: "n1" }, { id: "2", kenh: "Page riêng", nvId: null }];
  it("cùng kênh và cùng người là trùng, không phân biệt hoa thường, dấu, khoảng trắng", () => {
    expect(trungDong(ds, { kenh: "tiktok  CA NHAN", nvId: "n1" })).toBe(true);
    expect(trungDong(ds, { kenh: "TikTok cá nhân", nvId: "n2" })).toBe(false);
    expect(khoaKenh("Facebook Phạm Tùng Lâm")).toBe(khoaKenh("facebook pham tung lam"));
  });
  it("dòng nhóm/chung chỉ trùng với dòng nhóm/chung cùng kênh", () => {
    expect(trungDong(ds, { kenh: "Page riêng", nvId: null })).toBe(true);
    expect(trungDong(ds, { kenh: "Page riêng", nvId: "n1" })).toBe(false);
    expect(trungDong(ds, { kenh: "TikTok cá nhân", nvId: null })).toBe(false);
  });
  it("khi sửa thì bỏ qua chính dòng đang sửa", () => {
    expect(trungDong(ds, { kenh: "TikTok cá nhân", nvId: "n1", boQuaId: "1" })).toBe(false);
    expect(trungDong(ds, { kenh: "Page riêng", nvId: null, boQuaId: "1" })).toBe(true);
  });
});

describe("khách mới: quyền thêm / xoá / sửa dòng", () => {
  it("dòng của một người: Chủ, Giám đốc chi nhánh, trưởng phòng của người đó thêm/xoá được; nhân viên (kể cả chính người đó), kế toán, thu ngân không", () => {
    for (const u of [chu, gd, tp]) expect(duocThemXoaDong(u, nguoiP1)).toBe(true);
    for (const u of [ktv, kt, thuNgan]) expect(duocThemXoaDong(u, nguoiP1)).toBe(false);
    expect(duocThemXoaDong(tp, { ...nguoiP1, pbId: P2 })).toBe(false);
  });
  it("dòng nhóm/chung: chỉ Chủ/Kỹ thuật và Giám đốc chi nhánh; trưởng phòng và nhân viên không", () => {
    expect(duocThemXoaDong(chu, nhom)).toBe(true); expect(duocThemXoaDong(gd, nhom)).toBe(true);
    for (const u of [tp, ktv, kt, thuNgan]) expect(duocThemXoaDong(u, nhom)).toBe(false);
  });
  it("Giám đốc chi nhánh khác không thêm/xoá ở chi nhánh này; Chủ thì mọi chi nhánh", () => {
    expect(duocThemXoaDong(gdB, nhom)).toBe(false); expect(duocThemXoaDong(gdB, nguoiP1)).toBe(false);
    expect(duocThemXoaDong(chu, { ...nhom, cnId: B })).toBe(true);
  });
  it("sửa/đổi người: cần quyền ở dòng cũ VÀ đích mới (trưởng phòng không chuyển dòng sang phòng khác hay sang nhóm)", () => {
    expect(duocSuaDong(tp, nguoiP1, nguoiP1)).toBe(true);
    expect(duocSuaDong(tp, nguoiP1, { ...nguoiP1, nvId: "n9", pbId: P2 })).toBe(false);
    expect(duocSuaDong(tp, nguoiP1, nhom)).toBe(false);
    expect(duocSuaDong(tp, nhom, nguoiP1)).toBe(false);
    expect(duocSuaDong(gd, nguoiP1, nhom)).toBe(true);
    expect(duocSuaDong(ktv, nguoiP1, nguoiP1)).toBe(false);
  });
});

describe("khách mới: người phụ trách chọn được", () => {
  const nv = (o: Partial<Parameters<typeof nhanVienChonDuoc>[0]> = {}) => ({ hoatDong: true, vaiTro: "ktv", cnId: A, tenPhong: "Chuyên môn - Trị liệu", ...o });
  it("hoạt động, đúng chi nhánh (hoặc chưa gán), phòng kinh doanh hoặc chưa xếp phòng", () => {
    expect(nhanVienChonDuoc(nv(), A)).toBe(true);
    expect(nhanVienChonDuoc(nv({ cnId: null, tenPhong: "Kinh doanh" }), A)).toBe(true);
    expect(nhanVienChonDuoc(nv({ tenPhong: null }), A)).toBe(true);
    expect(nhanVienChonDuoc(nv({ tenPhong: "Tư vấn" }), A)).toBe(true);
  });
  it("loại: đã nghỉ, nhà đầu tư, chi nhánh khác, phòng ngoài phạm vi kinh doanh", () => {
    expect(nhanVienChonDuoc(nv({ hoatDong: false }), A)).toBe(false);
    expect(nhanVienChonDuoc(nv({ vaiTro: "nha_dau_tu" }), A)).toBe(false);
    expect(nhanVienChonDuoc(nv({ cnId: B }), A)).toBe(false);
    expect(nhanVienChonDuoc(nv({ tenPhong: "Tiếp thị" }), A)).toBe(false);
  });
});

describe("khách mới: sao chép từ tháng trước", () => {
  it("ghi chú: tiền tố cố định; giữ ghi chú cũ (tên thành viên), không lồng tiền tố khi sao chép tiếp", () => {
    expect(ghiChuSaoChep(11, 2026, null)).toBe("Sao chép từ tháng 11/2026, chờ xác nhận");
    expect(ghiChuSaoChep(11, 2026, "Nhóm 2 người: A + B")).toBe("Sao chép từ tháng 11/2026, chờ xác nhận · Nhóm 2 người: A + B");
    expect(ghiChuSaoChep(12, 2026, "Sao chép từ tháng 11/2026, chờ xác nhận · Nhóm 2 người: A + B")).toBe("Sao chép từ tháng 12/2026, chờ xác nhận · Nhóm 2 người: A + B");
    expect(ghiChuSaoChep(12, 2026, "Sao chép từ tháng 11/2026, chờ xác nhận")).toBe("Sao chép từ tháng 12/2026, chờ xác nhận");
  });
  it("lưu = xác nhận: bỏ tiền tố, giữ phần còn lại", () => {
    expect(boGhiChuCho("Sao chép từ tháng 11/2026, chờ xác nhận")).toBeNull();
    expect(boGhiChuCho("Sao chép từ tháng 11/2026, chờ xác nhận · Nhóm A + B")).toBe("Nhóm A + B");
    expect(boGhiChuCho("Nhóm A + B")).toBe("Nhóm A + B");
    expect(boGhiChuCho(null)).toBeNull();
  });
  const t = (id: string, nv: string | null) => ({ id, chi_nhanh_id: A, nhan_vien_id: nv });
  it("chỉ chép khi tháng đích chưa có dòng nào, và tháng trước có dòng", () => {
    expect(chonDongSaoChep([t("1", null)], 1, () => true).loi).toContain("đã có");
    expect(chonDongSaoChep([], 0, () => true).loi).toContain("chưa có");
    expect(chonDongSaoChep([t("1", null), t("2", "n1")], 0, () => true)).toMatchObject({ boQua: 0, chep: [{ id: "1" }, { id: "2" }] });
  });
  it("bỏ dòng không đủ quyền hoặc người không còn hợp lệ, đếm số bị bỏ", () => {
    const r = chonDongSaoChep([t("1", null), t("2", "n1"), t("3", "n2")], 0, (x) => duocThemXoaDong(tp, { cnId: A, nvId: x.nhan_vien_id, pbId: x.nhan_vien_id === "n1" ? P1 : P2 }));
    expect(r.chep.map((x) => x.id)).toEqual(["2"]); expect(r.boQua).toBe(2);
  });
});

import { describe, expect, it } from "vitest";
import { PHONG_KINH_DOANH, chiuTrachNhiemGiao, duocSuaNut, duocVaoTrangGiao, duocXemNguoi, duocXemNut, duocXoaKhachMucTieu, dungCay, kieuXemNguoi, lamPhang, nhanTrangThai, tienDoThang, tomTatPhong, trongPhamViKinhDoanh, type NguoiGiao, type RawGiao } from "@/lib/kpi-giao-tinh";

const A = "cn-a", B = "cn-b", P1 = "pb-1", P2 = "pb-2";
const nguoi = (o: Partial<NguoiGiao> & Pick<NguoiGiao, "vaiTro">): NguoiGiao => ({ nhanVienId: "x", quyen: [], chiNhanhId: null, nhomHh: null, truongPhongIds: [], ...o });
const chu = nguoi({ vaiTro: "chu", quyen: ["hethong.phanquyen", "baocao.xem"] });
const kyThuat = nguoi({ vaiTro: "ky_thuat", quyen: ["hethong.phanquyen", "baocao.xem"] });
const keToan = nguoi({ vaiTro: "ke_toan", quyen: ["baocao.xem", "luong.sua"], chiNhanhId: A });
const gdA = nguoi({ vaiTro: "quan_ly", quyen: ["baocao.xem", "luong.sua"], nhomHh: "gd_chi_nhanh", chiNhanhId: A });
const quanLyA = nguoi({ vaiTro: "quan_ly", quyen: ["baocao.xem", "luong.sua"], chiNhanhId: A });
const tp1 = nguoi({ vaiTro: "nhan_vien", truongPhongIds: [P1], chiNhanhId: A });
const nv = nguoi({ vaiTro: "nhan_vien", chiNhanhId: A });
const chiXem = nguoi({ vaiTro: "chi_xem", quyen: ["baocao.xem"], chiNhanhId: A, nhomHh: "gd_chi_nhanh" });
const daiTu = nguoi({ vaiTro: "nha_dau_tu", quyen: ["baocao.xem", "baocao.tien"] });

describe("ma trận quyền theo cấp", () => {
  it("Chủ và Kỹ thuật: giao công ty + chi nhánh + phòng + người, xem tất cả", () => {
    for (const u of [chu, kyThuat]) {
      for (const cap of ["cong_ty", "chi_nhanh", "phong", "nhan_vien"] as const) { expect(duocXemNut(u, cap, { cnId: B, pbId: P2 })).toBe(true); expect(duocSuaNut(u, cap, { cnId: B, pbId: P2 })).toBe(true); }
    }
  });
  it("Kế toán: xem mọi chi nhánh (kể cả luong.sua), KHÔNG sửa cấp nào", () => {
    for (const cap of ["cong_ty", "chi_nhanh", "phong", "nhan_vien"] as const) { expect(duocXemNut(keToan, cap, { cnId: B, pbId: P2 })).toBe(true); expect(duocSuaNut(keToan, cap, { cnId: B, pbId: P2 })).toBe(false); }
  });
  it("Giám đốc chi nhánh: giao phòng + người trong chi nhánh mình, không giao chi nhánh/công ty, không xem công ty, không đụng chi nhánh khác", () => {
    expect(duocSuaNut(gdA, "phong", { cnId: A, pbId: P1 })).toBe(true); expect(duocSuaNut(gdA, "nhan_vien", { cnId: A, pbId: P2 })).toBe(true);
    expect(duocSuaNut(gdA, "chi_nhanh", { cnId: A })).toBe(false); expect(duocSuaNut(gdA, "cong_ty")).toBe(false);
    expect(duocXemNut(gdA, "cong_ty")).toBe(false); expect(duocXemNut(gdA, "chi_nhanh", { cnId: A })).toBe(true);
    expect(duocXemNut(gdA, "chi_nhanh", { cnId: B })).toBe(false); expect(duocSuaNut(gdA, "nhan_vien", { cnId: B, pbId: P1 })).toBe(false); expect(duocSuaNut(gdA, "phong", { cnId: B, pbId: P1 })).toBe(false);
  });
  it("Trưởng phòng: giao người trong phòng mình, không phòng khác, không giao phòng", () => {
    expect(duocSuaNut(tp1, "nhan_vien", { cnId: A, pbId: P1 })).toBe(true); expect(duocSuaNut(tp1, "nhan_vien", { cnId: A, pbId: P2 })).toBe(false);
    expect(duocSuaNut(tp1, "phong", { cnId: A, pbId: P1 })).toBe(false); expect(duocSuaNut(tp1, "chi_nhanh", { cnId: A })).toBe(false);
    expect(duocXemNut(tp1, "phong", { cnId: A, pbId: P1 })).toBe(true); expect(duocXemNut(tp1, "phong", { cnId: A, pbId: P2 })).toBe(false);
    expect(duocXemNut(tp1, "chi_nhanh", { cnId: A })).toBe(false); expect(duocXemNut(tp1, "nhan_vien", { cnId: A, pbId: P2 })).toBe(false);
  });
  it("Trưởng phòng chỉ có hiệu lực ở chi nhánh đang làm việc của mình", () => {
    expect(duocSuaNut(tp1, "nhan_vien", { cnId: B, pbId: P1 })).toBe(false); expect(duocXemNut(tp1, "phong", { cnId: B, pbId: P1 })).toBe(false);
  });
  it("Quản lý thường (không phải giám đốc, có baocao.xem + luong.sua): xem chi nhánh mình, KHÔNG sửa cấp nào", () => {
    expect(duocXemNut(quanLyA, "nhan_vien", { cnId: A, pbId: P2 })).toBe(true); expect(duocXemNut(quanLyA, "chi_nhanh", { cnId: B })).toBe(false);
    for (const cap of ["cong_ty", "chi_nhanh", "phong", "nhan_vien"] as const) expect(duocSuaNut(quanLyA, cap, { cnId: A, pbId: P1 })).toBe(false);
  });
  it("Nhân viên thường, Chỉ xem, Nhà đầu tư: không sửa, nhân viên thường không xem cây", () => {
    for (const u of [nv, chiXem, daiTu]) for (const cap of ["cong_ty", "chi_nhanh", "phong", "nhan_vien"] as const) expect(duocSuaNut(u, cap, { cnId: A, pbId: P1 })).toBe(false);
    expect(duocVaoTrangGiao(nv)).toBe(false); expect(duocVaoTrangGiao(daiTu)).toBe(false); expect(duocVaoTrangGiao(tp1)).toBe(true); expect(duocVaoTrangGiao(keToan)).toBe(true); expect(duocVaoTrangGiao(gdA)).toBe(true);
    expect(duocXemNut(nv, "nhan_vien", { cnId: A, pbId: P1 })).toBe(false); expect(duocXemNut(daiTu, "chi_nhanh", { cnId: A })).toBe(false);
  });
  it("trách nhiệm giao: Chủ lo công ty+chi nhánh, giám đốc lo phòng+người, trưởng phòng lo người phòng mình", () => {
    expect(chiuTrachNhiemGiao(chu, "chi_nhanh", { cnId: A })).toBe(true); expect(chiuTrachNhiemGiao(chu, "nhan_vien", { cnId: A, pbId: P1 })).toBe(false);
    expect(chiuTrachNhiemGiao(gdA, "phong", { cnId: A, pbId: P1 })).toBe(true); expect(chiuTrachNhiemGiao(gdA, "chi_nhanh", { cnId: A })).toBe(false);
    expect(chiuTrachNhiemGiao(tp1, "nhan_vien", { cnId: A, pbId: P1 })).toBe(true); expect(chiuTrachNhiemGiao(tp1, "nhan_vien", { cnId: A, pbId: P2 })).toBe(false);
  });
});

const thuNgan = nguoi({ vaiTro: "thu_ngan", quyen: ["baocao.xem", "baocao.tien"], chiNhanhId: A });
const marketing = nguoi({ vaiTro: "marketing", quyen: ["baocao.xem"], chiNhanhId: A });
const nhanSu = nguoi({ vaiTro: "nhan_su", quyen: ["baocao.xem", "luong.sua"], chiNhanhId: A });
const tuVanCoBaoCao = nguoi({ vaiTro: "tu_van", quyen: ["baocao.xem"], chiNhanhId: A, nhanVienId: "n1" });
const chiXemThuong = nguoi({ vaiTro: "chi_xem", quyen: ["baocao.xem"], chiNhanhId: A });

describe("ai được xem TỪNG NGƯỜI (29/11/2026)", () => {
  it("baocao.xem đơn lẻ (thu ngân, marketing, nhân sự, tư vấn được cấp riêng) chỉ thấy phần của mình, không vào cây giao", () => {
    for (const u of [thuNgan, marketing, nhanSu, tuVanCoBaoCao]) {
      expect(kieuXemNguoi(u, A)).toBe("minh");
      expect(duocXemNguoi(u, { nvId: "nguoi-khac", pbId: P1, cnId: A })).toBe(false);
      expect(duocXemNguoi(u, { nvId: u.nhanVienId, pbId: P1, cnId: A })).toBe(true);
      expect(duocVaoTrangGiao(u)).toBe(false);
      for (const cap of ["chi_nhanh", "phong", "nhan_vien"] as const) expect(duocXemNut(u, cap, { cnId: A, pbId: P1 })).toBe(false);
      expect(dungCay(raw(), u).goc).toEqual([]);
    }
  });
  it("Chủ/Kỹ thuật/Kế toán: mọi chi nhánh; Giám đốc, Quản lý, Chỉ xem: chi nhánh mình; trưởng phòng: phòng mình", () => {
    for (const u of [chu, kyThuat, keToan]) { expect(kieuXemNguoi(u, B)).toBe("tat_ca"); expect(duocXemNguoi(u, { nvId: "z", pbId: P2, cnId: B })).toBe(true); }
    for (const u of [gdA, quanLyA, chiXemThuong]) {
      expect(kieuXemNguoi(u, A)).toBe("tat_ca"); expect(duocXemNguoi(u, { nvId: "z", pbId: P2, cnId: A })).toBe(true);
      expect(kieuXemNguoi(u, B)).toBe("minh"); expect(duocXemNguoi(u, { nvId: "z", pbId: P2, cnId: B })).toBe(false);
    }
    expect(kieuXemNguoi(tp1, A)).toBe("phong");
    expect(duocXemNguoi(tp1, { nvId: "z", pbId: P1, cnId: A })).toBe(true); expect(duocXemNguoi(tp1, { nvId: "z", pbId: P2, cnId: A })).toBe(false);
    expect(kieuXemNguoi(tp1, B)).toBe("minh");
  });
  it("Nhà đầu tư không xem người nào", () => {
    expect(kieuXemNguoi(daiTu, A)).toBe("minh"); expect(duocXemNguoi(daiTu, { nvId: "z", pbId: P1, cnId: A })).toBe(false);
  });
  it("xoá khách mục tiêu: người ghi, Chủ/Kỹ thuật, Giám đốc/Quản lý chi nhánh đó, trưởng phòng của người ghi; nhân sự/kế toán (luong.sua) KHÔNG", () => {
    const x = { nvId: "ai-do", pbId: P1, cnId: A };
    expect(duocXoaKhachMucTieu(nv, { ...x, nvId: nv.nhanVienId })).toBe(true);
    for (const u of [chu, kyThuat, gdA, quanLyA, tp1]) expect(duocXoaKhachMucTieu(u, x)).toBe(true);
    expect(duocXoaKhachMucTieu(tp1, { ...x, pbId: P2 })).toBe(false);
    expect(duocXoaKhachMucTieu(gdA, { ...x, cnId: B })).toBe(false);
    for (const u of [keToan, nhanSu, thuNgan, marketing, chiXemThuong, daiTu]) expect(duocXoaKhachMucTieu(u, x)).toBe(false);
  });
  it("mục tiêu chung chi nhánh/công ty chỉ Chủ + Kỹ thuật (không Giám đốc, Quản lý, Kế toán)", () => {
    for (const u of [chu, kyThuat]) { expect(duocSuaNut(u, "chi_nhanh", { cnId: A })).toBe(true); expect(duocSuaNut(u, "cong_ty")).toBe(true); }
    for (const u of [gdA, quanLyA, keToan, tp1, nhanSu, thuNgan]) { expect(duocSuaNut(u, "chi_nhanh", { cnId: A })).toBe(false); expect(duocSuaNut(u, "cong_ty")).toBe(false); }
  });
});

describe("phạm vi kinh doanh", () => {
  it("chỉ 3 phòng: Kinh doanh, Tư vấn, Chuyên môn - Trị liệu (không phân biệt hoa thường / gạch nối)", () => {
    expect([...PHONG_KINH_DOANH]).toEqual(["Kinh doanh", "Tư vấn", "Chuyên môn - Trị liệu"]);
    for (const t of ["Kinh doanh", "Tư vấn", "Chuyên môn - Trị liệu", "chuyên môn – trị liệu", " Chuyên môn  -  Trị liệu "]) expect(trongPhamViKinhDoanh(t)).toBe(true);
    for (const t of ["Ban Giám đốc", "Hành chính - Nhân sự", "Tài chính - Kế toán - Cung ứng", "Tiếp thị", "Dịch vụ khách hàng", "Công nghệ thông tin", "Trị liệu"]) expect(trongPhamViKinhDoanh(t, true)).toBe(false);
  });
  it("người chưa có phòng chỉ tính khi có chỉ tiêu hoặc doanh số", () => {
    expect(trongPhamViKinhDoanh(null)).toBe(false); expect(trongPhamViKinhDoanh(null, true)).toBe(true);
    expect(trongPhamViKinhDoanh("Chưa xếp phòng")).toBe(false); expect(trongPhamViKinhDoanh("Chưa xếp phòng", true)).toBe(true);
  });
  const P3 = "pb-3", P4 = "pb-4";
  const rawNgoai = () => raw({
    phong: [{ id: P1, ten: "Tư vấn", truongId: "tp" }, { id: P2, ten: "Chuyên môn - Trị liệu", truongId: null }, { id: P3, ten: "Tiếp thị", truongId: null }, { id: P4, ten: "Ban Giám đốc", truongId: null }],
    nv: [...raw().nv, { id: "t1", ten: "Tiếp", pbId: P3, cnId: A, nhomHh: null, vai: "marketing" }, { id: "g1", ten: "Giám", pbId: P4, cnId: A, nhomHh: null, vai: "quan_ly" }, { id: "x1", ten: "Chưa phòng không số", pbId: null, cnId: A, nhomHh: null, vai: "ktv" }, { id: "x2", ten: "Bác sĩ chưa phòng", pbId: null, cnId: A, nhomHh: "bac_si", vai: "bac_si" }],
    thucNv: { [`${A}|n1`]: 500, [`${A}|n2`]: 700, [`${A}|n3`]: 100, [`${A}|x2`]: 900 }, tienLe: [`${A}|n1`, `${A}|n2`, `${A}|n3`, `${B}|m1`, `${A}|t1`, `${A}|g1`],
  });
  it("cây không có phòng ngoài phạm vi; không đếm 'chưa giao'; người chưa phòng chỉ hiện khi có số", () => {
    const { goc } = dungCay(rawNgoai(), chu);
    const phang = lamPhang(goc);
    const ten = phang.map((n) => n.ten);
    for (const t of ["Tiếp thị", "Ban Giám đốc", "Tiếp", "Giám"]) expect(ten).not.toContain(t);
    expect(ten).toContain("Bác sĩ chưa phòng"); expect(ten).not.toContain("Chưa phòng không số");
    // 2 nút chưa giao của Chủ như cũ (công ty + chi nhánh B), phòng ngoài phạm vi và người của họ không làm tăng
    expect(dungCay(rawNgoai(), chu).chuaGiaoCuaToi).toBe(dungCay(raw({ mtCongTy: 10_000 }), chu).chuaGiaoCuaToi);
    const r2 = rawNgoai(); r2.mtCongTy = null; r2.mtCn = { [A]: 6_000 }; r2.mtPhong = {}; r2.mtNv = {};
    expect(dungCay(r2, gdA).chuaGiaoCuaToi).toBe(dungCay({ ...raw(), mtCongTy: null, mtCn: { [A]: 6_000 }, mtPhong: {}, mtNv: {} }, gdA).chuaGiaoCuaToi);
  });
  it("phòng ngoài phạm vi có chỉ tiêu phòng cũ cũng không hiện, và không có % phòng cho dải", () => {
    const r = rawNgoai(); r.mtPhong = { ...r.mtPhong, [`${A}|${P3}`]: 123 };
    expect(lamPhang(dungCay(r, chu).goc).some((n) => n.pbId === P3)).toBe(false);
    expect(tomTatPhong(r, A, P3)).toBeNull();
  });
});

const raw = (o: Partial<RawGiao> = {}): RawGiao => ({
  nam: 2026, thang: 11, hom: "2026-11-29", frac: 0.5,
  chiNhanh: [{ id: A, ten: "AMIA A", hoatDong: true }, { id: B, ten: "AMIA B", hoatDong: true }],
  phong: [{ id: P1, ten: "Tư vấn", truongId: "tp" }, { id: P2, ten: "Chuyên môn - Trị liệu", truongId: null }],
  nv: [{ id: "n1", ten: "An", pbId: P1, cnId: A, nhomHh: null, vai: "tu_van" }, { id: "n2", ten: "Bình", pbId: P1, cnId: A, nhomHh: null, vai: "tu_van" }, { id: "n3", ten: "Chi", pbId: P2, cnId: A, nhomHh: null, vai: "ktv" }, { id: "n4", ten: "Dũng", pbId: null, cnId: A, nhomHh: null, vai: "nhan_vien" }, { id: "m1", ten: "Em", pbId: P1, cnId: B, nhomHh: null, vai: "tu_van" }],
  mtCongTy: 10_000, mtPhong: { [`${A}|${P1}`]: 3_000 }, mtCn: { [A]: 6_000, [B]: 4_000 },
  mtNv: { [`${A}|n1`]: 1_000, [`${A}|n2`]: 1_500 }, thucCn: { [A]: 2_000, [B]: 1_000 }, thucNv: { [`${A}|n1`]: 500, [`${A}|n2`]: 700, [`${A}|n3`]: 100, [`${A}|n4`]: 50 },
  tienLe: [`${A}|n1`, `${A}|n2`, `${A}|n3`, `${B}|m1`], cho: [], ...o,
});

describe("cây Công ty → Chi nhánh → Phòng → Người", () => {
  it("Chủ thấy đủ 4 cấp; tổng con, chênh lệch và trạng thái đúng", () => {
    const { goc } = dungCay(raw(), chu);
    expect(goc).toHaveLength(1);
    const ct = goc[0];
    expect(ct.cap).toBe("cong_ty"); expect(ct.chiTieu).toBe(10_000); expect(ct.tongCon).toBe(10_000); expect(ct.trangThai).toBe("du"); expect(ct.thuc).toBe(3_000);
    const a = ct.con.find((c) => c.cnId === A)!;
    expect(a.chiTieu).toBe(6_000);
    const pTv = a.con.find((p) => p.pbId === P1)!, pTl = a.con.find((p) => p.pbId === P2)!, pKhong = a.con.find((p) => p.pbId == null)!;
    expect(pTv.chiTieu).toBe(3_000); expect(pTv.tongCon).toBe(2_500); expect(pTv.chenhCon).toBe(500); expect(pTv.trangThai).toBe("thieu"); expect(nhanTrangThai(pTv)).toBe("Còn thiếu 500đ");
    expect(pTl.chiTieu).toBeNull(); expect(pTl.trangThai).toBe("chua"); expect(pTl.hieuLuc).toBeNull();
    expect(pKhong.ten).toBe("Chưa xếp phòng"); expect(pKhong.sua).toBe(false);
  });
  it("tổng con của chi nhánh là chỉ tiêu hiệu lực của phòng (đã giao hoặc tổng người)", () => {
    const { goc } = dungCay(raw(), chu);
    const a = goc[0].con.find((c) => c.cnId === A)!;
    expect(a.tongCon).toBe(3_000);
    expect(a.chenhCon).toBe(3_000); expect(a.trangThai).toBe("thieu");
    expect(nhanTrangThai({ trangThai: "vuot", chenhCon: -250 })).toBe("Vượt 250đ");
  });
  it("tổng con vượt cha: trạng thái 'vuot' và chênh âm (vẫn dựng được)", () => {
    const { goc } = dungCay(raw({ mtCn: { [A]: 2_000, [B]: 4_000 } }), chu);
    const a = goc[0].con.find((c) => c.cnId === A)!;
    expect(a.trangThai).toBe("vuot"); expect(a.chenhCon).toBe(-1_000);
  });
  it("chưa giao: chỉ tiêu null, không bịa số, màu 'chua'", () => {
    const { goc } = dungCay(raw({ mtCongTy: null, mtCn: {}, mtPhong: {}, mtNv: {} }), chu);
    expect(goc[0].chiTieu).toBeNull(); expect(goc[0].hieuLuc).toBeNull(); expect(goc[0].mau).toBe("chua"); expect(goc[0].trangThai).toBe("chua");
  });
  it("đếm nút chưa giao theo trách nhiệm: Chủ = công ty + chi nhánh; giám đốc = phòng + người đã có tiền lệ", () => {
    const r = raw({ mtCongTy: null, mtCn: { [A]: 6_000 }, mtPhong: {}, mtNv: { [`${A}|n1`]: 1_000 } });
    expect(dungCay(r, chu).chuaGiaoCuaToi).toBe(2);   // công ty + chi nhánh B
    // giám đốc A: phòng Tư vấn, Trị liệu (có người), người n2, n3 có tiền lệ nhưng chưa giao = 2 phòng + 2 người
    expect(dungCay(r, gdA).chuaGiaoCuaToi).toBe(4);
    expect(dungCay(r, tp1).chuaGiaoCuaToi).toBe(1);   // chỉ n2 trong phòng Tư vấn
    expect(dungCay(r, keToan).chuaGiaoCuaToi).toBe(0); expect(dungCay(r, nv).chuaGiaoCuaToi).toBe(0);
  });
  it("cắt theo quyền xem: giám đốc A chỉ thấy chi nhánh A (không công ty, không chi nhánh B)", () => {
    const { goc } = dungCay(raw(), gdA);
    expect(goc.map((n) => n.cap)).toEqual(["chi_nhanh"]); expect(goc[0].cnId).toBe(A);
    expect(lamPhang(goc).some((n) => n.cnId === B)).toBe(false);
    expect(JSON.stringify(goc)).not.toContain("Em");   // nhân viên chi nhánh B không lộ
  });
  it("trưởng phòng chỉ thấy phòng mình và người trong phòng (không thấy chi nhánh, công ty, phòng khác)", () => {
    const { goc } = dungCay(raw(), tp1);
    const phang = lamPhang(goc);
    expect(goc.map((n) => n.cap)).toEqual(["phong"]); expect(goc[0].pbId).toBe(P1);
    expect(phang.map((n) => n.cap).sort()).toEqual(["nhan_vien", "nhan_vien", "phong"]);
    expect(phang.filter((n) => n.cap === "nhan_vien").every((n) => n.sua)).toBe(true);
    expect(goc[0].sua).toBe(false);
  });
  it("kế toán thấy toàn bộ nhưng không nút nào sửa được; nhân viên thường thấy cây rỗng", () => {
    const k = dungCay(raw(), keToan);
    expect(lamPhang(k.goc).length).toBeGreaterThan(8); expect(lamPhang(k.goc).some((n) => n.sua)).toBe(false);
    expect(dungCay(raw(), nv).goc).toEqual([]); expect(dungCay(raw(), daiTu).goc).toEqual([]);
  });
  it("Chủ sửa được công ty/chi nhánh/phòng/người; giám đốc chỉ phòng + người", () => {
    const c = lamPhang(dungCay(raw(), chu).goc), g = lamPhang(dungCay(raw(), gdA).goc);
    expect(c.filter((n) => n.cap !== "phong" || n.pbId).every((n) => n.sua)).toBe(true);
    expect(g.filter((n) => n.sua).map((n) => n.cap).every((cap) => cap === "phong" || cap === "nhan_vien")).toBe(true);
    expect(g.find((n) => n.cap === "chi_nhanh")!.sua).toBe(false);
  });
  it("tiến độ thời gian của tháng", () => {
    expect(tienDoThang(2026, 10, "2026-11-29", 0)).toBe(1); expect(tienDoThang(2026, 12, "2026-11-29", 0)).toBe(0); expect(tienDoThang(2026, 11, "2026-11-29", 0.5)).toBeCloseTo(28.5 / 30);
  });
  it("% phòng của một người: chỉ phần trăm, không bịa khi chưa đặt", () => {
    const p = tomTatPhong(raw(), A, P1)!;
    expect(p.ten).toBe("Tư vấn"); expect(p.pct).toBeCloseTo(1_200 / 3_000);
    expect(JSON.stringify(p)).not.toContain("3000");
    expect(tomTatPhong(raw(), A, P2)).toEqual({ ten: "Chuyên môn - Trị liệu", pct: null, mau: "chua" });
    expect(tomTatPhong(raw({ mtPhong: {} }), A, P1)!.pct).toBeCloseTo(1_200 / 2_500);
    expect(tomTatPhong(raw(), A, "khong-co")).toBeNull();
  });
});

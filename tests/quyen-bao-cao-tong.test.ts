import { describe, expect, it, vi } from "vitest";
import { AN_TONG, NHOM_QUYEN, QUYEN_THEO_VAI_TRO, VAI_TRO, VAI_XEM_TONG, chiDoanhSoCuaMinh, coDoanhSoTong, coQuyen, quyenHieuLuc, type Quyen, type VaiTro } from "@/lib/quyen";
import { locMenu, chucNangCon } from "@/lib/nav";
import { MUC_BAO_CAO, NHOM_BAO_CAO, dsBaoCaoDuocXem, duocXemBaoCao } from "@/lib/bao-cao-muc";

type Nd = { nhanVienId: string; chiNhanhId: string | null; vaiTro: VaiTro; quyen: Quyen[] };
let nguoiDung: Nd;
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ kiemQuyen: async (q: Quyen) => (nguoiDung.quyen.includes(q) ? nguoiDung : null) }));
const nd = (vaiTro: VaiTro, rieng: string[] | null = null): Nd => ({ nhanVienId: "nv-1", chiNhanhId: null, vaiTro, quyen: quyenHieuLuc(vaiTro, rieng) });
const tenCoTong = (n: Nd) => dsBaoCaoDuocXem(n).map((m) => m.ma);

describe("baocao.tong: số tổng, giá vốn, kho (12/12/2026)", () => {
  it("chỉ vai thuộc VAI_XEM_TONG (đang có Xem báo cáo / Xem số tiền) có sẵn số tổng, vai khác không", () => {
    for (const v of VAI_TRO) {
      const q = QUYEN_THEO_VAI_TRO[v];
      expect([v, q.includes("baocao.tong")]).toEqual([v, VAI_XEM_TONG.includes(v) && (q.includes("baocao.xem") || q.includes("baocao.tien"))]);
      expect(quyenHieuLuc(v, null)).toEqual(q);
    }
    expect(QUYEN_THEO_VAI_TRO.tu_van).not.toContain("baocao.tong");
  });
  it("danh sách riêng đặt từ trước: có xem / tiền thì vẫn có số tổng (không ai mất quyền khi cập nhật)", () => {
    expect(quyenHieuLuc("quan_ly", ["baocao.xem", "baocao.tien", "khach.xem"])).toContain("baocao.tong");
    expect(quyenHieuLuc("chi_xem", ["baocao.xem"])).toContain("baocao.tong");
    expect(quyenHieuLuc("tu_van", ["khach.xem"])).not.toContain("baocao.tong");
  });
  it("cờ an_tong (màn Phân quyền ghi khi không tích) tước số tổng, kể cả khi lỡ có tong", () => {
    expect(quyenHieuLuc("tu_van", ["baocao.xem", "baocao.tien", AN_TONG])).toEqual(expect.arrayContaining(["baocao.xem", "baocao.tien"]));
    expect(quyenHieuLuc("tu_van", ["baocao.xem", "baocao.tien", AN_TONG])).not.toContain("baocao.tong");
    expect(quyenHieuLuc("tu_van", ["baocao.xem", "baocao.tien", "baocao.tong", AN_TONG])).not.toContain("baocao.tong");
    expect(quyenHieuLuc("tu_van", ["baocao.xem", "baocao.tien", "baocao.tong"])).toContain("baocao.tong");
  });
  it("Chủ và Kỹ thuật luôn đủ", () => {
    for (const v of ["chu", "ky_thuat"] as const) expect(coQuyen(nd(v, [AN_TONG]), "baocao.tong")).toBe(true);
  });
  it("Tư vấn có xem + tiền nhưng không có số tổng: chỉ doanh số của mình; có số tổng thì như người khác", () => {
    const tv = nd("tu_van", ["baocao.xem", "baocao.tien", AN_TONG]);
    expect(chiDoanhSoCuaMinh(tv)).toBe(true);
    expect(chiDoanhSoCuaMinh(nd("tu_van", ["baocao.xem", "baocao.tien", "baocao.tong"]))).toBe(false);
    expect(chiDoanhSoCuaMinh(nd("tu_van", ["baocao.xem"]))).toBe(true);
    for (const v of VAI_XEM_TONG) expect(chiDoanhSoCuaMinh(nd(v))).toBe(false);
  });
  it("danh mục báo cáo: người có xem + tiền nhưng không có số tổng không thấy doanh số tổng, giá vốn, kho", () => {
    const co = tenCoTong(nd("tu_van", ["baocao.xem", "baocao.tien", AN_TONG]));
    for (const ma of ["doanh-thu", "hoa-don-ngay", "chi-nhanh", "khach-hang", "thu-ngan", "nhan-vien", "hh-thuc-thu", "dich-vu", "chi-phi-dv"]) expect(co).not.toContain(ma);
    for (const m of MUC_BAO_CAO.filter((x) => x.nhom === "kho")) expect(co).not.toContain(m.ma);
    for (const ma of ["no", "chi-tiet-ca", "dat-lich", "dung-dich-vu", "the", "danh-gia", "lich-su-the"]) expect(co).toContain(ma);
    expect(co.length).toBeGreaterThan(8);
  });
  it("người có đủ quyền thấy đủ 26 báo cáo như trước; không có Xem báo cáo thì không thấy gì", () => {
    expect(tenCoTong(nd("chu"))).toHaveLength(MUC_BAO_CAO.length);
    // Rà soát 24/12/2026: báo cáo toàn giá vốn / giá nhập (gia_von) chỉ người có "gia_von.xem"; Kế toán chưa có (chờ Sếp chốt) nên thiếu đúng các tab đó.
    expect(tenCoTong(nd("ke_toan")).sort()).toEqual(MUC_BAO_CAO.filter((m) => !m.gia_von).map((m) => m.ma).sort());
    expect(tenCoTong(nd("nhan_vien"))).toEqual([]);
    expect(MUC_BAO_CAO.every((m) => NHOM_BAO_CAO.some((n) => n.ma === m.nhom))).toBe(true);
    expect(new Set(MUC_BAO_CAO.map((m) => m.ma)).size).toBe(MUC_BAO_CAO.length);
  });
  it("người chỉ có Xem báo cáo (không tiền) vẫn thấy các tab không số tiền như trước", () => {
    const mk = nd("quan_ly", ["baocao.xem"]); // xem, không tiền (quan_ly có số tổng nhưng không có "Xem số tiền")
    expect(mk.quyen).toContain("baocao.tong");
    expect(tenCoTong(mk).sort()).toEqual(MUC_BAO_CAO.filter((m) => m.khongTien).map((m) => m.ma).sort());
    expect(duocXemBaoCao(mk, MUC_BAO_CAO.find((m) => m.ma === "no")!)).toBe(false);
  });
  it("xuất Excel chặn ở máy chủ tab số tổng khi thiếu baocao.tong", async () => {
    const { GET } = await import("@/app/api/xuat/bao-cao/route");
    nguoiDung = nd("tu_van", ["baocao.xem", "baocao.tien", AN_TONG]);
    for (const tab of ["doanh-thu", "chi-phi-dv", "nhap-kho", "ton-lo", "dich-vu"]) {
      const r = await GET(new Request(`http://x/api/xuat/bao-cao?tab=${tab}`));
      expect([tab, r.status]).toEqual([tab, 403]);
    }
  });
  it("xuất Excel các màn ngoài trang Báo cáo + hoa hồng chặn số tổng ở máy chủ", async () => {
    nguoiDung = nd("tu_van", ["baocao.xem", "baocao.tien", "luong.xem", AN_TONG]);
    const { GET: khac } = await import("@/app/api/xuat/bao-cao-khac/route");
    for (const loai of ["doi-soat", "cong-no-phan-bo", "hoa-hong", "ti-le-hoa-hong", "cong-no-khach"]) expect([loai, (await khac(new Request(`http://x/api/xuat/bao-cao-khac?loai=${loai}`))).status]).toEqual([loai, 403]);
    const { GET: hh } = await import("@/app/api/xuat/hoa-hong-chi-tiet/route");
    expect((await hh(new Request("http://x/api/xuat/hoa-hong-chi-tiet"))).status).toBe(403);
    const { GET: kt } = await import("@/app/api/xuat/ke-toan-thang/route");
    expect((await kt(new Request("http://x/api/xuat/ke-toan-thang"))).status).toBe(403);
    const { GET: dt } = await import("@/app/api/xuat/doanh-thu/route");
    expect((await dt(new Request("http://x/api/xuat/doanh-thu"))).status).toBe(403);
  });
  it("quyền phái sinh: chỉ có khi có cả tiền + tổng; không cấp riêng được", () => {
    expect(quyenHieuLuc("quan_ly", ["baocao.xem", "baocao.tien"])).toEqual(expect.arrayContaining(["baocao.tien_tong", "baocao.xem_tong"]));
    const han = quyenHieuLuc("tu_van", ["baocao.xem", "baocao.tien", AN_TONG]);
    expect(han).not.toContain("baocao.tien_tong");
    expect(han).not.toContain("baocao.xem_tong");
    expect(quyenHieuLuc("tu_van", ["baocao.xem", "baocao.tien_tong", "baocao.xem_tong"])).not.toContain("baocao.tien_tong");
    expect(quyenHieuLuc("ke_toan", null)).toContain("baocao.tien_tong");
  });
  it("menu: Tài chính - Kế toán chỉ hiện với baocao.tien nếu có cả số tổng; thẻ con theo đó", () => {
    const ten = (n: Nd) => locMenu(n).map((m) => m.ten);
    expect(ten(nd("quan_ly", ["baocao.xem", "baocao.tien", "danhmuc.xem", AN_TONG]))).not.toContain("Tài chính - Kế toán");
    expect(ten(nd("quan_ly", ["baocao.xem", "baocao.tien", "danhmuc.xem"]))).toContain("Tài chính - Kế toán");
    expect(ten(nd("ke_toan"))).toContain("Tài chính - Kế toán");
    const the = (n: Nd) => chucNangCon(n, "/tai-chinh").flatMap((g) => g.the.map((t) => t.duongDan));
    expect(the(nd("quan_ly", ["quy.xem", "baocao.xem", "baocao.tien", AN_TONG]))).not.toContain("/tai-chinh/doi-soat");
    expect(the(nd("quan_ly", ["quy.xem", "baocao.xem", "baocao.tien"]))).toContain("/tai-chinh/doi-soat");
  });
});

describe("baocao.ds_tong: Tư vấn xem DOANH SỐ TỔNG, không mở số tổng đầy đủ (chủ phòng khám 18/12/2026)", () => {
  const tv = () => nd("tu_van");
  const ma = (n: Nd) => dsBaoCaoDuocXem(n).map((m) => m.ma).sort();
  it("mặc định Tư vấn có Xem báo cáo + doanh số tổng, KHÔNG có số tiền / số tổng / phái sinh tiền_tổng", () => {
    const q = QUYEN_THEO_VAI_TRO.tu_van;
    expect(q).toEqual(expect.arrayContaining(["baocao.xem", "baocao.ds_tong", "baocao.xem_ds_tong"]));
    for (const x of ["baocao.tien", "baocao.tong", "baocao.xem_tong", "baocao.tien_tong"] as const) expect(q).not.toContain(x);
    expect(coDoanhSoTong(tv())).toBe(true);
    expect(chiDoanhSoCuaMinh(tv())).toBe(true);   // hoa hồng / doanh số theo người vẫn chỉ của mình
  });
  it("danh sách báo cáo Tư vấn thấy đúng: doanh số theo ngày, theo chi nhánh + 4 tab không số tiền", () => {
    expect(ma(tv())).toEqual(["chi-nhanh", "dat-lich", "doanh-thu"]);
  });
  it("các tab nhạy cảm vẫn đóng với Tư vấn", () => {
    const co = new Set(ma(tv()));
    for (const k of ["hoa-don-ngay", "khach-hang", "thu-ngan", "nhan-vien", "chi-tiet-ca", "hh-thuc-thu", "hh-gioi-thieu", "chi-phi-dv", "no", "the", "lich-su-the", "dung-dich-vu", "dung-the-ma", "voucher", "dich-vu"]) expect([k, co.has(k)]).toEqual([k, false]);
    for (const m of MUC_BAO_CAO.filter((x) => x.nhom === "kho")) expect([m.ma, co.has(m.ma)]).toEqual([m.ma, false]);
  });
  it("không có ds_tong thì Tư vấn có Xem báo cáo cũng không thấy doanh số tổng; ds_tong không tự mở tab ngoài doanh số", () => {
    const a = nd("tu_van", ["baocao.xem"]);
    expect(ma(a)).not.toContain("doanh-thu");
    expect(ma(a)).not.toContain("chi-nhanh");
    const b = nd("nhan_vien", ["baocao.xem", "baocao.ds_tong"]);   // người khác tích tay
    expect(ma(b)).toContain("doanh-thu");
    expect(ma(b)).not.toContain("hoa-don-ngay");
    expect(ma(nd("tu_van", ["baocao.ds_tong"]))).toEqual([]);   // thiếu Xem báo cáo thì không vào được trang
  });
  it("danh sách riêng cũ của Tư vấn không tự có quyền mới", () => {
    const q = quyenHieuLuc("tu_van", ["khach.xem", "ban.xem"]);
    expect(q).not.toContain("baocao.xem");
    expect(q).not.toContain("baocao.ds_tong");
  });
  it("màn Phân quyền có ô doanh số tổng để tích tay", () => {
    expect(NHOM_QUYEN.flatMap((g) => g.muc.map((m) => m.ma))).toContain("baocao.ds_tong");
  });
  it("xuất Excel: tab doanh số tổng KHÔNG bị chặn quyền; tab khác vẫn 403", async () => {
    const { GET } = await import("@/app/api/xuat/bao-cao/route");
    nguoiDung = tv();
    for (const tab of ["hoa-don-ngay", "khach-hang", "thu-ngan", "nhan-vien", "hh-thuc-thu", "chi-phi-dv", "nhap-xuat-kho", "nhap-kho", "xuat-kho", "ban-san-pham", "ton-lo", "dich-vu", "no", "the", "lich-su-the"]) {
      const r = await GET(new Request(`http://x/api/xuat/bao-cao?tab=${tab}`));
      expect([tab, r.status]).toEqual([tab, 403]);
    }
  });
  it("xuất Excel / trang số tổng đầy đủ vẫn 403 với Tư vấn mặc định", async () => {
    nguoiDung = tv();
    const { GET: khac } = await import("@/app/api/xuat/bao-cao-khac/route");
    for (const loai of ["doi-soat", "hoa-hong", "ti-le-hoa-hong", "cong-no-khach"]) expect([loai, (await khac(new Request(`http://x/api/xuat/bao-cao-khac?loai=${loai}`))).status]).toEqual([loai, 403]);
    for (const dd of ["doanh-thu", "kpi-muc-tieu", "hoa-hong-chi-tiet", "ke-toan-thang"]) {
      const { GET } = await import(`@/app/api/xuat/${dd}/route`);
      expect([dd, (await GET(new Request(`http://x/api/xuat/${dd}`))).status]).toEqual([dd, 403]);
    }
  });
  it("thẻ KPI chi nhánh ở menu: Tư vấn thấy, người chỉ có Xem báo cáo thì không", () => {
    const the = (n: Nd) => chucNangCon(n, "/ban-hang").flatMap((g) => g.the.map((t) => t.duongDan));
    expect(the(nd("tu_van", ["ban.xem", "baocao.xem", "baocao.ds_tong"]))).toContain("/bao-cao/kpi");
    expect(the(nd("tu_van", ["ban.xem", "baocao.xem"]))).not.toContain("/bao-cao/kpi");
    expect(the(nd("tu_van", ["ban.xem", "baocao.xem", "baocao.ds_tong"]))).not.toContain("/bao-cao?tab=hoa-don-ngay");
  });
});

import { describe, expect, it, vi } from "vitest";
import { AN_TONG, QUYEN_THEO_VAI_TRO, VAI_TRO, chiDoanhSoCuaMinh, coQuyen, quyenHieuLuc, type Quyen, type VaiTro } from "@/lib/quyen";
import { locMenu, chucNangCon } from "@/lib/nav";
import { MUC_BAO_CAO, NHOM_BAO_CAO, dsBaoCaoDuocXem, duocXemBaoCao } from "@/lib/bao-cao-muc";

type Nd = { nhanVienId: string; chiNhanhId: string | null; vaiTro: VaiTro; quyen: Quyen[] };
let nguoiDung: Nd;
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ kiemQuyen: async (q: Quyen) => (nguoiDung.quyen.includes(q) ? nguoiDung : null) }));
const nd = (vaiTro: VaiTro, rieng: string[] | null = null): Nd => ({ nhanVienId: "nv-1", chiNhanhId: null, vaiTro, quyen: quyenHieuLuc(vaiTro, rieng) });
const tenCoTong = (n: Nd) => dsBaoCaoDuocXem(n).map((m) => m.ma);

describe("baocao.tong: số tổng, giá vốn, kho (12/12/2026)", () => {
  it("vai nào đang có Xem báo cáo / Xem số tiền đều có sẵn số tổng, vai khác không", () => {
    for (const v of VAI_TRO) {
      const q = QUYEN_THEO_VAI_TRO[v];
      expect([v, q.includes("baocao.tong")]).toEqual([v, q.includes("baocao.xem") || q.includes("baocao.tien")]);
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
    expect(chiDoanhSoCuaMinh(nd("tu_van", ["baocao.xem"]))).toBe(false);
    for (const v of VAI_TRO.filter((x) => x !== "tu_van")) expect(chiDoanhSoCuaMinh(nd(v))).toBe(false);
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
    expect(tenCoTong(nd("ke_toan"))).toHaveLength(MUC_BAO_CAO.length);
    expect(tenCoTong(nd("tu_van"))).toEqual([]);
    expect(MUC_BAO_CAO.every((m) => NHOM_BAO_CAO.some((n) => n.ma === m.nhom))).toBe(true);
    expect(new Set(MUC_BAO_CAO.map((m) => m.ma)).size).toBe(MUC_BAO_CAO.length);
  });
  it("người chỉ có Xem báo cáo (không tiền) vẫn thấy các tab không số tiền như trước", () => {
    const mk = nd("nhan_su"); // xem, không tiền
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
    expect(ten(nd("tu_van", ["baocao.xem", "baocao.tien", "danhmuc.xem", AN_TONG]))).not.toContain("Tài chính - Kế toán");
    expect(ten(nd("tu_van", ["baocao.xem", "baocao.tien", "danhmuc.xem"]))).toContain("Tài chính - Kế toán");
    expect(ten(nd("ke_toan"))).toContain("Tài chính - Kế toán");
    const the = (n: Nd) => chucNangCon(n, "/tai-chinh").flatMap((g) => g.the.map((t) => t.duongDan));
    expect(the(nd("quan_ly", ["quy.xem", "baocao.xem", "baocao.tien", AN_TONG]))).not.toContain("/tai-chinh/doi-soat");
    expect(the(nd("quan_ly", ["quy.xem", "baocao.xem", "baocao.tien"]))).toContain("/tai-chinh/doi-soat");
  });
});

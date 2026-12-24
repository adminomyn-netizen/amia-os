// Rà soát 24/12/2026, việc 9: lộ doanh số đồng nghiệp, doanh số tổng chi nhánh và SĐT khách.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { QUYEN_DOC, QUYEN_THEO_VAI_TRO, VAI_XEM_TONG, chiHoaDonCuaMinh, coQuyen, quyenHieuLuc, type Quyen, type VaiTro } from "@/lib/quyen";
import { cauChiNhanh, gonMoc } from "@/lib/kpi-dai-tinh";
import { tinhMoc } from "@/lib/kpi-chi-tieu-tinh";
import { cheTienThe, duocXemTienThe, phanTramDat, svgThe, type TheThanhTich } from "@/lib/khen-thuong-tinh";
import { cungChiNhanh, cungChiNhanhHoacChung, khachCuaChiNhanh } from "@/lib/chi-nhanh-chan";
import { cheSdt, cheTenCongKhai, emailTheoQuyen, sdtTheoQuyen } from "@/lib/che-sdt";
import { MUC_BAO_CAO, QUAY_SO_NGAY, duocXemBaoCao, khoangQuay, laNguoiQuay, timMucBaoCao } from "@/lib/bao-cao-muc";

const goc = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
const nd = (vaiTro: VaiTro, o: { rieng?: string[] | null; cn?: string | null; nv?: string } = {}) =>
  ({ vaiTro, quyen: quyenHieuLuc(vaiTro, o.rieng ?? null), chiNhanhId: o.cn === undefined ? "cn-1" : o.cn, nhanVienId: o.nv ?? "nv-1" });

describe("Dải KPI: không gửi 'còn cần X đ' khi ẩn tiền (gonMoc)", () => {
  const m = tinhMoc({ chiTieu: 10_000_000, thuc: 4_000_000, luyKe: 5_000_000, conNgay: 1 });
  it("coTien = false: conThieu null cùng mọi số tiền khác, chỉ còn % và màu", () => {
    const g = gonMoc(m, false);
    expect(g).toMatchObject({ chiTieu: null, thuc: null, chenh: null, conThieu: null });
    expect(g.pct).toBeCloseTo(0.4);
    // Không còn số VNĐ nào để tính ngược doanh số (trước: thuc = conThieu·pct/(1−pct)).
    expect(Object.values(g).filter((v) => typeof v === "number" && Math.abs(v) >= 1000)).toEqual([]);
  });
  it("coTien = true giữ nguyên còn cần", () => expect(gonMoc(m, true).conThieu).toBe(6_000_000));
  it("câu dải chi nhánh không in 'còn cần … tr' cho người không xem tiền", () => {
    const c = cauChiNhanh("AMIA Vinh", gonMoc(m, false), false);
    expect(c).toContain("40%");
    expect(c).not.toMatch(/còn cần|tr\b|\d{1,3}(\.\d{3})+/);
    expect(cauChiNhanh("AMIA Vinh", gonMoc(tinhMoc({ chiTieu: 1e7, thuc: 1.2e7, luyKe: 1e7, conNgay: 0 }), false), false)).toContain("đã đủ");
    expect(cauChiNhanh("AMIA Vinh", gonMoc(m, true), true)).toContain("còn cần");
  });
  it("giao diện dải / thẻ KPI không in conThieu khi null", () => {
    expect(goc("src/components/kpi/KhoiKpiLon.tsx")).toContain("m.conThieu != null ?");
    expect(goc("src/components/kpi/DaiSoLieuHomNay.tsx")).toContain("cn.ngay.conThieu != null");
  });
});

describe("Thẻ vinh danh / /api/khen-thuong/the/[id]: không trả tiền của đồng nghiệp", () => {
  const the: TheThanhTich & { thucCuoi: number } = { id: "t1", nhanVienId: "nv-2", ten: "Hoa", anh: null, thuc: 12_300_000, mucTieu: 10_000_000, thucCuoi: 12_800_000, thuTu: 1, chuoi: 2, datLuc: "2026-12-24T03:00:00Z", chucMung: [], daChuc: false };
  it("đồng nghiệp không có số tổng: quy về %, không còn VNĐ", () => {
    const x = nd("ktv", { nv: "nv-1" });
    expect(duocXemTienThe(x, "nv-2")).toBe(false);
    const c = cheTienThe(the, false);
    expect(c).toMatchObject({ thuc: 123, mucTieu: 100, thucCuoi: 128, anTien: true });
    expect(phanTramDat(c.thuc, c.mucTieu)).toBe(phanTramDat(the.thuc, the.mucTieu));
    const svg = svgThe(c);
    expect(svg).not.toContain(" tr<");
    expect(svg).not.toContain("cần ");
    expect(JSON.stringify(c)).not.toMatch(/12300000|10000000|12800000/);
  });
  it("chính chủ và người có số tổng thấy tiền; Tư vấn (chỉ doanh số tổng) không thấy tiền từng người", () => {
    expect(duocXemTienThe(nd("ktv", { nv: "nv-2" }), "nv-2")).toBe(true);
    expect(duocXemTienThe(nd("quan_ly"), "nv-2")).toBe(true);
    expect(duocXemTienThe(nd("tu_van"), "nv-2")).toBe(false);
    expect(duocXemTienThe(nd("thu_ngan"), "nv-2")).toBe(false);
    expect(svgThe(cheTienThe(the, true))).toContain("cần ");
  });
  it("API và trang /vinh-danh che ở máy chủ", () => {
    expect(goc("src/app/api/khen-thuong/the/[id]/route.ts")).toMatch(/cheTienThe\(the, duocXemTienThe\(nd, the\.nhanVienId\)\)/);
    expect(goc("src/app/(app)/vinh-danh/page.tsx")).toMatch(/cheTienThe\(x, duocXemTienThe\(nd, x\.nhanVienId\)\)/);
  });
});

describe("chiHoaDonCuaMinh: Marketing không tải được Excel mọi hoá đơn", () => {
  it("ai không có 'ban.toan_co_so' chỉ thấy đơn mình lập", () => {
    expect(QUYEN_THEO_VAI_TRO.marketing).toContain("ban.xem");
    expect(chiHoaDonCuaMinh(nd("marketing"))).toBe(true);
    expect(chiHoaDonCuaMinh(nd("tu_van"))).toBe(true);
    expect(chiHoaDonCuaMinh(nd("thu_ngan"))).toBe(false);
    expect(chiHoaDonCuaMinh(nd("marketing", { rieng: ["ban.xem", "ban.toan_co_so"] }))).toBe(false);
  });
  it("Chỉ xem (giám sát) vẫn xem hoá đơn toàn cơ sở; 'ban.toan_co_so' là quyền ĐỌC, vai vẫn không ghi được gì", () => {
    expect(QUYEN_THEO_VAI_TRO.chi_xem).toContain("ban.toan_co_so");
    expect(QUYEN_DOC).toContain("ban.toan_co_so");
    expect(chiHoaDonCuaMinh(nd("chi_xem"))).toBe(false);
    // Mọi quyền mặc định của Chỉ xem đều là quyền đọc (cộng các quyền phái sinh báo cáo).
    // "noibo.dung" có sẵn từ trước (vào Nơi làm việc); action ghi vẫn bị chặn bởi lưới QUYEN_DOC ở auth.ts.
    const PHAI_SINH = ["baocao.tong", "baocao.xem_tong", "baocao.tien_tong", "baocao.xem_ds_tong", "noibo.dung"];
    expect(QUYEN_THEO_VAI_TRO.chi_xem.filter((q) => !QUYEN_DOC.includes(q) && !PHAI_SINH.includes(q))).toEqual([]);
    for (const q of ["ban.tao", "ban.sua", "ban.huy", "no.thu", "khach.sua", "quy.ghi", "the.dieuchinh"] as Quyen[]) expect([q, QUYEN_THEO_VAI_TRO.chi_xem.includes(q)]).toEqual([q, false]);
  });
  it("Excel hoá đơn lọc theo người lập khi chiHoaDonCuaMinh", () => {
    expect(goc("src/app/api/xuat/hoa-don/route.ts")).toContain('chiHoaDonCuaMinh(nd) ? q.eq("nguoi_lap_id", nd.nhanVienId) : q');
  });
});

describe("Chặn xem / sửa chéo chi nhánh", () => {
  it("cungChiNhanh: không gắn chi nhánh = mọi nơi; gắn thì phải trùng", () => {
    expect(cungChiNhanh(null, "cn-2")).toBe(true);
    expect(cungChiNhanh("cn-1", "cn-1")).toBe(true);
    expect(cungChiNhanh("cn-1", "cn-2")).toBe(false);
    expect(cungChiNhanh("cn-1", null)).toBe(false);
    // Khiếu nại / biến chứng chưa gắn chi nhánh: theo màn /khieu-nai/[id] (ai cũng mở được).
    expect(cungChiNhanhHoacChung("cn-1", null)).toBe(true);
    expect(cungChiNhanhHoacChung("cn-1", "cn-2")).toBe(false);
  });
  it("chuông nợ: quầy chỉ thấy SỐ hoá đơn còn nợ, tổng tiền nợ cả cơ sở chỉ cho baocao.tien_tong", () => {
    const c = goc("src/lib/canh-bao.ts");
    expect(c).toContain('coQuyen(nd, "baocao.tien_tong") || coQuyen(nd, "no.thu") ? loc(');
    expect(c).toContain("hoá đơn còn nợ cần thu");
  });
  it("khachCuaChiNhanh đọc chi nhánh của khách", async () => {
    const db = (cn: string | null | undefined) => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: cn === undefined ? null : { chi_nhanh_id: cn } }) }) }) }) }) as never;
    expect(await khachCuaChiNhanh(db("cn-1"), { chiNhanhId: "cn-1" }, "k1")).toBe(true);
    expect(await khachCuaChiNhanh(db("cn-2"), { chiNhanhId: "cn-1" }, "k1")).toBe(false);
    expect(await khachCuaChiNhanh(db(undefined), { chiNhanhId: "cn-1" }, "k1")).toBe(false);
    expect(await khachCuaChiNhanh(db("cn-2"), { chiNhanhId: null }, "k1")).toBe(true);
    expect(await khachCuaChiNhanh(db("cn-1"), { chiNhanhId: "cn-1" }, "")).toBe(false);
  });
  // Mỗi Server Action nhận id khách / khiếu nại / hoá đơn phải có kiểm chi nhánh. Danh sách bỏ qua: action đã khoá chi nhánh bằng cách khác.
  const ham = (f: string) => goc(f).split(/\nexport async function /).slice(1).map((x) => ({ ten: x.slice(0, x.indexOf("(")), than: x }));
  const CO_CHAN = /cungChiNhanh\(|cungChiNhanhHoacChung\(|khachCuaChiNhanh\(|nd\.chiNhanhId && \w+\.chi_nhanh_id !== nd\.chiNhanhId|timKhach\(fd, nd\.chiNhanhId\)|lapPhieuThuNo\(ids, hds \?\? \[\], nd\.chiNhanhId\)|chiNhanhId: nd\.chiNhanhId|p_cn: nd\.chiNhanhId/;
  it.each([
    ["src/app/(app)/khach-hang/actions.ts", ["luuKhach", "nhapKhachExcel", "layCocThieuPhieu", "taoBuPhieuCocHoaDon"]],
    ["src/app/(app)/khieu-nai/actions.ts", []],
    ["src/app/(app)/hoa-don/actions.ts", ["boSuaHoaDonForm"]],
  ] as const)("%s: mọi action đều kiểm chi nhánh", (f, boQua) => {
    const thieu = ham(f).filter((h) => !(boQua as readonly string[]).includes(h.ten) && !CO_CHAN.test(h.than)).map((h) => h.ten);
    expect(thieu).toEqual([]);
  });
  it("luuKhach kiểm cả chi nhánh đích và khách đang sửa; thuNo / huyHoaDon kiểm chi nhánh, thuNo kiểm thẻ đúng khách", () => {
    const kh = goc("src/app/(app)/khach-hang/actions.ts");
    expect(kh).toContain('cungChiNhanh(nd.chiNhanhId, chuoi(fd, "chi_nhanh_id"))');
    expect(kh).toContain("!cungChiNhanh(nd.chiNhanhId, cu.chi_nhanh_id)");
    const hd = ham("src/app/(app)/hoa-don/actions.ts");
    for (const t of ["thuNo", "huyHoaDon"]) expect(hd.find((h) => h.ten === t)?.than).toContain("cungChiNhanh(nd.chiNhanhId, h.chi_nhanh_id)");
    expect(hd.find((h) => h.ten === "thuNo")?.than).toContain("the.khach_id !== h.khach_id");
  });
  it("bản in ghi chú khách chặn chi nhánh khác", () => {
    expect(goc("src/app/in/ghi-chu-khach/[id]/page.tsx")).toContain("!cungChiNhanh(nd.chiNhanhId, k.chi_nhanh_id)");
  });
});

describe("Che SĐT khách theo 'khach.sdt'", () => {
  const khongSdt = { vaiTro: "nhan_vien" as VaiTro, quyen: [] as Quyen[] };
  const coSdt = { vaiTro: "le_tan" as VaiTro, quyen: ["khach.sdt", "khach.email"] as Quyen[] };
  it("dạng 09xx…123", () => {
    expect(cheSdt("0912345678")).toBe("09xx…678");
    expect(cheSdt("091 234 5678")).toBe("09xx…678");
    expect(cheSdt("")).toBe("");
    expect(cheSdt(null)).toBe("");
    expect(cheSdt("123")).toBe("•••");
    expect(sdtTheoQuyen(khongSdt, "0912345678")).toBe("09xx…678");
    expect(sdtTheoQuyen(coSdt, "0912345678")).toBe("0912345678");
    expect(emailTheoQuyen(khongSdt, "hoa@gmail.com")).toBe("h…@gmail.com");
    expect(emailTheoQuyen(coSdt, "hoa@gmail.com")).toBe("hoa@gmail.com");
  });
  it("trang công khai /dat-lich?ref= chỉ trả tên đã che", () => {
    expect(cheTenCongKhai("Nguyễn Thị Hoa")).toBe("H***");
    expect(cheTenCongKhai("")).toBe("");
    expect(goc("src/app/dat-lich/actions.ts")).toContain("ten: cheTenCongKhai(ten)");
  });
  it.each([
    ["src/app/(app)/tim-kiem/actions.ts", "sdtTheoQuyen(nd, k.dien_thoai)"],
    ["src/app/(app)/tim-kiem/actions.ts", "emailTheoQuyen(nd, k.email)"],
    ["src/lib/in-hoa-don-may-chu.ts", "sdt: xemSdt ? k.dien_thoai : cheSdt(k.dien_thoai)"],
    ["src/app/in/hoa-don/[id]/page.tsx", 'coQuyen(nd, "khach.sdt"))'],
    ["src/app/in/hoa-don-nhieu/page.tsx", 'coQuyen(nd, "khach.sdt"))'],
    ["src/app/in/phieu-thu/[id]/page.tsx", "sdtTheoQuyen(nd, k.dien_thoai)"],
    ["src/app/(app)/in-ma-khach/[id]/page.tsx", "sdtTheoQuyen(nd, k.dien_thoai)"],
    ["src/app/api/xuat/bao-cao-khac/route.ts", "dt: sdtTheoQuyen(nd, k?.dien_thoai)"],
    ["src/app/(app)/khach-hang/dung-the/page.tsx", "sdtTheoQuyen(nd, k.dien_thoai)"],
    ["src/app/(app)/hoa-don/page.tsx", "cheSdt(tenK.get(r.khach_id)?.dien_thoai)"],
  ])("%s che SĐT ở máy chủ", (f, mau) => expect(goc(f)).toContain(mau));
});

describe("Thu ngân / Lễ tân ra khỏi VAI_XEM_TONG nhưng giữ việc quầy hằng ngày", () => {
  it("không còn số tổng: hoa hồng mọi người, doanh số tổng, kho, công nợ tổng", () => {
    for (const v of ["thu_ngan", "le_tan"] as const) {
      expect(VAI_XEM_TONG).not.toContain(v);
      const x = nd(v);
      for (const q of ["baocao.tong", "baocao.xem_tong", "baocao.tien_tong", "baocao.ds_tong", "baocao.xem_ds_tong"] as Quyen[]) expect([v, q, coQuyen(x, q)]).toEqual([v, q, false]);
      // Danh sách riêng cũ có "Xem báo cáo"/"Xem số tiền" cũng không tự suy ra số tổng nữa; tích tay "baocao.tong" thì vẫn có.
      expect(quyenHieuLuc(v, ["baocao.xem", "baocao.tien", "no.thu"])).not.toContain("baocao.tong");
      expect(quyenHieuLuc(v, ["baocao.xem", "baocao.tien", "baocao.tong"])).toContain("baocao.tong");
    }
  });
  it("vẫn giữ: Hoá đơn trong ngày, Theo thu ngân (chi nhánh mình), Khách còn nợ; mất: doanh số tổng, hoa hồng, theo nhân viên, kho", () => {
    for (const v of ["thu_ngan", "le_tan"] as const) {
      const x = nd(v);
      expect(laNguoiQuay(x)).toBe(true);
      const duoc = MUC_BAO_CAO.filter((m) => duocXemBaoCao(x, m)).map((m) => m.ma);
      expect(duoc).toEqual(expect.arrayContaining(["hoa-don-ngay", "thu-ngan", "no"]));
      for (const ma of ["doanh-thu", "chi-nhanh", "khach-hang", "nhan-vien", "hh-thuc-thu", "dich-vu", "nhap-xuat-kho", "ban-san-pham", "ton-lo", "chi-phi-dv"]) expect([v, ma, duoc.includes(ma)]).toEqual([v, ma, false]);
      // Tài khoản không gắn chi nhánh: không mở báo cáo quầy (an toàn).
      expect(duocXemBaoCao(nd(v, { cn: null }), timMucBaoCao("thu-ngan")!)).toBe(false);
    }
    // Vai khác không bị ảnh hưởng.
    for (const v of ["chu", "quan_ly", "ke_toan"] as const) expect(MUC_BAO_CAO.filter((m) => !m.gia_von).every((m) => duocXemBaoCao(nd(v), m))).toBe(true);
    expect(duocXemBaoCao(nd("tu_van"), timMucBaoCao("thu-ngan")!)).toBe(false);
  });
  it("báo cáo quầy chỉ đọc 7 ngày gần nhất; người có số tổng không bị kẹp", () => {
    const tn = nd("thu_ngan"), m = timMucBaoCao("thu-ngan");
    expect(QUAY_SO_NGAY).toBe(7);
    expect(khoangQuay(tn, m, "2026-12-01", "2026-12-24", "2026-12-24")).toEqual({ tu: "2026-12-18", den: "2026-12-24", kep: true });
    expect(khoangQuay(tn, m, "2026-12-24", "2026-12-24", "2026-12-24")).toEqual({ tu: "2026-12-24", den: "2026-12-24", kep: false });
    expect(khoangQuay(tn, m, "2026-01-01", "2026-01-31", "2026-12-24")).toEqual({ tu: "2026-12-18", den: "2026-12-18", kep: true });
    expect(khoangQuay(nd("ke_toan"), m, "2026-12-01", "2026-12-24", "2026-12-24").kep).toBe(false);
    expect(khoangQuay(tn, timMucBaoCao("no"), "2026-12-01", "2026-12-24", "2026-12-24").kep).toBe(false);
  });
  it("Excel báo cáo dùng đúng cổng của trang (đóng cả đánh giá / % chốt cho người chỉ có doanh số tổng)", () => {
    const r = goc("src/app/api/xuat/bao-cao/route.ts");
    expect(r).toContain("if (!duocXemBaoCao(nd, muc))");
    expect(r).toContain("khoangQuay(nd, muc, kn.tu, kn.den, kn.homNay)");
    expect(duocXemBaoCao(nd("tu_van"), timMucBaoCao("danh-gia")!)).toBe(false);
    expect(goc("src/app/(app)/bao-cao/page.tsx")).toContain("khoangQuay(nd, timMucBaoCao(tab), tu0, kn.den, kn.homNay)");
  });
  it("danh sách /hoa-don: tổng tiền toàn kỳ của cả cơ sở chỉ cho người có doanh số tổng", () => {
    expect(goc("src/app/(app)/hoa-don/page.tsx")).toContain("xemTongTien = !toanCoSo || coDoanhSoTong(nd)");
  });
});

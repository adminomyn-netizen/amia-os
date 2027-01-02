import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  anTien, bangNhanSu, CHI_TIEU_TRONG, choDuyetQuaSla, chuyenThanhToan, congNo, dangBiChan, denHan24h, docChiTieu, docSoTrong, docThang, doiCapDuoc, dongChuaCoViec,
  duocGiaoKpi, kiemChan, kiemChuyen, kiemChuyenKeHoach, kiemDoiHan, kiemNghiemThuBanGiao, kiemSuaChiTieu, keHoachMoLai, keHoachNghiemThu, khoangKy, kyKe, locThe,
  maDongKe, nghiemThuHieuLuc, oCsv, phanTramDat, quaHan, quyenNghiemThu, saoChepDong, soSanhKeHoach, soViecGocPhong, taoCsv, taoVong, thangDaKhoa, thangVN,
  thucTeThang, tienDoChienDich, tinhDungHan, tongHangMuc, tyLeHangMuc, viecTinhTienDo, taiCongViec, canhBaoChienDich,
  type BoiCanh, type DongSo, type NguoiThaoTac, type ViecGon,
} from "@/lib/mkt-quan-tri";
import { NHOM_QUYEN, QUYEN_THEO_VAI_TRO, quyenHieuLuc } from "@/lib/quyen";

const ng = (o: Partial<NguoiThaoTac> = {}): NguoiThaoTac => ({ nhanVienId: "ql", vaiTro: "marketing", quanTri: true, duyet: true, sua: true, ...o });
const NV: NguoiThaoTac = { nhanVienId: "nv", vaiTro: "marketing", quanTri: false, duyet: false, sua: true };
const viec = (o: Partial<ViecGon> = {}): ViecGon => ({
  id: "v1", trang_thai: "da_duyet", nguoi_lam_id: "nv", nguoi_tao_id: "ql", nguoi_duyet_id: null, viec_cha_id: null, han: "2027-01-10", nop_luc: null,
  cap_nghiem_thu: "quan_ly", do_phuc_tap: "M", so_luong: null, gio_du_kien: 2, brief: "Brief", ...o,
});
const BC: BoiCanh = { coBanGiao: true, coBanGiaoSauYeuCauSua: true, phuThuocXong: true, lyDo: "", gopY: "" };
const khongKhoa = () => false;
const LUC = "2027-01-05T03:00:00Z";

describe("quyền mkt.quan_tri (ánh xạ trưởng phòng / quản lý trực tiếp)", () => {
  it("không theo vai nào, kể cả Quản lý / Kỹ thuật / Chủ mặc định", () => {
    for (const v of ["chu", "ky_thuat", "quan_ly", "marketing"] as const) expect(QUYEN_THEO_VAI_TRO[v]).not.toContain("mkt.quan_tri");
    expect(quyenHieuLuc("quan_ly", null)).not.toContain("mkt.quan_tri");
  });
  it("tích ở màn Phân quyền thì có; Nhà đầu tư / Chỉ xem không bao giờ có", () => {
    expect(quyenHieuLuc("marketing", ["mkt.xem", "mkt.quan_tri"])).toContain("mkt.quan_tri");
    expect(quyenHieuLuc("marketing", ["mkt.xem"])).not.toContain("mkt.quan_tri");
    expect(quyenHieuLuc("chi_xem", ["mkt.xem", "mkt.quan_tri"])).not.toContain("mkt.quan_tri");
    expect(NHOM_QUYEN.find((g) => g.nhom === "Marketing")!.muc.some((m) => m.ma === "mkt.quan_tri")).toBe(true);
  });
});

describe("Duyệt ≠ Nghiệm thu, sổ KPI chỉ thêm dòng", () => {
  it("chỉ nghiệm thu khi đã Duyệt; ghi đúng một dòng", () => {
    expect(keHoachNghiemThu({ viec: viec({ trang_thai: "cho_duyet" }), so: [], ng: ng(), luc: LUC, mocBanGiao: null, chatLuong: null, khoa: khongKhoa })).toEqual({ loi: expect.stringContaining("chưa được Duyệt") });
    const kh = keHoachNghiemThu({ viec: viec(), so: [], ng: ng(), luc: LUC, mocBanGiao: "2027-01-09T10:00:00Z", chatLuong: 8, khoa: khongKhoa });
    expect(kh).toEqual({ dong: expect.objectContaining({ viec_id: "v1", nguoi_id: "nv", thang: "2027-01-01", lan: 1, loai: "ghi", so_luong: 1, dung_han: true, chat_luong: 8 }) });
  });
  it("U05: nghiệm thu lần hai bị chặn", () => {
    const so: DongSo[] = [{ id: 1, viec_id: "v1", viec_goc_id: "v1", nguoi_id: "nv", thang: "2027-01-01", lan: 1, loai: "ghi", dao_cua_id: null, so_luong: 1, do_phuc_tap: "M", dung_han: true, chat_luong: null }];
    expect(keHoachNghiemThu({ viec: viec(), so, ng: ng(), luc: LUC, mocBanGiao: null, chatLuong: null, khoa: khongKhoa })).toEqual({ loi: expect.stringContaining("đã được nghiệm thu") });
  });
  it("U06: mở lại bắt buộc lý do, ghi dòng đảo; tháng khoá thì chặn", () => {
    const so: DongSo[] = [{ id: 7, viec_id: "v1", viec_goc_id: "v1", nguoi_id: "nv", thang: "2026-12-01", lan: 1, loai: "ghi", dao_cua_id: null, so_luong: 2, do_phuc_tap: "M", dung_han: true, chat_luong: null }];
    const v = viec({ trang_thai: "hoan_thanh" });
    expect(keHoachMoLai({ viec: v, so, ng: ng(), lyDo: " ", khoa: khongKhoa })).toEqual({ loi: expect.stringContaining("lý do") });
    expect(keHoachMoLai({ viec: v, so, ng: ng(), lyDo: "Sai brief", khoa: khongKhoa })).toEqual({ dong: expect.objectContaining({ loai: "dao", dao_cua_id: 7, thang: "2026-12-01", so_luong: 2 }) });
    expect(keHoachMoLai({ viec: v, so, ng: ng(), lyDo: "Sai brief", khoa: (t) => t === "2026-12-01" })).toEqual({ loi: expect.stringContaining("đã khoá") });
    const daDao = [...so, { ...so[0], id: 8, loai: "dao" as const, dao_cua_id: 7 }];
    expect(nghiemThuHieuLuc(daDao, "v1")).toBeNull();
  });
  it("không tự nghiệm thu; cấp cuối chỉ Chủ; nhân viên thường không được", () => {
    expect(quyenNghiemThu(viec({ nguoi_lam_id: "ql" }), ng())).toEqual({ loi: expect.stringContaining("chính mình") });
    expect(quyenNghiemThu(viec({ cap_nghiem_thu: "chu" }), ng())).toEqual({ loi: expect.stringContaining("chỉ Sếp") });
    expect(quyenNghiemThu(viec({ cap_nghiem_thu: "chu" }), ng({ vaiTro: "chu", quanTri: false }))).toEqual({ ok: true });
    expect("loi" in quyenNghiemThu(viec(), { ...NV, nhanVienId: "khac" })).toBe(true);
    expect(quyenNghiemThu(viec(), ng({ vaiTro: "ky_thuat", quanTri: false, duyet: true }))).toEqual({ loi: expect.any(String) });
  });
  it("hạ cấp cuối chỉ Chủ", () => {
    expect(doiCapDuoc("quan_ly", "chu", ng())).toBe(true);
    expect(doiCapDuoc("chu", "quan_ly", ng())).toBe(false);
    expect(doiCapDuoc("chu", "quan_ly", ng({ vaiTro: "chu" }))).toBe(true);
  });
  it("thực tế tháng: dòng đảo trừ đúng dòng gốc; tổng phòng đếm việc gốc một lần (U13)", () => {
    const so: DongSo[] = [
      { id: 1, viec_id: "a", viec_goc_id: "cha", nguoi_id: "nv", thang: "2027-01-01", lan: 1, loai: "ghi", dao_cua_id: null, so_luong: 1, do_phuc_tap: "S", dung_han: true, chat_luong: 8 },
      { id: 2, viec_id: "b", viec_goc_id: "cha", nguoi_id: "ds", thang: "2027-01-01", lan: 1, loai: "ghi", dao_cua_id: null, so_luong: 1, do_phuc_tap: "M", dung_han: false, chat_luong: null },
      { id: 3, viec_id: "c", viec_goc_id: "c", nguoi_id: "nv", thang: "2027-01-01", lan: 1, loai: "ghi", dao_cua_id: null, so_luong: 2, do_phuc_tap: "S", dung_han: null, chat_luong: null },
      { id: 4, viec_id: "c", viec_goc_id: "c", nguoi_id: "nv", thang: "2027-01-01", lan: 1, loai: "dao", dao_cua_id: 3, so_luong: 2, do_phuc_tap: "S", dung_han: null, chat_luong: null },
    ];
    const t = thucTeThang(so, "nv", "2027-01-01", { ...CHI_TIEU_TRONG, trong_so_s: 2 });
    expect(t).toEqual({ sanLuong: 1, soViec: 1, diem: 2, thieuTrongSo: 0, dungHan: 100, chatLuong: 8 });
    expect(thucTeThang(so, "nv", "2027-01-01", CHI_TIEU_TRONG).diem).toBeNull();
    expect(soViecGocPhong(so, "2027-01-01")).toBe(1);
  });
  it("đúng hạn theo cuối ngày giờ VN", () => {
    expect(tinhDungHan("2027-01-10", "2027-01-10T16:59:00Z")).toBe(true);
    expect(tinhDungHan("2027-01-10", "2027-01-10T17:01:00Z")).toBe(false);
    expect(tinhDungHan(null, LUC)).toBeNull();
  });
});

describe("luồng trạng thái việc (đặc tả 4.3, UAT)", () => {
  it("U01: giao thiếu người / hạn / brief bị chặn", () => {
    expect(kiemChuyen(viec({ trang_thai: "nhap", nguoi_lam_id: null }), "da_giao", ng(), BC)).toEqual({ loi: expect.stringContaining("người phụ trách") });
    expect(kiemChuyen(viec({ trang_thai: "nhap", han: null }), "da_giao", ng(), BC)).toEqual({ loi: expect.any(String) });
    expect(kiemChuyen(viec({ trang_thai: "nhap" }), "da_giao", ng(), BC)).toEqual({ ok: true });
  });
  it("U04: chưa xong việc phụ thuộc thì không bắt đầu", () => {
    expect(kiemChuyen(viec({ trang_thai: "da_giao" }), "dang_lam", NV, { ...BC, phuThuocXong: false })).toEqual({ loi: expect.stringContaining("phụ thuộc") });
    expect(kiemChuyen(viec({ trang_thai: "da_giao" }), "dang_lam", NV, BC)).toEqual({ ok: true });
  });
  it("gửi duyệt cần bàn giao; sửa rồi phải nộp bản mới", () => {
    expect(kiemChuyen(viec({ trang_thai: "dang_lam" }), "cho_duyet", NV, { ...BC, coBanGiao: false })).toEqual({ loi: expect.stringContaining("Bàn giao") });
    expect(kiemChuyen(viec({ trang_thai: "can_sua" }), "cho_duyet", NV, { ...BC, coBanGiaoSauYeuCauSua: false })).toEqual({ loi: expect.stringContaining("phiên bản mới") });
  });
  it("U02: yêu cầu sửa cần góp ý; không tự duyệt", () => {
    expect(kiemChuyen(viec({ trang_thai: "cho_duyet" }), "can_sua", ng(), BC)).toEqual({ loi: expect.stringContaining("góp ý") });
    expect(kiemChuyen(viec({ trang_thai: "cho_duyet" }), "can_sua", ng(), { ...BC, gopY: "Đổi ảnh" })).toEqual({ ok: true });
    expect(kiemChuyen(viec({ trang_thai: "cho_duyet", nguoi_lam_id: "ql" }), "da_duyet", ng(), BC)).toEqual({ loi: expect.stringContaining("Không tự duyệt") });
  });
  it("nghiệm thu / mở lại không đi qua chuyển thường; huỷ cần lý do", () => {
    expect("loi" in kiemChuyen(viec(), "hoan_thanh", ng(), BC)).toBe(true);
    expect("loi" in kiemChuyen(viec({ trang_thai: "hoan_thanh" }), "huy", ng(), { ...BC, lyDo: "x" })).toBe(true);
    expect(kiemChuyen(viec({ trang_thai: "dang_lam" }), "huy", ng(), BC)).toEqual({ loi: expect.stringContaining("lý do") });
    expect(kiemChuyen(viec({ trang_thai: "dang_lam" }), "huy", ng(), { ...BC, lyDo: "Bỏ" })).toEqual({ ok: true });
  });
  it("U07: đổi hạn cần lý do, không trước ngày bắt đầu; vòng việc cha bị chặn", () => {
    expect(kiemDoiHan({ han: "2027-01-10", bat_dau: "2027-01-05", trang_thai: "dang_lam" }, "2027-01-12", "")).toEqual({ loi: expect.stringContaining("lý do") });
    expect(kiemDoiHan({ han: "2027-01-10", bat_dau: "2027-01-05", trang_thai: "dang_lam" }, "2027-01-04", "x")).toEqual({ loi: expect.stringContaining("bắt đầu") });
    const cha: Record<string, string | null> = { b: "a", a: null };
    expect(taoVong("a", "b", (x) => cha[x] ?? null)).toBe(true);
    expect(taoVong("c", "b", (x) => cha[x] ?? null)).toBe(false);
  });
});

describe("tổng quan: thẻ drill-down khớp số (U08), cảnh báo", () => {
  const bay = Date.parse("2027-01-05T05:00:00Z");
  const ds = [viec({ id: "a", trang_thai: "dang_lam", han: "2027-01-03" }), viec({ id: "b", trang_thai: "cho_duyet", han: "2027-01-05", nop_luc: "2027-01-03T00:00:00Z" }), viec({ id: "c", trang_thai: "huy" }), viec({ id: "d", trang_thai: "hoan_thanh" })];
  it("quá hạn / bị chặn giao nhau với trạng thái; huỷ không tính tổng", () => {
    expect(locThe(ds, "tong", bay, new Set()).map((v) => v.id)).toEqual(["a", "b", "d"]);
    expect(locThe(ds, "qua_han", bay, new Set()).map((v) => v.id)).toEqual(["a"]);
    expect(locThe(ds, "bi_chan", bay, new Set(["a", "c"])).map((v) => v.id)).toEqual(["a"]);
    expect(quaHan(ds[0], bay)).toBe(true);
    expect(denHan24h(ds[1], bay)).toBe(true);
    expect(choDuyetQuaSla(ds[1], bay)).toBe(true);
  });
  it("bảng nhân sự + tải việc; chưa có giờ khả dụng là N/A", () => {
    const b = bangNhanSu(ds, bay, () => ({ ...CHI_TIEU_TRONG, gio_kha_dung: 10, san_luong: 5 }), () => 1);
    expect(b).toEqual([expect.objectContaining({ nguoiId: "nv", duocGiao: 3, hoanThanh: 1, quaHan: 1, gioConLai: 4, conTrong: 6, kpiMucTieu: 5 })]);
    expect(taiCongViec(4, null)).toBeNull();
    expect(taiCongViec(4, 10)).toBe(40);
  });
  it("U14: mục tiêu 0 là N/A, chưa giao là Chưa giao", () => {
    expect(phanTramDat(3, 0)).toBe("na");
    expect(phanTramDat(3, null)).toBe("chua_giao");
    expect(phanTramDat(3, 4)).toBe(75);
  });
});

describe("chiến dịch: tiến độ theo trọng số, không đếm cả cha lẫn con", () => {
  const v = (id: string, hm: string, tt: string, cha: string | null = null, batBuoc = true) => ({ id, hang_muc_id: hm, trang_thai: tt, viec_cha_id: cha, bat_buoc: batBuoc });
  it("việc cha có con thì chỉ đếm con", () => {
    const ds = [v("cha", "h1", "dang_lam"), v("c1", "h1", "hoan_thanh", "cha"), v("c2", "h1", "dang_lam", "cha"), v("x", "h1", "hoan_thanh", null, false)];
    expect(viecTinhTienDo(ds).map((x) => x.id)).toEqual(["c1", "c2"]);
    expect(tyLeHangMuc(ds)).toBe(0.5);
  });
  it("trọng số chưa đặt = 1; hạng mục chưa có việc = 0; không hạng mục = null", () => {
    const ds = [v("a", "h1", "hoan_thanh"), v("b", "h2", "dang_lam")];
    expect(tienDoChienDich([{ id: "h1", trong_so: 3 }, { id: "h2", trong_so: null }], ds)).toBe(75);
    expect(tienDoChienDich([{ id: "h1", trong_so: null }, { id: "h3", trong_so: null }], ds)).toBe(50);
    expect(tienDoChienDich([], ds)).toBeNull();
  });
  it("cảnh báo chưa có việc / KPI", () => {
    expect(canhBaoChienDich({ soViec: 0, coKpi: false, hangMucTrong: 2, nganSach: 100, daChi: 120, coBang: true })).toEqual(["Chưa có KPI", "Chưa có việc", "2 hạng mục chưa có việc", "Vượt ngân sách"]);
    expect(canhBaoChienDich({ soViec: 0, coKpi: true, hangMucTrong: 0, nganSach: 0, daChi: 5, coBang: false })).toEqual([]);
  });
});

describe("kế hoạch (đặc tả 5, U12)", () => {
  it("kỳ tuần bắt đầu thứ Hai; kỳ kế tiếp; sao chép dời ngày và kẹp trong kỳ", () => {
    expect(khoangKy("tuan", "2027-01-06")).toEqual({ tu: "2027-01-04", den: "2027-01-10" });
    expect(khoangKy("quy", "2027-05-20")).toEqual({ tu: "2027-04-01", den: "2027-06-30" });
    expect(kyKe("thang", "2027-01-31")).toEqual({ tu: "2027-02-01", den: "2027-02-28" });
    expect(saoChepDong([{ ngay: "2027-01-31" }, { ngay: "2027-01-05" }, { ngay: null }], { tu: "2027-01-01" }, { tu: "2027-02-01", den: "2027-02-28" })).toEqual([{ ngay: "2027-02-28" }, { ngay: "2027-02-05" }, { ngay: null }]);
    expect(maDongKe([{ ma: "D01" }, { ma: "D09" }])).toBe("D10");
  });
  it("tạo việc lần hai không tạo trùng", () => {
    expect(dongChuaCoViec([{ id: "a" }, { id: "b" }], new Set(["a"]))).toEqual([{ id: "b" }]);
    expect(dongChuaCoViec([{ id: "a" }], new Set(["a"]))).toEqual([]);
  });
  it("không tự duyệt kế hoạch mình lập; nhân viên thường không duyệt", () => {
    expect(kiemChuyenKeHoach("da_gui", "da_duyet", { ng: ng(), laNguoiLap: true, soDong: 1 })).toEqual({ loi: expect.stringContaining("tự duyệt") });
    expect(kiemChuyenKeHoach("da_gui", "da_duyet", { ng: NV, laNguoiLap: false, soDong: 1 })).toEqual({ loi: expect.any(String) });
    expect(kiemChuyenKeHoach("da_gui", "da_duyet", { ng: ng(), laNguoiLap: false, soDong: 1 })).toEqual({ ok: true });
    expect(kiemChuyenKeHoach("nhap", "da_gui", { ng: NV, laNguoiLap: true, soDong: 0 })).toEqual({ loi: expect.stringContaining("chưa có dòng") });
  });
  it("so kế hoạch với thực tế từ việc nghiệm thu + đã đăng", () => {
    expect(soSanhKeHoach([{ id: "d1", so_luong: 4 }, { id: "d2", so_luong: null }], [
      { ke_hoach_dong_id: "d1", trang_thai: "hoan_thanh", so_luong: 2, da_dang: true }, { ke_hoach_dong_id: "d1", trang_thai: "da_duyet", so_luong: 1, da_dang: false },
    ])).toEqual([{ dongId: "d1", mucTieu: 4, nghiemThu: 2, daDang: 2, coViec: true }, { dongId: "d2", mucTieu: 1, nghiemThu: 0, daDang: null, coViec: false }]);
  });
});

describe("KPI tháng + khoá sổ", () => {
  it("ô trống là null, không mặc định; sai định dạng báo lỗi", () => {
    expect(docSoTrong("", 10)).toBeNull();
    expect(docSoTrong("7,5", 10)).toBe(7.5);
    expect(docSoTrong("11", 10)).toBeUndefined();
    expect(docChiTieu(() => "")).toEqual({ ct: CHI_TIEU_TRONG });
    expect(docThang("2027-01")).toBe("2027-01-01");
    expect(thangVN("2026-12-31T18:00:00Z")).toBe("2027-01-01");
  });
  it("chỉ quản trị phòng giao KPI, không tự giao; tháng khoá thì chặn", () => {
    expect(duocGiaoKpi({ nhanVienId: "ql", quanTri: true }, "nv")).toBe(true);
    expect(duocGiaoKpi({ nhanVienId: "ql", quanTri: true }, "ql")).toBe(false);
    expect(duocGiaoKpi({ nhanVienId: "chu", quanTri: false }, "nv")).toBe(false);
    expect(kiemSuaChiTieu({ nhanVienId: "ql", quanTri: true }, "nv", "2027-01-01", true)).toEqual({ loi: expect.stringContaining("đã khoá") });
    expect(thangDaKhoa([{ id: 1, thang: "2027-01-01", khoa: true, nguoi_id: null, luc: "2027-02-01T00:00:00Z" }, { id: 2, thang: "2027-01-01", khoa: false, nguoi_id: null, luc: "2027-02-02T00:00:00Z" }], "2027-01-01")).toBe(false);
  });
});

describe("bị chặn + outsource (U10, U11)", () => {
  it("cờ chặn theo sự kiện mới nhất, bật phải có lý do", () => {
    const m = dangBiChan([{ viec_id: "a", bat: true, ly_do: "chờ ảnh", luc: "2027-01-01T00:00:00Z" }, { viec_id: "a", bat: false, ly_do: null, luc: "2027-01-02T00:00:00Z" }, { viec_id: "b", bat: true, ly_do: "x", luc: "2027-01-01T00:00:00Z" }]);
    expect([...m.keys()]).toEqual(["b"]);
    expect(kiemChan(true, " ")).toEqual({ loi: expect.any(String) });
  });
  it("còn thiếu theo từng hạng mục; nghiệm thu không vượt số giao", () => {
    expect(tongHangMuc(10, [{ so_luong: 4, so_luong_nghiem_thu: 3, ket_qua: "dat_mot_phan" }, { so_luong: 2, so_luong_nghiem_thu: null, ket_qua: "cho" }, { so_luong: 5, so_luong_nghiem_thu: 0, ket_qua: "tu_choi" }]))
      .toEqual({ daGiao: 6, daNghiemThu: 3, choNghiemThu: 2, conThieu: 7 });
    expect(kiemNghiemThuBanGiao(4, "dat_mot_phan", 5)).toEqual({ loi: expect.stringContaining("vượt") });
    expect(kiemNghiemThuBanGiao(4, "dat_mot_phan", 4)).toEqual({ kq: "dat", so: 4 });
  });
  it("công nợ chỉ trừ thanh toán đã trả; không tự duyệt thanh toán; ẩn tiền", () => {
    expect(congNo(100, [{ so_tien: 30, trang_thai: "da_tra" }, { so_tien: 20, trang_thai: "da_duyet" }, { so_tien: 5, trang_thai: "huy" }])).toEqual({ daTra: 30, cho: 20, conNo: 70 });
    expect(chuyenThanhToan("de_nghi", "da_duyet", { laNguoiDuyet: true, laNguoiDeNghi: true })).toEqual({ loi: expect.stringContaining("tự duyệt") });
    expect(chuyenThanhToan("da_tra", "huy", { laNguoiDuyet: true, laNguoiDeNghi: false })).toEqual({ loi: expect.any(String) });
    expect(anTien({ gia_tri: 5, dieu_khoan: "x", ten: "a" }, false)).toEqual({ gia_tri: null, dieu_khoan: null, ten: "a" });
  });
});

describe("xuất CSV", () => {
  it("bọc ô có dấu phẩy / ngoặc kép, chặn công thức, có BOM", () => {
    expect(oCsv('a,"b"')).toBe('"a,""b"""');
    expect(oCsv("=1+1")).toBe("'=1+1");
    expect(oCsv(-5)).toBe("-5");
    expect(taoCsv([{ nhan: "Mã", khoa: "ma" }], [{ ma: "V1" }])).toBe("\uFEFFMã\r\nV1");
  });
});

describe("migration 0486", () => {
  const sql = readFileSync(join(__dirname, "../supabase/migrations/0486_mkt_quan_tri.sql"), "utf8");
  it("không có begin/commit riêng, có lock_timeout và khoá bảng", () => {
    expect(/^\s*(begin|commit)\s*;/im.test(sql)).toBe(false);
    expect(sql).toContain("set local lock_timeout");
    expect(sql).toContain("select public.khoa_tat_ca_bang();");
  });
  it("bảng cũ chỉ thêm cột (chien_dich), không update / delete / drop dữ liệu cũ", () => {
    const alters = [...sql.matchAll(/^alter table public\.(\w+)/gm)].map((m) => m[1]);
    expect([...new Set(alters)]).toEqual(["chien_dich"]);
    const code = sql.replace(/--.*$/gm, "");
    expect(/\b(update|delete from|truncate)\s+public\.(?!mkt_)/i.test(code)).toBe(false);
    expect(/\bdrop\s+(table|column)\b/i.test(code)).toBe(false);
    expect(sql).toMatch(/ke_hoach_dong_id uuid unique/);
    expect(sql).toMatch(/create unique index if not exists mkt_kpi_so_ghi_mot_lan/);
  });
});

describe("báo cáo vận hành (đặc tả 10, U17)", async () => {
  const { dungBaoCao, vaiTroCua, tuanSau } = await import("@/lib/mkt-bao-cao");
  const rong = {
    tu: "2027-01-01", den: "2027-01-31", bay: Date.parse("2027-01-15T05:00:00Z"), coBang: true, xemTien: false, viec: [], so: [], chan: new Map(), kpi: [], thang: "2027-01-01",
    ten: new Map<string, string>(), tenCd: new Map<string, string>(), chienDich: [], chiPhi: [], lead: [], hangMuc: [], keHoachTuanSau: [],
    os: { coBang: true, hopDong: [{ id: "h", ma: "OS0001", ten: "HĐ", doi_tac: "ĐT", gia_tri: null }], hangMuc: [{ id: "m", hop_dong_id: "h", loai: "Video", don_vi: "video", so_luong_cam_ket: 10 }], banGiao: [{ hang_muc_id: "m", so_luong: 4, so_luong_nghiem_thu: 3, ket_qua: "dat_mot_phan" }], thanhToan: [] },
  };
  it("outsource: không xem tiền thì không có cột tiền; còn thiếu đúng theo hạng mục", () => {
    const { bang } = dungBaoCao("outsource", rong);
    expect(bang[0].cot.map((c) => c.khoa)).not.toContain("gt");
    expect(bang[0].dong[0]).toMatchObject({ ck: 10, bg: 4, nt: 3, thieu: 7 });
    const coTien = dungBaoCao("outsource", { ...rong, xemTien: true, os: { ...rong.os, hopDong: [{ ...rong.os.hopDong[0], gia_tri: 1000 }], thanhToan: [{ hop_dong_id: "h", so_tien: 400, trang_thai: "da_tra" }] } });
    expect(coTien.bang[0].cot.map((c) => c.khoa)).toEqual(expect.arrayContaining(["gt", "tra", "no"]));
  });
  it("thiếu nguồn ghi N/A, không chia 0", () => {
    const { bang } = dungBaoCao("thang", { ...rong, chiPhi: [{ ngay: "2027-01-02", chien_dich_id: "c", chi_phi: 0, click: 0, hien_thi: 0 }], chienDich: [{ id: "c", ten: "CD", kenh: "Facebook", ngan_sach: 0, trang_thai: "dang_chay" }] });
    expect(bang.find((b) => b.ten === "Hiệu quả theo kênh")!.dong[0]).toMatchObject({ kenh: "Facebook", cpl: "N/A" });
    expect(dungBaoCao("chien_dich", { ...rong, coBang: false, chienDich: [{ id: "c", ten: "CD", kenh: null, ngan_sach: 0, trang_thai: "dang_chay" }] }).bang[0].dong[0]).toMatchObject({ td: "N/A", kpi: "N/A" });
  });
  it("vai trò theo loại việc, tuần sau bắt đầu thứ Hai", () => {
    expect([vaiTroCua("content"), vaiTroCua("posm"), vaiTroCua("video"), vaiTroCua("event")]).toEqual(["Content", "Designer", "Editor", "Khác"]);
    expect(tuanSau("2027-01-06")).toEqual({ tu: "2027-01-11", den: "2027-01-17" });
  });
});

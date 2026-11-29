import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { NguoiGiao } from "@/lib/kpi-giao-tinh";
import {
  BANG_DO_TU_DONG, CHI_TIEU_GOI_MAC_DINH, NGUONG_CHECKLIST, apDungNgay, chiTieuGoiNgay, doTuDong, duocNhapGoiHo, duocSuaJd, duocXemChecklistNguoi, duocXemQuanLyJd,
  hanGioTuGio, soGoiNgay, tanSuatTuGio, thuTrongTuan, tinhChecklist, trungBinhNgay, vaiChecklistCua, vaiJdCuaNv, vaiJdHienChoNv,
  type DoTuDong, type DuLieuNgay, type MucChecklist, type VaiJd,
} from "@/lib/jd-checklist-tinh";
import { MA_CHI_SO, NHOM_CHI_SO } from "@/lib/kpi-nhan-vien-tinh";

const A = "cn-a", B = "cn-b", P1 = "pb-1", P2 = "pb-2";
const nguoi = (o: Partial<NguoiGiao> & Pick<NguoiGiao, "vaiTro">): NguoiGiao => ({ nhanVienId: "me", quyen: [], chiNhanhId: A, nhomHh: null, truongPhongIds: [], ...o });
const chu = nguoi({ vaiTro: "chu", quyen: ["hethong.phanquyen"], chiNhanhId: null });
const kyThuat = nguoi({ vaiTro: "ky_thuat", quyen: ["hethong.phanquyen"], chiNhanhId: null });
const gd = nguoi({ vaiTro: "quan_ly", nhomHh: "gd_chi_nhanh" });
const quanLy = nguoi({ vaiTro: "quan_ly" });
const keToan = nguoi({ vaiTro: "ke_toan", chiNhanhId: null });
const chiXem = nguoi({ vaiTro: "chi_xem" });
const tuVan = nguoi({ vaiTro: "tu_van", nhomHh: "tu_van" });
const truongPhong = nguoi({ vaiTro: "tu_van", nhomHh: "tu_van", truongPhongIds: [P1] });

describe("vaiJdCuaNv: suy vai từ hồ sơ thật ở Vinh (không dựa riêng vai_tro)", () => {
  const v = (vaiTro: string, nhomHh: string | null, chucDanh: string | null) => vaiJdCuaNv({ vaiTro, nhomHh, chucDanh });
  it("Telesales có vai_tro = tu_van nhưng nhom_hh = telesale", () => { expect(v("tu_van", "telesale", "Nhân viên telesales")).toBe("telesales"); });
  it("Tư vấn", () => { expect(v("tu_van", "tu_van", "Nhân viên Tư vấn")).toBe("tu_van"); expect(v("tu_van", null, null)).toBe("tu_van"); });
  it("Giám đốc chi nhánh = nhom_hh gd_chi_nhanh (vai_tro quan_ly); quan_ly không nhóm cũng là quản lý chi nhánh", () => { expect(v("quan_ly", "gd_chi_nhanh", "Trưởng Phòng Kinh doanh, Quản lý chi nhánh AVI")).toBe("quan_ly_chi_nhanh"); expect(v("quan_ly", null, null)).toBe("quan_ly_chi_nhanh"); });
  it("Trị liệu: Trưởng bộ phận nhận ra bằng chức danh (vai_tro ktv)", () => {
    expect(v("ktv", "tri_lieu", "Trưởng bộ phận Trị liệu")).toBe("truong_bp_tri_lieu");
    expect(v("ktv", "tri_lieu", "Chuyên viên Trị liệu")).toBe("tri_lieu");
    expect(v("ktv", null, "Chuyên viên Trị liệu")).toBe("tri_lieu");
  });
  it("Bác sĩ", () => { expect(v("bac_si", "bac_si", "Bác sĩ")).toBe("bac_si"); expect(v("bac_si", null, null)).toBe("bac_si"); });
  it("Thu ngân / Lễ tân thật; nhưng “Thủ quỹ online” (nhóm gián tiếp, khối Tài chính) KHÔNG phải vai Thu ngân - Lễ tân", () => {
    expect(v("thu_ngan", null, "Thu ngân")).toBe("thu_ngan"); expect(v("le_tan", null, "Lễ tân")).toBe("thu_ngan");
    expect(v("thu_ngan", "gian_tiep_nv", "Thủ quỹ online")).toBeNull(); expect(v("thu_ngan", null, "Thủ quỹ")).toBeNull();
  });
  it("Chủ, Kỹ thuật, Kế toán, HCNS, tạp vụ, Nhà đầu tư, Chỉ xem: không bịa vai", () => {
    for (const [vt, nh, cd] of [["chu", null, "Giám đốc"], ["ky_thuat", null, null], ["ke_toan", "gian_tiep_nv", "Kế toán viên"], ["nhan_su", "gian_tiep_nv", "Hành chính Nhân sự"], ["nhan_vien", null, "Nhân viên tạp vụ"], ["nha_dau_tu", null, null], ["chi_xem", null, null]] as const) expect(v(vt, nh, cd)).toBeNull();
  });
  it("Trưởng BP Trị liệu dùng tạm checklist Trị liệu; Lễ tân bản cũ không phải JD của ai", () => {
    expect(vaiChecklistCua("truong_bp_tri_lieu")).toBe("tri_lieu");
    for (const x of ["tu_van", "telesales", "thu_ngan", "tri_lieu", "bac_si", "quan_ly_chi_nhanh"] as VaiJd[]) expect(vaiChecklistCua(x)).toBe(x);
    expect(vaiChecklistCua("le_tan_cu")).toBeNull(); expect(vaiChecklistCua(null)).toBeNull();
    expect(vaiJdHienChoNv("le_tan_cu")).toBeNull(); expect(vaiJdHienChoNv("tu_van")).toBe("tu_van");
  });
});

describe("quyền JD / checklist (máy chủ dùng đúng các hàm này)", () => {
  it("SỬA: Chủ, Kỹ thuật; Giám đốc chi nhánh chỉ trong chi nhánh mình; còn lại không", () => {
    expect(duocSuaJd(chu, A)).toBe(true); expect(duocSuaJd(kyThuat, B)).toBe(true);
    expect(duocSuaJd(gd, A)).toBe(true); expect(duocSuaJd(gd, B)).toBe(false);
    for (const u of [quanLy, keToan, chiXem, tuVan, truongPhong, nguoi({ vaiTro: "nha_dau_tu" })]) expect(duocSuaJd(u, A)).toBe(false);
  });
  it("XEM trang quản lý: Chủ/Kỹ thuật/Kế toán, quản lý + Chỉ xem + Giám đốc của chính chi nhánh; nhân viên thường và trưởng phòng thì không", () => {
    for (const u of [chu, kyThuat, keToan, gd, quanLy, chiXem]) expect(duocXemQuanLyJd(u, A)).toBe(true);
    expect(duocXemQuanLyJd(gd, B)).toBe(false); expect(duocXemQuanLyJd(quanLy, B)).toBe(false);
    for (const u of [tuVan, truongPhong, nguoi({ vaiTro: "thu_ngan" }), nguoi({ vaiTro: "nha_dau_tu" })]) expect(duocXemQuanLyJd(u, A)).toBe(false);
  });
  it("XEM checklist người khác: chính mình luôn; nhân viên không thấy ai khác; trưởng phòng chỉ phòng mình; quản lý chi nhánh cả chi nhánh của mình", () => {
    const o = (nvId: string, pbId: string | null, cnId = A) => ({ nvId, pbId, cnId });
    expect(duocXemChecklistNguoi(tuVan, o("me", P1))).toBe(true);
    expect(duocXemChecklistNguoi(tuVan, o("khac", P1))).toBe(false);
    expect(duocXemChecklistNguoi(truongPhong, o("khac", P1))).toBe(true); expect(duocXemChecklistNguoi(truongPhong, o("khac", P2))).toBe(false); expect(duocXemChecklistNguoi(truongPhong, o("khac", null))).toBe(false);
    expect(duocXemChecklistNguoi(gd, o("khac", P2))).toBe(true); expect(duocXemChecklistNguoi(gd, o("khac", P2, B))).toBe(false);
    expect(duocXemChecklistNguoi(chu, o("khac", null, B))).toBe(true);
    expect(duocXemChecklistNguoi(nguoi({ vaiTro: "nha_dau_tu" }), o("khac", P1))).toBe(false);
  });
  it("NHẬP HỘ số gọi: chính mình; Giám đốc / Chủ / trưởng phòng của người đó; nhân viên thường và quản lý thường không", () => {
    const o = (nvId: string, pbId: string | null, cnId = A) => ({ nvId, pbId, cnId });
    expect(duocNhapGoiHo(tuVan, o("me", P1))).toBe(true); expect(duocNhapGoiHo(tuVan, o("khac", P1))).toBe(false);
    expect(duocNhapGoiHo(gd, o("khac", P1))).toBe(true); expect(duocNhapGoiHo(gd, o("khac", P1, B))).toBe(false);
    expect(duocNhapGoiHo(chu, o("khac", P1, B))).toBe(true);
    expect(duocNhapGoiHo(truongPhong, o("khac", P1))).toBe(true); expect(duocNhapGoiHo(truongPhong, o("khac", P2))).toBe(false);
    expect(duocNhapGoiHo(quanLy, o("khac", P1))).toBe(false); expect(duocNhapGoiHo(keToan, o("khac", P1))).toBe(false);
  });
});

describe("tần suất và hạn giờ suy từ cột giờ của tài liệu", () => {
  it("tần suất", () => {
    expect(tanSuatTuGio("trong ngày")).toBe("hang_ngay"); expect(tanSuatTuGio("hằng ngày (1 giờ)")).toBe("hang_ngay"); expect(tanSuatTuGio("cuối ngày (0,2 giờ)")).toBe("hang_ngay");
    expect(tanSuatTuGio("thứ 2 hằng tuần (17h00)")).toBe("thu_2");
    expect(tanSuatTuGio("khi có")).toBe("khi_co"); expect(tanSuatTuGio("khi được giao")).toBe("khi_co");
    expect(tanSuatTuGio("trong 15 phút kể từ khi có data (giờ làm việc)")).toBe("hang_ngay");
    expect(tanSuatTuGio("1 lần/tháng (2 giờ)")).toBe("dinh_ky"); expect(tanSuatTuGio("ngày 01-03 tháng sau")).toBe("dinh_ky"); expect(tanSuatTuGio("định kỳ")).toBe("dinh_ky"); expect(tanSuatTuGio("hằng tuần (trước 22h chủ nhật, tài liệu cũ)")).toBe("dinh_ky");
  });
  it("hạn giờ: giờ ghi rõ lấy đúng, không ghi giờ thì hạn mặc định (đầu ngày / cuối ngày theo vai), mục không hằng ngày không có hạn", () => {
    expect(hanGioTuGio("trước 09:00 (0,2 giờ)", "hang_ngay", "tu_van")).toBe("09:00");
    expect(hanGioTuGio("trước 21:00", "hang_ngay", "thu_ngan")).toBe("21:00");
    expect(hanGioTuGio("08:00 - 20:30", "hang_ngay", "telesales")).toBe("20:30");
    expect(hanGioTuGio("thứ 2 hằng tuần (0,2 giờ; tài liệu ghi 12h00 hoặc 17h00)", "thu_2", "tu_van")).toBe("17:00");
    expect(hanGioTuGio("đầu ngày (0,2 giờ)", "hang_ngay", "tu_van")).toBe("09:00");
    expect(hanGioTuGio("trong ngày", "hang_ngay", "tu_van")).toBe("17:30");
    expect(hanGioTuGio("trong ngày", "hang_ngay", "telesales")).toBe("20:30");
    expect(hanGioTuGio("cuối ngày", "hang_ngay", "thu_ngan")).toBe("21:00");
    expect(hanGioTuGio("khi có", "khi_co", "tri_lieu")).toBeNull(); expect(hanGioTuGio("1 lần/tháng", "dinh_ky", "tu_van")).toBeNull();
  });
  it("thứ trong tuần và ngày áp dụng: mục thứ 2 chỉ vào thứ 2", () => {
    expect(thuTrongTuan("2026-11-30")).toBe(1); expect(thuTrongTuan("2026-11-29")).toBe(0);
    expect(apDungNgay("thu_2", "2026-11-30")).toBe(true); expect(apDungNgay("thu_2", "2026-12-01")).toBe(false);
    expect(apDungNgay("hang_ngay", "2026-12-01")).toBe(true); expect(apDungNgay("khi_co", "2026-12-01")).toBe(false); expect(apDungNgay("dinh_ky", "2026-12-01")).toBe(false);
  });
});

const mc = (id: string, o: Partial<MucChecklist> = {}): MucChecklist => ({ id, thuTu: Number(id.replace(/\D/g, "")) || 0, gio: "", hanGio: null, noiDung: `Mục ${id}`, batBuoc: true, tanSuat: "hang_ngay", doBang: null, ...o });
const vao = (o: { ngay?: string; phut?: number | null; tick?: string[]; tuDo?: Record<string, DoTuDong> } = {}) => ({ ngay: o.ngay ?? "2026-12-01", phutHienTai: o.phut === undefined ? 600 : o.phut, tick: new Map((o.tick ?? []).map((i) => [i, "2026-12-01T03:00:00Z"] as const)), tuDo: new Map(Object.entries(o.tuDo ?? {})) });
const dtd = (xong: boolean): DoTuDong => ({ dat: xong ? 1 : 0, can: 1, xong, chiTiet: "x", nguon: "goi_cuoc" });

describe("tinhChecklist: % hoàn thành + cảnh báo quá giờ", () => {
  it("% = mục bắt buộc hằng ngày đã xong / mục bắt buộc hằng ngày; mục tự đo và tick tay cùng tính", () => {
    const muc = [mc("m1"), mc("m2"), mc("m3", { doBang: "goi_cuoc" }), mc("m4", { batBuoc: false })];
    const r = tinhChecklist(muc, vao({ tick: ["m1", "m4"], tuDo: { m3: dtd(true) } }));
    expect(r.tomTat).toMatchObject({ batBuoc: 3, batBuocXong: 2, tong: 4, tongXong: 3 });
    expect(r.tomTat.pct).toBeCloseTo(2 / 3, 5);
    expect(r.muc.find((m) => m.id === "m3")).toMatchObject({ tuDo: true, xong: true });
    expect(r.muc.find((m) => m.id === "m2")).toMatchObject({ tuDo: false, xong: false });
  });
  it("mục tự đo KHÔNG nhận tick tay (kể cả có dòng tick sót): chỉ kết quả đo quyết định", () => {
    const muc = [mc("m1", { doBang: "goi_cuoc" })];
    expect(tinhChecklist(muc, vao({ tick: ["m1"], tuDo: { m1: dtd(false) } })).tomTat.batBuocXong).toBe(0);
  });
  it("mục thứ 2, khi có việc, định kỳ KHÔNG vào mẫu số; thứ 2 chỉ áp dụng vào thứ 2 (và vẫn không bắt buộc)", () => {
    const muc = [mc("m1"), mc("m2", { tanSuat: "thu_2" }), mc("m3", { tanSuat: "khi_co" }), mc("m4", { tanSuat: "dinh_ky" })];
    const thu3 = tinhChecklist(muc, vao({ ngay: "2026-12-01", tick: ["m1"] }));
    expect(thu3.tomTat).toMatchObject({ batBuoc: 1, batBuocXong: 1, tong: 1 }); expect(thu3.muc.find((m) => m.id === "m2")!.apDung).toBe(false);
    const thu2 = tinhChecklist(muc, vao({ ngay: "2026-11-30", tick: ["m1"] }));
    expect(thu2.tomTat).toMatchObject({ batBuoc: 1, batBuocXong: 1, tong: 2 }); expect(thu2.muc.find((m) => m.id === "m2")).toMatchObject({ apDung: true, batBuocHomNay: false });
  });
  it("không có mục bắt buộc: pct = null, màu 'chua', không cảnh báo", () => {
    const r = tinhChecklist([mc("m1", { batBuoc: false, hanGio: "08:00" })], vao({ phut: 1200 }));
    expect(r.tomTat).toMatchObject({ pct: null, mau: "chua", treVang: 0, treDo: 0 });
  });
  it("cảnh báo: đúng hạn chưa vàng; quá hạn > 0 phút vàng; quá từ ngưỡng đỏ = đỏ; xong rồi thì không cảnh báo", () => {
    const muc = [mc("m1", { hanGio: "09:00" })];
    const trang = (phut: number, tick: string[] = []) => tinhChecklist(muc, vao({ phut, tick }));
    expect(trang(9 * 60).tomTat.mau).toBe("xanh"); expect(trang(9 * 60).muc[0].tre).toBe("khong");
    expect(trang(9 * 60 + 1).muc[0].tre).toBe("vang"); expect(trang(9 * 60 + 1).tomTat).toMatchObject({ mau: "vang", treVang: 1, treDo: 0 });
    expect(trang(9 * 60 + NGUONG_CHECKLIST.doPhut - 1).muc[0].tre).toBe("vang");
    expect(trang(9 * 60 + NGUONG_CHECKLIST.doPhut).muc[0].tre).toBe("do"); expect(trang(9 * 60 + NGUONG_CHECKLIST.doPhut).tomTat).toMatchObject({ mau: "do", treDo: 1 });
    expect(trang(23 * 60, ["m1"]).tomTat).toMatchObject({ mau: "xanh", treVang: 0, treDo: 0 });
  });
  it("mục không bắt buộc, không có hạn giờ, thứ 2 không phải thứ 2, hoặc không xét giờ (phut null) thì không cảnh báo; đỏ thắng vàng", () => {
    expect(tinhChecklist([mc("m1", { batBuoc: false, hanGio: "08:00" })], vao({ phut: 1200 })).muc[0].tre).toBe("khong");
    expect(tinhChecklist([mc("m1", { hanGio: null })], vao({ phut: 1400 })).muc[0].tre).toBe("khong");
    expect(tinhChecklist([mc("m1", { hanGio: "08:00" })], vao({ phut: null })).muc[0].tre).toBe("khong");
    expect(tinhChecklist([mc("m1", { tanSuat: "thu_2", hanGio: "08:00" })], vao({ ngay: "2026-12-01", phut: 1200 })).muc[0].tre).toBe("khong");
    const r = tinhChecklist([mc("m1", { hanGio: "09:00" }), mc("m2", { hanGio: "09:50" })], vao({ phut: 10 * 60 }));
    expect(r.tomTat).toMatchObject({ mau: "do", treDo: 1, treVang: 1 });
  });
  it("ghi lại thời điểm tick của mục tick tay", () => {
    const r = tinhChecklist([mc("m1")], vao({ tick: ["m1"] }));
    expect(r.muc[0].lucTick).toBe("2026-12-01T03:00:00Z");
  });
});

const dl = (o: Partial<DuLieuNgay> = {}): DuLieuNgay => ({ lienLac: [], lich: [], baoCao: new Set(), tay: new Map(), canDat: new Map(), ...o });
describe("đo tự động từ phần mềm", () => {
  it("liên lạc đếm KHÁCH/LEAD khác nhau (gọi 2 lần một khách chỉ tính 1) + số nhập tay; so với Cần đạt đã giao, không có thì mặc định 2023 theo vai", () => {
    const d = dl({ lienLac: [{ nv: "a", khoa: "k:1" }, { nv: "a", khoa: "k:1" }, { nv: "a", khoa: "l:9" }, { nv: "b", khoa: "k:2" }], tay: new Map([["a|goi_cuoc", 2]]) });
    expect(soGoiNgay("goi_cuoc", "a", d)).toEqual({ phanMem: 2, nhapTay: 2 });
    const r = doTuDong("goi_cuoc", { id: "a", vai: "tu_van" }, d)!;
    expect(r).toMatchObject({ dat: 4, can: 50, xong: false }); expect(r.chiTiet).toContain("nhập tay 2"); expect(r.chiTiet).toContain("mặc định theo checklist 2023");
    expect(doTuDong("goi_cuoc", { id: "a", vai: "tu_van" }, dl({ ...d, canDat: new Map([["a|goi_cuoc", 4]]) }))).toMatchObject({ can: 4, xong: true });
    expect(doTuDong("goi_cuoc", { id: "a", vai: "tri_lieu" }, d)).toMatchObject({ can: 30 });
  });
  it("Telesales: chưa có chỉ tiêu → không bịa số, xong khi đã làm ít nhất 1; có Cần đạt thì theo Cần đạt", () => {
    expect(doTuDong("goi_cuoc", { id: "t", vai: "telesales" }, dl())).toMatchObject({ can: null, xong: false });
    expect(doTuDong("goi_cuoc", { id: "t", vai: "telesales" }, dl({ lienLac: [{ nv: "t", khoa: "l:1" }] }))).toMatchObject({ can: null, xong: true });
    expect(doTuDong("goi_cuoc", { id: "t", vai: "telesales" }, dl({ lienLac: [{ nv: "t", khoa: "l:1" }], canDat: new Map([["t|goi_cuoc", 80]]) }))).toMatchObject({ can: 80, xong: false });
    expect(CHI_TIEU_GOI_MAC_DINH.goi_cuoc.telesales).toBeUndefined(); expect(CHI_TIEU_GOI_MAC_DINH.goi_lich.telesales).toBeUndefined();
  });
  it("chỉ tiêu mặc định chỉ đúng số tài liệu 2023: Tư vấn 50 + 7, Trị liệu 30 + 3; CSKH '4-5' và phút để trống", () => {
    expect(CHI_TIEU_GOI_MAC_DINH).toEqual({ goi_cuoc: { tu_van: 50, tri_lieu: 30 }, goi_lich: { tu_van: 7, tri_lieu: 3 }, goi_cskh: {}, goi_phut: {} });
    expect(chiTieuGoiNgay("goi_lich", "tu_van", null)).toEqual({ gia: 7, nguon: "mac_dinh_2023" });
    expect(chiTieuGoiNgay("goi_lich", "tu_van", 10)).toEqual({ gia: 10, nguon: "da_giao" });
    expect(chiTieuGoiNgay("goi_lich", "tu_van", 0)).toEqual({ gia: 7, nguon: "mac_dinh_2023" });
    expect(chiTieuGoiNgay("goi_cskh", "tri_lieu", null)).toEqual({ gia: null, nguon: "chua_co" });
    expect(chiTieuGoiNgay("goi_cuoc", null, null)).toEqual({ gia: null, nguon: "chua_co" });
  });
  it("lịch hẹn mới: chỉ lịch do mình tạo, không tính huỷ", () => {
    const d = dl({ lich: [{ taoBoi: "a", nvId: null, trangThai: "da_xac_nhan" }, { taoBoi: "a", nvId: null, trangThai: "huy" }, { taoBoi: "b", nvId: null, trangThai: "da_xac_nhan" }], tay: new Map([["a|goi_lich", 1]]) });
    expect(soGoiNgay("goi_lich", "a", d)).toEqual({ phanMem: 1, nhapTay: 1 });
    expect(doTuDong("goi_lich", { id: "a", vai: "tu_van" }, d)).toMatchObject({ dat: 2, can: 7, xong: false });
    expect(soGoiNgay("goi_phut", "a", dl({ tay: new Map([["a|goi_phut", 95]]) }))).toEqual({ phanMem: 0, nhapTay: 95 });
    expect(soGoiNgay("goi_cskh", "a", dl({ lienLac: [{ nv: "a", khoa: "k:1", loai: "sau_dieu_tri" }, { nv: "a", khoa: "k:2", loai: "nhac_lich" }] }))).toEqual({ phanMem: 1, nhapTay: 0 });
  });
  it("xác nhận lịch: còn lịch chưa xác nhận thì chưa xong, huỷ không tính, không có lịch thì xong; chỉ lịch của mình (trừ Giám đốc chi nhánh: cả chi nhánh)", () => {
    const lich = [{ taoBoi: "a", nvId: null, trangThai: "da_xac_nhan" }, { taoBoi: "a", nvId: null, trangThai: "chua_xac_nhan" }, { taoBoi: "z", nvId: "a", trangThai: "hoan_thanh" }, { taoBoi: "z", nvId: null, trangThai: "chua_xac_nhan" }, { taoBoi: "a", nvId: null, trangThai: "huy" }];
    expect(doTuDong("xac_nhan_lich", { id: "a", vai: "tu_van" }, dl({ lich }))).toMatchObject({ xong: false, dat: 2, can: 3 });
    expect(doTuDong("xac_nhan_lich", { id: "a", vai: "tu_van" }, dl({ lich: lich.filter((l) => l.trangThai !== "chua_xac_nhan") }))).toMatchObject({ xong: true });
    expect(doTuDong("xac_nhan_lich", { id: "q", vai: "tu_van" }, dl({ lich }))).toMatchObject({ xong: true, can: 0 });
    expect(doTuDong("xac_nhan_lich", { id: "q", vai: "quan_ly_chi_nhanh" }, dl({ lich }))).toMatchObject({ xong: false, can: 4 });
  });
  it("lịch có kết quả cuối ngày: còn lịch chờ/đang phục vụ thì chưa xong", () => {
    const l = (trangThai: string) => ({ taoBoi: "a", nvId: null, trangThai });
    expect(doTuDong("lich_ket_qua", { id: "a", vai: "tu_van" }, dl({ lich: [l("hoan_thanh"), l("khong_den"), l("huy")] }))).toMatchObject({ xong: true });
    for (const t of ["chua_xac_nhan", "da_xac_nhan", "cho_phuc_vu", "dang_phuc_vu"]) expect(doTuDong("lich_ket_qua", { id: "a", vai: "tu_van" }, dl({ lich: [l("hoan_thanh"), l(t)] }))).toMatchObject({ xong: false, dat: 1, can: 2 });
  });
  it("báo cáo ngày: xong khi đã nộp; mã lạ hoặc null = không đo (tick tay)", () => {
    expect(doTuDong("bao_cao_ngay", { id: "a", vai: "tu_van" }, dl({ baoCao: new Set(["a"]) }))).toMatchObject({ xong: true });
    expect(doTuDong("bao_cao_ngay", { id: "a", vai: "tu_van" }, dl())).toMatchObject({ xong: false });
    expect(doTuDong("khong_co", { id: "a", vai: "tu_van" }, dl())).toBeNull(); expect(doTuDong(null, { id: "a", vai: "tu_van" }, dl())).toBeNull();
  });
  it("trung bình mỗi ngày làm việc (KPI tháng)", () => {
    expect(trungBinhNgay(100, 4)).toBe(25); expect(trungBinhNgay(10, 3)).toBe(3.3); expect(trungBinhNgay(5, 0)).toBe(5); expect(trungBinhNgay(0, 10)).toBe(0);
  });
});

describe("seed rà từ Drive (supabase/seed) khớp bảng đo tự động và hệ chỉ số KPI", () => {
  const nguon = JSON.parse(readFileSync("supabase/seed/jd-checklist-nguon-drive-29-11-2026.json", "utf8")) as { jd: { vai: string }[]; checklist: { vai: string; muc: { gio: string; bat_buoc: boolean }[] }[]; chi_so_goi: { ma: string }[] };
  it("số lượng: 8 JD (1 bản cũ), 6 vai checklist, 66 mục, 18 chỉ số gọi", () => {
    expect(nguon.jd).toHaveLength(8); expect(nguon.checklist).toHaveLength(6); expect(nguon.checklist.reduce((s, c) => s + c.muc.length, 0)).toBe(66); expect(nguon.chi_so_goi).toHaveLength(18);
  });
  it("mọi chỉ định đo tự động trỏ đúng một mục có thật của đúng vai", () => {
    for (const [vai, m] of Object.entries(BANG_DO_TU_DONG)) { const c = nguon.checklist.find((x) => x.vai === vai); expect(c, vai).toBeTruthy(); for (const i of Object.keys(m)) expect(c!.muc[Number(i)], `${vai}#${i}`).toBeTruthy(); }
    expect(Object.values(BANG_DO_TU_DONG).reduce((s, m) => s + Object.keys(m).length, 0)).toBe(14);
  });
  it("mục bắt buộc hằng ngày = 44 theo tần suất suy từ tài liệu (mục thứ 2/khi có/định kỳ không tính)", () => {
    let dem = 0; for (const c of nguon.checklist) for (const m of c.muc) if (m.bat_buoc && tanSuatTuGio(m.gio) === "hang_ngay") dem++;
    expect(dem).toBe(44);
  });
  it("chỉ số gọi nối KPI: 4 mã, kiểu 'ngay' (số mỗi ngày), nằm trong MA_CHI_SO và khớp mã DB (^[a-z0-9_]{2,40}$)", () => {
    const g = NHOM_CHI_SO.find((x) => x.ma === "goi")!;
    expect(g.chiSo.map((c) => c.ma)).toEqual(["goi_cuoc", "goi_lich", "goi_cskh", "goi_phut"]);
    for (const c of g.chiSo) { expect(c.kieu).toBe("ngay"); expect(MA_CHI_SO).toContain(c.ma); expect(c.ma).toMatch(/^[a-z0-9_]{2,40}$/); expect(c.nhan).toMatch(/ngày/); }
  });
});

import { describe, expect, it } from "vitest";
import { dienGiaiTrung, dungMucKiem, quyetDinhTrung, type DongTrung } from "../src/lib/trung-lich";
import { docAnhChuKy, noiDungCamKet, noiDungCamKetMacDinh, tuCamCamKet } from "../src/lib/cam-ket";

// 0425: phần thuần của kiểm trùng lịch và phiếu cam kết thủ thuật.
const bd = new Date("2027-01-05T09:00:00+07:00"), kt = new Date("2027-01-05T10:00:00+07:00");
const dong = (o: Partial<DongTrung>): DongTrung => ({ muc: 0, loai: "bac_si", ten: "Nguyễn An", chan: true, khach: "Chị Hoa", bat_dau: bd.toISOString(), ket_thuc: kt.toISOString(), ...o });

describe("dựng mục kiểm trùng", () => {
  it("mỗi buổi lặp × mỗi khách là một mục; khách đi cùng có thời lượng riêng", () => {
    const b2 = { bd: new Date(bd.getTime() + 7 * 864e5), kt: new Date(kt.getTime() + 7 * 864e5) };
    const m = dungMucKiem([{ bd, kt }, b2], { nv: "bs", phong: "Phòng laser", dv: ["d1"] }, [{ nhanVienId: "ktv", phong: null, dichVuIds: ["d2"], thoiLuong: 30 }]);
    expect(m.map((x) => x.i)).toEqual([0, 1, 2, 3]);
    expect(m[1]).toMatchObject({ nv: "ktv", dv: ["d2"], kt: new Date(bd.getTime() + 30 * 60000).toISOString() });
    expect(m[2]).toMatchObject({ nv: "bs", phong: "Phòng laser", bd: b2.bd.toISOString() });
  });
});

describe("diễn giải và quyết định trùng", () => {
  it("bác sĩ / máy vào chặn, chuyên viên / chỗ vào cảnh báo; câu lặp gộp lại", () => {
    const kq = dienGiaiTrung([dong({}), dong({ muc: 1 }), dong({ loai: "may", ten: "Máy Pico" }), dong({ loai: "nhan_vien", ten: "KTV Bình", chan: false }), dong({ loai: "cho", ten: "Phòng laser", chan: false })]);
    expect(kq.chan).toEqual(["Bác sĩ Nguyễn An đã có lịch: Chị Hoa 09:00–10:00 ngày 05/01", "Máy Pico đang bận: Chị Hoa 09:00–10:00 ngày 05/01"]);
    expect(kq.canhBao).toHaveLength(2);
    expect(kq.canhBao[1]).toContain("Phòng laser đã đủ khách");
  });
  it("chặn cứng: lễ tân không qua được; quản lý qua được khi có lý do", () => {
    const kq = { chan: ["x"], canhBao: [] };
    expect(quyetDinhTrung(kq, { duocBoQua: false, lyDo: "khách VIP", vanDat: true })).toMatchObject({ dung: true });
    expect(quyetDinhTrung(kq, { duocBoQua: true, lyDo: "", vanDat: true })).toMatchObject({ dung: true });
    expect(quyetDinhTrung(kq, { duocBoQua: true, lyDo: "Bác sĩ làm 2 khách nhanh", vanDat: true })).toEqual({ dung: false, boQua: true });
  });
  it("chỉ cảnh báo: phải bấm Vẫn đặt trùng; không trùng thì lưu luôn", () => {
    const kq = { chan: [], canhBao: ["y"] };
    expect(quyetDinhTrung(kq, { duocBoQua: false, lyDo: "", vanDat: false })).toMatchObject({ dung: true });
    expect(quyetDinhTrung(kq, { duocBoQua: false, lyDo: "", vanDat: true })).toEqual({ dung: false, boQua: false });
    expect(quyetDinhTrung({ chan: [], canhBao: [] }, { duocBoQua: false, lyDo: "", vanDat: false })).toEqual({ dung: false, boQua: false });
  });
});

describe("nội dung cam kết", () => {
  it("mẫu chung: xưng khách là chị, không có từ cấm, có tên phòng khám + số giấy phép", () => {
    const t = noiDungCamKetMacDinh("Laser Pico");
    expect(tuCamCamKet(t)).toBeNull();
    expect(t).toMatch(/Chị /);
    expect(t).not.toMatch(/\bbạn\b/i);
    expect(t).toContain("Laser Pico");
    expect(t).toContain("1233/NA-GPHĐ");
  });
  it("bắt từ cấm, kể cả nằm trong từ ghép", () => {
    for (const x of ["Hiệu quả nhất", "Duy nhất tại Vinh", "An toàn 100%", "Cam kết HẾT NÁM", "thống nhất"]) expect(tuCamCamKet(x)).not.toBeNull();
    expect(tuCamCamKet("Chị đã được giải thích rõ")).toBeNull();
  });
  it("mẫu riêng của dịch vụ đi theo phiên bản DB; trống thì về mẫu chung phiên bản 0", () => {
    expect(noiDungCamKet({ ten: "HIFU", cam_ket_noi_dung: "  Nội dung riêng  ", cam_ket_phien_ban: 3 })).toEqual({ noiDung: "Nội dung riêng", phienBan: 3 });
    expect(noiDungCamKet({ ten: "HIFU", cam_ket_noi_dung: null, cam_ket_phien_ban: 2 }).phienBan).toBe(0);
  });
  it("ảnh chữ ký: chỉ nhận PNG thật, đủ lớn, không quá 400 KB", () => {
    const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(500, 1)]);
    expect(Buffer.isBuffer(docAnhChuKy(`data:image/png;base64,${png.toString("base64")}`))).toBe(true);
    expect(docAnhChuKy("")).toMatch(/Chưa có chữ ký/);
    expect(docAnhChuKy(`data:image/png;base64,${Buffer.alloc(500, 1).toString("base64")}`)).toMatch(/không hợp lệ/);
    expect(docAnhChuKy(`data:image/png;base64,${Buffer.concat([png, Buffer.alloc(410 * 1024)]).toString("base64")}`)).toMatch(/quá lớn/);
  });
});

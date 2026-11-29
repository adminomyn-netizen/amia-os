import { describe, expect, it } from "vitest";
import { baoCaoHangNgay, chonThangKpi, ketQuaChot, ngayLamViec, nhanNgay, taoCanhBao, tinhNgayQua, tinhTienDo, timKhachTrung, type VaoCanhBao } from "@/lib/kpi-muc-tieu-tinh";

describe("KPI mục tiêu: ngày làm việc và ngày đã qua", () => {
  it("chưa đặt số ngày làm việc thì dùng số ngày lịch (không trừ ngày lễ)", () => {
    expect(ngayLamViec(null, 30)).toBe(30);
    expect(ngayLamViec(undefined, 31)).toBe(31);
    expect(ngayLamViec(26, 31)).toBe(26);
    expect(ngayLamViec(0, 30)).toBe(30);
    expect(ngayLamViec(40, 30)).toBe(30);
  });
  it("ngày đã qua = số ngày lịch đã qua x ngày làm / ngày lịch, làm tròn, tối đa bằng ngày làm", () => {
    expect(tinhNgayQua(0, 26, 31)).toBe(0);
    expect(tinhNgayQua(10, 26, 31)).toBe(8);   // 8,39
    expect(tinhNgayQua(15, 26, 31)).toBe(13);  // 12,58
    expect(tinhNgayQua(31, 26, 31)).toBe(26);
    expect(tinhNgayQua(45, 26, 31)).toBe(26);
    expect(tinhNgayQua(12, 30, 30)).toBe(12);  // chưa đặt: đúng số ngày lịch
  });
  it("chọn tháng bất kỳ, không bị ép về tháng 11", () => {
    expect(chonThangKpi("2026-10", "2026-11-29")).toEqual({ nam: 2026, thang: 10, khoa: "2026-10" });
    expect(chonThangKpi("2025-03", "2026-11-29").khoa).toBe("2025-03");
    expect(chonThangKpi("abc", "2026-11-29").khoa).toBe("2026-11");
    expect(chonThangKpi("2023-12", "2026-12-02").khoa).toBe("2026-12");
    expect(chonThangKpi(undefined, "2027-01-05").khoa).toBe("2027-01");
  });
});

describe("KPI mục tiêu: tiến độ với số ngày làm việc đặt tay", () => {
  const mt = 3_000_000_000;
  it("tháng 10 chị Thuý: 26 ngày làm, đã qua 10/31 ngày lịch = 8 ngày làm", () => {
    const ngayLam = 26, ngayQua = tinhNgayQua(10, ngayLam, 31);
    const t = tinhTienDo(mt, 362_810_000, { ngayLam, ngayQua });
    expect(t.mucTieuNgay).toBeCloseTo(mt / 26, 2);
    expect(t.luyKeMucTieu).toBeCloseTo(mt * 8 / 26, 2);
    expect(t.pct).toBeCloseTo(0.1209, 3);
    expect(t.trangThai).toBe("cham");
    expect(t.canMoiNgay).toBeCloseTo((mt - 362_810_000) / 18, 2);
  });
  it("đạt mục tiêu thì cần mỗi ngày = 0; chưa đặt mục tiêu thì 'chua'", () => {
    expect(tinhTienDo(100, 120, { ngayLam: 26, ngayQua: 5 }).trangThai).toBe("dat");
    expect(tinhTienDo(null, 50, { ngayLam: 26, ngayQua: 5 }).trangThai).toBe("chua");
  });
});

describe("Báo cáo hằng ngày theo mẫu chị Thuý", () => {
  const ngayThang = Array.from({ length: 31 }, (_, i) => `2026-10-${String(i + 1).padStart(2, "0")}`);
  const thu = ngayThang.map((_, i) => (i < 3 ? [20_600_000, 31_000_000, 42_690_000][i] : 0));
  const dong = baoCaoHangNgay({ ngayThang, homNay: "2026-10-03", mucTieu: 3_000_000_000, ngayLam: 26, thu, soDon: ngayThang.map(() => 2) });
  it("nhãn ngày T2..CN dd/mm", () => {
    expect(nhanNgay("2026-10-01")).toBe("T5 01/10");
    expect(nhanNgay("2026-10-04")).toBe("CN 04/10");
    expect(dong[0].nhan).toBe("T5 01/10");
  });
  it("lũy kế doanh thu cộng dồn, ngày chưa đến để trống số thực", () => {
    expect(dong[2].luyKeThu).toBe(94_290_000);
    expect(dong[3].denNgay).toBe(false);
    expect(dong[3].thucThu).toBe(0);
    expect(dong[3].soDon).toBe(0);
  });
  it("chỉ tiêu ngày = mục tiêu / 26; lũy kế chỉ tiêu cuối tháng đúng bằng mục tiêu (không vượt)", () => {
    expect(dong[0].chiTieuNgay).toBeCloseTo(3_000_000_000 / 26, 2);
    expect(dong[30].luyKeChiTieu).toBeCloseTo(3_000_000_000, 2);
    expect(dong[29].luyKeChiTieu).toBeLessThanOrEqual(3_000_000_000);
    expect(dong[2].chenh).toBeCloseTo(94_290_000 - dong[2].luyKeChiTieu, 2);
    expect(dong[2].pct).toBeCloseTo(94_290_000 / dong[2].luyKeChiTieu, 6);
  });
  it("chưa có mục tiêu thì chỉ tiêu 0 và % 0", () => {
    const d = baoCaoHangNgay({ ngayThang, homNay: "2026-10-03", mucTieu: null, ngayLam: 31, thu, soDon: [] });
    expect(d[0].chiTieuNgay).toBe(0);
    expect(d[2].pct).toBe(0);
  });
});

describe("Khách mục tiêu trùng và kết quả chốt", () => {
  const k = (id: string, nv: string, khachId: string | null, sdt: string | null, ngay = "2026-11-10") => ({ id, nhanVienId: nv, khachId, sdt, ngay });
  it("2 người cùng khach_id trong một ngày là trùng", () => {
    const t = timKhachTrung([k("a", "bich", "K1", null), k("b", "thuong", "K1", null), k("c", "bich", "K2", null)]);
    expect([...t.keys()].sort()).toEqual(["a", "b"]);
    expect(t.get("a")).toEqual(["thuong"]);
  });
  it("cùng số điện thoại (khác cách gõ) cũng trùng; khác ngày thì không", () => {
    const t = timKhachTrung([k("a", "bich", null, "0912 345 678"), k("b", "thuong", null, "+84912345678"), k("c", "hue", null, "0912345678", "2026-11-11")]);
    expect([...t.keys()].sort()).toEqual(["a", "b"]);
  });
  it("một người ghi 2 lần cùng khách không bị tính là trùng; số quá ngắn không dùng để so", () => {
    expect(timKhachTrung([k("a", "bich", "K1", null), k("b", "bich", "K1", null)]).size).toBe(0);
    expect(timKhachTrung([k("a", "bich", null, "123"), k("b", "thuong", null, "123")]).size).toBe(0);
  });
  it("đã chốt khi khách có thực thu > 0", () => {
    expect(ketQuaChot("K1", { K1: 5_000_000 })).toEqual({ chot: true, thucDat: 5_000_000 });
    expect(ketQuaChot("K2", { K1: 5_000_000 })).toEqual({ chot: false, thucDat: 0 });
    expect(ketQuaChot(null, { K1: 1 })).toEqual({ chot: false, thucDat: 0 });
  });
});

describe("Khối Cần kiểm soát", () => {
  const goc: VaoCanhBao = { khoa: "2026-10", hom: "2026-11-29", gioVN: 9, mucTieuCn: 3e9, mucTieuCnRieng: 3e9, tongMucTieuNguoi: 1.64e9, soDongMucTieu: 9, soNgayLamDat: true, choXacNhan: false, chuaGanNguoi: 0, ngayLam: 26, ngayQua: 26, ngayLich: 31,
    nguoi: [{ ten: "A", mucTieu: 100, tong: 0 }, { ten: "B", mucTieu: 100, tong: 50 }], khachHomNay: 0, soCapTrung: 0, ngayTrungGanNhat: null };
  const ma = (v: VaoCanhBao) => taoCanhBao(v).map((c) => c.ma);
  it("tổng mục tiêu người lệch mục tiêu chi nhánh: báo đúng số chênh", () => {
    const c = taoCanhBao(goc).find((x) => x.ma === "lech-muc-tieu")!;
    expect(c.chu).toContain("1.360.000.000đ");
  });
  it("tổng cá nhân CAO hơn chi nhánh (chồng chéo theo email HCNS): chỉ mức thông tin, không phải lỗi đỏ", () => {
    const c = taoCanhBao({ ...goc, tongMucTieuNguoi: 2.91e9, mucTieuCn: 2.5e9, mucTieuCnRieng: 2.5e9 }).find((x) => x.ma === "lech-muc-tieu")!;
    expect(c.muc).toBe("tram"); expect(c.chu).toContain("chồng chéo"); expect(c.chu).toContain("410.000.000đ");
    expect(taoCanhBao(goc).find((x) => x.ma === "lech-muc-tieu")!.muc).toBe("cho");   // thấp hơn: vẫn là lưu ý
  });
  it("người có mục tiêu mà thực đạt 0 sau 1/3 tháng", () => {
    expect(taoCanhBao(goc).find((x) => x.ma === "khong-doanh-so")!.chu).toContain("A");
    expect(ma({ ...goc, ngayQua: 8 })).not.toContain("khong-doanh-so");
    expect(ma({ ...goc, ngayQua: 9 })).toContain("khong-doanh-so");
  });
  it("chưa có mục tiêu chi nhánh; chưa đặt ngày làm việc", () => {
    expect(ma({ ...goc, mucTieuCn: null, mucTieuCnRieng: null, soDongMucTieu: 0 })).toContain("chua-co-muc-tieu");
    expect(ma({ ...goc, soNgayLamDat: false })).toContain("chua-dat-ngay-lam");
  });
  it("hôm nay chưa có khách mục tiêu chỉ báo sau 10h và chỉ ở tháng hiện tại", () => {
    const nay = { ...goc, khoa: "2026-11", ngayQua: 1 };
    expect(ma({ ...nay, gioVN: 9 })).not.toContain("chua-co-khach-hom-nay");
    expect(ma({ ...nay, gioVN: 10 })).toContain("chua-co-khach-hom-nay");
    expect(ma({ ...goc, gioVN: 15 })).not.toContain("chua-co-khach-hom-nay");
  });
  it("khách trùng có liên kết sang ngày trùng gần nhất", () => {
    const c = taoCanhBao({ ...goc, soCapTrung: 2, ngayTrungGanNhat: "2026-10-05" }).find((x) => x.ma === "khach-trung")!;
    expect(c.href).toBe("/bao-cao/kpi/khach-muc-tieu?ngay=2026-10-05");
  });
});

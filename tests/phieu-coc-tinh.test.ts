import { describe, expect, it } from "vitest";
import { chonLichChoCoc, doiChieuCocThieuPhieu, ghiChuLichCoc, locLichUngVien, type LichCoc } from "../src/lib/phieu-coc-tinh";

// Rà soát T02: phiếu cọc gắn đúng lịch (đúng khách + đúng cơ sở), nhiều lịch không tự chọn, lịch huỷ không chọn.
const BAY_GIO = Date.parse("2026-12-24T03:00:00.000Z");
const gio = (h: number) => new Date(BAY_GIO + h * 3600e3).toISOString();
const l = (id: string, them: Partial<LichCoc> = {}): LichCoc => ({ id, khach_id: "k1", chi_nhanh_id: "cnA", bat_dau: gio(24), trang_thai: "da_xac_nhan", huy_luc: null, la_lich_su: false, ...them });
const chon = (ungVien: LichCoc[], lichDon: LichCoc | null = null, lichDonId: string | null = lichDon?.id ?? null) =>
  chonLichChoCoc({ khachId: "k1", chiNhanhId: "cnA", lichDonId, lichDon, ungVien, bayGioMs: BAY_GIO });

describe("chọn lịch gắn phiếu cọc", () => {
  it("khách có hai lịch ở hai cơ sở: chỉ lấy lịch của cơ sở hoá đơn", () => {
    const k = chon([l("lB", { chi_nhanh_id: "cnB", bat_dau: gio(2) }), l("lA")]);
    expect(k).toEqual({ lichId: "lA", lyDo: "mot_lich", soUngVien: 1 });
  });
  it("chỉ có lịch ở cơ sở khác: không gắn lịch", () => {
    expect(chon([l("lB", { chi_nhanh_id: "cnB" })])).toEqual({ lichId: null, lyDo: "khong_lich", soUngVien: 0 });
  });
  it("nhiều lịch cùng cơ sở, đơn không chọn lịch: KHÔNG tự chọn, có câu báo cần chọn", () => {
    const k = chon([l("l1", { bat_dau: gio(2) }), l("l2", { bat_dau: gio(48) })]);
    expect(k).toEqual({ lichId: null, lyDo: "nhieu_lich", soUngVien: 2 });
    expect(ghiChuLichCoc(k)).toMatch(/2 lịch sắp tới/);
  });
  it("lịch đã huỷ / trạng thái huỷ / lịch sử / lịch của khách khác / lịch quá cũ không được chọn", () => {
    const ds = [l("huy1", { huy_luc: gio(-1) }), l("huy2", { trang_thai: "huy" }), l("ls", { la_lich_su: true }), l("kh", { khach_id: "k2" }), l("cu", { bat_dau: gio(-4) }), l("xong", { trang_thai: "hoan_thanh" }), l("ok")];
    expect(locLichUngVien(ds, "k1", "cnA", BAY_GIO).map((x) => x.id)).toEqual(["ok"]);
    expect(chon(ds).lichId).toBe("ok");
  });
  it("lịch bắt đầu trong vòng 3 giờ trước vẫn tính", () => {
    expect(chon([l("vua", { bat_dau: gio(-2) })]).lichId).toBe("vua");
  });
  it("lịch thu ngân chọn trên đơn: dùng đúng lịch đó dù có lịch khác (kể cả đã chuyển hoàn thành)", () => {
    const k = chon([l("l1", { bat_dau: gio(2) }), l("l2")], l("don", { trang_thai: "hoan_thanh", bat_dau: gio(-30) }));
    expect(k).toEqual({ lichId: "don", lyDo: "lich_don", soUngVien: 2 });
  });
  it("lịch trên đơn thuộc cơ sở khác / khách khác / đã huỷ: để trống, KHÔNG lấy lịch khác", () => {
    for (const sai of [l("don", { chi_nhanh_id: "cnB" }), l("don", { khach_id: "k2" }), l("don", { huy_luc: gio(-1) }), l("don", { trang_thai: "huy" })]) {
      const k = chon([l("l1")], sai);
      expect(k).toEqual({ lichId: null, lyDo: "lich_don_sai", soUngVien: 1 });
      expect(ghiChuLichCoc(k)).not.toBe("");
    }
  });
  it("lịch trên đơn không tìm thấy (đã xoá): để trống", () => {
    expect(chon([l("l1")], null, "mat").lyDo).toBe("lich_don_sai");
  });
});

describe("đối chiếu cọc thiếu phiếu", () => {
  it("phân biệt thiếu thẻ và thiếu phiếu; dòng đủ hoặc tiền 0 bỏ qua", () => {
    const dong = [{ dongId: "d1", hoaDonId: "h1", soTien: 1e6 }, { dongId: "d2", hoaDonId: "h1", soTien: 2e6 }, { dongId: "d3", hoaDonId: "h2", soTien: 5e5 }, { dongId: "d4", hoaDonId: "h2", soTien: 0 }];
    const the = [{ id: "t1", hoa_don_dong_id: "d1" }, { id: "t2", hoa_don_dong_id: "d2" }, { id: "t4", hoa_don_dong_id: "d4" }];
    expect(doiChieuCocThieuPhieu(dong, the, [{ the_id: "t1" }])).toEqual([
      { dongId: "d2", hoaDonId: "h1", soTien: 2e6, theId: "t2", thieu: "phieu" },
      { dongId: "d3", hoaDonId: "h2", soTien: 5e5, theId: null, thieu: "the" },
    ]);
  });
});

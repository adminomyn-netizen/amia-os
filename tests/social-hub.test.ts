import { describe, expect, it } from "vitest";
import { anSdt, hangCuaLead, kiemLyDo, locHopThu, phanLoaiTimKhach, tinhTraLoi, tomTatVanHanh, type DongHopThu } from "@/lib/social-hub";

const boDau = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const t = (id: string, huong: string, luc: string) => ({ hoi_thoai_id: id, huong, tao_luc: luc });

describe("tinhTraLoi", () => {
  it("chưa trả lời khi tin cuối là của khách, mốc chờ = tin khách đầu sau lần trang trả lời", () => {
    const m = tinhTraLoi([t("a", "den", "2026-12-26T01:00:00Z"), t("a", "di", "2026-12-26T01:05:00Z"), t("a", "den", "2026-12-26T02:00:00Z"), t("a", "den", "2026-12-26T02:10:00Z"), t("b", "den", "2026-12-26T01:00:00Z"), t("b", "di", "2026-12-26T01:01:00Z")]);
    expect(m.get("a")).toEqual({ chuaTraLoi: true, khachChoTu: "2026-12-26T02:00:00Z", tinCuoiHuong: "den" });
    expect(m.get("b")?.chuaTraLoi).toBe(false);
  });
});

describe("locHopThu", () => {
  const h = (o: Partial<DongHopThu>): DongHopThu => ({ id: "x", kenh: "messenger", ten_khach: "Nguyễn Lan", tin_cuoi: "Giá trị liệu mụn", sdt: "0912345678", chua_doc: 0, khach_id: null, lead_id: null, owner_id: null, chuaTraLoi: false, ...o });
  const ds = [h({ id: "1", chuaTraLoi: true }), h({ id: "2", chua_doc: 2, owner_id: "nv1", lead_id: "l" }), h({ id: "3", khach_id: "k", ten_khach: "Trần Hoa" })];
  it("chưa đọc khác chưa trả lời", () => {
    expect(locHopThu(ds, { loc: "chua_tra_loi", boDau }).map((x) => x.id)).toEqual(["1"]);
    expect(locHopThu(ds, { loc: "chua_doc", boDau }).map((x) => x.id)).toEqual(["2"]);
  });
  it("của tôi / chưa giao / chưa nối / tìm không dấu và 3 số cuối", () => {
    expect(locHopThu(ds, { loc: "cua_toi", toi: "nv1", boDau }).map((x) => x.id)).toEqual(["2"]);
    expect(locHopThu(ds, { loc: "chua_giao", boDau }).map((x) => x.id)).toEqual(["1", "3"]);
    expect(locHopThu(ds, { loc: "chua_noi", boDau }).map((x) => x.id)).toEqual(["1"]);
    expect(locHopThu(ds, { loc: "tat_ca", q: "tran", boDau }).map((x) => x.id)).toEqual(["3"]);
    expect(locHopThu(ds, { loc: "tat_ca", q: "678", boDau })).toHaveLength(3);
  });
});

describe("che và kiểm", () => {
  it("che SĐT", () => { expect(anSdt("0912345678")).toBe("0912***678"); expect(anSdt(null)).toBeNull(); });
  it("lý do bắt buộc 5–500 ký tự", () => { expect(kiemLyDo("  ok ")).not.toBeNull(); expect(kiemLyDo("Khách gửi SĐT")).toBeNull(); });
  it("tìm khách: SĐT hoặc mã, không nhận tên", () => {
    const chuan = (s: string) => s.replace(/\D/g, "").replace(/^84/, "0");
    expect(phanLoaiTimKhach("+84 912 345 678", chuan)).toEqual({ sdt: "0912345678" });
    expect(phanLoaiTimKhach("kh00123", chuan)).toEqual({ ma: "KH00123" });
    expect(phanLoaiTimKhach("Nguyễn Lan", chuan)).toBeNull();
  });
});

describe("hangCuaLead", () => {
  const goc = { id: "l", ket_qua: "open", owner_id: null, trang_thai_phan_bo: "cho_tiep_nhan", nhac_som_nhat: null, han_tac_vu: null, hen_sap_toi: null, da_dat_lich: false, chua_tra_loi: true };
  it("lead mở: nhiều hàng; lead đóng chỉ ở Đã đóng", () => {
    expect(hangCuaLead(goc, "2026-12-26T00:00:00Z")).toEqual(["chua_phan", "can_tra_loi", "can_hen"]);
    expect(hangCuaLead({ ...goc, owner_id: "a", chua_tra_loi: false, hen_sap_toi: "2026-12-27T01:00:00Z", da_dat_lich: true, nhac_som_nhat: "2026-12-25T00:00:00Z" }, "2026-12-26T00:00:00Z")).toEqual(["den_han", "khach_hen"]);
    expect(hangCuaLead({ ...goc, ket_qua: "won" }, "2026-12-26T00:00:00Z")).toEqual(["da_dong"]);
  });
});

describe("tomTatVanHanh", () => {
  it("hội thoại mới theo tin đầu tiên, phản hồi đầu trung vị", () => {
    const v = tomTatVanHanh([
      t("cu", "den", "2026-11-01T00:00:00Z"), t("cu", "den", "2026-12-10T00:00:00Z"),
      t("m1", "den", "2026-12-10T00:00:00Z"), t("m1", "di", "2026-12-10T00:10:00Z"),
      t("m2", "den", "2026-12-11T00:00:00Z"), t("m2", "di", "2026-12-11T00:30:00Z"),
      t("m3", "den", "2026-12-12T00:00:00Z"),
    ], "2026-12-01T00:00:00Z", "2026-12-31T00:00:00Z");
    expect(v.hoiThoaiMoi.sort()).toEqual(["m1", "m2", "m3"]);
    expect(v.daTraLoi).toBe(2);
    expect(v.phanHoiTrungViPhut).toBe(20);
  });
});

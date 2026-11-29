import { describe, expect, it } from "vitest";
import { gomGoiNgay, sapGoiNgay, tongGoiNgay, type VaoGoiNgay } from "@/lib/bao-cao-goi-ngay-tinh";

const vaoRong: VaoGoiNgay = { cuocGoi: [], lead: [], lichTao: [], lichDen: [], thu: [], tay: [], ghiChu: [], tuVan: [] };
const lay = (ds: ReturnType<typeof gomGoiNgay>, nv: string) => ds.find((d) => d.nv === nv)!;

describe("gomGoiNgay", () => {
  it("người không có hoạt động vẫn có dòng toàn số 0", () => {
    const ds = gomGoiNgay(vaoRong, ["a", "b"]);
    expect(ds).toHaveLength(2);
    expect(lay(ds, "a")).toMatchObject({ khachGoi: 0, tongGhi: 0, lichDat: 0, thucThu: 0 });
  });
  it("đếm khách khác nhau, kết quả theo lần ghi MỚI NHẤT của khách trong ngày", () => {
    const ds = gomGoiNgay({
      ...vaoRong,
      cuocGoi: [
        { nv: "a", khach: "k1", trangThai: "khong_nghe_may" },
        { nv: "a", khach: "k1", trangThai: "da_dat_lich" }, // gọi lại lần 2, đã đặt lịch
        { nv: "a", khach: "k2", trangThai: "tu_choi" },
        { nv: "b", khach: "k1", trangThai: "da_lien_lac" }, // người khác cùng khách: tính riêng cho b
      ],
    }, ["a", "b"]);
    expect(lay(ds, "a")).toMatchObject({ khachGoi: 2, daDatLich: 1, tuChoi: 1, khongNgheMay: 0, tongGhi: 2 });
    expect(lay(ds, "b")).toMatchObject({ khachGoi: 1, daLienLac: 1 });
  });
  it("lead đếm khác nhau theo người, cộng vào tổng ghi", () => {
    const ds = gomGoiNgay({ ...vaoRong, lead: [{ nv: "a", lead: "l1" }, { nv: "a", lead: "l1" }, { nv: "a", lead: "l2" }], cuocGoi: [{ nv: "a", khach: "k1", trangThai: "da_lien_lac" }] }, ["a"]);
    expect(lay(ds, "a")).toMatchObject({ leadLienLac: 2, khachGoi: 1, tongGhi: 3 });
  });
  it("lịch đặt đếm mọi lịch, khách đến đếm khách khác nhau, thực thu cộng và làm tròn, nhập tay tách riêng", () => {
    const ds = gomGoiNgay({
      ...vaoRong,
      lichTao: [{ nv: "a", khach: "k1" }, { nv: "a", khach: "k1" }, { nv: "a", khach: null }],
      lichDen: [{ nv: "a", khach: "k1" }, { nv: "a", khach: "k1" }, { nv: "a", khach: "k2" }],
      thu: [{ nv: "a", tien: 1000000.4 }, { nv: "a", tien: 500000.4 }],
      tay: [{ nv: "a", soLuong: 7 }],
    }, ["a"]);
    expect(lay(ds, "a")).toMatchObject({ lichDat: 3, khachDen: 2, thucThu: 1500001, nhapTay: 7, tongGhi: 0 });
  });
  it("người ngoài danh sách nhưng có số vẫn không bị rơi", () => {
    const ds = gomGoiNgay({ ...vaoRong, lichTao: [{ nv: "z", khach: "k" }] }, ["a"]);
    expect(lay(ds, "z").lichDat).toBe(1);
  });
});

describe("tongGoiNgay và sapGoiNgay", () => {
  it("cộng đủ cột; người chưa ghi gì xuống cuối", () => {
    const ds = gomGoiNgay({ ...vaoRong, cuocGoi: [{ nv: "b", khach: "k1", trangThai: "da_lien_lac" }, { nv: "b", khach: "k2", trangThai: "da_lien_lac" }], lichTao: [{ nv: "a", khach: "k" }], thu: [{ nv: "a", tien: 100 }, { nv: "b", tien: 50 }] }, ["a", "b", "c"]);
    expect(sapGoiNgay(ds).map((d) => d.nv)).toEqual(["b", "a", "c"]);
    expect(tongGoiNgay(ds)).toMatchObject({ khachGoi: 2, lichDat: 1, thucThu: 150, tongGhi: 2 });
  });
});

describe("ghi chú, tư vấn, khách được chăm sóc", () => {
  it("đếm khách khác nhau và hợp khách của gọi, ghi chú, tư vấn, lịch hẹn", () => {
    const ds = gomGoiNgay({
      ...vaoRong,
      cuocGoi: [{ nv: "a", khach: "k1", trangThai: "da_lien_lac" }],
      ghiChu: [{ nv: "a", khach: "k1" }, { nv: "a", khach: "k1" }, { nv: "a", khach: "k2" }],
      tuVan: [{ nv: "a", khach: "k3" }, { nv: "b", khach: "k3" }],
      lichTao: [{ nv: "a", khach: "k3" }, { nv: "a", khach: null }],
    }, ["a", "b"]);
    expect(lay(ds, "a")).toMatchObject({ ghiChu: 2, tuVan: 1, lichDat: 2, khachCs: 3 });
    expect(lay(ds, "b")).toMatchObject({ ghiChu: 0, tuVan: 1, khachCs: 1 });
    expect(tongGoiNgay(ds)).toMatchObject({ ghiChu: 2, tuVan: 2, khachCs: 4 });
  });
});

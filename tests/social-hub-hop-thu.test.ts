import { describe, expect, it } from "vitest";
import { cheSdtTrongChu, chuCaiDau, gioNgan, goiYViecTiep, locHopThu, soMau, type DongHopThu, type NguCanhGoiY } from "@/lib/social-hub";

const boDau = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const goc: NguCanhGoiY = { chuaTraLoi: false, phutCho: null, coSdt: false, coKhach: false, lead: null, henSapToi: null, goiConBuoi: [], ngayTuLanDenCuoi: null, tinKhachGanDay: [] };
const ma = (c: Partial<NguCanhGoiY>) => goiYViecTiep({ ...goc, ...c }).map((g) => g.ma);

describe("ảnh đại diện + giờ ngắn", () => {
  it("chữ cái đầu và màu cố định theo tên", () => {
    expect(chuCaiDau("Nguyễn Thị An")).toBe("NA");
    expect(chuCaiDau("Lan")).toBe("LA");
    expect(chuCaiDau(null)).toBe("?");
    expect(soMau("Nguyễn Thị An", 6)).toBe(soMau("Nguyễn Thị An", 6));
  });
  it("hôm nay ghi giờ VN, hôm qua, thứ trong tuần, xa hơn ngày/tháng", () => {
    const bayGio = Date.parse("2026-12-26T09:00:00Z"); // 16:00 VN thứ Bảy
    expect(gioNgan("2026-12-26T03:05:00Z", bayGio)).toBe("10:05");
    expect(gioNgan("2026-12-25T18:00:00Z", bayGio)).toBe("01:00"); // 01:00 sáng 26/12 giờ VN vẫn là hôm nay
    expect(gioNgan("2026-12-25T03:00:00Z", bayGio)).toBe("Hôm qua");
    expect(gioNgan("2026-12-22T03:00:00Z", bayGio)).toBe("T3");
    expect(gioNgan("2026-12-10T03:00:00Z", bayGio)).toBe("10/12");
    expect(gioNgan(null, bayGio)).toBe("");
  });
});

describe("gợi ý việc tiếp theo", () => {
  it("khách chờ lâu → trả lời trước tiên", () => {
    expect(ma({ chuaTraLoi: true, phutCho: 45 })[0]).toBe("tra_loi");
    expect(ma({ chuaTraLoi: true, phutCho: 3 })).not.toContain("tra_loi");
  });
  it("hỏi giá chưa để số → xin SĐT (gấp); có số chưa lead → tạo lead", () => {
    const g = goiYViecTiep({ ...goc, tinKhachGanDay: [boDau("Cho chị hỏi giá trị nám bao nhiêu")] });
    expect(g[0]).toMatchObject({ ma: "xin_sdt", muc: "gap" });
    expect(ma({ coSdt: true })).toContain("tao_lead");
  });
  it("hỏi giá, có số, chưa hẹn → gợi ý hẹn", () => {
    expect(ma({ coSdt: true, lead: { ketQua: "open", daDatLich: false }, tinKhachGanDay: [boDau("chi phí thế nào em")] })).toContain("hen");
  });
  it("khách còn gói, chưa hẹn → nhắc buổi; có hẹn → nhắc xác nhận", () => {
    const g = goiYViecTiep({ ...goc, coSdt: true, coKhach: true, goiConBuoi: [{ ten: "Laser 10 buổi", con: 4 }] });
    expect(g.find((x) => x.ma === "nhac_buoi")?.chu).toContain("4 buổi Laser 10 buổi");
    expect(ma({ coSdt: true, coKhach: true, henSapToi: "2026-12-28T02:00:00Z", goiConBuoi: [{ ten: "A", con: 2 }] })).toEqual(["xac_nhan"]);
  });
  it("khách cũ lâu không quay lại → mời quay lại; tối đa 3 gợi ý, gấp đứng trước", () => {
    expect(ma({ coSdt: true, coKhach: true, ngayTuLanDenCuoi: 90 })).toContain("quay_lai");
    const g = goiYViecTiep({ ...goc, chuaTraLoi: true, phutCho: 30, coSdt: true, tinKhachGanDay: ["gia sao"], goiConBuoi: [{ ten: "A", con: 1 }] });
    expect(g.length).toBeLessThanOrEqual(3);
    expect(g.every((x, i) => i === 0 || !(x.muc === "gap" && g[i - 1].muc === "nen"))).toBe(true);
  });
  it("không nhầm 'giá' trong chữ khác", () => {
    for (const c of ["em đang giảm cân", "em gọi lại sau nhé", "gia đình chị ở Vinh"]) expect(ma({ coSdt: true, coKhach: true, tinKhachGanDay: [boDau(c)] })).not.toContain("hen");
    for (const c of ["giá bao nhiêu em", "Bảng giá dịch vụ", "giá?", "có ưu đãi không"]) expect(ma({ coSdt: true, coKhach: true, tinKhachGanDay: [boDau(c)] })).toContain("hen");
  });
});

describe("lọc theo loại hội thoại", () => {
  const d = (id: string, loai?: string): DongHopThu => ({ id, kenh: "messenger", ten_khach: id, tin_cuoi: null, sdt: null, chua_doc: 0, khach_id: null, lead_id: null, owner_id: null, chuaTraLoi: false, loai });
  it("chưa có cột loai (trước 0442) = tin riêng", () => {
    const ds = [d("a"), d("b", "binh_luan"), d("c", "tin_rieng")];
    expect(locHopThu(ds, { loc: "tat_ca", loai: "tin_rieng", boDau }).map((x) => x.id)).toEqual(["a", "c"]);
    expect(locHopThu(ds, { loc: "tat_ca", loai: "binh_luan", boDau }).map((x) => x.id)).toEqual(["b"]);
  });
});

describe("che SĐT trong nội dung tin", () => {
  it("che số điện thoại, giữ số tiền / số lượng", () => {
    expect(cheSdtTrongChu("09000001234 goi cho em vs")).toBe("0900***234 goi cho em vs");
    expect(cheSdtTrongChu("sđt 0912 345 678 nhé")).toBe("sđt 0912***678 nhé");
    expect(cheSdtTrongChu("+84912345678")).toBe("0912***678");
    expect(cheSdtTrongChu("giá 1500000 đ, 10 buổi")).toBe("giá 1500000 đ, 10 buổi");
  });
});

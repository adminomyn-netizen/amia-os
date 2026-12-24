import { describe, expect, it } from "vitest";
import { cocDenHan, conHienSauGoi, laTabViecGoi, lienHeGanNhat, TAB_VIEC_GOI } from "@/lib/viec-goi";
import { LOAI_GOC, LOAI_GOI_THEM, nhanHang } from "@/lib/cham-soc-hang-doi";
import { MODULE } from "@/lib/module";

describe("1.2 Việc gọi hôm nay: tab và luật ẩn sau khi gọi", () => {
  it("đủ 8 tab theo đề bài + tab Đánh thức khách (Đợt 2), gom Không đến + Huỷ vào một tab", () => {
    expect(TAB_VIEC_GOI.map((t) => t.ma)).toEqual(["lead", "nhac_lich", "khong_den", "sau_dieu_tri", "den_khong_mua", "hen_goi_lai", "the_sap_het", "coc_den_han", "danh_thuc"]);
    expect(TAB_VIEC_GOI.find((t) => t.ma === "khong_den")!.hang).toEqual(["khong_den", "huy_lich"]);
    expect(laTabViecGoi("coc_den_han")).toBe(true);
    expect(laTabViecGoi("xoa")).toBe(false);
  });
  it("2 loại gốc mới có nhãn, không lẫn vào hàng đợi cũ của màn Chăm sóc", () => {
    expect(nhanHang("the_sap_het")).toBe("Thẻ sắp hết");
    expect(nhanHang("coc_den_han")).toBe("Cọc đến hạn");
    for (const l of LOAI_GOI_THEM) expect(LOAI_GOC).not.toContain(l);
  });
  it("cùng luật cham_soc_hien: chưa gọi hiện; đã liên lạc ẩn; không nghe máy hiện lại từ hôm sau; hẹn / không cần gọi lại thì ẩn", () => {
    const g = (o: Partial<{ trang_thai: string; ngay_goi_lai: string | null; khong_can_goi_lai: boolean; ngay_goi: string }>) => ({ trang_thai: "da_lien_lac", ngay_goi_lai: null, khong_can_goi_lai: false, ngay_goi: "2026-12-24", ...o });
    expect(conHienSauGoi(null, "2026-12-24")).toBe(true);
    expect(conHienSauGoi(g({}), "2026-12-25")).toBe(false);
    expect(conHienSauGoi(g({ trang_thai: "khong_nghe_may" }), "2026-12-24")).toBe(false);
    expect(conHienSauGoi(g({ trang_thai: "khong_nghe_may" }), "2026-12-25")).toBe(true);
    expect(conHienSauGoi(g({ trang_thai: "khong_nghe_may", khong_can_goi_lai: true }), "2026-12-25")).toBe(false);
    expect(conHienSauGoi(g({ trang_thai: "hen_goi_lai", ngay_goi_lai: "2026-12-26" }), "2026-12-25")).toBe(false);
  });
  it("cọc đến hạn: từ mốc nhắc đầu tiên (7 ngày) hoặc quá hạn; đã tất toán / bảo lưu thì không", () => {
    const c = (tt: string, hom: string) => cocDenHan({ tt, ngayCoc: "2026-12-10", hanTatToan: "2026-12-24", hom, mocNhac: [7, 12, 14] });
    expect(c("dang_giu", "2026-12-16")).toBe(false);
    expect(c("dang_giu", "2026-12-17")).toBe(true);
    expect(c("cho_xu_ly", "2026-12-25")).toBe(true);
    expect(c("da_tat_toan", "2026-12-25")).toBe(false);
    expect(c("bao_luu", "2026-12-25")).toBe(false);
  });
  it("menu: đúng một mục mới, đứng cạnh Chăm sóc khách (không thay màn cũ)", () => {
    const the = MODULE.flatMap((m) => m.nhom.flatMap((g) => g.the));
    expect(the.filter((t) => t.duongDan === "/khach-hang/viec-goi")).toHaveLength(1);
    expect(the.some((t) => t.duongDan === "/khach-hang/cham-soc")).toBe(true);
    expect(the.some((t) => t.duongDan === "/khach-hang/the-sap-het")).toBe(true);
  });
});

describe("1.3 cờ đã có người liên hệ trong 24 giờ", () => {
  const bay = Date.parse("2026-12-24T10:00:00+07:00");
  const ds = [
    { khachId: "k1", nguoiId: "a", luc: "2026-12-24T08:00:00+07:00" },
    { khachId: "k1", nguoiId: "b", luc: "2026-12-24T09:30:00+07:00" },
    { khachId: "k2", nguoiId: "c", luc: "2026-12-23T09:00:00+07:00" },       // quá 24 giờ
    { leadId: "L1", nguoiId: "d", luc: "2026-12-24T07:00:00+07:00" },
  ];
  it("lấy lần gần nhất trong 24 giờ theo khách", () => {
    expect(lienHeGanNhat(ds, { khachId: "k1" }, bay)?.nguoiId).toBe("b");
    expect(lienHeGanNhat(ds, { khachId: "k2" }, bay)).toBeNull();
  });
  it("khớp cả liên hệ lead của khách đó (hai sổ liên hệ tách nhau)", () => {
    expect(lienHeGanNhat(ds, { khachId: "k3", leadIds: ["L1"] }, bay)?.nguoiId).toBe("d");
    expect(lienHeGanNhat(ds, { khachId: "k1", leadIds: ["L1"] }, bay)?.nguoiId).toBe("b");
  });
  it("không khách, không lead thì không có cờ", () => {
    expect(lienHeGanNhat(ds, {}, bay)).toBeNull();
  });
});

describe("1.2 tab lead: lead vừa vào cột Mới không bị lead cũ cột khác đẩy ra ngoài", () => {
  it("Mới quá SLA → Mới trong SLA → cột khác quá SLA; cột khác bị giới hạn, cột Mới thì không", async () => {
    const { sapDongLead } = await import("@/lib/viec-goi");
    const khac = Array.from({ length: 150 }, (_, i) => ({ id: `k${i}`, laMoi: false, quaSla: true, luc: `2026-11-${String((i % 28) + 1).padStart(2, "0")}T00:00:00Z` }));
    const moi = [{ id: "m-moi", laMoi: true, quaSla: false, luc: "2026-12-24T09:55:00Z" }, { id: "m-tre", laMoi: true, quaSla: true, luc: "2026-12-24T01:00:00Z" }];
    const r = sapDongLead([...khac, ...moi, { id: "k-chua-tre", laMoi: false, quaSla: false, luc: "2026-10-01T00:00:00Z" }], 100);
    expect(r.slice(0, 2).map((x) => x.id)).toEqual(["m-tre", "m-moi"]);
    expect(r).toHaveLength(102);
    expect(r.some((x) => x.id === "k-chua-tre")).toBe(false);
  });
});

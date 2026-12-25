import { describe, expect, it } from "vitest";
import { giaMoi, gomKenh, tienTheoLead, tongKenh, type DongLead } from "@/lib/bc-mkt-kenh";

const lead = (lead_id: string, nguon_id: string | null, dat_lich = false, da_den = false, da_mua = false): DongLead => ({ lead_id, nguon_id, chien_dich_id: null, dat_lich, da_den, da_mua });

describe("báo cáo marketing theo kênh", () => {
  const ds = [lead("a", "fb", true, true, true), lead("b", "fb", true, false), lead("c", "fb"), lead("d", "fb", false, false, true), lead("e", "zalo", true, true)];
  const tien = new Map([["a", { doanhSo: 5_000_000, thucThu: 3_000_000 }], ["d", { doanhSo: 1_000_000, thucThu: 1_000_000 }]]);

  it("đếm, CPL, CAC, tỉ lệ từng bước theo kênh", () => {
    const [fb, zalo, tt] = gomKenh(ds, (d) => d.nguon_id, tien, new Map([["fb", 1_200_000], ["tiktok", 500_000]]));
    expect(fb).toMatchObject({ khoa: "fb", lead: 4, hen: 2, den: 1, mua: 2, doanhSo: 6_000_000, thucThu: 4_000_000, chiPhi: 1_200_000, cpl: 300_000, cac: 600_000, leadHen: 0.5, henDen: 0.5, denMua: 1, leadMua: 0.5 });
    // Kênh chi phí 0: không có giá mỗi lead / khách.
    expect(zalo).toMatchObject({ khoa: "zalo", chiPhi: 0, cpl: null, cac: null, denMua: 0 });
    // Kênh chỉ có chi phí: vẫn hiện, chia cho 0 ra null.
    expect(tt).toMatchObject({ khoa: "tiktok", lead: 0, chiPhi: 500_000, cpl: null, cac: null, leadHen: null, henDen: null, denMua: null, leadMua: null });
  });

  it("không truyền chi phí, và dòng tổng rỗng", () => {
    expect(gomKenh(ds, (d) => d.chien_dich_id, tien)[0]).toMatchObject({ khoa: "", lead: 5, chiPhi: null, cpl: null, cac: null });
    expect(tongKenh([], tien, 100)).toMatchObject({ lead: 0, cpl: null, cac: null, leadMua: null });
    expect(giaMoi(0, 3)).toBeNull();
    expect(giaMoi(null, 3)).toBeNull();
    expect(giaMoi(100, 0)).toBeNull();
    expect(giaMoi(100, 3)).toBe(33);
  });

  it("doanh số trừ thẻ tiền; thực thu trừ hoàn, bỏ thẻ tiền và Ship COD", () => {
    const m = tienTheoLead(
      [{ id: "h1", lead_id: "a" }, { id: "h2", lead_id: "a" }, { id: "h3", lead_id: null }],
      [{ hoa_don_id: "h1", tong_don: 1000, tru_the: 100 }, { hoa_don_id: "h2", tong_don: 500, tru_the: 0 }, { hoa_don_id: "h3", tong_don: 999, tru_the: 0 }],
      [
        { hoa_don_id: "h1", loai: "thu", so_tien: 600, phuong_thuc: "tien_mat" },
        { hoa_don_id: "h1", loai: "hoan", so_tien: 200, phuong_thuc: "chuyen_khoan" },
        { hoa_don_id: "h1", loai: "thu", so_tien: 100, phuong_thuc: "the_tien" },
        { hoa_don_id: "h2", loai: "thu", so_tien: 500, phuong_thuc: "ship_cod" },
        { hoa_don_id: "h3", loai: "thu", so_tien: 999, phuong_thuc: "tien_mat" },
      ],
    );
    expect([...m]).toEqual([["a", { doanhSo: 1400, thucThu: 400 }]]);
  });
});

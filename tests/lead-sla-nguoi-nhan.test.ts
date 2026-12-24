import { describe, expect, it } from "vitest";
import { canhBaoLeadSlaCho, type LeadQuaSla } from "@/lib/lead-sla";
import { coQuyen, QUYEN_THEO_VAI_TRO } from "@/lib/quyen";

// Cảnh báo chuông "leadsla" (0430): lead cột Mới quá SLA tới đúng người giữ lead, người theo dõi chi nhánh và vai Chủ.
const CN1 = "11111111-1111-1111-1111-111111111111", CN2 = "22222222-2222-2222-2222-222222222222";
const SALE = "aaaaaaaa-0000-0000-0000-000000000001", SALE2 = "aaaaaaaa-0000-0000-0000-000000000002", QL = "bbbbbbbb-0000-0000-0000-000000000001", GD = "cccccccc-0000-0000-0000-000000000001";
const L = (id: string, owner: string | null, cn: string, luc: string): LeadQuaSla => ({ id, ma: id.toUpperCase(), ho_ten: `Khách ${id}`, owner_id: owner, chi_nhanh_id: cn, giai_doan_luc: luc });
const DS = [L("l1", SALE, CN1, "2026-12-24T01:00:00Z"), L("l2", SALE2, CN1, "2026-12-24T02:00:00Z"), L("l3", null, CN1, "2026-12-24T03:00:00Z"), L("l4", null, CN2, "2026-12-24T04:00:00Z")];

describe("Cảnh báo lead quá SLA tới đúng người (0430)", () => {
  it("người giữ lead chỉ thấy lead của mình, bấm vào lọc 'Của tôi'", () => {
    const kq = canhBaoLeadSlaCho(DS, { nhanVienId: SALE, vaiTro: "tu_van", chiNhanhId: CN1 }, [], 15)!;
    expect(kq.so).toBe(1);
    expect(kq.href).toBe("/marketing/lead?sla=qua&pt=toi");
    expect(kq.nhan).toContain("quá 15 phút");
    expect(kq.nhan).toContain("Khách l1");
  });

  it("người không giữ lead, không theo dõi, không phải Chủ: không có cảnh báo", () => {
    expect(canhBaoLeadSlaCho(DS, { nhanVienId: "dddddddd-0000-0000-0000-000000000001", vaiTro: "tu_van", chiNhanhId: CN1 }, [], 15)).toBeNull();
    expect(canhBaoLeadSlaCho([], { nhanVienId: GD, vaiTro: "chu", chiNhanhId: null }, [], 15)).toBeNull();
  });

  it("người theo dõi chi nhánh thấy mọi lead quá hạn của chi nhánh đó (cả lead chưa ai nhận), không thấy chi nhánh khác", () => {
    const kq = canhBaoLeadSlaCho(DS, { nhanVienId: QL, vaiTro: "quan_ly", chiNhanhId: null }, [CN1], 15)!;
    expect(kq.so).toBe(3);
    expect(kq.href).toBe(`/marketing/lead?sla=qua&cn=${CN1}`);
    expect(kq.nhan).toContain("mới nhất: Khách l3");
  });

  it("người theo dõi gắn một chi nhánh: chỉ lead chi nhánh đó, không thêm cn vào đường dẫn (Hộp Lead đã khoá chi nhánh)", () => {
    const kq = canhBaoLeadSlaCho(DS, { nhanVienId: QL, vaiTro: "quan_ly", chiNhanhId: CN1 }, [CN1], 15)!;
    expect(kq.so).toBe(3);
    expect(kq.href).toBe("/marketing/lead?sla=qua");
  });

  it("vai Chủ (giám đốc) thấy mọi chi nhánh", () => {
    const kq = canhBaoLeadSlaCho(DS, { nhanVienId: GD, vaiTro: "chu", chiNhanhId: null }, [], 15)!;
    expect(kq.so).toBe(4);
    expect(kq.href).toBe("/marketing/lead?sla=qua");
  });

  it("người theo dõi kiêm giữ lead: đếm tổng + số lead của mình", () => {
    const kq = canhBaoLeadSlaCho(DS, { nhanVienId: SALE, vaiTro: "tu_van", chiNhanhId: null }, [CN1], 15)!;
    expect(kq.so).toBe(3);
    expect(kq.cuaToi).toBe(1);
    expect(kq.nhan).toContain("1 lead của bạn");
  });

  it("Quản lý chi nhánh và Chủ mở được Hộp Lead (lead.xu_ly + mkt.xem)", () => {
    for (const v of ["quan_ly", "chu"] as const) {
      const nd = { vaiTro: v, quyen: QUYEN_THEO_VAI_TRO[v] };
      expect(coQuyen(nd, "lead.xu_ly")).toBe(true);
      expect(coQuyen(nd, "mkt.xem")).toBe(true);
      expect(coQuyen(nd, "mkt.duyet")).toBe(true);
    }
  });
});

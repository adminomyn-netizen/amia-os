import { describe, expect, it } from "vitest";
import { chiaNguyen, chiPhiCuaChiNhanh, phanBoChiPhiQc } from "@/lib/phan-bo-chi-phi-qc";

const tongCua = (m: Map<string, number>) => [...m.values()].reduce((s, x) => s + x, 0);

describe("chiaNguyen", () => {
  it("tổng ra luôn bằng tổng vào, phần lẻ theo dư lớn nhất", () => {
    const m = chiaNguyen(100, new Map([["a", 1], ["b", 1], ["c", 1]]));
    expect(tongCua(m)).toBe(100);
    expect([...m.values()].sort()).toEqual([33, 33, 34]);
  });
  it("bỏ trọng số 0, không có trọng số thì rỗng", () => {
    expect(chiaNguyen(10, new Map([["a", 0], ["b", 2]]))).toEqual(new Map([["b", 10]]));
    expect(chiaNguyen(10, new Map()).size).toBe(0);
  });
});

describe("phanBoChiPhiQc — ca nghiệm thu 21: chiến dịch chung khi có 2 chi nhánh hoạt động", () => {
  const cnCua = (id: string) => ({ gan: "VINH" } as Record<string, string>)[id] ?? null;
  const lead = [
    ...Array.from({ length: 3 }, () => ({ chien_dich_id: "chung", chi_nhanh_id: "VINH" })),
    { chien_dich_id: "chung", chi_nhanh_id: "DL" },
    { chien_dich_id: "khac", chi_nhanh_id: "DL" },
  ];

  it("chiến dịch chung chia theo lead của chính nó, tổng 2 chi nhánh = tổng gốc (không cộng trùng)", () => {
    const pb = phanBoChiPhiQc([{ chien_dich_id: "chung", chi_phi: 600 }, { chien_dich_id: "chung", chi_phi: "401" }], cnCua, lead, ["VINH", "DL"]);
    const v = chiPhiCuaChiNhanh(pb, "VINH"), d = chiPhiCuaChiNhanh(pb, "DL");
    expect(v).toEqual([{ chien_dich_id: "chung", chi_phi: 751 }]);
    expect(d).toEqual([{ chien_dich_id: "chung", chi_phi: 250 }]);
    expect(751 + 250).toBe(1001);
    expect(chiPhiCuaChiNhanh(pb, null)).toEqual([{ chien_dich_id: "chung", chi_phi: 1001 }]);
  });

  it("chiến dịch gắn chi nhánh tính 100% cho chi nhánh đó", () => {
    const pb = phanBoChiPhiQc([{ chien_dich_id: "gan", chi_phi: 500 }], cnCua, lead, ["VINH", "DL"]);
    expect(chiPhiCuaChiNhanh(pb, "VINH")).toEqual([{ chien_dich_id: "gan", chi_phi: 500 }]);
    expect(chiPhiCuaChiNhanh(pb, "DL")).toEqual([]);
  });

  it("chiến dịch chung không có lead trong kỳ → theo tổng lead mọi chiến dịch", () => {
    const pb = phanBoChiPhiQc([{ chien_dich_id: "im", chi_phi: 50 }], cnCua, lead, ["VINH", "DL"]);
    expect(chiPhiCuaChiNhanh(pb, "VINH")[0].chi_phi).toBe(30);
    expect(chiPhiCuaChiNhanh(pb, "DL")[0].chi_phi).toBe(20);
  });

  it("kỳ không có lead nào → chia đều chi nhánh đang hoạt động; không có ai thì giữ ở 'chưa phân bổ' cho tổng không hụt", () => {
    const pb = phanBoChiPhiQc([{ chien_dich_id: "im", chi_phi: 50 }], cnCua, [], ["VINH"]);
    expect(chiPhiCuaChiNhanh(pb, "VINH")).toEqual([{ chien_dich_id: "im", chi_phi: 50 }]);
    const rong = phanBoChiPhiQc([{ chien_dich_id: "im", chi_phi: 50 }], cnCua, [], []);
    expect(chiPhiCuaChiNhanh(rong, null)).toEqual([{ chien_dich_id: "im", chi_phi: 50 }]);
    expect(chiPhiCuaChiNhanh(rong, "VINH")).toEqual([]);
  });
});

describe("phanBoChiPhiQc — Sếp chốt câu 7 (25/12): chỉ 1 chi nhánh hoạt động thì 100% về chi nhánh đó", () => {
  const cnCua = (id: string) => ({ gan: "DL" } as Record<string, string>)[id] ?? null;
  const lead = [
    { chien_dich_id: "chung", chi_nhanh_id: "VINH" },
    { chien_dich_id: "chung", chi_nhanh_id: "DL" },
    { chien_dich_id: "chung", chi_nhanh_id: "DL" },
  ];
  it("chiến dịch chung 100% về chi nhánh duy nhất đang hoạt động, dù chi nhánh đã ngừng còn lead", () => {
    const pb = phanBoChiPhiQc([{ chien_dich_id: "chung", chi_phi: 999 }], cnCua, lead, ["VINH"]);
    expect(chiPhiCuaChiNhanh(pb, "VINH")).toEqual([{ chien_dich_id: "chung", chi_phi: 999 }]);
    expect(chiPhiCuaChiNhanh(pb, "DL")).toEqual([]);
    expect(chiPhiCuaChiNhanh(pb, null)).toEqual([{ chien_dich_id: "chung", chi_phi: 999 }]);
  });
  it("chiến dịch gắn chi nhánh vẫn theo chi nhánh gắn", () => {
    const pb = phanBoChiPhiQc([{ chien_dich_id: "gan", chi_phi: 100 }], cnCua, lead, ["VINH"]);
    expect(chiPhiCuaChiNhanh(pb, "DL")).toEqual([{ chien_dich_id: "gan", chi_phi: 100 }]);
  });
});

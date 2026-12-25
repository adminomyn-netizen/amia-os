import { describe, expect, it } from "vitest";
import { chiNhanhKhongNguoiNhan } from "@/lib/lead-khong-nguoi-nhan";

const cn = (id: string, pt: string | null = null) => ({ id, ten: id, phu_trach_lead_id: pt });

describe("chiNhanhKhongNguoiNhan (P0-A, ca 04: không ai trực)", () => {
  it("không ai đang trực, không dự phòng → cảnh báo", () => {
    expect(chiNhanhKhongNguoiNhan([cn("A")], [{ chi_nhanh_id: "A", dang_truc: false, nhan_vien: { hoat_dong: true } }], new Set())).toEqual([{ id: "A", ten: "A" }]);
  });
  it("có người đang trực còn làm → không cảnh báo; người trực đã nghỉ việc vẫn cảnh báo", () => {
    expect(chiNhanhKhongNguoiNhan([cn("A")], [{ chi_nhanh_id: "A", dang_truc: true, nhan_vien: { hoat_dong: true } }], new Set())).toEqual([]);
    expect(chiNhanhKhongNguoiNhan([cn("A")], [{ chi_nhanh_id: "A", dang_truc: true, nhan_vien: { hoat_dong: false } }], new Set())).toHaveLength(1);
  });
  it("có dự phòng còn làm → không cảnh báo; dự phòng đã nghỉ → cảnh báo", () => {
    expect(chiNhanhKhongNguoiNhan([cn("A", "x")], [], new Set(["x"]))).toEqual([]);
    expect(chiNhanhKhongNguoiNhan([cn("A", "x")], [], new Set())).toHaveLength(1);
  });
});

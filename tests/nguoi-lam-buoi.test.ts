import { describe, expect, it } from "vitest";
import { idNguoiLam } from "../src/lib/nguoi-lam";

describe("người làm của buổi", () => {
  const dong = [
    { buoi_id: "b1", nhan_vien_id: "ly", thu_tu: 2 },
    { buoi_id: "b1", nhan_vien_id: "bich", thu_tu: 1 },
    { buoi_id: "b2", nhan_vien_id: "bich", thu_tu: 1 },
  ];
  it("hiện đủ người phụ, người chính đứng đầu", () => expect(idNguoiLam({ id: "b1", nv_thuc_hien_id: "bich" }, dong)).toEqual(["bich", "ly"]));
  it("buổi cũ không có dòng thì lấy người chính", () => expect(idNguoiLam({ id: "b9", nv_thuc_hien_id: "bich" }, dong)).toEqual(["bich"]));
  it("không ghi ai thì trả rỗng", () => expect(idNguoiLam({ id: "b9", nv_thuc_hien_id: null }, dong)).toEqual([]));
});

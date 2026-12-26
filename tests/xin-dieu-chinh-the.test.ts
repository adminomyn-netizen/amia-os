import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { kiemYeuCauXinThe, loaiXinDuoc } from "@/lib/xin-dieu-chinh-the";

const co = { hanMoi: "", lyDo: "Khách ốm hoãn liệu trình", trangThaiThe: "hoat_dong", ngayCap: "2026-10-01", hanCu: "2026-12-31" };

describe("xin điều chỉnh thẻ (0443)", () => {
  it("việc xin được theo trạng thái thẻ", () => {
    expect(loaiXinDuoc("hoat_dong")).toEqual(["gia_han", "khoa", "thu_hoi"]);
    expect(loaiXinDuoc("khoa")).toEqual(["gia_han", "mo_khoa", "thu_hoi"]);
    expect(loaiXinDuoc("thu_hoi")).toEqual([]);
  });
  it("kiểm dữ liệu yêu cầu", () => {
    expect(kiemYeuCauXinThe({ ...co, loai: "khoa" })).toBeNull();
    expect(kiemYeuCauXinThe({ ...co, loai: "mo_khoa" })).toMatch(/không cần mở khoá/);
    expect(kiemYeuCauXinThe({ ...co, loai: "khoa", trangThaiThe: "khoa" })).toMatch(/đang khoá/);
    expect(kiemYeuCauXinThe({ ...co, loai: "thu_hoi", trangThaiThe: "thu_hoi" })).toMatch(/thu hồi/);
    expect(kiemYeuCauXinThe({ ...co, loai: "khoa", lyDo: " a " })).toMatch(/lý do/);
    expect(kiemYeuCauXinThe({ ...co, loai: "gia_han" })).toMatch(/ngày hết hạn mới/);
    expect(kiemYeuCauXinThe({ ...co, loai: "gia_han", hanMoi: "2026-09-01" })).toMatch(/trước ngày cấp/);
    expect(kiemYeuCauXinThe({ ...co, loai: "gia_han", hanMoi: "2026-12-31" })).toMatch(/trùng/);
    expect(kiemYeuCauXinThe({ ...co, loai: "gia_han", hanMoi: "2027-01-31" })).toBeNull();
    expect(kiemYeuCauXinThe({ ...co, loai: "xoa" })).toMatch(/Chọn việc/);
  });
  it("migration chỉ thêm: 1 yêu cầu chờ mỗi thẻ, duyệt dùng hàm có sẵn", () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/0443_xin_dieu_chinh_the.sql"), "utf8");
    expect(sql).toMatch(/unique index[^;]+\(the_id\) where trang_thai = 'cho_duyet'/);
    expect(sql).toMatch(/perform public\.sua_the\(/);
    expect(sql).toMatch(/perform public\.thu_hoi_the\(/);
    expect(sql).not.toMatch(/alter table public\.(the_khach|the_so_cai|thanh_toan|buoi_nhan_vien)/);
    expect(sql).not.toMatch(/\b(delete from|drop table|truncate)\b/i);
  });
});

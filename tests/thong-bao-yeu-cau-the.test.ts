import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { moTaViecXin, phanChuongYeuCauThe, type KqChuong, type YcChuong } from "@/lib/xin-dieu-chinh-the";

const yc = (x: Partial<YcChuong> = {}): YcChuong => ({ ma: "YCT261228-ABCDE", the_id: "t1", loai: "gia_han", han_moi: "2029-12-01", xin_luc: "2026-12-28T03:44:59Z", nguoi: "Nguyễn Thị Vân Anh", ...x });
const kq = (x: Partial<KqChuong> = {}): KqChuong => ({ ...yc(), trang_thai: "da_duyet", duyet_luc: "2026-12-28T03:49:39Z", ly_do_tu_choi: null, nguoi: "Trần Thị Thùy Dung", ...x });

describe("thông báo yêu cầu điều chỉnh thẻ (28/12/2026)", () => {
  it("mô tả việc gọn", () => {
    expect(moTaViecXin("gia_han", "2029-12-01")).toBe("Gia hạn thẻ → 01/12/2029");
    expect(moTaViecXin("khoa", null)).toBe("Khoá thẻ");
  });
  it("không có gì thì không có mục", () => {
    expect(phanChuongYeuCauThe([], [])).toBeNull();
  });
  it("một yêu cầu chờ: mở thẳng hồ sơ thẻ, nhãn có mã + người + giờ", () => {
    const r = phanChuongYeuCauThe([yc()], [])!;
    expect(r.href).toBe("/the/t1");
    expect(r.nhan).toBe("1 yêu cầu điều chỉnh thẻ chờ duyệt (mới nhất YCT261228-ABCDE: Gia hạn thẻ → 01/12/2029 · Nguyễn Thị Vân Anh, 10:44 28/12/2026)");
  });
  it("nhiều yêu cầu: về Trung tâm phê duyệt; yêu cầu mới làm nhãn đổi (chuông hiện lại chưa đọc)", () => {
    const a = phanChuongYeuCauThe([yc({ ma: "B", the_id: "t2" }), yc()], [])!;
    expect(a.href).toBe("/noi-lam-viec/phe-duyet?tab=cho-duyet");
    expect(a.nhan).toMatch(/^2 yêu cầu/);
    expect(a.nhan).not.toBe(phanChuongYeuCauThe([yc(), yc({ ma: "B" })], [])!.nhan);
  });
  it("kết quả cho người xin: duyệt / từ chối kèm lý do", () => {
    expect(phanChuongYeuCauThe([], [kq()])).toEqual({ href: "/the/t1", nhan: "Yêu cầu YCT261228-ABCDE (Gia hạn thẻ → 01/12/2029) đã được duyệt · Trần Thị Thùy Dung" });
    expect(phanChuongYeuCauThe([], [kq({ trang_thai: "tu_choi", ly_do_tu_choi: "Sai hạn" })])!.nhan).toMatch(/bị từ chối: Sai hạn/);
    expect(phanChuongYeuCauThe([yc({ the_id: "t9" })], [kq()])!.href).toBe("/the/t9");
  });
  it("migration 0469 chỉ thêm trigger, không begin/commit", () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/0469_bao_chuong_yeu_cau_the.sql"), "utf8");
    expect(sql).toMatch(/execute function public\.bao_canh_bao_doi\(\)/);
    expect(sql).not.toMatch(/^\s*(begin|commit)\s*;/im);
  });
});

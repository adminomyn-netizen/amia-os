import { describe, expect, it, vi } from "vitest";
import { canhBaoThuThem, canhBaoThuThemNhieu, dungCanhBao, type KetQuaCanhBaoKhach } from "@/lib/cong-no-canh-bao";
import type { TheCongNo } from "@/lib/cong-no-the";

const the = (o: Partial<TheCongNo>): TheCongNo => ({
  the_id: "t", ma: "T1", ngay_cap: "2026-11-20", ten: "Liệu trình 10 buổi", hoa_don_id: null, hoa_don_ma: null, tach: true, so_the: 1, c: 10_000_000, d: 3_000_000, xoa: 0, e: 7_000_000,
  f: 10, g: null, h: 3, i: null, j: 7, k: null, e_dong: 7_000_000, canh: null, buoi_canh: null, ...o,
});
const K = "00000000-0000-0000-0000-000000000001";
const kq = (o: Partial<KetQuaCanhBaoKhach>): KetQuaCanhBaoKhach => ({ khach_id: K, the: [], khong_tach: 0, no_khac: 0, ...o });

describe("dungCanhBao", () => {
  it("không thẻ nào bị cảnh báo và không có nợ không tách: không có gì để nhắc", () => {
    expect(dungCanhBao(kq({ the: [the({ canh: null })] }))).toBeNull();
    // Có thẻ không tách nhưng khách không còn nợ ngoài thẻ: cũng không nhắc.
    expect(dungCanhBao(kq({ khong_tach: 2, no_khac: 0 }))).toBeNull();
  });
  it("mỗi thẻ có cảnh báo thành một dòng: mã thẻ, tên gói, câu cảnh báo; bỏ thẻ không cảnh báo", () => {
    const r = dungCanhBao(kq({ the: [the({ ma: "T1", canh: "tu_buoi", buoi_canh: 4, h: 3 }), the({ ma: "T2", canh: null }), the({ ma: "T3", ten: "Peel", canh: "lam_het" })] }))!;
    expect(r.dong.map((d) => [d.ma, d.ten])).toEqual([["T1", "Liệu trình 10 buổi"], ["T3", "Peel"]]);
    expect(r.dong[0].chu).toMatch(/^Từ buổi thứ 4 phải thu thêm, còn nợ /);
    expect(r.dong[1].chu).toMatch(/^Đã làm hết buổi, còn nợ /);
    expect(r.khongTach).toBe("");
  });
  it("nợ không tách được: mặc định tạm tắt, chưa soát", () => {
    expect(dungCanhBao(kq({ khong_tach: 1, no_khac: 9_000_000 }))).toBeNull();
  });
  it("thẻ không xác định mà khách còn nợ: câu riêng (khi bật)", () => {
    const r = dungCanhBao(kq({ khong_tach: 1, no_khac: 9_000_000 }), true)!;
    expect(r.dong).toEqual([]);
    expect(r.khongTach).toMatch(/^Khách còn nợ .*, không tách được theo thẻ$/);
  });
});

describe("gọi RPC", () => {
  const dbGia = (data: unknown, error: { message: string } | null = null) => { const rpc = vi.fn(async () => ({ data, error })); return { db: { rpc } as never, rpc }; };
  it("không có mã khách hợp lệ thì không gọi RPC", async () => {
    const { db, rpc } = dbGia([]);
    expect((await canhBaoThuThemNhieu(db, ["khong-phai-uuid", ""])).size).toBe(0);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("gọi một lượt, bỏ trùng; chỉ giữ khách có cảnh báo", async () => {
    const { db, rpc } = dbGia([kq({ the: [the({ canh: "qua_tien" })] }), kq({ khach_id: "00000000-0000-0000-0000-000000000002" })]);
    const m = await canhBaoThuThemNhieu(db, [K, K, "00000000-0000-0000-0000-000000000002"]);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith("cong_no_canh_bao_khach", { p_khach: [K, "00000000-0000-0000-0000-000000000002"] });
    expect([...m.keys()]).toEqual([K]);
  });
  it("canhBaoThuThem trả null khi khách không có gì; lỗi RPC thì ném lỗi tiếng Việt", async () => {
    expect(await canhBaoThuThem(dbGia([kq({})]).db, K)).toBeNull();
    await expect(canhBaoThuThem(dbGia(null, { message: "x" }).db, K)).rejects.toThrow("Không đọc được cảnh báo công nợ");
  });
});

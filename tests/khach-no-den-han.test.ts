import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gomTheoNguoi, loiNhacTuan, MOC_DEN_HAN_NGAY, thu2CuaTuan, type DongNo } from "@/lib/khach-no-den-han-tinh";

const sql = readFileSync(join(__dirname, "../supabase/migrations/0476_nhac_no_tu_van.sql"), "utf8");

const d = (o: Partial<DongNo>): DongNo => ({ hoa_don_id: "h", ma: "HD1", khach_id: "k", chi_nhanh_id: null, ngay_hd: "2026-11-01", con_no: 100, hen_tra: null, moc: "2026-12-01", den_han: true, qua_ngay: 5, phu_trach_id: "a", nguon: "tu_van", ...o });

describe("nhắc khách nợ đến hạn (0476)", () => {
  it("migration chỉ thêm, không mở giao dịch riêng, không đụng sổ tiền", () => {
    expect(sql).not.toMatch(/^\s*(begin|commit|rollback)\s*;|begin transaction|start transaction/im);
    expect(sql).not.toMatch(/\b(delete from|truncate|drop function)\b|drop table/i);
    expect(sql).not.toMatch(/\b(insert into|update)\s+public\.(thanh_toan|buoi_nhan_vien|the_so_cai|hoa_don)\b/i);
    // Nợ lấy đúng hàm cong_no_dong như Công nợ tổng hợp, không có công thức nợ mới.
    expect(sql).toMatch(/from public\.cong_no_dong\(p_cn, null, null\)/);
    expect(sql).toMatch(/p_moc int default 30/);
    expect(sql).toContain(`'0 1 * * 1'`); // 08:00 thứ 2 giờ VN
    expect(sql).toMatch(/on conflict \(nhan_vien_id, tuan\) do nothing/);
    expect(sql).toMatch(/cong_no_goi_nhac_chi_them before update or delete/);
    // Ràng buộc mã chuông: giữ mọi mã cũ, thêm nhacno.
    for (const ma of ["lich", "no", "tomtat_tuan", "phieu-buoi", "leadsla", "canhbao", "nhacno"]) expect(sql).toContain(`'${ma}'`);
  });
  it("mốc 30 ngày trong TS khớp mặc định của hàm", () => expect(MOC_DEN_HAN_NGAY).toBe(30));
  it("thứ 2 của tuần", () => {
    expect(thu2CuaTuan("2026-12-29")).toBe("2026-12-28");
    expect(thu2CuaTuan("2027-01-04")).toBe("2027-01-04");
    expect(thu2CuaTuan("2027-01-03")).toBe("2026-12-28");
  });
  it("gom theo người: đếm khách không trùng, chỉ khoản đến hạn vào tiền, ngày hẹn gồm cả khoản chưa tới hạn", () => {
    const g = gomTheoNguoi([
      d({ hoa_don_id: "1", khach_id: "k1", con_no: 100 }),
      d({ hoa_don_id: "2", khach_id: "k1", con_no: 50, hen_tra: "2026-12-20" }),
      d({ hoa_don_id: "3", khach_id: "k2", con_no: 70, den_han: false, hen_tra: "2027-01-10" }),
      d({ hoa_don_id: "4", khach_id: "k3", con_no: 30, phu_trach_id: null, nguon: null }),
      d({ hoa_don_id: "5", khach_id: "k4", con_no: 999, den_han: false }),
    ], new Set(["2"]));
    expect(g).toHaveLength(2);
    expect(g[0]).toMatchObject({ phu_trach_id: "a", so_khach: 1, so_hd: 2, tong: 150, khach_da_goi: 1, ngay_hen: ["2026-12-20", "2027-01-10"] });
    expect(g[1]).toMatchObject({ phu_trach_id: null, so_khach: 1, tong: 30 }); // nhóm "Chưa có người phụ trách" luôn ở cuối
  });
  it("lời chuông", () => expect(loiNhacTuan(3, "1.500.000 đ")).toBe("Bạn có 3 khách nợ đến hạn, tổng 1.500.000 đ"));
});

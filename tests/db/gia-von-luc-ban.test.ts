import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0421 (rà soát 24/12/2026, R02): giá vốn CHỐT lúc ghi dòng bán; đổi giá nhập sau đó không làm đổi lãi cũ; thiếu giá ≠ giá 0.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const so = (v: unknown) => (v == null ? null : Number(v));
let VINH: string, A: string, B: string;

const hoaDon = async (ma: string, ngay: string, tt = "hoan_thanh") =>
  (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, trang_thai, ngay_hd, tong_hang, tong_phai_thu, da_thu, nguoi_lap_id, tao_luc)
    values ($1,$2,$5,$3,0,0,0,$4,($3::date + time '10:00') at time zone 'Asia/Ho_Chi_Minh') returning id`, [ma, VINH, ngay, u(1), tt]))[0].id;
const dong = (hd: string, sp: string, sl: number, gia: number) =>
  q(`insert into hoa_don_dong (hoa_don_id, loai, san_pham_id, ten, so_luong, don_gia) values ($1,'san_pham',$2,'SP',$3,$4)`, [hd, sp, sl, gia]);

beforeAll(async () => {
  db = await taoDbVoiMigration();
  VINH = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id, trang_thai_lam) values ($1,'Thu ngân','thu_ngan',$2,'dang_lam')`, [u(1), VINH]);
  const sp = async (ma: string, von: number | null) => (await q<{ id: string }>(`insert into san_pham (ma, ten, don_vi, gia_ban, ban_le, gia_nhap_don_vi) values ($1,$1,'cái',1000,true,$2) returning id`, [ma, von]))[0].id;
  A = await sp("SPA", 300);
  B = await sp("SPB", null);
});

describe("giá vốn chốt lúc bán (0421)", () => {
  it("dòng mới chụp giá nhập lúc ghi; sản phẩm chưa có giá thì để trống (không phải 0)", async () => {
    const hd = await hoaDon("H1", "2026-12-20", "nhap");
    await dong(hd, A, 2, 1000);
    await dong(hd, B, 1, 1000);
    await q(`update hoa_don set trang_thai = 'hoan_thanh' where id = $1`, [hd]);
    const r = await q<{ san_pham_id: string; gia_von_luc_ban: string | null }>(`select san_pham_id, gia_von_luc_ban from hoa_don_dong where hoa_don_id = $1`, [hd]);
    expect(so(r.find((x) => x.san_pham_id === A)!.gia_von_luc_ban)).toBe(300);
    expect(r.find((x) => x.san_pham_id === B)!.gia_von_luc_ban).toBeNull();
  });

  it("đổi giá nhập hôm nay không đổi lãi hôm qua; dòng thiếu giá không tính lãi, báo riêng doanh thu chưa có giá vốn", async () => {
    await q(`update san_pham set gia_nhap_don_vi = 900 where id = $1`, [A]);
    const r = await q(`select * from bc_ban_san_pham('2026-12-01','2026-12-31',$1)`, [VINH]);
    const a = r.find((x) => x.san_pham_id === A)!, b = r.find((x) => x.san_pham_id === B)!;
    expect([so(a.gia_von), so(a.loi_nhuan)]).toEqual([300, 2000 - 600]);
    expect([so(b.gia_von), so(b.loi_nhuan)]).toEqual([null, null]);
    expect([so(r[0].tong_doanh_thu), so(r[0].tong_dt_co_von), so(r[0].tong_nhap)]).toEqual([3000, 2000, 600]);
    const t = await q(`select * from bc_ban_san_pham('2026-12-01','2026-12-31',$1,null,true)`, [VINH]);
    expect(so(t.find((x) => x.san_pham_id === B)!.loi_nhuan)).toBeNull();
    expect(so(t.find((x) => x.san_pham_id === A)!.loi_nhuan)).toBe(1400);
  });

  it("dòng bán sau khi đổi giá lấy giá mới; sửa số lượng không chụp lại giá", async () => {
    const hd = await hoaDon("H2", "2026-12-21", "nhap");
    await dong(hd, A, 1, 1000);
    expect(so((await q(`select gia_von_luc_ban from hoa_don_dong where hoa_don_id = $1`, [hd]))[0].gia_von_luc_ban)).toBe(900);
    await q(`update san_pham set gia_nhap_don_vi = 50 where id = $1`, [A]);
    await q(`update hoa_don_dong set so_luong = 3 where hoa_don_id = $1`, [hd]);
    expect(so((await q(`select gia_von_luc_ban from hoa_don_dong where hoa_don_id = $1`, [hd]))[0].gia_von_luc_ban)).toBe(900);
  });
});

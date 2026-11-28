/* eslint-disable @typescript-eslint/no-explicit-any -- kiểm thử đọc hàng SQL tuỳ ý */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

let db: PGlite;
let cn: string, nv: string, kh: string;
const q = async (sql: string, p: unknown[] = []) => (await db.query<any>(sql, p)).rows;
const loiMa = async (sql: string, p: unknown[] = []) => { try { await db.query(sql, p); return null; } catch (e: any) { return e.code as string; } };
const chay = (f: string) => db.exec(readFileSync(join(process.cwd(), "supabase", "migrations", f), "utf8"));

beforeAll(async () => {
  db = await taoDbVoiMigration("0352");   // 0353/0354 là đơn giá thật cần dữ liệu, không liên quan KPI
  await chay("0355_muc_tieu_doanh_so.sql");
  await chay("0356_kpi_moi_thang_khach_muc_tieu.sql");   // CSDL trống: phần nạp số liệu thật của chị Thuý tự bỏ qua, không lỗi
  cn = (await q(`select id from chi_nhanh limit 1`))[0].id;
  nv = (await q(`insert into nhan_vien (ho_ten, vai_tro, chi_nhanh_id) values ('Tư vấn thử', 'tu_van', $1) returning id`, [cn]))[0].id;
  kh = (await q(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguoi_phu_trach_id, nguon) values ('KH-KPI', 'Khách thử', '0900000088', $1, $2, 'khac') returning id`, [cn, nv]))[0].id;
});

describe("0356: số ngày làm việc và khách mục tiêu hằng ngày", () => {
  it("so_ngay_lam chỉ nhận 1..31", async () => {
    expect(await loiMa(`insert into muc_tieu_doanh_so (chi_nhanh_id, nam, thang, muc_tieu, so_ngay_lam) values ($1, 2026, 10, 3000000000, 26)`, [cn])).toBeNull();
    expect(await loiMa(`insert into muc_tieu_doanh_so (chi_nhanh_id, nam, thang, muc_tieu, so_ngay_lam) values ($1, 2026, 9, 1, 0)`, [cn])).toBe("23514");
    expect(await loiMa(`insert into muc_tieu_doanh_so (chi_nhanh_id, nam, thang, muc_tieu, so_ngay_lam) values ($1, 2026, 9, 1, 32)`, [cn])).toBe("23514");
  });
  it("khách mục tiêu: gõ tay hoặc gắn khách, doanh thu mục tiêu không âm", async () => {
    expect(await loiMa(`insert into khach_muc_tieu_ngay (chi_nhanh_id, ngay, nhan_vien_id, ten_khach, doanh_thu_muc_tieu) values ($1, '2026-11-10', $2, 'Chị Hoa', 5000000)`, [cn, nv])).toBeNull();
    expect(await loiMa(`insert into khach_muc_tieu_ngay (chi_nhanh_id, ngay, nhan_vien_id, khach_id, ten_khach) values ($1, '2026-11-10', $2, $3, 'Khách thử')`, [cn, nv, kh])).toBeNull();
    expect(await loiMa(`insert into khach_muc_tieu_ngay (chi_nhanh_id, ngay, nhan_vien_id, ten_khach, doanh_thu_muc_tieu) values ($1, '2026-11-10', $2, 'X', -1)`, [cn, nv])).toBe("23514");
    expect(await loiMa(`insert into khach_muc_tieu_ngay (chi_nhanh_id, ngay, nhan_vien_id) values ($1, '2026-11-10', $2)`, [cn, nv])).toBe("23502");
  });
  it("xoá khách thì dòng khách mục tiêu giữ lại (khach_id về null)", async () => {
    await q(`delete from khach_hang where id = $1`, [kh]);
    expect((await q(`select count(*)::int n from khach_muc_tieu_ngay where khach_id is null and ten_khach = 'Khách thử'`))[0].n).toBe(1);
  });
  it("bảng mới bị khoá với anon/authenticated (RLS ép buộc)", async () => {
    const r = (await q(`select relrowsecurity a, relforcerowsecurity b from pg_class where relname = 'khach_muc_tieu_ngay'`))[0];
    expect(r).toEqual({ a: true, b: true });
  });
});

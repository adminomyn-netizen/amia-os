/* eslint-disable @typescript-eslint/no-explicit-any -- kiểm thử đọc hàng SQL tuỳ ý */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { chayVoiKhach, taoDbVoiMigration } from "./khung";

let db: PGlite;
const q = async (sql: string, p: unknown[] = []) => (await db.query<any>(sql, p)).rows;
const nv: string[] = [];
beforeAll(async () => {
  db = await taoDbVoiMigration();
  for (const t of ["A", "B"]) nv.push((await q(`insert into public.nhan_vien (ho_ten, vai_tro) values ($1, 'le_tan') returning id`, [t]))[0].id);
});
const ghi = async (ngay: string, i: number, thuc: number, mt = 100) => (await q(`select public.kt_ghi_thanh_tich($1, $2, null, $3, $4, 1) as moi`, [ngay, nv[i], thuc, mt]))[0].moi;

describe("0416 khen thưởng ngày", () => {
  it("mỗi người mỗi ngày một lần; người thứ N theo thứ tự; lần sau chỉ cập nhật doanh số mới nhất", async () => {
    expect(await ghi("2026-12-23", 0, 99)).toBe(false);
    expect(await ghi("2026-12-23", 0, 106)).toBe(true);
    expect(await ghi("2026-12-23", 1, 100)).toBe(true);
    expect(await ghi("2026-12-23", 0, 80)).toBe(false);
    const r = await q(`select thu_tu, thuc::int, thuc_cuoi::int from public.thanh_tich_ngay order by thu_tu`);
    expect(r).toEqual([{ thu_tu: 1, thuc: 106, thuc_cuoi: 80 }, { thu_tu: 2, thuc: 100, thuc_cuoi: 100 }]);
  });
  it("ghi bù ngày trước: giờ đạt không vượt quá cuối ngày đó", async () => {
    await ghi("2026-01-05", 0, 200);
    const r = await q(`select to_char(dat_luc at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI:SS') as gio from public.thanh_tich_ngay where ngay = '2026-01-05'`);
    expect(r[0].gio).toBe("2026-01-05 23:59:59");
  });
  it("khách không đọc được bảng, không gọi được hàm", async () => {
    for (const s of ["select count(*)::int n from public.thanh_tich_ngay", "select count(*)::int n from public.muc_tieu_ngay", "select count(*)::int n from public.chuc_mung"]) {
      const kq = await chayVoiKhach(db, s).catch(() => null);
      expect(kq === null || Number(kq.rows[0].n) === 0).toBe(true);
    }
    await expect(chayVoiKhach(db, `select public.kt_ghi_thanh_tich('2026-12-24', '${nv[0]}', null, 1, 1, 1)`)).rejects.toThrow();
  });
});

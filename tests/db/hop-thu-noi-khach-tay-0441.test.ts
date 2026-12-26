/* eslint-disable @typescript-eslint/no-explicit-any -- kiểm thử đọc hàng SQL tuỳ ý */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

let db: PGlite;
let cn: string, nv: string, khA: string, khB: string, ht: string;
const q = async (sql: string, p: unknown[] = []) => (await db.query<any>(sql, p)).rows;
const loi = async (sql: string, p: unknown[] = []) => { try { await db.query(sql, p); return null; } catch (e: any) { return String(e.message); } };

beforeAll(async () => {
  db = await taoDbVoiMigration();
  cn = (await q(`select id from chi_nhanh limit 1`))[0].id;
  nv = (await q(`insert into nhan_vien (ho_ten, vai_tro, chi_nhanh_id) values ('Tư vấn thử', 'tu_van', $1) returning id`, [cn]))[0].id;
  khA = (await q(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguoi_phu_trach_id, nguon) values ('KH-SH1', 'Khách A', '0900000101', $1, $2, 'khac') returning id`, [cn, nv]))[0].id;
  khB = (await q(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguoi_phu_trach_id, nguon) values ('KH-SH2', 'Khách B', '0900000102', $1, $2, 'khac') returning id`, [cn, nv]))[0].id;
  // Hội thoại có SĐT trùng khách A: trigger hop_thu_gan tự gắn A (cách cũ).
  ht = (await q(`insert into hop_thu_hoi_thoai (kenh, ma_ngoai, nguon, sdt) values ('messenger', 'c-sh-1', 'pancake', '0900000101') returning id`))[0].id;
});

describe("0441 nối / gỡ khách bằng tay", () => {
  it("cách cũ vẫn tự gắn theo SĐT khi chưa ai nối tay", async () => {
    expect((await q(`select khach_id, khach_tay from hop_thu_hoi_thoai where id = $1`, [ht]))[0]).toEqual({ khach_id: khA, khach_tay: false });
  });

  it("bắt buộc lý do; gỡ thì máy không tự gắn lại theo SĐT", async () => {
    expect(await loi(`select hop_thu_noi_khach($1, null, 'ab', null)`, [ht])).toMatch(/lý do/);
    await q(`select hop_thu_noi_khach($1, null, 'Nhầm người trùng số', null)`, [ht]);
    expect((await q(`select khach_id, khach_tay from hop_thu_hoi_thoai where id = $1`, [ht]))[0]).toEqual({ khach_id: null, khach_tay: true });
    // Đổi SĐT (trigger hop_thu_gan) và thêm khách mới cùng số (khach_lead_sau): không gắn lại.
    await q(`update hop_thu_hoi_thoai set sdt = '0900000101' where id = $1`, [ht]);
    await q(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguoi_phu_trach_id, nguon) values ('KH-SH3', 'Khách C', '0900000103', $1, $2, 'khac')`, [cn, nv]);
    await q(`update hop_thu_hoi_thoai set sdt = '0900000103' where id = $1`, [ht]);
    expect((await q(`select khach_id from hop_thu_hoi_thoai where id = $1`, [ht]))[0].khach_id).toBeNull();
    // Script đồng bộ BẢN CŨ (coalesce thẳng, chưa biết khach_tay) chạy lại: vẫn không gắn lại.
    await q(`insert into public.hop_thu_hoi_thoai (kenh, ma_ngoai, nguon, ten_khach, chi_nhanh_id, sdt, khach_id)
        values ('messenger', 'c-sh-1', 'pancake', null, null, '0900000101', $1)
        on conflict (kenh, ma_ngoai) do update set ten_khach = coalesce(excluded.ten_khach, hop_thu_hoi_thoai.ten_khach), nguon = 'pancake',
          sdt = coalesce(excluded.sdt, hop_thu_hoi_thoai.sdt), khach_id = coalesce(hop_thu_hoi_thoai.khach_id, excluded.khach_id)`, [khA]);
    expect((await q(`select khach_id, khach_tay from hop_thu_hoi_thoai where id = $1`, [ht]))[0]).toEqual({ khach_id: null, khach_tay: true });
  });

  it("nối khách khác, ghi nhật ký đủ; nhật ký không sửa / xoá được", async () => {
    await q(`select hop_thu_noi_khach($1, $2, 'Khách gửi SĐT trong tin, đã gọi xác nhận', null)`, [ht, khB]);
    expect((await q(`select khach_id from hop_thu_hoi_thoai where id = $1`, [ht]))[0].khach_id).toBe(khB);
    expect(await loi(`select hop_thu_noi_khach($1, $2, 'Lặp lại lần nữa', null)`, [ht, khB])).toMatch(/đã gắn đúng/);
    const nk = await q(`select hanh_dong, khach_id, khach_truoc_id from hop_thu_lien_ket where hoi_thoai_id = $1 order by id`, [ht]);
    expect(nk).toEqual([{ hanh_dong: "go", khach_id: khA, khach_truoc_id: khA }, { hanh_dong: "noi", khach_id: khB, khach_truoc_id: null }]);
    expect(await loi(`delete from hop_thu_lien_ket where hoi_thoai_id = $1`, [ht])).toMatch(/chỉ được thêm/);
  });
});

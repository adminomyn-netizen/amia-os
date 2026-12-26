/* eslint-disable @typescript-eslint/no-explicit-any -- kiểm thử đọc hàng SQL tuỳ ý */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

let db: PGlite;
const q = async (sql: string, p: unknown[] = []) => (await db.query<any>(sql, p)).rows;
const loi = async (sql: string, p: unknown[] = []) => { try { await db.query(sql, p); return null; } catch (e: any) { return String(e.message); } };

beforeAll(async () => { db = await taoDbVoiMigration(); });

describe("0442 Hộp thư nhận đủ dữ liệu Pancake (chỉ thêm cột)", () => {
  it("hội thoại cũ nhận mặc định: tin riêng, không thẻ, không phân công", async () => {
    await q(`insert into hop_thu_hoi_thoai (kenh, ma_ngoai, nguon) values ('messenger', 'c-0442-a', 'pancake')`);
    expect((await q(`select loai, the_ngoai, nguoi_phan_cong from hop_thu_hoi_thoai where ma_ngoai = 'c-0442-a'`))[0]).toEqual({ loai: "tin_rieng", the_ngoai: [], nguoi_phan_cong: [] });
    expect(await loi(`update hop_thu_hoi_thoai set loai = 'zalo' where ma_ngoai = 'c-0442-a'`)).toMatch(/check/i);
    expect(await loi(`update hop_thu_hoi_thoai set the_ngoai = '{"a":1}' where ma_ngoai = 'c-0442-a'`)).toMatch(/check/i);
  });

  it("câu ghi của máy đồng bộ chạy được: bình luận, thẻ, phân công, tin bot / nhân viên, ảnh", async () => {
    const [{ id }] = await q(`insert into hop_thu_hoi_thoai (kenh, ma_ngoai, nguon) values ('messenger', 'c-0442-b', 'pancake') returning id`);
    await q(`update public.hop_thu_hoi_thoai set loai = $2, the_ngoai = $3, nguoi_phan_cong = $4, bai_viet = coalesce($5, bai_viet), quang_cao_id = coalesce(quang_cao_id, $6) where id = $1`,
      [id, "binh_luan", JSON.stringify([{ ten: "Hỏi giá", mau: "#ff3030" }]), ["Nhân viên A"], "Bài viết thử", "1202"]);
    const ins = `insert into public.hop_thu_tin (hoi_thoai_id, huong, noi_dung, trang_thai, tao_luc, ma_ngoai, nguoi_gui_ngoai, tu_dong, tep) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      on conflict (hoi_thoai_id, ma_ngoai) where ma_ngoai is not null do nothing`;
    await q(ins, [id, "di", "Chào chị", "da_gui", "2026-12-26T01:00:00Z", "m1", null, true, "[]"]);
    await q(ins, [id, "di", "Dạ em tư vấn", "da_gui", "2026-12-26T01:02:00Z", "m2", "Nhân viên A", false, "[]"]);
    await q(ins, [id, "den", "[Ảnh]", "da_nhan", "2026-12-26T01:03:00Z", "m3", null, false, JSON.stringify([{ loai: "anh", url: "https://cdn.example/a.jpg" }])]);
    await q(ins, [id, "den", "[Ảnh]", "da_nhan", "2026-12-26T01:03:00Z", "m3", null, false, "[]"]); // chạy lại không trùng
    expect(await q(`select ma_ngoai, tu_dong, nguoi_gui_ngoai, jsonb_array_length(tep) n from hop_thu_tin where hoi_thoai_id = $1 order by ma_ngoai`, [id]))
      .toEqual([{ ma_ngoai: "m1", tu_dong: true, nguoi_gui_ngoai: null, n: 0 }, { ma_ngoai: "m2", tu_dong: false, nguoi_gui_ngoai: "Nhân viên A", n: 0 }, { ma_ngoai: "m3", tu_dong: false, nguoi_gui_ngoai: null, n: 1 }]);
    // Cập nhật thẻ khi không có tin mới: chỉ ghi khi đổi.
    const doi = `update public.hop_thu_hoi_thoai set the_ngoai = $2, nguoi_phan_cong = $3 where id = $1 and (the_ngoai is distinct from $2 or nguoi_phan_cong is distinct from $3)`;
    expect((await db.query(doi, [id, JSON.stringify([{ ten: "Hỏi giá", mau: "#ff3030" }]), ["Nhân viên A"]])).affectedRows).toBe(0);
    expect((await db.query(doi, [id, "[]", []])).affectedRows).toBe(1);
  });
});

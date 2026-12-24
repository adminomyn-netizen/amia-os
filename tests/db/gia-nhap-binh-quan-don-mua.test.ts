import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0427 (rà soát 24/12/2026 hạng 4): nhận hàng đơn mua tính giá nhập bình quân gia quyền (tồn mọi chi nhánh), không ghi đè giá lần cuối.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
let VINH: string, NCC: string, dem = 0;

const sanPham = async (ma: string, gia: number | null) =>
  (await q<{ id: string }>(`insert into san_pham (ma, ten, don_vi, gia_ban, gia_nhap_don_vi) values ($1,$1,'ống',0,$2) returning id`, [ma, gia]))[0].id;
const tonDau = (sp: string, sl: number) =>
  q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, ghi_chu, nguoi_id) values ($1,$2,'nhap',$3,'Tồn đầu kỳ test',$4)`, [VINH, sp, sl, u(1)]);
const nhanHang = async (sp: string, sl: number, donGia: number) => {
  const don = (await q<{ id: string }>(`insert into don_mua (ma, chi_nhanh_id, ncc_id, trang_thai, nguoi_tao_id) values ($1,$2,$3,'da_duyet',$4) returning id`, [`DM${++dem}`, VINH, NCC, u(1)]))[0].id;
  const dong = (await q<{ id: string }>(`insert into don_mua_dong (don_mua_id, san_pham_id, so_luong, don_gia) values ($1,$2,$3,$4) returning id`, [don, sp, sl, donGia]))[0].id;
  await q(`select public.nhan_hang_don_mua($1, $2, $3::jsonb)`, [don, u(1), JSON.stringify([{ dong_id: dong, so_luong: sl }])]);
};
const gia = async (sp: string) => { const v = (await q<{ g: string | null }>(`select gia_nhap_don_vi::text as g from san_pham where id=$1`, [sp]))[0].g; return v == null ? null : Number(v); };

beforeAll(async () => {
  db = await taoDbVoiMigration();
  VINH = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id, trang_thai_lam) values ($1,'Thủ kho','thu_kho',$2,'dang_lam')`, [u(1), VINH]);
  NCC = (await q<{ id: string }>(`insert into nha_cung_cap (ma, ten) values ('NCC1','NCC 1') returning id`))[0].id;
});

describe("nhận hàng đơn mua — giá bình quân (0427)", () => {
  it("tồn 50 × 1.000 + nhận 50 × 1.200 → 1.100", async () => {
    const sp = await sanPham("BQ1", 1000);
    await tonDau(sp, 50);
    await nhanHang(sp, 50, 1200);
    expect(await gia(sp)).toBe(1100);
  });
  it("chưa có giá cũ hoặc tồn ≤ 0: lấy đơn giá lần này", async () => {
    const a = await sanPham("BQ2", null);
    await tonDau(a, 10);
    await nhanHang(a, 5, 900);
    expect(await gia(a)).toBe(900);
    const b = await sanPham("BQ3", 1000);
    await tonDau(b, -3);
    await nhanHang(b, 5, 800);
    expect(await gia(b)).toBe(800);
  });
  it("dòng đơn giá 0: giữ giá cũ (như trước)", async () => {
    const sp = await sanPham("BQ4", 1000);
    await tonDau(sp, 10);
    await nhanHang(sp, 5, 0);
    expect(await gia(sp)).toBe(1000);
  });
  it("hàm thuần khớp công thức TS (làm tròn 4 số lẻ)", async () => {
    const r = await q<{ g: string }>(`select public.gia_nhap_binh_quan(50, 1000000, 5, 0)::text as g`);
    expect(Number(r[0].g)).toBe(909090.9091);
  });
});

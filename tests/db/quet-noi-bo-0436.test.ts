import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0436: đối chiếu hoá đơn ↔ phiếu thu ↔ sổ quỹ. Các ca chạy nối tiếp.
let db: PGlite, CN: string, H: string;
const NV = "00000000-0000-0000-0000-000000000001";
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const quet = async () => Number((await q<{ n: number }>(`select quet_noi_bo() as n`))[0].n);
const mo = () => q<{ loai: string; muc_do: string; mang: string }>(`select loai, muc_do, mang from canh_bao where trang_thai='mo' and mang='noi_bo' order by loai`);

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'A','thu_ngan',$2)`, [NV, CN]);
  const kh = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH1','K','0900000001',$1,'mkt',$2) returning id`, [CN, NV]))[0].id;
  const goi = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','G','lan',1000000,1) returning id`))[0].id;
  H = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id) values ('HD1',$1,$2,$3) returning id`, [CN, kh, NV]))[0].id;
  const d = (await q<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, goi_id, ten, so_luong, don_gia) values ($1,'goi_the',$2,'G',1,1000000) returning id`, [H, goi]))[0].id;
  await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',100)`, [d, NV]);
  await q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id) values ($1,'thu','tien_mat',600000,$2)`, [H, NV]);
  await q(`select chot_hoa_don($1,$2)`, [H, NV]);
});

describe("0436 quet_noi_bo", () => {
  it("số khớp thì không báo", async () => {
    expect(await quet()).toBe(0);
  });

  it("lệch đã thu và lệch sổ quỹ thì báo đỏ, quét lại không trùng", async () => {
    await q(`update hoa_don set da_thu = 500000 where id = $1`, [H]);
    await q(`update quy_tt_ngay set so_tien = so_tien + 1 where chi_nhanh_id = $1`, [CN]);
    expect(await quet()).toBe(2);
    expect(await quet()).toBe(2);
    expect(await mo()).toEqual([{ loai: "lech_so_quy", muc_do: "do", mang: "noi_bo" }, { loai: "lech_thu_hoa_don", muc_do: "do", mang: "noi_bo" }]);
  });

  it("hết lệch thì tự đóng", async () => {
    await q(`update hoa_don set da_thu = 600000 where id = $1`, [H]);
    await q(`select tinh_lai_quy_tt_ngay()`);
    expect(await quet()).toBe(0);
  });
});

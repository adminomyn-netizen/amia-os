import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0394: sổ quỹ theo từng tài khoản ngân hàng. Bất biến chính: Tồn quỹ ngân hàng = Σ tài khoản + phần chưa gán tài khoản (khi chưa nhập dư đầu).
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
let VINH: string, DALAT: string, QNH: string, QTM: string, QNH_DL: string, TKA: string, TKB: string, TKC: string, TKDL: string;
let HD: string;

type TK = { id: string; dau: number; thu: number; chi: number; nap: number; rut: number; cuoi: number };
type BC = { tai_khoan: TK[]; chua_gan: { dau_phat_sinh: number; thu: number; chi: number; nap: number; rut: number; n: number }; ton_quy: { dau: number; thu: number; chi: number; nap: number; rut: number; cuoi: number } };
const bc = async (tu: string, den: string) => (await q<{ r: BC }>(`select public.so_quy_theo_tai_khoan($1, $2) r`, [tu, den]))[0].r;
const tk = (r: BC, id: string) => r.tai_khoan.find((x) => x.id === id)!;
const cuoiGan = (r: BC) => r.chua_gan.dau_phat_sinh + r.chua_gan.thu - r.chua_gan.chi + r.chua_gan.nap - r.chua_gan.rut;
const tong = (r: BC) => r.tai_khoan.reduce((s, x) => s + x.cuoi, 0) + cuoiGan(r);
const thu = (pt: string, tien: number, ngay: string, tai: string | null, loai = "thu") =>
  q(`insert into thanh_toan (hoa_don_id, phuong_thuc, so_tien, ngay, nguoi_id, tai_khoan_id, loai, la_lich_su) values ($1,$2,$3,$4,$5,$6,$7,true)`, [HD, pt, tien, ngay, u(1), tai, loai]);
const sq = (quy: string, loai: string, tien: number, ngay: string, tai: string | null, nguon = "thu_cong", goc: string | null = null) =>
  q<{ id: string }>(`insert into so_quy (ma, ngay, quy_id, loai, so_tien, noi_dung, nguon, phieu_goc_id, nguoi_id, tai_khoan_id) values ($1,$2,$3,$4,$5,'thử',$6,$7,$8,$9) returning id`,
    ["T" + Math.random().toString(36).slice(2, 9), ngay, quy, loai, tien, nguon, goc, u(1), tai]);

beforeAll(async () => {
  db = await taoDbVoiMigration();
  await db.query(`update chi_nhanh set hoat_dong = true where ma = 'DALAT'`);
  VINH = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  DALAT = (await q<{ id: string }>(`select id from chi_nhanh where ma='DALAT'`))[0].id;
  QNH = (await q<{ id: string }>(`select id from quy where chi_nhanh_id=$1 and loai='ngan_hang'`, [VINH]))[0].id;
  QTM = (await q<{ id: string }>(`select id from quy where chi_nhanh_id=$1 and loai='tien_mat'`, [VINH]))[0].id;
  QNH_DL = (await q<{ id: string }>(`select id from quy where chi_nhanh_id=$1 and loai='ngan_hang'`, [DALAT]))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id, trang_thai_lam) values ($1,'Thu ngân','thu_ngan',$2,'dang_lam')`, [u(1), VINH]);
  const t = async (nh: string, so: string, cn: string | null, hd = true) =>
    (await q<{ id: string }>(`insert into tai_khoan_ngan_hang (ngan_hang, so_tai_khoan, chu_tai_khoan, chi_nhanh_id, hoat_dong) values ($1,$2,'Chủ thử',$3,$4) returning id`, [nh, so, cn, hd]))[0].id;
  TKA = await t("Ngân hàng A", "111", null);
  TKB = await t("Ngân hàng B", "222", null);
  TKC = await t("Ngân hàng C", "333", null, false);
  TKDL = await t("Ngân hàng D", "444", DALAT);
  const k = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('K1','Khách','0900000001',$1,'mkt',$2) returning id`, [VINH, u(1)]))[0].id;
  HD = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, trang_thai, ngay_hd, tong_hang, tong_phai_thu, da_thu, con_no, nguoi_lap_id, la_lich_su, tao_luc)
    values ('HD1',$1,$2,'hoan_thanh','2026-11-01',10000000,10000000,0,10000000,$3,true,'2026-11-01 09:00') returning id`, [VINH, k, u(1)]))[0].id;
  // Thu khách: A 1.000.000 (10/11), B 500.000 (10/11), chưa gán 300.000 (10/11), A hoàn 100.000 (12/11); tiền mặt và COD không vào quỹ ngân hàng.
  await thu("chuyen_khoan", 1_000_000, "2026-11-10", TKA);
  await thu("chuyen_khoan", 500_000, "2026-11-10", TKB);
  await thu("chuyen_khoan", 300_000, "2026-11-10", null);
  await thu("chuyen_khoan", 100_000, "2026-11-12", TKA, "hoan");
  await thu("tien_mat", 700_000, "2026-11-10", null);
  await thu("ship_cod", 900_000, "2026-11-10", null);
  // Sổ quỹ ghi tay: nạp vào A 2.000.000 (15/11), thu B 400.000 (16/11), chi A 150.000 (17/11) rồi đảo (18/11), rút B 50.000 (20/11), chi chưa gán 25.000 (20/11)
  await sq(QNH, "nap", 2_000_000, "2026-11-15", TKA, "chuyen_quy");
  await sq(QNH, "thu", 400_000, "2026-11-16", TKB);
  const chi = (await sq(QNH, "chi", 150_000, "2026-11-17", TKA))[0].id;
  await sq(QNH, "thu", 150_000, "2026-11-18", TKA, "dao_phieu", chi);
  await sq(QNH, "rut", 50_000, "2026-11-20", TKB);
  await sq(QNH, "chi", 25_000, "2026-11-20", null);
});

describe("Sổ quỹ theo tài khoản (0394)", () => {
  it("từng tài khoản: đầu, thu, chi, nạp, rút, cuối; thẻ tiền, COD và tiền mặt không vào", async () => {
    const r = await bc("2026-11-01", "2026-11-30");
    // A: thu 1.000.000, chi (hoàn 100.000 + phiếu chi 150.000 đã đảo nên bỏ cả cặp), nạp 2.000.000
    expect(tk(r, TKA)).toMatchObject({ dau: 0, thu: 1_000_000, chi: 100_000, nap: 2_000_000, rut: 0, cuoi: 2_900_000 });
    expect(tk(r, TKB)).toMatchObject({ dau: 0, thu: 900_000, chi: 0, nap: 0, rut: 50_000, cuoi: 850_000 });
    expect(r.chua_gan).toMatchObject({ thu: 300_000, chi: 25_000, n: 2 });
    expect(r.tai_khoan.find((x) => x.id === TKC)).toBeUndefined(); // đã ngừng dùng, không phát sinh
  });

  it("bất biến: tồn quỹ ngân hàng = Σ tài khoản + chưa gán, mọi khoảng ngày (kể cả phiếu đảo ở kỳ khác)", async () => {
    for (const [tu, den] of [["2026-11-01", "2026-11-30"], ["2026-11-11", "2026-11-17"], ["2026-11-17", "2026-11-17"], ["2026-11-18", "2026-12-31"], ["2026-10-01", "2026-10-31"], ["2026-11-10", "2026-11-10"]]) {
      const r = await bc(tu, den);
      expect(tong(r), `${tu}..${den}`).toBe(r.ton_quy.cuoi);
      const dauTong = r.tai_khoan.reduce((s, x) => s + x.dau, 0) + r.chua_gan.dau_phat_sinh;
      expect(dauTong, `đầu ${tu}`).toBe(r.ton_quy.dau);
    }
  });

  it("số dư đầu và ngày bắt đầu của tài khoản: dòng trước ngày đó không tính, các dòng sau cộng vào số dư đầu", async () => {
    await q(`update tai_khoan_ngan_hang set so_du_dau = 5000000, ngay_bat_dau = '2026-11-15', da_nhap_so_du = true where id = $1`, [TKA]);
    const r = await bc("2026-11-01", "2026-11-30");
    // A chỉ còn nạp 2.000.000 (15/11) + 5.000.000 đầu kỳ; thu/hoàn 10–12/11 bị bỏ
    expect(tk(r, TKA)).toMatchObject({ dau: 5_000_000, thu: 0, chi: 0, nap: 2_000_000, cuoi: 7_000_000 });
    const r2 = await bc("2026-11-20", "2026-11-30");
    expect(tk(r2, TKA)).toMatchObject({ dau: 7_000_000, cuoi: 7_000_000 });
    await q(`update tai_khoan_ngan_hang set so_du_dau = 0, ngay_bat_dau = null, da_nhap_so_du = false where id = $1`, [TKA]);
  });

  it("v_so_quy có tai_khoan_id và ngan_hang cho dòng ghi tay; lọc theo tài khoản ra đúng dòng", async () => {
    const dong = await q<{ ma: string; ngan_hang: string | null; tai_khoan_id: string | null }>(`select ma, ngan_hang, tai_khoan_id from v_so_quy where quy_id = $1 and tai_khoan_id = $2`, [QNH, TKB]);
    expect(dong.length).toBe(3); // thu khách B 500.000, thu tay 400.000, rút 50.000
    expect(new Set(dong.map((d) => d.ngan_hang))).toEqual(new Set(["B"]));
  });

  it("kiểm tài khoản khi ghi: không gắn vào quỹ tiền mặt, không dùng tài khoản đã ngừng, không dùng tài khoản của chi nhánh khác; dòng đảo vẫn ghi được", async () => {
    await expect(sq(QTM, "thu", 1000, "2026-11-21", TKA)).rejects.toThrow(/quỹ ngân hàng/);
    await expect(sq(QNH, "thu", 1000, "2026-11-21", TKC)).rejects.toThrow(/ngừng dùng/);
    await expect(sq(QNH, "thu", 1000, "2026-11-21", TKDL)).rejects.toThrow(/chi nhánh khác/);
    await sq(QNH_DL, "thu", 1000, "2026-11-21", TKDL); // đúng chi nhánh: được
    const goc = (await sq(QNH, "chi", 2000, "2026-11-22", TKA))[0].id;
    await q(`update tai_khoan_ngan_hang set hoat_dong = false where id = $1`, [TKA]);
    await sq(QNH, "thu", 2000, "2026-11-23", TKA, "dao_phieu", goc); // đảo phiếu của tài khoản vừa ngừng vẫn được
    await q(`update tai_khoan_ngan_hang set hoat_dong = true where id = $1`, [TKA]);
  });
});

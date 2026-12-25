/* eslint-disable @typescript-eslint/no-explicit-any -- kiểm thử đọc hàng SQL tuỳ ý */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

let db: PGlite, cn: string, cn2: string, nv: string;
const q = async (sql: string, p: unknown[] = []) => (await db.query<any>(sql, p)).rows;
const taoSp = async (ma: string, toiThieu = 0) => (await q(`insert into san_pham (ma, ten, don_vi, ton_toi_thieu) values ($1, $2, 'chai', $3) returning id`, [ma, `Hàng ${ma}`, toiThieu]))[0].id as string;
const ghi = (sp: string, loai: string, sl: number, them: { han?: string; lo?: string; gia?: number; cn?: string } = {}) =>
  q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, han_dung, so_lo, don_gia) values ($1, $2, $3, $4, $5, $6, $7)`, [them.cn ?? cn, sp, loai, sl, them.han ?? null, them.lo ?? null, them.gia ?? null]);
const quet = () => q(`select public.quet_canh_bao_kho()`);
const cua = (sp: string) => q(`select id, loai, muc_do, trang_thai, ly_do_xu_ly, noi_dung from canh_bao where doi_tuong_id = $1 order by id`, [sp]);
const mo = async (sp: string) => (await cua(sp)).filter((c: any) => c.trang_thai === "mo").map((c: any) => c.loai).sort();

beforeAll(async () => {
  db = await taoDbVoiMigration();
  cn = (await q(`insert into chi_nhanh (ma, ten) values ('T1', 'Thử') returning id`))[0].id;
  cn2 = (await q(`insert into chi_nhanh (ma, ten) values ('T2', 'Thử 2') returning id`))[0].id;
  nv = (await q(`insert into nhan_vien (ho_ten, email, vai_tro) values ('Chủ thử', 'chu@thu.vn', 'chu') returning id`))[0].id;
});

describe("cảnh báo kho (0431, 0432)", () => {
  it("số tạm có sẵn; gửi Zalo và chặn lô quá hạn mặc định tắt", async () => {
    const m = new Map((await q(`select khoa, gia_tri from cau_hinh`)).map((r: any) => [r.khoa, r.gia_tri]));
    expect([m.get("canh_bao.chi_han_muc_ktt"), m.get("canh_bao.kiem_ke_pct"), m.get("canh_bao.kiem_ke_tien"), m.get("canh_bao.tran_tien_mat")]).toEqual(["5000000", "2", "500000", "10000000"]);
    expect([m.get("ke_toan.ke_toan_truong"), m.get("canh_bao.gui_zalo"), m.get("kho.chan_xuat_lo_qua_han")]).toEqual(["", "0", "0"]);
  });

  it("ton_thap tự mở, quét lại không trùng, nhập đủ thì tự đóng tu_het", async () => {
    const sp = await taoSp("A1", 10);
    await ghi(sp, "nhap", 5);
    await quet(); await quet();
    expect((await cua(sp)).map((c: any) => [c.loai, c.muc_do, c.trang_thai])).toEqual([["ton_thap", "vang", "mo"]]);
    await ghi(sp, "nhap", 20);
    await quet();
    expect((await cua(sp)).map((c: any) => [c.trang_thai, c.ly_do_xu_ly])).toEqual([["da_xu_ly", "tu_het"]]);
  });

  it("đóng thiếu lý do hoặc dưới 10 ký tự bị chặn; đóng rồi thì 24 giờ không báo lại", async () => {
    const sp = await taoSp("A2", 10);
    await ghi(sp, "nhap", 1);
    await quet();
    const [c] = await cua(sp);
    const dong = (ly: string | null) => db.query(`select public.dong_canh_bao($1, $2, 'da_xu_ly', $3)`, [c.id, nv, ly]);
    await expect(dong(null)).rejects.toThrow(/10 ký tự/);
    await expect(dong("tu_het")).rejects.toThrow(/10 ký tự/);
    await expect(db.query(`update canh_bao set trang_thai = 'da_xu_ly' where id = $1`, [c.id])).rejects.toThrow(/canh_bao_dong_co_ly_do/);
    await expect(db.query(`update canh_bao set trang_thai = 'da_xu_ly', xu_ly_boi = $2, ly_do_xu_ly = 'tu_het' where id = $1`, [c.id, nv])).rejects.toThrow(/canh_bao_dong_co_ly_do/);
    await dong("Đã đặt hàng nhà cung cấp");
    await quet();
    expect(await mo(sp)).toEqual([]);
    await q(`update canh_bao set xu_ly_luc = now() - interval '25 hours' where id = $1`, [c.id]);
    await quet();
    expect(await mo(sp)).toEqual(["ton_thap"]);
  });

  it("qua_han / do_han / can_han mỗi lô một mức; huỷ hết lô thì tự đóng", async () => {
    const sp = await taoSp("H1");
    const ngay = async (n: number) => (await q(`select (public.hom_nay() + $1::int)::text d`, [n]))[0].d as string;
    const qua = await ngay(-3);
    await ghi(sp, "nhap", 2, { han: qua, lo: "L0" });
    await ghi(sp, "nhap", 3, { han: await ngay(10), lo: "L1" });
    await ghi(sp, "nhap", 4, { han: await ngay(45), lo: "L2" });
    await ghi(sp, "nhap", 4, { han: await ngay(400), lo: "L3" });
    await quet();
    expect(await mo(sp)).toEqual(["can_han", "do_han", "qua_han"]);
    await ghi(sp, "hao_hut", -2, { han: qua, lo: "L0" });
    await quet();
    expect(await mo(sp)).toEqual(["can_han", "do_han"]);
  });

  it("ton_am, het_hang, sap_het, vuot_toi_da, hang_dung; mức riêng chi nhánh đè mức chung", async () => {
    const am = await taoSp("B1", 5); await ghi(am, "xuat_ban", -2);
    const het = await taoSp("B2"); await ghi(het, "nhap", 1); await ghi(het, "xuat_ban", -1);
    const sap = await taoSp("B3"); await ghi(sap, "nhap", 30); await ghi(sap, "xuat_ban", -28);
    const om = await taoSp("B4"); await ghi(om, "nhap", 8);
    await q(`insert into ton_muc_chi_nhanh (chi_nhanh_id, san_pham_id, ton_toi_da) values ($1, $2, 5)`, [cn, om]);
    const cu = await taoSp("B5"); await ghi(cu, "nhap", 3);
    await q(`alter table kho_so_cai disable trigger kho_so_cai_chi_them`);
    await q(`update kho_so_cai set tao_luc = now() - interval '100 days' where san_pham_id = $1`, [cu]);
    await q(`alter table kho_so_cai enable trigger kho_so_cai_chi_them`);
    const rieng = await taoSp("B6");
    await q(`insert into ton_muc_chi_nhanh (chi_nhanh_id, san_pham_id, ton_toi_thieu) values ($1, $2, 4)`, [cn2, rieng]);
    await quet();
    expect(await mo(am)).toEqual(["ton_am"]);
    expect(await mo(het)).toEqual(["het_hang"]);
    expect(await mo(sap)).toEqual(["sap_het"]);
    expect(await mo(om)).toEqual(["vuot_toi_da"]);
    expect(await mo(cu)).toEqual(["hang_dung"]);
    expect(await mo(rieng)).toEqual(["ton_thap"]);
  });

  it("chuyển kho treo, chênh kiểm kê, giá nhập lệch (không ghi giá trong câu báo)", async () => {
    const sp = await taoSp("C1");
    await ghi(sp, "nhap", 10, { gia: 100000 });
    await ghi(sp, "nhap", 10, { gia: 150000 });
    await q(`insert into phieu_chuyen_kho (ma, tu_chi_nhanh_id, den_chi_nhanh_id, san_pham_id, so_luong_gui, nguoi_gui_id, gui_luc, han_nhan) values ('CK1', $1, $2, $3, 1, $4, now() - interval '30 hours', now())`, [cn, cn2, sp, nv]);
    const [kk] = await q(`insert into phieu_kiem_ke (ma, chi_nhanh_id, ngay, nguoi_lap_id, trang_thai) values ('KK1', $1, public.hom_nay(), $2, 'cho_duyet') returning id`, [cn, nv]);
    const [d] = await q(`insert into phieu_kiem_ke_dong (phieu_id, san_pham_id, ton_so, ton_thuc) values ($1, $2, 20, 18) returning id`, [kk.id, sp]);
    await quet();
    const loai = (await q(`select loai, noi_dung from canh_bao where trang_thai = 'mo' and loai in ('chuyen_kho_treo','chenh_kiem_ke','nhap_gia_lech')`));
    expect(loai.map((c: any) => c.loai).sort()).toEqual(["chenh_kiem_ke", "chuyen_kho_treo", "nhap_gia_lech"]);
    expect(loai.find((c: any) => c.loai === "nhap_gia_lech").noi_dung).not.toMatch(/100000|150000|100\.000|150\.000/);
    const [c] = await q(`select id from canh_bao where doi_tuong_id = $1`, [d.id]);
    await db.query(`select public.dong_canh_bao($1, $2, 'bo_qua', 'Đếm nhầm, đã đếm lại')`, [c.id, nv]);
    await q(`update canh_bao set xu_ly_luc = now() - interval '90 days' where id = $1`, [c.id]);
    await quet();
    expect(await mo(d.id)).toEqual([]);
  });
});

describe("chặn xuất lô quá hạn (0433)", () => {
  it("cờ tắt thì cho; bật thì chặn xuất nhưng vẫn huỷ được", async () => {
    const sp = await taoSp("D1");
    await ghi(sp, "nhap", 5, { han: "2020-01-01", lo: "X" });
    await ghi(sp, "xuat_ban", -1, { han: "2020-01-01", lo: "X" });
    await q(`update cau_hinh set gia_tri = '1' where khoa = 'kho.chan_xuat_lo_qua_han'`);
    await expect(ghi(sp, "xuat_ban", -1, { han: "2020-01-01", lo: "X" })).rejects.toThrow(/đã quá hạn/);
    await ghi(sp, "hao_hut", -1, { han: "2020-01-01", lo: "X" });
    await ghi(sp, "xuat_ban", -1);
    await q(`update cau_hinh set gia_tri = '0' where khoa = 'kho.chan_xuat_lo_qua_han'`);
  });
});

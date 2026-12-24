import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { taoDbVoiMigration } from "./khung";

// Trừ kho bù phiếu vật tư theo buổi "chưa trừ kho" (0418, rà soát W01).
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = { thuNgan: u(1), ktv: u(3), kho: u(4) };

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await q<T>(sql, p))[0];

type Dong = { san_pham_id?: string; ten?: string; loai: string | null; ly_do: string | null; chenh?: number };
type KQ = { da_ghi: number; chua_tru_kho: boolean; bo_qua?: boolean; dong: Dong[] };
const bu = async (p: string, trong = false) => (await one<{ k: KQ }>(`select tru_kho_bu_phieu_buoi($1,$2,$3) k`, [p, NV.kho, trong])).k;
const co = async (p: string) => (await one<{ c: boolean }>(`select chua_tru_kho c from phieu_cap where id=$1`, [p])).c;
const soDong = async (p: string) => (await one<{ n: number }>(`select count(*)::int n from kho_so_cai where phieu_cap_id=$1`, [p])).n;
/** Xuất ròng của phiếu theo vật tư (dương = đã ra khỏi kho). */
const xuatRong = async (p: string, sp: string) =>
  (await one<{ x: string }>(`select trim_scale(coalesce(-sum(so_luong),0))::text x from kho_so_cai where phieu_cap_id=$1 and san_pham_id=$2`, [p, sp])).x;
const dongId = async (p: string, sp: string) => (await one<{ id: string }>(`select id from phieu_cap_dong where phieu_id=$1 and san_pham_id=$2`, [p, sp])).id;
const nhap = (sp: string, sl: number, lo: string | null = null, han: string | null = null) =>
  q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, so_lo, han_dung, nguoi_id) values ($1,$2,'nhap',$3,$4,$5,$6)`, [CN, sp, sl, lo, han, NV.kho]);

let CN: string, KH: string, DV: string, DV_TRONG: string;
const SP = { a: u(901), b: u(902), c: u(903), hh: u(904), tot: u(905), kt: u(906) };
const NGAY_LAM = "2026-12-01"; // ngày dùng khác ngày ghi sổ

async function phieuDaKetThuc(dv: string, sua: (p: string) => Promise<void> = async () => {}) {
  const buoi = (await one<{ id: string }>(`insert into buoi_thuc_hien (khach_id, dich_vu_id, chi_nhanh_id, ngay_lam, nv_thuc_hien_id, tao_boi) values ($1,$2,$3,$4,$5,$6) returning id`, [KH, dv, CN, NGAY_LAM, NV.ktv, NV.thuNgan])).id;
  const p = (await one<{ id: string }>(`select tao_phieu_theo_buoi($1,$2) as id`, [buoi, NV.thuNgan])).id;
  await sua(p);
  await q(`select xac_nhan_phieu_buoi($1,$2)`, [p, NV.ktv]);
  await q(`select tru_kho_phieu_buoi($1,$2)`, [p, NV.ktv]);
  return { p, buoi };
}

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await one<{ id: string }>(`select id from chi_nhanh where ma='VINH'`)).id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${NV.thuNgan}','Thu Ngân','thu_ngan','${CN}'),('${NV.ktv}','KTV','ktv','${CN}'),('${NV.kho}','Kho','thu_kho','${CN}')`);
  KH = (await one<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH900418','Khách Bù','0900000418',$1,'mkt',$2) returning id`, [CN, NV.thuNgan])).id;
  const nhom = (await one<{ id: string }>(`select id from dich_vu_nhom limit 1`)).id;
  DV = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('BU418A',$1,'Dịch vụ 3 vật tư',1000000) returning id`, [nhom])).id;
  DV_TRONG = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('BU418B',$1,'Dịch vụ không định mức',1000000) returning id`, [nhom])).id;
  const sps: [string, string, string][] = [[SP.a, "BU-A", "Kem A"], [SP.b, "BU-B", "Gel B"], [SP.c, "BU-C", "Mặt nạ C"], [SP.hh, "BU-HH", "Ống hết hạn"], [SP.tot, "BU-TOT", "Bông tốt"], [SP.kt, "BU-KT", "Vật tư lỗi"]];
  for (const [id, ma, ten] of sps) await q(`insert into san_pham (id, ma, ten, nhom_cap, don_vi, gia_nhap_don_vi, tieu_hao) values ($1,$2,$3,'C','cái',1000,true)`, [id, ma, ten]);
  await q(`insert into dinh_muc (dich_vu_id, san_pham_id, so_luong, chon_theo_chi_dinh) values ($1,$2,2,false),($1,$3,3,false),($1,$4,1,false)`, [DV, SP.a, SP.b, SP.c]);
  await nhap(SP.a, 50); await nhap(SP.b, 50); // C chưa có tồn
});

describe("trừ kho bù phiếu theo buổi (0418)", () => {
  let P1: string, B1: string;
  it("3 vật tư, dòng cuối thiếu tồn: kết thúc buổi gắn cờ; bù lần đầu không ghi dòng nào, chỉ C báo thiếu tồn", async () => {
    ({ p: P1, buoi: B1 } = await phieuDaKetThuc(DV));
    expect(await co(P1)).toBe(true);
    expect(await soDong(P1)).toBe(0);
    const kq = await bu(P1);
    expect(kq).toMatchObject({ da_ghi: 0, chua_tru_kho: true });
    expect(kq.dong.filter((d) => d.loai).map((d) => [d.san_pham_id, d.loai])).toEqual([[SP.c, "thieu_ton"]]);
    expect(kq.dong.find((d) => d.san_pham_id === SP.c)?.ly_do).toMatch(/Kho không đủ "Mặt nạ C"/);
    expect(await soDong(P1)).toBe(0);
    expect(await co(P1)).toBe(true);
  });

  it("sửa số khi còn cờ, nhập đủ tồn rồi bù: ghi đúng số dùng cuối cùng, gỡ cờ; giữ ngày dùng, ngày ghi = hôm nay", async () => {
    await q(`select sua_dong_phieu_buoi($1,4,$2)`, [await dongId(P1, SP.a), NV.ktv]); // còn cờ → không ghi sổ
    expect(await soDong(P1)).toBe(0);
    const truoc = await one<{ l: string }>(`select lam_xong_luc::text l from phieu_cap where id=$1`, [P1]);
    await nhap(SP.c, 5);
    const kq = await bu(P1);
    expect(kq).toMatchObject({ da_ghi: 3, chua_tru_kho: false });
    expect(await co(P1)).toBe(false);
    expect([await xuatRong(P1, SP.a), await xuatRong(P1, SP.b), await xuatRong(P1, SP.c)]).toEqual(["4", "3", "1"]);
    const ds = await q<{ loai: string; ghi_chu: string; d: string }>(`select loai, ghi_chu, to_char(tao_luc at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') d from kho_so_cai where phieu_cap_id=$1`, [P1]);
    expect(ds.every((x) => x.loai === "cap_ca" && x.ghi_chu.includes("ngày dùng 01/12/2026"))).toBe(true);
    const homNay = (await one<{ d: string }>(`select hom_nay()::text d`)).d;
    expect(ds.every((x) => x.d === homNay)).toBe(true);
    const sau = await one<{ l: string; d: string; tt: string }>(`select lam_xong_luc::text l, to_char(lam_xong_luc at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') d, trang_thai tt from phieu_cap where id=$1`, [P1]);
    expect(sau.l).toBe(truoc.l);
    expect(sau.d).toBe(NGAY_LAM);
    expect(sau.tt).toBe("da_lam");
  });

  it("bù lần hai không ghi thêm; kể cả cờ bị bật lại, mỗi vật tư vẫn chỉ xuất ròng đúng một lần", async () => {
    expect(await bu(P1)).toMatchObject({ bo_qua: true, da_ghi: 0 });
    expect(await soDong(P1)).toBe(3);
    await q(`update phieu_cap set chua_tru_kho = true where id=$1`, [P1]);
    expect(await bu(P1)).toMatchObject({ da_ghi: 0, chua_tru_kho: false });
    expect(await soDong(P1)).toBe(3);
    for (const sp of [SP.a, SP.b, SP.c]) expect((await one<{ n: number }>(`select count(*)::int n from kho_so_cai where phieu_cap_id=$1 and san_pham_id=$2`, [P1, sp])).n).toBe(1);
  });

  it("sửa / bỏ dòng sau khi bù: sổ vẫn khớp phiếu; huỷ buổi hoàn đúng về 0", async () => {
    await q(`select sua_dong_phieu_buoi($1,5,$2)`, [await dongId(P1, SP.a), NV.ktv]);
    await q(`select xoa_dong_phieu_buoi($1,$2)`, [await dongId(P1, SP.b), NV.ktv]);
    expect([await xuatRong(P1, SP.a), await xuatRong(P1, SP.b), await xuatRong(P1, SP.c)]).toEqual(["5", "0", "1"]);
    await q(`update phieu_cap set chua_tru_kho = true where id=$1`, [P1]); // bù lại không đổi gì vì đã khớp
    expect(await bu(P1)).toMatchObject({ da_ghi: 0, chua_tru_kho: false });
    await q(`update buoi_thuc_hien set trang_thai='huy', ly_do_huy='thử' where id=$1`, [B1]);
    expect([await xuatRong(P1, SP.a), await xuatRong(P1, SP.b), await xuatRong(P1, SP.c)]).toEqual(["0", "0", "0"]);
    expect(await bu(P1)).toMatchObject({ bo_qua: true });
  });

  it("sổ đã xuất một phần: chỉ ghi phần còn thiếu; vật tư đã bỏ khỏi phiếu mà sổ còn xuất thì ghi hoàn", async () => {
    const { p } = await phieuDaKetThuc(DV, async (id) => { await q(`select sua_dong_phieu_buoi($1,100,$2)`, [await dongId(id, SP.c), NV.ktv]); });
    expect(await co(p)).toBe(true);
    await q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id, ghi_chu) values ($1,$2,'cap_ca',-1,1000,$3,$4,'xuất tay một phần'),($1,$5,'cap_ca',-2,1000,$3,$4,'xuất nhầm')`, [CN, SP.a, p, NV.kho, SP.tot]);
    await nhap(SP.c, 200);
    const kq = await bu(p);
    expect(kq).toMatchObject({ da_ghi: 4, chua_tru_kho: false });
    expect([await xuatRong(p, SP.a), await xuatRong(p, SP.b), await xuatRong(p, SP.c), await xuatRong(p, SP.tot)]).toEqual(["2", "3", "100", "0"]);
    expect((await one<{ s: string }>(`select trim_scale(so_luong)::text s from kho_so_cai where phieu_cap_id=$1 and san_pham_id=$2 and ghi_chu like 'Trừ kho bù%'`, [p, SP.a])).s).toBe("-1");
    expect((await one<{ loai: string }>(`select loai from kho_so_cai where phieu_cap_id=$1 and san_pham_id=$2 and ghi_chu like 'Hoàn kho bù%'`, [p, SP.tot])).loai).toBe("tra_ca");
  });

  it("hàng hết hạn tách riêng khỏi thiếu tồn; nhập lô còn hạn thì bù được", async () => {
    const { p } = await phieuDaKetThuc(DV_TRONG, async (id) => { await q(`select them_dong_phieu_buoi($1,$2,2,$3)`, [id, SP.hh, NV.ktv]); });
    expect(await co(p)).toBe(true);
    await nhap(SP.hh, 5, "L-CU", "2026-01-01");
    let kq = await bu(p);
    expect(kq.dong.map((d) => d.loai)).toEqual(["het_han"]);
    expect(await soDong(p)).toBe(0);
    await nhap(SP.hh, 5, "L-MOI", "2099-01-01");
    kq = await bu(p);
    expect(kq).toMatchObject({ da_ghi: 1, chua_tru_kho: false });
    expect(await xuatRong(p, SP.hh)).toBe("2");
  });

  it("lỗi kỹ thuật lúc ghi: huỷ cả dòng đã ghi trước đó, giữ cờ, báo 'ky_thuat'; hết lỗi thì bù được", async () => {
    const { p } = await phieuDaKetThuc(DV_TRONG, async (id) => {
      await q(`select them_dong_phieu_buoi($1,$2,1,$3)`, [id, SP.tot, NV.ktv]);
      await q(`select them_dong_phieu_buoi($1,$2,1,$3)`, [id, SP.kt, NV.ktv]);
    });
    expect(await co(p)).toBe(true); // SP.kt chưa có tồn
    await nhap(SP.tot, 10); await nhap(SP.kt, 10);
    await db.exec(`
      create function public._thu_loi_kho() returns trigger language plpgsql as $$
      begin if new.san_pham_id = '${SP.kt}' and new.loai = 'cap_ca' then raise exception 'mất kết nối giả lập'; end if; return new; end $$;
      create trigger _thu_loi_kho before insert on public.kho_so_cai for each row execute function public._thu_loi_kho();`);
    const kq = await bu(p);
    expect(kq).toMatchObject({ da_ghi: 0, chua_tru_kho: true });
    expect(kq.dong[0]).toMatchObject({ loai: "ky_thuat" });
    expect(kq.dong[0].ly_do).toMatch(/Vật tư lỗi.*mất kết nối giả lập/);
    expect(await soDong(p)).toBe(0); // dòng "Bông tốt" (ghi trước) cũng bị huỷ
    expect(await co(p)).toBe(true);
    await db.exec(`drop trigger _thu_loi_kho on public.kho_so_cai; drop function public._thu_loi_kho();`);
    expect(await bu(p)).toMatchObject({ da_ghi: 2, chua_tru_kho: false });
    expect([await xuatRong(p, SP.tot), await xuatRong(p, SP.kt)]).toEqual(["1", "1"]);
  });

  it("phiếu không có dòng nhưng dịch vụ có định mức: không tự gỡ cờ, chỉ gỡ khi xác nhận không dùng vật tư", async () => {
    const { p } = await phieuDaKetThuc(DV, async (id) => {
      for (const sp of [SP.a, SP.b, SP.c]) await q(`select xoa_dong_phieu_buoi($1,$2)`, [await dongId(id, sp), NV.ktv]);
    });
    await q(`update phieu_cap set chua_tru_kho = true where id=$1`, [p]); // giả lập phiếu trống bị gắn cờ
    const kq = await bu(p);
    expect(kq).toMatchObject({ da_ghi: 0, chua_tru_kho: true });
    expect(kq.dong[0]).toMatchObject({ loai: "khac" });
    expect(await co(p)).toBe(true);
    expect(await bu(p, true)).toMatchObject({ da_ghi: 0, chua_tru_kho: false });
    expect(await soDong(p)).toBe(0);
  });

  it("phiếu đã đối chiếu thì KHÔNG bù (chị Flora 24/12/2026): bỏ qua, không ghi dòng, cờ còn", async () => {
    const { p } = await phieuDaKetThuc(DV);
    const truoc = await soDong(p);
    await q(`update phieu_cap set trang_thai = 'da_doi_chieu', chua_tru_kho = true where id = $1`, [p]);
    expect(await bu(p)).toMatchObject({ bo_qua: true });
    expect(await soDong(p)).toBe(truoc);
    expect(await co(p)).toBe(true);
  });

  it("chạy lại migration 0418 không lỗi", async () => {
    await db.exec(readFileSync(join(process.cwd(), "supabase", "migrations", "0418_tru_kho_bu_phieu_buoi.sql"), "utf8"));
    expect((await one<{ n: number }>(`select count(*)::int n from pg_proc where proname='tru_kho_bu_phieu_buoi'`)).n).toBe(1);
  });
});

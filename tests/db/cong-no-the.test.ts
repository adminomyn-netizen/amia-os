import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0390: công nợ theo gói (chị Dung, 15/12/2026) và sổ tiền cọc. Mỗi ca dùng một khách riêng.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = u(1);
let db: PGlite, CN: string, CN2: string, DV: string, GOI: string, COC: string, SP: string;
let soKhach = 0;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const mot = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await q<T>(sql, p))[0];

type The = { ma: string; tach: boolean; so_the: number; c: number | null; d: number | null; xoa: number | null; e: number | null; f: number; g: number | null; h: number; i: number | null; j: number; k: number | null; e_dong: number | null; canh: string | null; buoi_canh: number | null };
type ChiTiet = { the: The[]; con_no: number; no_khac: number; coc: { dau_ky: number; thu_hoi_du: number; dong: { kieu: string; so_tien: number; ngay: string }[] } };

const khach = async () => {
  soKhach++;
  return (await mot<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ($1,$1,$2,$3,'mkt',$4) returning id`,
    [`CN${soKhach}`, `09000001${String(soKhach).padStart(2, "0")}`, CN, NV])).id;
};
type Dong = { loai: "goi_the" | "san_pham"; ref: string; gia: number; sl?: number; no?: number };
const thu = (hd: string, n: number, ngay: string, pt = "tien_mat", the: string | null = null) =>
  q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, the_id, nguoi_id, ngay) values ($1,'thu',$2,$3,$4,$5,$6)`, [hd, pt, n, the, NV, ngay]);
/** Đơn đã chốt, thu `tra` đồng cùng ngày. */
async function don(kh: string, ngay: string, dong: Dong[], tra: number, o: { vat?: number; cn?: string; the?: string } = {}) {
  const h = (await mot<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id, ngay_hd, vat_pct) values ('HD'||lpad(so_tiep_theo('hd')::text,6,'0'),$1,$2,$3,$4,$5) returning id`, [o.cn ?? CN, kh, NV, ngay, o.vat ?? 0])).id;
  for (const d of dong) {
    const cot = d.loai === "goi_the" ? "goi_id" : "san_pham_id";
    const dg = (await mot<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, ${cot}, ten, so_luong, don_gia, no_dong) values ($1,$2,$3,'Món',$4,$5,$6) returning id`, [h, d.loai, d.ref, d.sl ?? 1, d.gia, d.no ?? null])).id;
    await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',100)`, [dg, NV]);
  }
  if (tra) await thu(h, tra, ngay, o.the ? "the_tien" : "tien_mat", o.the ?? null);
  await q(`select chot_hoa_don($1,$2)`, [h, NV]);
  return h;
}
const theCua = (hd: string) => q<{ id: string; khach_id: string }>(`select t.id, t.khach_id from the_khach t join hoa_don_dong d on d.id = t.hoa_don_dong_id where d.hoa_don_id = $1 order by t.ma`, [hd]);
async function lam(the: string, ngay: string, n = 1) {
  for (let i = 0; i < n; i++) {
    const b = (await mot<{ id: string }>(`insert into buoi_thuc_hien (khach_id, the_id, dich_vu_id, chi_nhanh_id, ngay_lam, nv_thuc_hien_id, tao_boi) select khach_id, id, $2, $3, $4, $5, $5 from the_khach where id = $1 returning id`, [the, DV, CN, ngay, NV])).id;
    await q(`insert into the_so_cai (the_id, loai, so_buoi, buoi_id) values ($1,'dung_buoi',-1,$2)`, [the, b]);
  }
}
const ct = async (kh: string, den: string | null = null, cn: string | null = null, tu: string | null = null) =>
  (await mot<{ j: ChiTiet }>(`select cong_no_chi_tiet($1,$2,$3,$4) as j`, [kh, cn, tu, den])).j;
const tron = (x: number | null) => (x == null ? null : Math.round(x));
const gon = (t: The) => ({ c: tron(t.c), d: tron(t.d), e: tron(t.e), h: t.h, j: t.j, canh: t.canh, buoi: t.buoi_canh });

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await mot<{ id: string }>(`select id from chi_nhanh where ma='VINH'`)).id;
  CN2 = (await mot<{ id: string }>(`select id from chi_nhanh where ma<>'VINH' limit 1`)).id;
  await q(`update chi_nhanh set hoat_dong = true where id = $1`, [CN2]);
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'Thu Ngân','thu_ngan',$2)`, [NV, CN]);
  const nhom = (await mot<{ id: string }>(`select id from dich_vu_nhom where ten='Peel da'`)).id;
  DV = (await mot<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('P1',$1,'Peel',1500000) returning id`, [nhom])).id;
  GOI = (await mot<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('LT10','Liệu trình 10 buổi','lan',10000000,10) returning id`)).id;
  await q(`insert into goi_the_dich_vu (goi_id, dich_vu_id) values ($1,$2)`, [GOI, DV]);
  COC = (await mot<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, gia_tri_the, la_coc) values ('COC','Tiền đặt cọc','tien',1000000,1000000,true) returning id`)).id;
  SP = (await mot<{ id: string }>(`insert into san_pham (ma, ten, nhom_cap, don_vi, gia_nhap_don_vi, tieu_hao, gia_ban, ban_le) values ('KEM','Kem','C','cái',100,false,2000000,true) returning id`)).id;
});

describe("trả trước một phần", () => {
  it("cảnh báo đúng từ buổi thứ 4, không sớm hơn", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 3_000_000);
    const [the] = await theCua(h);
    await lam(the.id, "2026-11-21", 2);
    let r = await ct(kh);
    expect(gon(r.the[0])).toEqual({ c: 10_000_000, d: 3_000_000, e: 7_000_000, h: 2, j: 8, canh: null, buoi: null });
    expect([r.con_no, r.no_khac]).toEqual([7_000_000, 0]);
    await lam(the.id, "2026-11-25", 1);
    r = await ct(kh);
    expect(gon(r.the[0])).toMatchObject({ h: 3, canh: "tu_buoi", buoi: 4 });
  });

  it("đến-ngày trong quá khứ: trừ lần thu và buổi làm sau ngày đó; đơn sau ngày đó không tính", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 2_000_000);
    const [the] = await theCua(h);
    await lam(the.id, "2026-11-22", 1);
    await lam(the.id, "2026-12-10", 2);
    await thu(h, 5_000_000, "2026-12-05");
    await don(kh, "2026-12-08", [{ loai: "san_pham", ref: SP, gia: 2_000_000 }], 500_000);
    const cu = await ct(kh, "2026-11-30");
    expect(gon(cu.the[0])).toMatchObject({ d: 2_000_000, e: 8_000_000, h: 1 });
    expect(cu.con_no).toBe(8_000_000);
    const nay = await ct(kh);
    expect(gon(nay.the[0])).toMatchObject({ d: 7_000_000, e: 3_000_000, h: 3 });
    expect([nay.con_no, nay.no_khac]).toEqual([4_500_000, 1_500_000]);
  });
});

describe("chia tiền giữa các dòng", () => {
  it("không ghi no_dong: mỹ phẩm coi như trả đủ, nợ dồn vào gói", async () => {
    const kh = await khach();
    await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }, { loai: "san_pham", ref: SP, gia: 2_000_000 }], 5_000_000);
    const r = await ct(kh);
    expect(gon(r.the[0])).toMatchObject({ d: 3_000_000, e: 7_000_000 });
    expect(r.no_khac).toBe(0);
  });

  it("ghi no_dong: nợ nằm đúng dòng thu ngân ghi", async () => {
    const kh = await khach();
    await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000, no: 1_000_000 }, { loai: "san_pham", ref: SP, gia: 2_000_000, no: 2_000_000 }], 9_000_000);
    const r = await ct(kh);
    expect(gon(r.the[0])).toMatchObject({ d: 9_000_000, e: 1_000_000 });
    expect(r.no_khac).toBe(2_000_000);
  });

  it("có VAT: quy đổi trước khi lấp tầng, không dòng nào âm, tổng bằng con_no", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }, { loai: "san_pham", ref: SP, gia: 2_000_000 }], 2_160_000, { vat: 8 });
    const dong = await q<{ e: number; d: number }>(`select e::float8 as e, d::float8 as d from cong_no_dong(null,$1,null) order by c desc`, [kh]);
    expect(dong.map((x) => [Math.round(x.d), Math.round(x.e)])).toEqual([[0, 10_800_000], [2_160_000, 0]]);
    expect((await mot<{ con_no: string }>(`select con_no::text from hoa_don where id=$1`, [h])).con_no).toBe("10800000");
  });

  it("không VAT: tỉ lệ chia trùng với hàm hoa hồng 0380", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000, no: 6_000_000 }, { loai: "san_pham", ref: SP, gia: 2_000_000, no: 1_000_000 }], 5_000_000);
    await thu(h, 3_000_000, "2026-11-25");
    const a = await q<{ d: string; x: number }>(`select dong_id::text as d, d::float8 as x from cong_no_dong(null,$1,null) order by 1`, [kh]);
    const b = await q<{ d: string; x: number }>(`select dong_id::text as d, tt::float8 as x from phan_bo_thu_dong('2026-11-01','2026-12-31',null,true) where hoa_don_id=$1 order by 1`, [h]);
    expect(a.map((v) => [v.d, Math.round(v.x)])).toEqual(b.map((v) => [v.d, Math.round(v.x)]));
  });

  it("xoá nợ: cột riêng, còn phải thu giảm đúng; trước ngày xoá thì chưa trừ", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 4_000_000);
    await q(`select dieu_chinh_no($1,1000000,'thử',$2)`, [h, NV]);
    const r = await ct(kh);
    expect(tron(r.the[0].xoa)).toBe(5_000_000);
    expect(gon(r.the[0])).toMatchObject({ d: 4_000_000, e: 1_000_000 });
    expect(r.con_no).toBe(1_000_000);
    expect((await ct(kh, "2026-11-30")).con_no).toBe(6_000_000);
  });

  it("hoá đơn huỷ không còn trong công nợ", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 1_000_000);
    await q(`select huy_hoa_don($1,'thử',$2)`, [h, NV]);
    const r = await ct(kh);
    expect([r.the, r.con_no, r.no_khac]).toEqual([[], 0, 0]);
  });
});

describe("nối thẻ: không chắc thì không đòi theo buổi", () => {
  it("mua 2 thẻ một dòng: kiểm trên tiền gộp, làm hết nửa thẻ đầu chưa bị cảnh báo", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000, sl: 2 }], 10_000_000);
    const [a, b] = await theCua(h);
    await lam(a.id, "2026-11-21", 8);
    let r = await ct(kh);
    expect(r.the.map((t) => [t.tach, t.so_the, tron(t.c), t.canh])).toEqual([[true, 2, 10_000_000, null], [true, 2, 10_000_000, null]]);
    await lam(b.id, "2026-11-22", 2);
    r = await ct(kh);
    expect(r.the.map((t) => [t.canh, t.buoi_canh])).toEqual([["qua_tien", null], ["qua_tien", null]]);
    expect(r.no_khac).toBe(0);
  });

  it("làm hết buổi mà còn nợ: 'đã làm hết', không nói từ buổi thứ N", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 9_000_000);
    await lam((await theCua(h))[0].id, "2026-11-21", 10);
    expect(gon((await ct(kh)).the[0])).toMatchObject({ j: 0, canh: "lam_het", buoi: null });
  });

  it("đổi chủ thẻ: không đòi chủ mới trả nợ người khác", async () => {
    const cu = await khach(), moi = await khach();
    const h = await don(cu, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 1_000_000);
    const [the] = await theCua(h);
    await q(`update the_khach set khach_id=$2 where id=$1`, [the.id, moi]);
    await lam(the.id, "2026-11-21", 5);
    const m = await ct(moi);
    expect(m.the.map((t) => [t.tach, t.c, t.canh])).toEqual([[false, null, null]]);
    expect(m.con_no).toBe(0);
    const c = await ct(cu);
    expect([c.the, c.con_no, c.no_khac]).toEqual([[], 9_000_000, 9_000_000]);
  });

  it("thẻ chuyển từ SalonHero: nối khi đúng ngày và đúng một dòng; 2 dòng thì không nối", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 1_000_000);
    const [the] = await theCua(h);
    await q(`update the_khach set hoa_don_dong_id = null, ngay_cap = '2026-11-20' where id=$1`, [the.id]);
    expect((await ct(kh)).the.map((t) => [t.tach, tron(t.e)])).toEqual([[true, 9_000_000]]);
    await q(`update the_khach set ngay_cap = '2026-11-21' where id=$1`, [the.id]);
    expect((await ct(kh)).the.map((t) => t.tach)).toEqual([false]);
    await q(`update the_khach set ngay_cap = '2026-11-20' where id=$1`, [the.id]);
    const h2 = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 10_000_000);
    await q(`update the_khach set hoa_don_dong_id = null, ngay_cap = '2026-11-20' where id in (select t.id from the_khach t join hoa_don_dong d on d.id=t.hoa_don_dong_id where d.hoa_don_id=$1)`, [h2]);
    const r = await ct(kh);
    expect(r.the.map((t) => t.tach)).toEqual([false, false]);
    expect([r.con_no, r.no_khac]).toEqual([9_000_000, 9_000_000]);
  });

  it("thẻ kia bị thu hồi: không dồn cả giá dòng vào thẻ còn lại", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000, sl: 2 }], 1_000_000);
    const [a] = await theCua(h);
    await q(`update the_khach set trang_thai='thu_hoi' where id=$1`, [a.id]);
    const r = await ct(kh);
    expect(r.the.map((t) => [t.tach, t.c])).toEqual([[false, null]]);
    expect(r.no_khac).toBe(19_000_000);
  });
});

describe("lọc chi nhánh theo hoá đơn", () => {
  it("thẻ đã chuyển chi nhánh khác vẫn tính ở chi nhánh hoá đơn, tổng từng chi nhánh khớp con_no", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 4_000_000);
    await q(`update the_khach set chi_nhanh_id=$2 where id=$1`, [(await theCua(h))[0].id, CN2]);
    const tai = await ct(kh, null, CN);
    expect([tai.the.length, tai.con_no, tai.no_khac]).toEqual([1, 6_000_000, 0]);
    const kia = await ct(kh, null, CN2);
    expect([kia.the.length, kia.con_no]).toEqual([0, 0]);
  });
});

describe("tiền đặt cọc", () => {
  it("đặt rồi trừ sang gói: phần II trừ, phần I tính là đã thu", async () => {
    const kh = await khach();
    await don(kh, "2026-11-18", [{ loai: "goi_the", ref: COC, gia: 1_000_000, sl: 2 }], 2_000_000);
    const the = await q<{ id: string }>(`select id from the_khach where khach_id=$1 and loai='tien' order by ma`, [kh]);
    await don(kh, "2026-11-25", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 1_000_000, { the: the[0].id });
    const r = await ct(kh);
    expect(r.coc.dau_ky).toBe(0);
    expect(r.coc.dong.map((x) => [x.ngay, x.kieu, x.so_tien])).toEqual([["2026-11-18", "dat", 1_000_000], ["2026-11-18", "dat", 1_000_000], ["2026-11-25", "tru", 1_000_000]]);
    expect(gon(r.the[0])).toMatchObject({ d: 1_000_000, e: 9_000_000 });
    const tu = await ct(kh, null, null, "2026-11-20");
    expect([tu.coc.dau_ky, tu.coc.dong.length]).toEqual([2_000_000, 1]);
  });

  it("thẻ chuyển từ SalonHero vào số dư đầu; thẻ đã thu hồi tách riêng", async () => {
    const kh = await khach();
    const tao = async (ma: string, tt: string, tien: number) => {
      const id = (await mot<{ id: string }>(`insert into the_khach (ma, khach_id, goi_id, chi_nhanh_id, loai, sh_id, trang_thai, ngay_cap) values ($1,$2,$3,$4,'tien',$6,$5,'2026-10-01') returning id`, [ma, kh, COC, CN, tt, Number(ma.slice(3))])).id;
      await q(`insert into the_so_cai (the_id, loai, so_tien) values ($1,'cap',$2)`, [id, tien]);
    };
    await tao("SHC1", "hoat_dong", 3_000_000);
    await tao("SHC2", "thu_hoi", 700_000);
    const r = await ct(kh, null, null, "2026-11-01");
    expect([r.coc.dau_ky, r.coc.dong.length, r.coc.thu_hoi_du]).toEqual([3_000_000, 0, 700_000]);
  });
});

describe("danh sách cần thu thêm", () => {
  it("chỉ thẻ đang bị cảnh báo, đơn cũ lên đầu", async () => {
    const j = (await mot<{ j: { the: { canh: string | null; ngay_cap: string } }[] }>(`select cong_no_canh_bao() as j`)).j;
    expect(j.length).toBeGreaterThan(0);
    expect(j.every((r) => r.the.canh)).toBe(true);
    expect(j.map((r) => r.the.ngay_cap)).toEqual(j.map((r) => r.the.ngay_cap).sort());
  });
});

describe("báo cáo tổng hợp", () => {
  it("tổng còn nợ bằng Σ con_no, từng chi nhánh; mỗi khách: nợ gắn thẻ + nợ khác = còn nợ", async () => {
    await don(await khach(), "2026-12-01", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 0, { cn: CN2 });
    for (const cn of [null, CN, CN2]) {
      const j = (await mot<{ j: { tong: Record<string, number>; dong: { e: number; no_khac: number; con_no: number }[] } }>(`select cong_no_tong_hop($1,null,null) as j`, [cn])).j;
      const that = Number((await mot<{ s: string }>(`select coalesce(sum(con_no),0)::text as s from hoa_don where trang_thai='hoan_thanh' and khach_id is not null and ($1::uuid is null or chi_nhanh_id=$1)`, [cn])).s);
      expect(j.tong.con_no).toBe(that);
      for (const d of j.dong) expect(Math.abs(d.e + d.no_khac - d.con_no)).toBeLessThanOrEqual(1);
    }
  });
});

describe("cảnh báo thu ngân theo khách (0400)", () => {
  type KQ = { khach_id: string; the: { ma: string; canh: string | null; buoi_canh: number | null }[]; khong_tach: number; no_khac: number };
  const canhBao = async (ids: string[]) => (await mot<{ j: KQ[] }>(`select cong_no_canh_bao_khach($1::uuid[]) as j`, [ids])).j;

  it("một lượt nhiều khách: khách bị cảnh báo có thẻ, khách đã trả đủ thì thẻ rỗng; giữ thứ tự", async () => {
    const no = await khach(), du = await khach(), khongCoThe = await khach();
    const h = await don(no, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 3_000_000);
    const [the] = await theCua(h);
    await lam(the.id, "2026-11-21", 4);
    await don(du, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 10_000_000);
    const r = await canhBao([du, no, khongCoThe]);
    expect(r.map((x) => x.khach_id)).toEqual([du, no, khongCoThe]);
    expect(r[0]).toMatchObject({ the: [], khong_tach: 0, no_khac: 0 });
    expect(r[1].the.map((t) => [t.canh, t.buoi_canh])).toEqual([["tu_buoi", 4]]);
    expect(r[2]).toMatchObject({ the: [], khong_tach: 0, no_khac: 0 });
    // Cùng kết quả với cong_no_chi_tiet của riêng khách đó.
    expect((await ct(no)).the.filter((t) => t.canh).map((t) => t.ma)).toEqual(r[1].the.map((t) => t.ma));
  });

  it("thẻ không tách được theo hoá đơn: báo số thẻ và nợ không gắn được vào thẻ nào", async () => {
    const kh = await khach();
    const h = await don(kh, "2026-11-20", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }], 1_000_000);
    const [the] = await theCua(h);
    await q(`update the_khach set hoa_don_dong_id = null, ngay_cap = '2026-11-21' where id=$1`, [the.id]);
    const [r] = await canhBao([kh]);
    expect(r).toMatchObject({ the: [], khong_tach: 1, no_khac: 9_000_000 });
    expect(r.no_khac).toBe((await ct(kh)).no_khac);
  });

  it("danh sách rỗng hoặc rỗng khách: trả mảng rỗng; quá 60 khách thì chỉ lấy 60", async () => {
    expect(await canhBao([])).toEqual([]);
    const nhieu = Array.from({ length: 65 }, (_, i) => u(900 + i));
    expect((await canhBao(nhieu)).length).toBe(60);
  });
});

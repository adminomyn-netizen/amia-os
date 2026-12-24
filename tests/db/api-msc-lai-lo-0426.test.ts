import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0426 (việc 8 rà soát 24/12/2026): hàm đọc cho cổng API MSC — doanh thu đã thực hiện theo buổi, giá vốn vật tư / hàng bán, hiệu suất Sale/KTV.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = { thuNgan: u(1), ktv: u(3), kho: u(4), sale: u(5), ktv2: u(6) };
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await q<T>(sql, p))[0];
const so = (v: unknown) => (v == null ? null : Number(v));
const NGAY = "2026-12-10";
let VINH: string, DALAT: string, KH: string, DV1: string, DV2: string, THE: string, SP_CO: string, SP_KHONG: string;
const VT = { a: u(901), b: u(902), c: u(903) };

const buoi = async (dv: string, dt: number, tt = "da_lam", cn = VINH, nv = NV.ktv) =>
  (await one<{ id: string }>(`insert into buoi_thuc_hien (khach_id, the_id, dich_vu_id, chi_nhanh_id, ngay_lam, nv_thuc_hien_id, doanh_thu_buoi, trang_thai, tao_boi)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`, [KH, THE, dv, cn, NGAY, nv, dt, tt, NV.thuNgan])).id;

async function hd(sh: number, tong: number, dong: { loai: "dich_vu" | "san_pham"; muc: string; sl: number; gia: number; theSh?: number; nv?: [string, string, number][] }[]) {
  const h = (await one<{ id: string }>(
    `insert into hoa_don (sh_id, ma, chi_nhanh_id, khach_id, trang_thai, ngay_hd, tong_hang, tong_phai_thu, da_thu, con_no, nguoi_lap_id, la_lich_su)
     values ($1,$2,$3,$4,'hoan_thanh',$5,$6,$6,$6,0,$7,true) returning id`, [sh, `SH-${sh}`, VINH, KH, NGAY, tong, NV.thuNgan])).id;
  for (const [i, d] of dong.entries()) {
    const id = (await one<{ id: string }>(
      `insert into hoa_don_dong (sh_id, hoa_don_id, loai, dich_vu_id, san_pham_id, ten, so_luong, don_gia, la_lich_su, the_khach_sh_id) values ($1,$2,$3,$4,$5,'Dòng',$6,$7,true,$8) returning id`,
      [sh * 10 + i, h, d.loai, d.loai === "dich_vu" ? d.muc : null, d.loai === "san_pham" ? d.muc : null, d.sl, d.gia, d.theSh ?? null])).id;
    for (const [nv, vai, tl] of d.nv ?? []) await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,$3,$4)`, [id, nv, vai, tl]);
  }
  return h;
}

beforeAll(async () => {
  db = await taoDbVoiMigration();
  VINH = (await one<{ id: string }>(`select id from chi_nhanh where ma='VINH'`)).id;
  DALAT = (await one<{ id: string }>(`select id from chi_nhanh where ma='DALAT'`)).id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'Thu Ngân','thu_ngan',$6),($2,'KTV','ktv',$6),($3,'Kho','thu_kho',$6),($4,'Sale','tu_van',$6),($5,'KTV 2','ktv',$6)`,
    [NV.thuNgan, NV.ktv, NV.kho, NV.sale, NV.ktv2, VINH]);
  KH = (await one<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH426','Khách','0900000426',$1,'mkt',$2) returning id`, [VINH, NV.thuNgan])).id;
  const nhom = (await one<{ id: string }>(`select id from dich_vu_nhom limit 1`)).id;
  DV1 = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('M426A',$1,'Peel',1000000) returning id`, [nhom])).id;
  DV2 = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('M426B',$1,'Laser',500000) returning id`, [nhom])).id;
  const goi = (await one<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G426','LT 10 buổi','lan',3000000,10) returning id`)).id;
  THE = (await one<{ id: string }>(`insert into the_khach (sh_id, ma, khach_id, goi_id, loai, chi_nhanh_id, so_buoi_tong, tong_tien, gia_tri_buoi) values (77,'T77',$1,$2,'lan',$3,10,3000000,300000) returning id`, [KH, goi, VINH])).id;
  await q(`insert into the_khach (sh_id, ma, khach_id, goi_id, loai, chi_nhanh_id, so_buoi_tong, gia_tri_buoi) values (88,'T88',$1,$2,'lan',$3,999999,50000)`, [KH, goi, VINH]);
  SP_CO = (await one<{ id: string }>(`insert into san_pham (ma, ten, don_vi, gia_ban, ban_le, gia_nhap_don_vi) values ('SP426A','Kem','cái',200000,true,80000) returning id`)).id;
  SP_KHONG = (await one<{ id: string }>(`insert into san_pham (ma, ten, don_vi, gia_ban, ban_le, gia_nhap_don_vi) values ('SP426B','Serum','cái',300000,true,null) returning id`)).id;
  // Vật tư tiêu hao: A, B có tồn; C không có tồn (phiếu sẽ chưa trừ kho).
  for (const [id, ma] of [[VT.a, "VT426A"], [VT.b, "VT426B"], [VT.c, "VT426C"]]) await q(`insert into san_pham (id, ma, ten, nhom_cap, don_vi, gia_nhap_don_vi, tieu_hao) values ($1,$2,$2,'C','cái',1000,true)`, [id, ma]);
  await q(`insert into dinh_muc (dich_vu_id, san_pham_id, so_luong, chon_theo_chi_dinh) values ($1,$2,2,false),($1,$3,3,false),($4,$5,1,false)`, [DV1, VT.a, VT.b, DV2, VT.c]);
  await q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, nguoi_id) values ($1,$2,'nhap',50,$4),($1,$3,'nhap',50,$4)`, [VINH, VT.a, VT.b, NV.kho]);

  // Buổi luồng mới: 2 buổi làm + 1 buổi huỷ (không tính) + 1 buổi Đà Lạt.
  await buoi(DV1, 300000);
  await buoi(DV2, 200000, "da_lam", VINH, NV.ktv2);
  await buoi(DV1, 300000, "huy");
  await buoi(DV1, 300000, "da_lam", DALAT);
  // Hoá đơn SalonHero: dùng thẻ T77 ×2 (600.000), dùng thẻ không giới hạn T88 (0 đồng, vẫn 1 buổi), dịch vụ lẻ 500.000, 2 dòng sản phẩm.
  await hd(1, 500000 + 2 * 200000 + 300000, [
    { loai: "dich_vu", muc: DV1, sl: 2, gia: 0, theSh: 77, nv: [[NV.ktv, "phuc_vu", 100]] },
    { loai: "dich_vu", muc: DV1, sl: 1, gia: 0, theSh: 88 },
    { loai: "dich_vu", muc: DV2, sl: 1, gia: 500000, nv: [[NV.ktv, "phuc_vu", 100], [NV.sale, "tu_van", 100]] },
    { loai: "san_pham", muc: SP_CO, sl: 2, gia: 200000, nv: [[NV.sale, "ban", 100]] },
    { loai: "san_pham", muc: SP_KHONG, sl: 1, gia: 300000, nv: [[NV.sale, "ban", 50]] },
  ]);
});

describe("msc_doanh_thu_buoi (0426)", () => {
  it("cộng theo dịch vụ khớp đúng cột doanh_thu_buoi / so_buoi của bc_doanh_thu_ngay theo ngày và chi nhánh", async () => {
    const r = await q(`select * from msc_doanh_thu_buoi($1,$1)`, [NGAY]);
    for (const cn of [VINH, DALAT]) {
      const bc = await one(`select so_buoi, doanh_thu_buoi from bc_doanh_thu_ngay($1,$1,$2)`, [NGAY, cn]);
      const m = r.filter((x) => x.chi_nhanh_id === cn);
      expect(m.reduce((s, x) => s + so(x.doanh_thu_buoi)!, 0)).toBe(so(bc.doanh_thu_buoi));
      expect(m.reduce((s, x) => s + so(x.so_buoi)!, 0)).toBe(so(bc.so_buoi));
    }
  });
  it("tách theo dịch vụ; buổi huỷ không tính; thẻ không giới hạn đếm buổi nhưng 0 đồng; dịch vụ lẻ báo riêng", async () => {
    const r = await q(`select * from msc_doanh_thu_buoi($1,$1)`, [NGAY]);
    const v1 = r.find((x) => x.chi_nhanh_id === VINH && x.dich_vu_id === DV1)!, v2 = r.find((x) => x.chi_nhanh_id === VINH && x.dich_vu_id === DV2)!;
    expect([so(v1.so_buoi), so(v1.doanh_thu_buoi), so(v1.so_dv_le), so(v1.doanh_so_dv_le)]).toEqual([1 + 2 + 1, 300000 + 600000, 0, 0]);
    expect([so(v2.so_buoi), so(v2.doanh_thu_buoi), so(v2.so_dv_le), so(v2.doanh_so_dv_le)]).toEqual([1, 200000, 1, 500000]);
  });
});

describe("msc_gia_von_hang_ban (0426)", () => {
  it("giá vốn theo giá chốt lúc bán, dòng chưa có giá báo riêng; khớp bc_ban_san_pham", async () => {
    const r = await one(`select * from msc_gia_von_hang_ban($1,$1) where chi_nhanh_id = $2`, [NGAY, VINH]);
    expect([so(r.so_dong), so(r.doanh_thu), so(r.doanh_thu_co_gia_von), so(r.gia_von), so(r.so_dong_chua_co_gia_von), so(r.doanh_thu_chua_co_gia_von)])
      .toEqual([2, 700000, 400000, 160000, 1, 300000]);
    const bc = await one(`select * from bc_ban_san_pham($1,$1,$2)`, [NGAY, VINH]);
    expect([so(bc.tong_doanh_thu), so(bc.tong_dt_co_von), so(bc.tong_nhap)]).toEqual([so(r.doanh_thu), so(r.doanh_thu_co_gia_von), so(r.gia_von)]);
  });
});

describe("msc_gia_von_vat_tu (0426)", () => {
  let P1: string, P2: string;
  it("phiếu theo buổi đã trừ kho: giá vốn = số xuất × đơn giá, ngày = ngày làm buổi; phiếu chưa trừ kho báo riêng", async () => {
    const b1 = await buoi(DV1, 300000); // kho đủ A, B
    P1 = (await one<{ id: string }>(`select tao_phieu_theo_buoi($1,$2) as id`, [b1, NV.thuNgan])).id;
    await q(`select xac_nhan_phieu_buoi($1,$2)`, [P1, NV.ktv]);
    await q(`select tru_kho_phieu_buoi($1,$2)`, [P1, NV.ktv]);
    const b2 = await buoi(DV2, 200000); // C không có tồn ⇒ chua_tru_kho
    P2 = (await one<{ id: string }>(`select tao_phieu_theo_buoi($1,$2) as id`, [b2, NV.thuNgan])).id;
    await q(`select xac_nhan_phieu_buoi($1,$2)`, [P2, NV.ktv]);
    await q(`select tru_kho_phieu_buoi($1,$2)`, [P2, NV.ktv]);
    expect((await one<{ c: boolean }>(`select chua_tru_kho c from phieu_cap where id=$1`, [P2])).c).toBe(true);

    const r = await q(`select * from msc_gia_von_vat_tu($1,$1)`, [NGAY]);
    const d1 = r.find((x) => x.dich_vu_id === DV1)!, d2 = r.find((x) => x.dich_vu_id === DV2)!;
    expect([so(d1.so_phieu), so(d1.gia_von), so(d1.so_dong_thieu_gia), so(d1.so_phieu_chua_tru_kho)]).toEqual([1, 5000, 0, 0]);
    expect([so(d2.so_phieu), so(d2.gia_von), so(d2.so_phieu_chua_tru_kho), so(d2.gia_tri_chua_tru_kho)]).toEqual([0, 0, 1, 1000]);
  });
  it("dòng hoàn (tra_ca) trừ lại giá vốn; dòng sổ thiếu đơn giá không tính 0 mà báo riêng", async () => {
    await q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id) values ($1,$2,'tra_ca',1,1000,$3,$4)`, [VINH, VT.a, P1, NV.kho]);
    await q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong, don_gia, phieu_cap_id, nguoi_id) values ($1,$2,'cap_ca',-2,null,$3,$4)`, [VINH, VT.b, P1, NV.kho]);
    const d1 = (await q(`select * from msc_gia_von_vat_tu($1,$1)`, [NGAY])).find((x) => x.dich_vu_id === DV1)!;
    expect([so(d1.gia_von), so(d1.so_dong_thieu_gia), so(d1.so_luong_thieu_gia)]).toEqual([4000, 1, 2]);
  });
});

describe("msc_hieu_suat (0426)", () => {
  it("sale: doanh số bán theo tỉ lệ, số đơn đếm hoá đơn; tư vấn tách riêng; tỉ lệ chốt theo phiếu tư vấn", async () => {
    await q(`insert into phieu_tu_van (ma, khach_id, tu_van_vien_id, ngay_tu_van, ket_qua, chi_nhanh_id) values ('TV4261',$1,$2,$3,'chot',$4),('TV4262',$1,$2,$3,'cho_chot',$4)`, [KH, NV.sale, NGAY, VINH]);
    const s = await one(`select * from msc_hieu_suat($1,$1) where chi_nhanh_id=$2 and nhan_vien_id=$3`, [NGAY, VINH, NV.sale]);
    expect([so(s.ds_ban), so(s.so_dong_ban), so(s.so_don_ban), so(s.ds_tu_van), so(s.so_don_tu_van), so(s.so_phieu_tu_van), so(s.so_phieu_chot), so(s.so_phieu_cho_chot)])
      .toEqual([400000 + 150000, 2, 1, 500000, 1, 2, 1, 1]);
  });
  it("KTV: số ca + doanh thu buổi ghi công như báo cáo Theo nhân viên; phút thực hiện từ lượt chờ làm", async () => {
    await q(`insert into buoi_cho_lam (buoi_id, the_id, khach_id, chi_nhanh_id, dich_vu_id, nv_ids, ngay, trang_thai, bat_dau_luc, xong_luc, chuyen_boi)
      values ($9,$8,$1,$2,$3,array[$4::uuid],$5,'xong',$6::timestamptz,$6::timestamptz + interval '45 minutes',$7)`, [KH, VINH, DV1, NV.ktv, NGAY, `${NGAY}T09:00:00+07:00`, NV.thuNgan, THE, await buoi(DV1, 300000)]);
    const k = await one(`select * from msc_hieu_suat($1,$1) where chi_nhanh_id=$2 and nhan_vien_id=$3`, [NGAY, VINH, NV.ktv]);
    const bc = await one(`select * from bc_nhan_vien_ghi_cong($1,$1,$2) where nhan_vien_id=$3`, [NGAY, VINH, NV.ktv]);
    expect([so(k.so_ca_phuc_vu), so(k.ds_phuc_vu)]).toEqual([so(bc.so_phuc_vu), so(bc.ds_dich_vu)]);
    expect([so(k.so_luot_co_gio), so(k.phut_thuc_hien)]).toEqual([1, 45]);
    // Đà Lạt tách riêng chi nhánh
    const dl = await one(`select * from msc_hieu_suat($1,$1) where chi_nhanh_id=$2 and nhan_vien_id=$3`, [NGAY, DALAT, NV.ktv]);
    expect([so(dl.so_ca_phuc_vu), so(dl.ds_phuc_vu)]).toEqual([1, 300000]);
  });
});

describe("quyền (0426)", () => {
  it("chỉ service_role gọi được 4 hàm", async () => {
    const r = await q<{ f: string; anon: boolean; auth: boolean }>(`select p.proname f, has_function_privilege('anon', p.oid, 'execute') anon, has_function_privilege('authenticated', p.oid, 'execute') auth
      from pg_proc p where p.proname in ('msc_doanh_thu_buoi','msc_gia_von_vat_tu','msc_gia_von_hang_ban','msc_hieu_suat')`);
    expect(r).toHaveLength(4);
    expect(r.every((x) => !x.anon && !x.auth)).toBe(true);
  });
});

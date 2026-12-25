import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0435: chặn ngày chứng từ tương lai và hoá đơn đầu vào trùng số + ký hiệu + MST, chỉ với dữ liệu ghi mới.
let db: PGlite, CN: string, QUY: string;
const NV = "00000000-0000-0000-0000-000000000001";
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const ncc = async (ma: string, mst: string | null) => (await q<{ id: string }>(`insert into nha_cung_cap (ma, ten, ma_so_thue) values ($1,$1,$2) returning id`, [ma, mst]))[0].id;
const hddv = (ma: string, n: string, so = "0001", kh = "C26TAA", ngay = "2026-12-01") =>
  q(`insert into hoa_don_dau_vao (ma, ncc_id, so_hd, ky_hieu, ngay_hd, trang_thai, tien_hang, chi_nhanh_id, nguoi_id) values ($1,$2,$3,$4,$5,'da_nhan',1000,$6,$7)`, [ma, n, so, kh, ngay, CN, NV]);
const soQuy = (ma: string, ngay: string) => q(`insert into so_quy (ma, quy_id, loai, so_tien, noi_dung, ngay, nguoi_id) values ($1,$2,'chi',1000,'x',${ngay},$3)`, [ma, QUY, NV]);

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  QUY = (await q<{ id: string }>(`select id from quy where chi_nhanh_id=$1 and loai='tien_mat' limit 1`, [CN]))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'A','ke_toan',$2)`, [NV, CN]);
});

describe("0435", () => {
  it("sổ quỹ: hôm nay được, ngày mai bị chặn", async () => {
    await soQuy("A1", "public.hom_nay()");
    await expect(soQuy("A2", "public.hom_nay() + 1")).rejects.toMatchObject({ code: "P0001" });
  });

  it("dòng chép từ SalonHero không bị chặn", async () => {
    await q(`insert into so_quy (ma, quy_id, loai, so_tien, noi_dung, ngay, nguoi_id, sh_id) values ('SH1',$1,'chi',1000,'x',public.hom_nay()+1,$2,99)`, [QUY, NV]);
  });

  it("hoá đơn bán: ngày tương lai bị chặn khi tạo và khi đổi ngày", async () => {
    await expect(q(`insert into hoa_don (ma, chi_nhanh_id, nguoi_lap_id, ngay_hd) values ('H1',$1,$2,public.hom_nay()+1)`, [CN, NV])).rejects.toThrow(/tương lai/);
    await q(`insert into hoa_don (ma, chi_nhanh_id, nguoi_lap_id) values ('H2',$1,$2)`, [CN, NV]);
    await expect(q(`update hoa_don set ngay_hd = public.hom_nay()+1 where ma='H2'`)).rejects.toThrow(/tương lai/);
  });

  it("trùng số + ký hiệu + MST ở mã nhà cung cấp khác bị chặn; khác ký hiệu, không MST, đã huỷ thì được", async () => {
    const [a, b, c] = [await ncc("N1", "0123456789"), await ncc("N2", "0123456789"), await ncc("N3", null)];
    await hddv("HV1", a);
    await expect(hddv("HV2", b)).rejects.toMatchObject({ code: "23505" });
    await hddv("HV3", b, "0001", "C26TBB");
    await hddv("HV4", c);
    await q(`update hoa_don_dau_vao set trang_thai='huy' where ma='HV1'`);
    await hddv("HV5", b);
    await q(`update hoa_don_dau_vao set ghi_chu='sửa được', so_hd=so_hd where ma='HV5'`);
  });

  it("dữ liệu cũ đã trùng hoặc sai ngày vẫn sửa được cột khác", async () => {
    await db.exec(`alter table hoa_don_dau_vao disable trigger user`);
    const [a, b] = [await ncc("N4", "0999999999"), await ncc("N5", "0999999999")];
    await hddv("CU1", a, "9", "K", "2999-01-01");
    await hddv("CU2", b, "9", "K");
    await db.exec(`alter table hoa_don_dau_vao enable trigger user`);
    await q(`update hoa_don_dau_vao set ghi_chu='x', so_hd='9', ngay_hd=ngay_hd where ma in ('CU1','CU2')`);
  });
});

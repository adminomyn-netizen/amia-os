import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0388: tháng đã khoá sổ thì không ghi/sửa/gỡ số HĐ VAT, không huỷ HĐ GTGT; phần VAT chênh ghi vào sổ riêng theo ngày ghi.
// Các ca chạy NỐI TIẾP trên cùng một DB. Kỳ của VAT bổ sung là tháng hiện tại giờ VN nên tính lúc chạy, không ghi cứng.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = u(1);
const NGAY_VN = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
let db: PGlite, CN: string, CN_KHAC: string, KH: string, GOI: string;
let T8: string, T8_GTGT: string, T8_NHAP: string, GTGT: string;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const loi = async (sql: string, p: unknown[] = []) => { try { await db.query(sql, p); } catch (e) { return (e as Error).message; } return ""; };

async function taoDon(ngay: string, chot = true) {
  const h = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id, ngay_hd) values ('HD'||lpad(so_tiep_theo('hd')::text,6,'0'),$1,$2,$3,$4) returning id`, [CN, KH, NV, ngay]))[0].id;
  const d = (await q<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, goi_id, ten, so_luong, don_gia) values ($1,'goi_the',$2,'Gói',1,1000000) returning id`, [h, GOI]))[0].id;
  await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',100)`, [d, NV]);
  await q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id, ngay) values ($1,'thu','tien_mat',1000000,$2,$3)`, [h, NV, ngay]);
  if (chot) await q(`select chot_hoa_don($1,$2)`, [h, NV]);
  return h;
}
const bs = (hd: string, chenh = 80000, lyDo = "Sai thuế suất", cn: string | null = null): [string, unknown[]] =>
  [`select ghi_vat_bo_sung($1,$2,'0000012','C26TAA',$3,$4,$5) as id`, [hd, chenh, lyDo, NV, cn]];
const anh = async (h: string) => (await q(`select vat_tien, tong_phai_thu, da_thu, con_no, vat_hd_so, (select count(*)::int from thanh_toan where hoa_don_id = $1) as tt, (select count(*)::int from so_quy) as sq from hoa_don where id = $1`, [h]))[0];

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  CN_KHAC = (await q<{ id: string }>(`select id from chi_nhanh where ma<>'VINH' limit 1`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'Kế Toán','ke_toan',null)`, [NV]);
  KH = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH1','Khách','0900000001',$1,'mkt',$2) returning id`, [CN, NV]))[0].id;
  GOI = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','Gói 1 buổi','lan',1000000,1) returning id`))[0].id;
  T8 = await taoDon("2026-08-10");
  T8_GTGT = await taoDon("2026-08-11");
  T8_NHAP = await taoDon("2026-08-12", false);
  await q(`insert into hddt_nguoi_ban (chi_nhanh_id, ten_don_vi, ma_so_thue, dia_chi, ky_hieu) values ($1,'Đơn vị thử','0123456789','Địa chỉ thử','C26TAA')`, [CN]);
  await q(`select * from hddt_xuat($1,$2,null,null,'{"dong":[{"ten":"Gói"}]}'::jsonb)`, [T8_GTGT, NV]);
  GTGT = (await q<{ id: string }>(`select id from hoa_don_gtgt where hoa_don_id = $1`, [T8_GTGT]))[0].id;
});

describe("0388 tháng còn mở", () => {
  it("ghi số HĐ VAT như cũ; chưa cho ghi VAT bổ sung", async () => {
    expect(await loi(`update hoa_don set vat_hd_so='111', vat_hd_luc=now() where id=$1`, [T8])).toBe("");
    expect(await loi(...bs(T8))).toMatch(/Tháng 08\/2026 chưa khoá sổ/);
  });
});

describe("0388 tháng đã khoá", () => {
  beforeAll(async () => { await q(`insert into ky_ke_toan (thang, trang_thai) values ('2026-08','da_khoa')`); });

  it("không ghi, sửa, gỡ được số HĐ VAT; cột khác của đơn không bị ảnh hưởng", async () => {
    expect(await loi(`update hoa_don set vat_hd_so='222' where id=$1`, [T8])).toMatch(/Tháng 08\/2026 đã khoá sổ, không ghi, sửa hay gỡ/);
    expect(await loi(`update hoa_don set vat_hd_so=null, vat_hd_luc=null where id=$1`, [T8])).toMatch(/đã khoá sổ/);
    expect((await anh(T8)).vat_hd_so).toBe("111");
    expect(await loi(`update hoa_don set ghi_chu='x', vat_hd_so='111' where id=$1`, [T8])).toBe("");
  });

  it("không huỷ được hoá đơn GTGT: bản GTGT vẫn đã xuất, đơn còn nguyên số", async () => {
    const truoc = await anh(T8_GTGT);
    expect(await loi(`select hddt_huy($1,$2,null,'thử')`, [GTGT, NV])).toMatch(/Tháng 08\/2026 đã khoá sổ, không huỷ hoá đơn GTGT/);
    expect((await q(`select trang_thai from hoa_don_gtgt where id=$1`, [GTGT]))[0]).toEqual({ trang_thai: "da_xuat" });
    expect(await anh(T8_GTGT)).toEqual(truoc);
  });

  it("ghi VAT bổ sung theo ngày hôm nay, không đổi tiền đơn, sổ thu, sổ quỹ; có nhật ký", async () => {
    const truoc = await anh(T8);
    expect(await loi(...bs(T8, -30000))).toBe("");
    expect(await q(`select chi_nhanh_id, to_char(ngay,'YYYY-MM-DD') as ngay, chenh::int as chenh, so_chung_tu, ly_do from hoa_don_vat_bo_sung where hoa_don_id=$1`, [T8]))
      .toEqual([{ chi_nhanh_id: CN, ngay: NGAY_VN, chenh: -30000, so_chung_tu: "0000012", ly_do: "Sai thuế suất" }]);
    expect(await anh(T8)).toEqual(truoc);
    expect((await q(`select count(*)::int as n from nhat_ky_truy_cap where hanh_dong='ghi_vat_bo_sung' and doi_tuong_id=$1`, [T8]))[0]).toEqual({ n: 1 });
  });

  it("từ chối số 0, thiếu lý do, đơn nháp, khác chi nhánh, số dư đầu kỳ", async () => {
    expect(await loi(...bs(T8, 0))).toMatch(/chênh lớn hơn 0/);
    expect(await loi(...bs(T8, 1000, "  "))).toMatch(/phải ghi lý do/);
    expect(await loi(...bs(T8_NHAP))).toMatch(/đã hoàn thành/);
    expect(await loi(...bs(T8, 1000, "x", CN_KHAC))).toMatch(/Không tìm thấy/);
    await q(`update hoa_don set la_so_du_dau = true where id=$1`, [T8]);
    expect(await loi(...bs(T8))).toMatch(/số dư nợ đầu kỳ/);
    await q(`update hoa_don set la_so_du_dau = false where id=$1`, [T8]);
  });

  it("dòng đã ghi không sửa, không xoá; chỉ máy chủ gọi được, bảng bật RLS", async () => {
    expect(await loi(`update hoa_don_vat_bo_sung set chenh = 1`)).toMatch(/chỉ ghi thêm/);
    expect(await loi(`delete from hoa_don_vat_bo_sung`)).toMatch(/chỉ ghi thêm/);
    expect((await q(`select has_function_privilege('authenticated','public.ghi_vat_bo_sung(uuid,bigint,text,text,text,uuid,uuid)','execute') as a,
      has_function_privilege('authenticated','public.hddt_huy(uuid,uuid,uuid,text)','execute') as b,
      (select relrowsecurity from pg_class where oid='public.hoa_don_vat_bo_sung'::regclass) as rls`))[0]).toEqual({ a: false, b: false, rls: true });
  });

  it("kỳ của ngày ghi đã khoá tay thì không ghi thêm được", async () => {
    await q(`insert into ky_ke_toan (thang, trang_thai) values ($1,'da_khoa')`, [NGAY_VN.slice(0, 7)]);
    expect(await loi(...bs(T8))).toMatch(/đã khoá sổ — không ghi thêm/);
    await q(`delete from ky_ke_toan where thang=$1`, [NGAY_VN.slice(0, 7)]);
  });

  it("mở lại kỳ thì huỷ HĐ GTGT được như cũ", async () => {
    await q(`update ky_ke_toan set trang_thai='mo_lai' where thang='2026-08'`);
    expect(await loi(`select hddt_huy($1,$2,null,'thử')`, [GTGT, NV])).toBe("");
    expect((await anh(T8_GTGT)).vat_hd_so).toBeNull();
  });
});

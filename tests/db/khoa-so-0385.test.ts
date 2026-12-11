import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0385: tháng đã khoá sổ thì không huỷ được hoá đơn; tự khoá tháng trước vào đầu ngày 05 giờ VN, chỉ từ kỳ 2026-12.
// Các ca chạy NỐI TIẾP trên cùng một DB. Mọi ngày đặt tường minh; đơn tạo xong trước khi khoá kỳ.
// Dòng hoàn của huy_hoa_don ghi ngày thật hôm chạy: chỉ gọi huỷ-phải-thành-công khi chưa kỳ nào đang khoá.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = u(1);
let db: PGlite, CN: string, KH: string, GOI: string;
let T11: string, T12: string;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const loi = async (sql: string, p: unknown[] = []) => { try { await db.query(sql, p); } catch (e) { return (e as Error).message; } return ""; };
const tuKhoa = async (luc: string) => Number((await q<{ n: number }>(`select tu_khoa_ky($1::timestamptz) as n`, [luc]))[0].n);
const ky = () => q<{ thang: string; trang_thai: string }>(`select thang, trang_thai from ky_ke_toan order by thang`);
const maCua = async (h: string) => (await q<{ ma: string }>(`select ma from hoa_don where id = $1`, [h]))[0].ma;

/** Đơn đã chốt bán 1 gói (sinh thẻ), thu một nửa bằng tiền mặt (còn nợ, để thử thu thêm), tất cả cùng ngày `ngay`. */
async function taoDon(ngay: string) {
  const h = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id, ngay_hd) values ('HD'||lpad(so_tiep_theo('hd')::text,6,'0'),$1,$2,$3,$4) returning id`, [CN, KH, NV, ngay]))[0].id;
  const d = (await q<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, goi_id, ten, so_luong, don_gia) values ($1,'goi_the',$2,'Gói',1,2000000) returning id`, [h, GOI]))[0].id;
  await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',100)`, [d, NV]);
  await q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id, ngay) values ($1,'thu','tien_mat',1000000,$2,$3)`, [h, NV, ngay]);
  await q(`select chot_hoa_don($1,$2)`, [h, NV]);
  return h;
}

/** Trạng thái đơn + số dòng hoàn + thẻ: dùng để so "không dữ liệu nào đổi". */
const anhDon = async (h: string) => (await q<{ trang_thai: string; hoan: number; the: string; thu_hoi: number }>(
  `select h.trang_thai,
     (select count(*)::int from thanh_toan where hoa_don_id = h.id and loai = 'hoan') as hoan,
     (select string_agg(t.trang_thai, ',') from the_khach t join hoa_don_dong d on d.id = t.hoa_don_dong_id where d.hoa_don_id = h.id) as the,
     (select count(*)::int from the_so_cai where hoa_don_id = h.id and loai = 'thu_hoi') as thu_hoi
   from hoa_don h where h.id = $1`, [h]))[0];

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'Thu Ngân','thu_ngan',$2)`, [NV, CN]);
  KH = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH1','Khách','0900000001',$1,'mkt',$2) returning id`, [CN, NV]))[0].id;
  GOI = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','Gói 1 buổi','lan',1000000,1) returning id`))[0].id;
  T11 = await taoDon("2026-11-20");
  T12 = await taoDon("2026-12-03");
});

describe("0385 tự khoá ngày 05", () => {
  it("trong tháng 12/2026 không khoá gì; tháng 11 không bao giờ tự khoá", async () => {
    expect(await tuKhoa("2026-12-11 10:00+07")).toBe(0);
    expect(await ky()).toEqual([]);
  });

  it("kỳ 12 khoá đúng 05/01/2027 00:00 giờ VN, gọi lại không làm gì thêm", async () => {
    expect(await tuKhoa("2027-01-04 23:59+07")).toBe(0);
    expect(await tuKhoa("2027-01-05 00:00+07")).toBe(1);
    expect(await q(`select thang, trang_thai, khoa_boi, ghi_chu from ky_ke_toan`)).toEqual([{ thang: "2026-12", trang_thai: "da_khoa", khoa_boi: null, ghi_chu: "Tự khoá ngày 05" }]);
    expect(await q(`select thang, hanh_dong, nguoi_id from ky_ke_toan_nhat_ky`)).toEqual([{ thang: "2026-12", hanh_dong: "khoa", nguoi_id: null }]);
    expect(await tuKhoa("2027-01-05 01:00+07")).toBe(0);
  });
});

describe("0385 kỳ đã khoá", () => {
  it("không huỷ được hoá đơn trong kỳ, không dữ liệu nào đổi", async () => {
    const truoc = await anhDon(T12);
    expect(truoc).toEqual({ trang_thai: "hoan_thanh", hoan: 0, the: "hoat_dong", thu_hoi: 0 });
    expect(await loi(`select huy_hoa_don($1,'thử',$2)`, [T12, NV])).toBe(`Tháng 12/2026 đã khoá sổ, không huỷ hoá đơn ${await maCua(T12)} được`);
    await expect(db.query(`select huy_hoa_don($1,'thử',$2)`, [T12, NV])).rejects.toMatchObject({ code: "P0001" });
    expect(await anhDon(T12)).toEqual(truoc);
  });

  it("không mở lại để sửa, không chèn được khoản thu ngày trong kỳ", async () => {
    expect(await loi(`select mo_lai_hoa_don($1,'sửa',$2)`, [T12, NV])).toMatch(/Tháng 12\/2026 đã khoá sổ, không sửa hoá đơn/);
    expect(await loi(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id, ngay) values ($1,'thu','tien_mat',1000,$2,'2026-12-20')`, [T11, NV])).toMatch(/12\/2026 đã khoá sổ/);
  });

  it("đơn tháng 11 vẫn mở lại sửa được (tháng 11 không khoá)", async () => {
    expect(await loi(`select mo_lai_hoa_don($1,'sửa',$2)`, [T11, NV])).toBe("");
    expect((await anhDon(T11)).trang_thai).toBe("nhap");
  });

  it("mở lại kỳ thì huỷ được; kỳ đã mở lại tay không bị tự khoá lại", async () => {
    await q(`select mo_lai_ky('2026-12',$1,'chứng từ muộn')`, [NV]);
    expect(await loi(`select huy_hoa_don($1,'thử',$2)`, [T12, NV])).toBe("");
    expect(await anhDon(T12)).toMatchObject({ trang_thai: "huy", hoan: 1, thu_hoi: 1 });
    expect(await tuKhoa("2027-03-20 12:00+07")).toBe(2);
    expect(await ky()).toEqual([{ thang: "2026-12", trang_thai: "mo_lai" }, { thang: "2027-01", trang_thai: "da_khoa" }, { thang: "2027-02", trang_thai: "da_khoa" }]);
  });

  it("nhật ký chỉ việc 'khoa' được thiếu người làm", async () => {
    for (const viec of ["mo_lai", "khoa_lai"])
      expect(await loi(`insert into ky_ke_toan_nhat_ky (thang, hanh_dong, nguoi_id) values ('2026-12',$1,null)`, [viec])).toMatch(/ky_ke_toan_nhat_ky_nguoi_chk/);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { chayVoiTu, taoDbVoiMigration } from "./khung";

// 0443: xin điều chỉnh thẻ. Thu ngân gửi yêu cầu, kế toán duyệt → làm đúng việc bằng hàm có sẵn, 1 yêu cầu chờ / thẻ, lỗi thì không ghi nửa chừng.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const TN = u(1), KT = u(2);
let db: PGlite, CN: string, KH: string, GOI: string;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
let soThe = 0;
const taoThe = async () => {
  soThe++;
  const id = (await q<{ id: string }>(`insert into the_khach (ma, khach_id, goi_id, chi_nhanh_id, loai, so_buoi_tong, gia_tri_buoi, ngay_cap, han_dung, cap_tay) values ($1,$2,$3,$4,'lan',5,200000,'2026-01-01','2026-12-31',true) returning id`, [`TYC${soThe}`, KH, GOI, CN]))[0].id;
  await q(`insert into the_so_cai (the_id, loai, so_buoi) values ($1,'cap',5)`, [id]);
  return id;
};
const xin = async (the: string, loai: string, han: string | null = null) =>
  (await q<{ id: string }>(`insert into the_yeu_cau_dieu_chinh (the_id, chi_nhanh_id, loai, han_moi, ly_do, nguoi_xin_id) values ($1,$2,$3,$4,'Khách xin',$5) returning id`, [the, CN, loai, han, TN]))[0].id;
const duyet = (yc: string) => q(`select duyet_yeu_cau_dieu_chinh_the($1,$2)`, [yc, KT]);
const the = async (id: string) => (await q<{ trang_thai: string; han_dung: unknown }>(`select trang_thai, han_dung::text han_dung from the_khach where id = $1`, [id]))[0];
const yc = async (id: string) => (await q<{ trang_thai: string; nguoi_duyet_id: string | null; duyet_luc: unknown }>(`select * from the_yeu_cau_dieu_chinh where id = $1`, [id]))[0];
const soCai = async (id: string) => q<{ loai: string; so_buoi: number; nguoi_id: string; ghi_chu: string }>(`select loai, so_buoi, nguoi_id, ghi_chu from the_so_cai where the_id = $1 and loai <> 'cap' order by id`, [id]);

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${TN}','Thu Ngân','thu_ngan',$1), ('${KT}','Kế Toán','ke_toan',$1)`, [CN]);
  KH = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('K1','Khách thử','0900000001',$1,'mkt','${TN}') returning id`, [CN]))[0].id;
  GOI = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('GYC','Gói thử','lan',1000,5) returning id`))[0].id;
});

describe("xin điều chỉnh thẻ (0443)", () => {
  it("gia hạn: duyệt chạy sua_the, ghi 1 dòng sổ cái 0 buổi, chốt người + lúc duyệt", async () => {
    const t = await taoThe(), y = await xin(t, "gia_han", "2027-03-31");
    await duyet(y);
    expect((await the(t)).han_dung).toBe("2027-03-31");
    const sc = await soCai(t);
    expect(sc).toHaveLength(1);
    expect(sc[0]).toMatchObject({ loai: "sua_the", so_buoi: 0, nguoi_id: KT });
    expect(sc[0].ghi_chu).toMatch(/Theo yêu cầu YCT/);
    expect(await yc(y)).toMatchObject({ trang_thai: "da_duyet", nguoi_duyet_id: KT });
    expect((await yc(y)).duyet_luc).not.toBeNull();
  });
  it("khoá rồi mở lại khoá: đổi trạng thái + sổ cái khoa / mo_khoa", async () => {
    const t = await taoThe();
    await duyet(await xin(t, "khoa"));
    expect((await the(t)).trang_thai).toBe("khoa");
    await duyet(await xin(t, "mo_khoa"));
    expect((await the(t)).trang_thai).toBe("hoat_dong");
    expect((await soCai(t)).map((r) => r.loai)).toEqual(["khoa", "mo_khoa"]);
  });
  it("thu hồi: chạy thu_hoi_the", async () => {
    const t = await taoThe();
    await duyet(await xin(t, "thu_hoi"));
    expect((await the(t)).trang_thai).toBe("thu_hoi");
    expect((await soCai(t)).map((r) => r.loai)).toEqual(["thu_hoi"]);
  });
  it("mỗi thẻ chỉ 1 yêu cầu chờ; duyệt hai lần bị chặn", async () => {
    const t = await taoThe(), y = await xin(t, "khoa");
    await expect(xin(t, "thu_hoi")).rejects.toThrow();
    await duyet(y);
    await expect(duyet(y)).rejects.toThrow(/đã được xử lý/);
    await xin(t, "mo_khoa"); // yêu cầu cũ đã xong thì gửi được yêu cầu mới
  });
  it("việc trên thẻ lỗi thì không ghi gì, yêu cầu vẫn chờ duyệt", async () => {
    const t = await taoThe(), y = await xin(t, "mo_khoa"); // thẻ đang dùng được
    await expect(duyet(y)).rejects.toThrow(/không cần mở khoá/);
    expect((await yc(y)).trang_thai).toBe("cho_duyet");
    expect(await soCai(t)).toHaveLength(0);
    const y2 = (await q<{ id: string }>(`update the_yeu_cau_dieu_chinh set trang_thai = 'tu_choi', nguoi_duyet_id = $2, duyet_luc = now(), ly_do_tu_choi = 'Không đúng' where id = $1 returning id`, [y, KT]))[0].id;
    expect((await yc(y2)).trang_thai).toBe("tu_choi");
  });
  it("thẻ đang bảo lưu: không duyệt mở khoá qua yêu cầu", async () => {
    const t = await taoThe();
    await duyet(await xin(t, "khoa"));
    await q(`insert into the_bao_luu (the_id, khach_id, chi_nhanh_id, tu_ngay, het_han, ly_do) values ($1,$2,$3,'2026-12-01','2027-03-01','Ốm')`, [t, KH, CN]);
    const y = await xin(t, "mo_khoa");
    await expect(duyet(y)).rejects.toThrow(/bảo lưu/);
    expect((await the(t)).trang_thai).toBe("khoa");
  });
  it("ràng buộc: gia hạn phải có hạn mới; từ chối phải có lý do; lý do bắt buộc", async () => {
    const t = await taoThe();
    await expect(xin(t, "gia_han", null)).rejects.toThrow();
    await expect(q(`insert into the_yeu_cau_dieu_chinh (the_id, chi_nhanh_id, loai, ly_do, nguoi_xin_id) values ($1,$2,'khoa','  ',$3)`, [t, CN, TN])).rejects.toThrow();
    const y = await xin(t, "khoa");
    await expect(q(`update the_yeu_cau_dieu_chinh set trang_thai = 'tu_choi', duyet_luc = now() where id = $1`, [y])).rejects.toThrow();
  });
  it("người dùng đăng nhập (authenticated) không đọc / gọi trực tiếp được", async () => {
    await expect(chayVoiTu(db, { sub: TN }, `select duyet_yeu_cau_dieu_chinh_the('${u(9)}','${TN}')`)).rejects.toThrow();
    await expect(chayVoiTu(db, { sub: TN }, `select * from the_yeu_cau_dieu_chinh`)).rejects.toThrow();
  });
});

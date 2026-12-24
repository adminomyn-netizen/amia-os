import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0423: chốt ca thu ngân (số hệ thống tính ở máy chủ trong khung giờ ca, đúng chi nhánh) + Ship COD tách khỏi Thực thu. Dữ liệu giả, không tiền thật.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
let CN: string, CN2: string, KH: string, DV: string;
const NV = { a: u(1), b: u(2) };
let hdSo = 0;
const nghi = () => new Promise((r) => setTimeout(r, 15));

async function hoaDon(cn: string, o: { ngay?: string; lichSu?: boolean } = {}) {
  hdSo++;
  const id = (await q<{ id: string }>(
    `insert into hoa_don (ma, chi_nhanh_id, khach_id, trang_thai, ngay_hd, tong_hang, tong_phai_thu, da_thu, con_no, nguoi_lap_id, la_lich_su)
     values ($1, $2, $3, 'nhap', $4, 100000000, 100000000, 0, 100000000, $5, $6) returning id`,
    [`HDT${hdSo}`, cn, KH, o.ngay ?? "2026-12-24", NV.a, o.lichSu ?? false]))[0].id;
  await q(`insert into hoa_don_dong (hoa_don_id, loai, dich_vu_id, ten, so_luong, don_gia, la_lich_su) values ($1, 'dich_vu', $2, 'Peel da', 1, 100000000, $3)`, [id, DV, o.lichSu ?? false]);
  await q(`update hoa_don set trang_thai = 'hoan_thanh' where id = $1`, [id]);
  return id;
}
// Đồng hồ now() của PGlite thô (có thể trùng mili giây): mỗi khoản thu cách mốc mở / chốt ca một chút để khung giờ tách bạch.
const thu = async (hd: string, pt: string, tien: number, o: { loai?: string; luc?: string; ngay?: string; nv?: string } = {}) => {
  await nghi();
  const r = await q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id, loai_vi, tao_luc, ngay) values ($1, $2, $3, $4, $5, $6, coalesce($7::timestamptz, now()), coalesce($8::date, current_date))`,
    [hd, o.loai ?? "thu", pt, tien, o.nv ?? NV.a, pt === "vi_dien_tu" ? "MOMO" : null, o.luc ?? null, o.ngay ?? null]);
  await nghi();
  return r;
};

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  CN2 = (await q<{ id: string }>(`insert into chi_nhanh (ma, ten) values ('CN2','Chi nhánh hai') returning id`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${NV.a}','Thu ngân A','thu_ngan',$1),('${NV.b}','Thu ngân B','thu_ngan',$1)`, [CN]);
  const nhom = (await q<{ id: string }>(`select id from dich_vu_nhom limit 1`))[0].id;
  DV = (await q<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('PEEL',$1,'Peel da',100000000) returning id`, [nhom]))[0].id;
  KH = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH1','Khách','0900000001',$1,'mkt',$2) returning id`, [CN, NV.a]))[0].id;
});

describe("chốt ca thu ngân", () => {
  it("cấu hình bắt buộc mở ca mặc định TẮT", async () => {
    expect(await q(`select gia_tri from cau_hinh where khoa = 'ban.bat_buoc_mo_ca'`)).toEqual([{ gia_tri: "0" }]);
  });

  it("mỗi thu ngân chỉ một ca đang mở ở một chi nhánh; số hệ thống tính đúng khung giờ, đúng chi nhánh, tách hoàn tiền", async () => {
    const h = await hoaDon(CN), h2 = await hoaDon(CN2), hLs = await hoaDon(CN, { lichSu: true });
    await thu(h, "tien_mat", 999, { luc: "2020-01-01T00:00:00Z" }); // trước giờ mở ca: không tính
    const ca = (await q<{ id: string }>(`select mo_ca_thu_ngan($1, $2, 500000, 'Két đầu ca') as id`, [CN, NV.a]))[0].id;
    await expect(q(`select mo_ca_thu_ngan($1, $2, 0)`, [CN, NV.a])).rejects.toThrow(/đang có một ca mở/);
    // Thu ngân khác, hoặc cùng người ở chi nhánh khác, vẫn mở được.
    await q(`select mo_ca_thu_ngan($1, $2, 0)`, [CN, NV.b]);
    await q(`select mo_ca_thu_ngan($1, $2, 0)`, [CN2, NV.a]);

    await thu(h, "tien_mat", 1000000);
    await thu(h, "chuyen_khoan", 2000000);
    await thu(h, "quet_the", 300000);
    await thu(h, "vi_dien_tu", 40000);
    await thu(h, "ship_cod", 700000);
    await thu(h, "tien_mat", 100000, { loai: "hoan" });
    await thu(h, "chuyen_khoan", 50000, { loai: "hoan" });
    await thu(h2, "tien_mat", 8000000); // chi nhánh khác: không tính
    await thu(hLs, "tien_mat", 6000000); // nhập lịch sử SalonHero: không tính
    await thu(h, "tien_mat", 3000000, { nv: NV.b }); // thu ngân B (ca trùng giờ, cùng chi nhánh) ghi: không vào ca của A

    // Lệch mà không ghi chú: chặn.
    await expect(q(`select * from chot_ca_thu_ngan($1, $2, 1300000)`, [ca, NV.a])).rejects.toThrow(/phải ghi chú/);
    // Người khác không chốt hộ.
    await expect(q(`select * from chot_ca_thu_ngan($1, $2, 1400000)`, [ca, NV.b])).rejects.toThrow(/Chỉ thu ngân của ca/);

    const r = (await q(`select trang_thai, ht_tien_mat::int, ht_chuyen_khoan::int, ht_quet_the::int, ht_vi_dien_tu::int, ht_ship_cod::int, ht_hoan_tien_mat::int, ht_hoan_khac::int,
      ht_so_giao_dich, tien_mat_ly_thuyet::int, tien_mat_dem::int, chenh_lech::int, ghi_chu, nguoi_nhan_ca_id from chot_ca_thu_ngan($1, $2, 1350000, '  Thiếu 50k chưa rõ  ', $3)`, [ca, NV.a, NV.b]))[0];
    expect(r).toEqual({ trang_thai: "dong", ht_tien_mat: 1000000, ht_chuyen_khoan: 2000000, ht_quet_the: 300000, ht_vi_dien_tu: 40000, ht_ship_cod: 700000, ht_hoan_tien_mat: 100000, ht_hoan_khac: 50000,
      ht_so_giao_dich: 7, tien_mat_ly_thuyet: 1400000, tien_mat_dem: 1350000, chenh_lech: -50000, ghi_chu: "Thiếu 50k chưa rõ", nguoi_nhan_ca_id: NV.b });

    // Thu sau khi chốt không vào ca đã chốt; ca mới mở lại được.
    await thu(h, "tien_mat", 200000);
    const ca2 = (await q<{ id: string }>(`select mo_ca_thu_ngan($1, $2, 1350000) as id`, [CN, NV.a]))[0].id;
    await thu(h, "tien_mat", 10000);
    const r2 = (await q(`select ht_tien_mat::int, tien_mat_ly_thuyet::int, chenh_lech::int from chot_ca_thu_ngan($1, $2, 1360000)`, [ca2, NV.a]))[0];
    expect(r2).toEqual({ ht_tien_mat: 10000, tien_mat_ly_thuyet: 1360000, chenh_lech: 0 });
  });

  it("ca đã chốt không sửa, không xoá; ca mở không đổi số đầu ca và không tự ghi số hệ thống", async () => {
    const ca = (await q<{ id: string }>(`select id from ca_thu_ngan where trang_thai = 'dong' limit 1`))[0].id;
    await expect(q(`update ca_thu_ngan set tien_mat_dem = 0 where id = $1`, [ca])).rejects.toThrow(/đã chốt/);
    await expect(q(`delete from ca_thu_ngan where id = $1`, [ca])).rejects.toThrow(/không xoá/);
    await expect(q(`select * from chot_ca_thu_ngan($1, $2, 0)`, [ca, NV.a])).rejects.toThrow(/đã chốt/);
    const mo = (await q<{ id: string }>(`select id from ca_thu_ngan where trang_thai = 'mo' and thu_ngan_id = $1 limit 1`, [NV.b]))[0].id;
    await expect(q(`update ca_thu_ngan set tien_dau_ca = 1 where id = $1`, [mo])).rejects.toThrow(/chỉ được chốt/);
    await expect(q(`update ca_thu_ngan set trang_thai = 'dong', tien_mat_dem = 0, tien_dau_ca = 1 where id = $1`, [mo])).rejects.toThrow(/thông tin mở ca/);
    // Ghi thẳng số hệ thống giả khi chốt: trigger tính lại, bỏ số ghi tay.
    await q(`update ca_thu_ngan set trang_thai = 'dong', tien_mat_dem = 0, ht_tien_mat = 123456789, tien_mat_ly_thuyet = 0, chenh_lech = 0, ghi_chu = 'kiểm' where id = $1`, [mo]);
    const r = (await q<{ ht: number }>(`select ht_tien_mat::int as ht from ca_thu_ngan where id = $1`, [mo]))[0];
    expect(r.ht).not.toBe(123456789);
    // Thêm trực tiếp kèm số chốt: trigger bỏ, ca luôn bắt đầu ở trạng thái mở.
    const x = (await q(`insert into ca_thu_ngan (chi_nhanh_id, thu_ngan_id, tien_dau_ca, trang_thai, dong_luc, ht_tien_mat, chenh_lech) values ($1, $2, 0, 'dong', now(), 5, 5) returning trang_thai, dong_luc, ht_tien_mat, chenh_lech`, [CN, NV.b]))[0];
    expect(x).toEqual({ trang_thai: "mo", dong_luc: null, ht_tien_mat: null, chenh_lech: null });
  });
});

describe("hai ca trùng giờ và chốt hộ", () => {
  it("hai thu ngân mở ca trùng giờ ở cùng chi nhánh: mỗi ca chỉ tính khoản của chính mình, không cộng trùng", async () => {
    const NV3 = u(3), NV4 = u(4);
    await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${NV3}','Thu ngân C','thu_ngan',$1),('${NV4}','Thu ngân D','thu_ngan',$1)`, [CN]);
    const h = await hoaDon(CN);
    const c3 = (await q<{ id: string }>(`select mo_ca_thu_ngan($1, $2, 0) as id`, [CN, NV3]))[0].id;
    const c4 = (await q<{ id: string }>(`select mo_ca_thu_ngan($1, $2, 100000) as id`, [CN, NV4]))[0].id;
    await thu(h, "tien_mat", 400000, { nv: NV3 });
    await thu(h, "chuyen_khoan", 900000, { nv: NV3 });
    await thu(h, "tien_mat", 250000, { nv: NV4 });
    await thu(h, "quet_the", 70000, { nv: NV4 });
    const r3 = (await q(`select ht_tien_mat::int, ht_chuyen_khoan::int, ht_quet_the::int, chenh_lech::int from chot_ca_thu_ngan($1, $2, 400000)`, [c3, NV3]))[0];
    const r4 = (await q(`select ht_tien_mat::int, ht_chuyen_khoan::int, ht_quet_the::int, chenh_lech::int from chot_ca_thu_ngan($1, $2, 350000)`, [c4, NV4]))[0];
    expect(r3).toEqual({ ht_tien_mat: 400000, ht_chuyen_khoan: 900000, ht_quet_the: 0, chenh_lech: 0 });
    expect(r4).toEqual({ ht_tien_mat: 250000, ht_chuyen_khoan: 0, ht_quet_the: 70000, chenh_lech: 0 });
  });

  it("chốt hộ ca bị quên: bắt buộc ghi chú, ghi người chốt hộ, số vẫn tính theo thu ngân của ca", async () => {
    const NV5 = u(5), CHU = u(6);
    await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${NV5}','Thu ngân E','thu_ngan',$1),('${CHU}','Chủ','chu',null)`, [CN]);
    const h = await hoaDon(CN);
    const ca = (await q<{ id: string }>(`select mo_ca_thu_ngan($1, $2, 200000) as id`, [CN, NV5]))[0].id;
    await thu(h, "tien_mat", 300000, { nv: NV5 });
    await thu(h, "tien_mat", 999000, { nv: CHU }); // người chốt hộ tự thu: không vào ca của E
    await expect(q(`select * from chot_ho_ca_thu_ngan($1, $2, 500000, '  ')`, [ca, CHU])).rejects.toThrow(/phải ghi chú/);
    await expect(q(`select * from chot_ho_ca_thu_ngan($1, $2, 500000, 'tự chốt')`, [ca, NV5])).rejects.toThrow(/chốt ca bình thường/);
    // Ghi thẳng bảng cũng không lách được ghi chú.
    await expect(q(`update ca_thu_ngan set trang_thai = 'dong', tien_mat_dem = 500000, nguoi_chot_ho_id = $2 where id = $1`, [ca, CHU])).rejects.toThrow(/phải ghi chú/);
    const r = (await q(`select trang_thai, nguoi_chot_ho_id, thu_ngan_id, ht_tien_mat::int, tien_mat_ly_thuyet::int, chenh_lech::int, ghi_chu from chot_ho_ca_thu_ngan($1, $2, 500000, 'E quên chốt ca chiều')`, [ca, CHU]))[0];
    expect(r).toEqual({ trang_thai: "dong", nguoi_chot_ho_id: CHU, thu_ngan_id: NV5, ht_tien_mat: 300000, tien_mat_ly_thuyet: 500000, chenh_lech: 0, ghi_chu: "E quên chốt ca chiều" });
    await expect(q(`select * from chot_ho_ca_thu_ngan($1, $2, 0, 'lần hai')`, [ca, CHU])).rejects.toThrow(/đã chốt/);
    // Chốt bình thường (không chốt hộ) thì không có người chốt hộ.
    expect((await q(`select count(*)::int as n from ca_thu_ngan where trang_thai = 'dong' and nguoi_chot_ho_id is not null`))[0]).toEqual({ n: 1 });
  });
});

describe("Ship COD không vào Thực thu (bc_cod_ngay)", () => {
  it("tách COD đơn mới / nợ cũ theo ngày; trừ khỏi thực thu của bc_doanh_thu_ngay thì còn đúng tiền đã về quỹ", async () => {
    const hMoi = await hoaDon(CN2, { ngay: "2026-11-05" }), hCu = await hoaDon(CN2, { ngay: "2026-11-01" });
    await thu(hMoi, "ship_cod", 400000, { ngay: "2026-11-05" });
    await thu(hMoi, "tien_mat", 100000, { ngay: "2026-11-05" });
    await thu(hCu, "ship_cod", 250000, { ngay: "2026-11-05" });
    await thu(hCu, "ship_cod", 50000, { ngay: "2026-11-05", loai: "hoan" });
    const cod = await q(`select ngay::text, cod_moi::int, cod_no_cu::int from bc_cod_ngay('2026-11-01', '2026-11-30', $1)`, [CN2]);
    expect(cod).toEqual([{ ngay: "2026-11-05", cod_moi: 400000, cod_no_cu: 200000 }]);
    const dt = (await q<{ thuc_thu: number; thu_don_moi: number; thu_no_cu: number }>(`select thuc_thu::int, thu_don_moi::int, thu_no_cu::int from bc_doanh_thu_ngay('2026-11-05', '2026-11-05', $1)`, [CN2]))[0];
    expect(dt).toEqual({ thuc_thu: 700000, thu_don_moi: 500000, thu_no_cu: 200000 }); // hàm gốc vẫn gộp COD
    const { tachCodThucThu } = await import("../../src/lib/cod-cho-ve");
    expect(tachCodThucThu(dt, { cod_moi: 400000, cod_no_cu: 200000 })).toEqual({ thuc_thu: 100000, thu_don_moi: 100000, thu_no_cu: 0, cod_cho_ve: 600000 });
    expect(await q(`select * from bc_cod_ngay('2026-11-01', '2026-11-30', $1)`, [CN])).toEqual([]);
    // Thẻ "Tổng tiền đã thu" và "Cơ cấu thực thu" cùng trang: cũng bỏ COD, khớp Thực thu của bảng (100.000).
    const cs = (await q(`select ban_moi::int, thu_no::int, thu_no_trong_ky::int, tm_ban::int from bc_doanh_thu_chi_so('2026-11-05', '2026-11-05', $1)`, [CN2]))[0];
    expect(cs).toEqual({ ban_moi: 100000, thu_no: 0, thu_no_trong_ky: 0, tm_ban: 100000 });
    const cc = (await q<Record<string, number>>(`select thuc_thu::int, thu_no::int, ban_moi::int, dich_vu::int, my_pham::int, dat_coc::int, khac::int from bc_doanh_thu_co_cau('2026-11-05', '2026-11-05', $1)`, [CN2]))[0];
    expect(cc).toEqual({ thuc_thu: 100000, thu_no: 0, ban_moi: 100000, dich_vu: 100000, my_pham: 0, dat_coc: 0, khac: 0 });
  });
});

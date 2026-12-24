import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0425: kiểm trùng lịch theo bác sĩ / chuyên viên / chỗ / máy, và phiếu cam kết thủ thuật cho dịch vụ xâm lấn.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
let CN: string, KH: string, KH2: string, DV_PICO: string, DV_THUONG: string, MAY: string, THE: string;
const BS = u(1), KTV = u(2), QL = u(3);
const NGAY = "2027-01-05";
const gio = (hhmm: string) => `${NGAY}T${hhmm}:00+07:00`;

type Trung = { muc: number; loai: string; ten: string; chan: boolean; khach: string };
const kiem = (muc: object[], boQua: string[] = []) =>
  q<Trung>(`select * from kiem_trung_lich($1, $2::jsonb, $3::uuid[])`, [CN, JSON.stringify(muc), boQua]);
const lich = async (o: { bd: string; kt: string; nv?: string | null; phong?: string | null; tt?: string; dv?: string[]; khach?: string }) => {
  const id = (await q<{ id: string }>(`insert into lich_hen (khach_id, chi_nhanh_id, bat_dau, ket_thuc, trang_thai, nhan_vien_id, phong) values ($1,$2,$3,$4,$5,$6,$7) returning id`,
    [o.khach ?? KH, CN, gio(o.bd), gio(o.kt), o.tt ?? "da_xac_nhan", o.nv ?? null, o.phong ?? null]))[0].id;
  for (const d of o.dv ?? []) await q(`insert into lich_hen_dich_vu (lich_id, dich_vu_id) values ($1,$2)`, [id, d]);
  return id;
};

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  for (const [id, ten, vai] of [[BS, "Bác Sĩ An", "bac_si"], [KTV, "Chuyên Viên Bình", "ktv"], [QL, "Quản Lý Chi", "quan_ly"]])
    await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,$2,$3,$4)`, [id, ten, vai, CN]);
  KH = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('K1','Chị Hoa','0900000001',$1,'mkt',$2) returning id`, [CN, QL]))[0].id;
  KH2 = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('K2','Chị Lan','0900000002',$1,'mkt',$2) returning id`, [CN, QL]))[0].id;
  const nhom = (await q<{ id: string }>(`select id from dich_vu_nhom where ten='Peel da'`))[0].id;
  DV_PICO = (await q<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('PICO1',$1,'Laser Pico',500000) returning id`, [nhom]))[0].id;
  DV_THUONG = (await q<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('GOI1',$1,'Gội đầu',100000) returning id`, [nhom]))[0].id;
  MAY = (await q<{ id: string }>(`insert into thiet_bi (chi_nhanh_id, ten) values ($1,'Máy Pico') returning id`, [CN]))[0].id;
  await q(`insert into dich_vu_thiet_bi (dich_vu_id, thiet_bi_id) values ($1,$2)`, [DV_PICO, MAY]);
  await q(`insert into cho_lam (chi_nhanh_id, ten, suc_chua) values ($1,'Phòng laser',1), ($1,'Phòng 3 giường',3)`, [CN]);
  const goi = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','Pico 5 buổi','lan',1000,5) returning id`))[0].id;
  THE = (await q<{ id: string }>(`insert into the_khach (ma, khach_id, goi_id, chi_nhanh_id, loai, so_buoi_tong, ngay_cap, cap_tay) values ('T1',$1,$2,$3,'lan',5, hom_nay(), true) returning id`, [KH, goi, CN]))[0].id;
  await q(`insert into the_so_cai (the_id, loai, so_buoi) values ($1,'cap',5)`, [THE]);
});

describe("kiem_trung_lich", () => {
  it("bác sĩ trùng giờ: chặn cứng, nêu tên khách đang giữ giờ; lịch huỷ / không đến không tính", async () => {
    const giu = await lich({ bd: "09:00", kt: "10:00", nv: BS });
    const huy = await lich({ bd: "11:00", kt: "12:00", nv: BS, tt: "huy" });
    const kd = await lich({ bd: "13:00", kt: "14:00", nv: BS, tt: "khong_den" });
    const t = await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), nv: BS, dv: [] }]);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ loai: "bac_si", ten: "Bác Sĩ An", chan: true, khach: "Chị Hoa" });
    expect(await kiem([{ i: 0, bd: gio("11:00"), kt: gio("12:00"), nv: BS }, { i: 1, bd: gio("13:00"), kt: gio("14:00"), nv: BS }])).toHaveLength(0);
    // Sát giờ (10:00 bắt đầu khi lịch cũ 10:00 kết thúc) không tính trùng.
    expect(await kiem([{ i: 0, bd: gio("10:00"), kt: gio("11:00"), nv: BS }])).toHaveLength(0);
    // Đổi chính lịch đó (bỏ qua id của nó) không tự trùng với mình.
    expect(await kiem([{ i: 0, bd: gio("09:15"), kt: gio("10:15"), nv: BS }], [giu])).toHaveLength(0);
    await q(`delete from lich_hen where id = any($1::uuid[])`, [[giu, huy, kd]]);
  });

  it("chuyên viên (không phải bác sĩ) trùng giờ: chỉ cảnh báo; trùng cả với khách đi cùng của lịch khác", async () => {
    const l = await lich({ bd: "15:00", kt: "16:00", nv: null, khach: KH2 });
    await q(`insert into lich_hen_khach (lich_id, thu_tu, ten, dich_vu_ids, nhan_vien_id, thoi_luong_phut) values ($1, 2, 'Bạn chị Lan', '{}', $2, 30)`, [l, KTV]);
    const t = await kiem([{ i: 0, bd: gio("15:15"), kt: gio("15:45"), nv: KTV }]);
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ loai: "nhan_vien", chan: false });
    expect(t[0].khach).toContain("Bạn chị Lan");
    // Khách đi cùng chỉ làm 30 phút: 15:30 trở đi là trống.
    expect(await kiem([{ i: 0, bd: gio("15:30"), kt: gio("16:00"), nv: KTV }])).toHaveLength(0);
    // Hai khách trong chính lịch đang đặt cùng một bác sĩ cùng giờ cũng là trùng.
    const noiBo = await kiem([{ i: 0, bd: gio("17:00"), kt: gio("18:00"), nv: BS }, { i: 1, bd: gio("17:00"), kt: gio("17:30"), nv: BS }]);
    expect(noiBo.map((x) => x.muc).sort()).toEqual([0, 1]);
    expect(noiBo.every((x) => x.chan && x.khach.includes("lịch đang đặt"))).toBe(true);
    await q(`delete from lich_hen_khach where lich_id = $1`, [l]);
    await q(`delete from lich_hen where id = $1`, [l]);
  });

  it("máy: dịch vụ cần Máy Pico, giờ đó máy đang bận → chặn; dịch vụ không dùng máy thì không; thêm máy thứ hai thì hết trùng", async () => {
    const l = await lich({ bd: "09:00", kt: "10:00", nv: null, dv: [DV_PICO] });
    const t = await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), dv: [DV_PICO] }]);
    expect(t).toEqual([expect.objectContaining({ loai: "may", ten: "Máy Pico", chan: true, khach: "Chị Hoa" })]);
    expect(await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), dv: [DV_THUONG] }])).toHaveLength(0);
    await q(`update thiet_bi set so_luong = 2 where id = $1`, [MAY]);
    expect(await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), dv: [DV_PICO] }])).toHaveLength(0);
    // Hai lịch Pico khác đang chạy cùng lúc với 2 máy → lịch thứ ba trùng.
    const l2 = await lich({ bd: "09:15", kt: "10:15", dv: [DV_PICO], khach: KH2 });
    expect(await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), dv: [DV_PICO] }])).toHaveLength(1);
    // Hai lịch Pico KHÔNG chồng nhau (08:00–09:00 đã xoá, 09:15) với 2 máy: mục 08:30–09:10 chỉ chồng một lịch → không trùng.
    expect(await kiem([{ i: 0, bd: gio("08:30"), kt: gio("09:10"), dv: [DV_PICO] }])).toHaveLength(0);
    // Máy ngừng dùng không tính.
    await q(`update thiet_bi set so_luong = 1, hoat_dong = false where id = $1`, [MAY]);
    expect(await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), dv: [DV_PICO] }])).toHaveLength(0);
    await q(`update thiet_bi set hoat_dong = true where id = $1`, [MAY]);
    // Lịch huỷ không giữ máy.
    await q(`update lich_hen set trang_thai = 'huy', ly_do_huy = 'khách bận' where id = any($1::uuid[])`, [[l, l2]]);
    expect(await kiem([{ i: 0, bd: gio("09:30"), kt: gio("10:30"), dv: [DV_PICO] }])).toHaveLength(0);
  });

  it("chỗ: phòng 1 giường đã có khách → cảnh báo (không chặn); phòng 3 giường còn chỗ thì không", async () => {
    await lich({ bd: "14:00", kt: "15:00", phong: "Phòng laser" });
    const t = await kiem([{ i: 0, bd: gio("14:30"), kt: gio("15:30"), phong: "Phòng laser" }]);
    expect(t).toEqual([expect.objectContaining({ loai: "cho", ten: "Phòng laser", chan: false })]);
    await lich({ bd: "14:00", kt: "15:00", phong: "Phòng 3 giường" });
    await lich({ bd: "14:00", kt: "15:00", phong: "Phòng 3 giường", khach: KH2 });
    expect(await kiem([{ i: 0, bd: gio("14:30"), kt: gio("15:30"), phong: "Phòng 3 giường" }])).toHaveLength(0);
    await lich({ bd: "14:10", kt: "14:40", phong: "Phòng 3 giường" });
    expect(await kiem([{ i: 0, bd: gio("14:30"), kt: gio("15:30"), phong: "Phòng 3 giường" }])).toHaveLength(1);
  });
});

describe("phiếu cam kết thủ thuật (dịch vụ xâm lấn)", () => {
  const chuyen = async (dv: string) => (await q<{ id: string }>(
    `insert into buoi_cho_lam (the_id, khach_id, chi_nhanh_id, dich_vu_id, nv_ids, chuyen_boi) values ($1,$2,$3,$4, array[$5::uuid], $6) returning id`, [THE, KH, CN, dv, KTV, QL]))[0].id;
  const ky = (luot: string) => q<{ id: string }>(
    `insert into phieu_cam_ket (luot_id, noi_dung, phien_ban, anh_chu_ky, nguoi_lam_chung_id, tao_boi) values ($1, 'Em xin cam kết đã được giải thích đầy đủ về thủ thuật.', 1, 'cam-ket/k/x.png', $2, $2) returning id`, [luot, QL]);

  it("phiên bản nội dung mẫu do DB tự tăng khi đổi nội dung", async () => {
    expect((await q<{ v: number }>(`select cam_ket_phien_ban v from dich_vu where id=$1`, [DV_PICO]))[0].v).toBe(0);
    await q(`update dich_vu set xam_lan = true, cam_ket_noi_dung = 'Mẫu 1', cam_ket_phien_ban = 99 where id=$1`, [DV_PICO]);
    expect((await q<{ v: number }>(`select cam_ket_phien_ban v from dich_vu where id=$1`, [DV_PICO]))[0].v).toBe(1);
    await q(`update dich_vu set gia = 600000 where id=$1`, [DV_PICO]);
    expect((await q<{ v: number }>(`select cam_ket_phien_ban v from dich_vu where id=$1`, [DV_PICO]))[0].v).toBe(1);
    await q(`update dich_vu set cam_ket_noi_dung = 'Mẫu 2' where id=$1`, [DV_PICO]);
    expect((await q<{ v: number }>(`select cam_ket_phien_ban v from dich_vu where id=$1`, [DV_PICO]))[0].v).toBe(2);
  });

  it("chưa ký thì không Bắt đầu làm, không Kết thúc thẳng từ Chờ làm; ký rồi thì làm được", async () => {
    const luot = await chuyen(DV_PICO);
    await expect(q(`update buoi_cho_lam set trang_thai='dang_lam', bat_dau_luc=now() where id=$1`, [luot])).rejects.toThrow(/cam kết/);
    await expect(q(`update buoi_cho_lam set trang_thai='xong', buoi_id=null where id=$1`, [luot])).rejects.toThrow(/cam kết/);
    const p = (await ky(luot))[0].id;
    const r = (await q<{ khach_id: string; dich_vu_id: string; chi_nhanh_id: string }>(`select khach_id, dich_vu_id, chi_nhanh_id from phieu_cam_ket where id=$1`, [p]))[0];
    expect(r).toEqual({ khach_id: KH, dich_vu_id: DV_PICO, chi_nhanh_id: CN }); // lấy từ lượt, không tin dữ liệu gửi lên
    await q(`update buoi_cho_lam set trang_thai='dang_lam', bat_dau_luc=now() where id=$1`, [luot]);
    await q(`update buoi_cho_lam set trang_thai='huy', ly_do='test' where id=$1`, [luot]);
    // Lượt đã đóng thì không ký thêm.
    await expect(ky(luot)).rejects.toThrow(/đã kết thúc/);
  });

  it("ký rồi không sửa, không xoá", async () => {
    const luot = await chuyen(DV_PICO);
    const p = (await ky(luot))[0].id;
    await expect(q(`update phieu_cam_ket set noi_dung = 'Sửa lại nội dung khác hẳn bản đã ký' where id=$1`, [p])).rejects.toThrow(/không sửa/);
    await expect(q(`update phieu_cam_ket set anh_chu_ky = 'cam-ket/k/khac.png' where id=$1`, [p])).rejects.toThrow(/không sửa/);
    await expect(q(`delete from phieu_cam_ket where id=$1`, [p])).rejects.toThrow(/không sửa/);
    await q(`update buoi_cho_lam set trang_thai='huy', ly_do='test' where id=$1`, [luot]);
  });

  it("quản lý bỏ qua có lý do thì làm được; dịch vụ không xâm lấn không cần ký; đổi dịch vụ của lượt thì phiếu cũ không tính", async () => {
    const luot = await chuyen(DV_PICO);
    await expect(q(`update buoi_cho_lam set trang_thai='dang_lam', bo_qua_cam_ket_ly_do='  ' where id=$1`, [luot])).rejects.toThrow(/cam kết/);
    await q(`update buoi_cho_lam set trang_thai='dang_lam', bo_qua_cam_ket_ly_do='Khách ký giấy, scan sau', bo_qua_cam_ket_boi=$2 where id=$1`, [luot, QL]);
    await q(`update buoi_cho_lam set trang_thai='huy', ly_do='test' where id=$1`, [luot]);

    const thuong = await chuyen(DV_THUONG);
    await q(`update buoi_cho_lam set trang_thai='dang_lam' where id=$1`, [thuong]);
    await q(`update buoi_cho_lam set trang_thai='huy', ly_do='test' where id=$1`, [thuong]);

    // Ký cho Gội đầu rồi đổi lượt sang Pico: phiếu ký cho dịch vụ khác không mở khoá.
    const doi = await chuyen(DV_THUONG);
    await ky(doi);
    await q(`update buoi_cho_lam set dich_vu_id=$2 where id=$1`, [doi, DV_PICO]);
    await expect(q(`update buoi_cho_lam set trang_thai='dang_lam' where id=$1`, [doi])).rejects.toThrow(/cam kết/);
    await q(`update buoi_cho_lam set trang_thai='huy', ly_do='test' where id=$1`, [doi]);
  });

  it("đang làm dịch vụ thường rồi đổi sang dịch vụ xâm lấn: Kết thúc bị chặn tới khi khách ký", async () => {
    const luot = await chuyen(DV_THUONG);
    await q(`update buoi_cho_lam set trang_thai='dang_lam', bat_dau_luc=now() where id=$1`, [luot]);
    await q(`update buoi_cho_lam set dich_vu_id=$2 where id=$1`, [luot, DV_PICO]);
    await expect(q(`update buoi_cho_lam set trang_thai='xong', buoi_id=null where id=$1`, [luot])).rejects.toThrow(/cam kết/);
    await ky(luot);
    await q(`update buoi_cho_lam set trang_thai='huy', ly_do='test' where id=$1`, [luot]); // không gọi xong_buoi_cho (không trừ thẻ ở test này)
    // Đường Kết thúc thật (xong_buoi_cho) cũng qua trigger: lượt Pico chưa ký bị chặn.
    const l2 = await chuyen(DV_PICO);
    await expect(q(`select xong_buoi_cho($1, null, null, null, null, null, null, null, $2)`, [l2, KTV])).rejects.toThrow(/cam kết/);
  });
});

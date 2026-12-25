import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0434: nhật ký sửa/xoá chứng từ. Các ca chạy nối tiếp trên cùng một DB.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = u(1);
let db: PGlite, CN: string, KH: string, GOI: string, SP: string;
type NK = { bang: string; ban_ghi_id: string; hanh_dong: string; truoc: Record<string, unknown> | null; sau: Record<string, unknown> | null; nguoi_id: string | null; ip: string | null; ly_do: string | null };
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const nhatKy = () => q<NK>(`select bang, ban_ghi_id, hanh_dong, truoc, sau, nguoi_id, ip, ly_do from nhat_ky_sua where id > $1 order by id`, [moc]);
let moc = 0;
const danhDau = async () => { moc = Number((await q<{ m: number }>(`select coalesce(max(id),0) as m from nhat_ky_sua`))[0].m); };
/** Giả lập PostgREST: header nằm trong setting request.headers. */
const header = (v: unknown) => q(`select set_config('request.headers', $1, false)`, [v === null ? "" : JSON.stringify({ "x-amia-nhat-ky": v })]);
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o), "utf8").toString("base64");

async function taoDon(chot = true) {
  const h = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id) values ('HD'||lpad(so_tiep_theo('hd')::text,6,'0'),$1,$2,$3) returning id`, [CN, KH, NV]))[0].id;
  const d = (await q<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, goi_id, ten, so_luong, don_gia) values ($1,'goi_the',$2,'Gói',1,2000000) returning id`, [h, GOI]))[0].id;
  await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',100)`, [d, NV]);
  await q(`update hoa_don_dong set don_gia = 1900000 where id = $1`, [d]);
  await q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id) values ($1,'thu','tien_mat',1000000,$2)`, [h, NV]);
  if (chot) await q(`select chot_hoa_don($1,$2)`, [h, NV]);
  return { h, d };
}

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'Thu Ngân','thu_ngan',$2)`, [NV, CN]);
  KH = (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('KH1','Khách','0900000001',$1,'mkt',$2) returning id`, [CN, NV]))[0].id;
  GOI = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','Gói 1 buổi','lan',1000000,1) returning id`))[0].id;
  SP = (await q<{ id: string }>(`insert into san_pham (ma, ten, don_vi, gia_ban, gia_nhap_don_vi) values ('SPNK','Kem','hộp',100000,50000) returning id`))[0].id;
});

describe("0434 không ghi việc bình thường", () => {
  it("lập nháp, sửa dòng nháp, thu tiền, chốt lần đầu, bỏ nháp: 0 dòng", async () => {
    await danhDau();
    await taoDon();
    const nhap = await taoDon(false);
    const rong = (await q<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id) values ('HDNHAP',$1,$2,$3) returning id`, [CN, KH, NV]))[0].id;
    await q(`delete from hoa_don_dong where id = $1`, [nhap.d]);
    await q(`delete from hoa_don where id = $1`, [rong]);
    expect(await nhatKy()).toEqual([]);
  });

  it("kế toán xác nhận hoá đơn, thêm ghi chú thẻ còn trống: 0 dòng", async () => {
    const { h, d } = await taoDon();
    await danhDau();
    await q(`update hoa_don set ke_toan_xac_nhan_luc = now(), ke_toan_xac_nhan_nguoi_id = $2 where id = $1`, [h, NV]);
    await q(`update the_khach set ghi_chu = 'Khách dặn' where hoa_don_dong_id = $1 and ghi_chu is null`, [d]);
    expect(await nhatKy()).toEqual([]);
  });

  it("đang gỡ đợt nhập (amia.go_dot) thì xoá không ghi", async () => {
    const { h } = await taoDon();
    await danhDau();
    await db.exec(`begin; select set_config('amia.go_dot','on',true); delete from thanh_toan where hoa_don_id = '${h}'; commit;`);
    expect(await nhatKy()).toEqual([]);
  });

  it("đổi cột không phải giá của sản phẩm: 0 dòng", async () => {
    await danhDau();
    await q(`update san_pham set ten = 'Kem mới', gia_ban = gia_ban where id = $1`, [SP]);
    expect(await nhatKy()).toEqual([]);
  });
});

describe("0434 ghi sửa/huỷ/xoá", () => {
  it("đổi giá: chỉ lưu cột giá đổi; header cho người, IP, lý do tiếng Việt", async () => {
    await danhDau();
    await header(b64({ nguoi: NV, ip: "1.2.3.4", ly_do: "Nhà cung cấp tăng giá đợt Tết" }));
    await q(`update san_pham set gia_ban = 120000, ten = 'Kem 2' where id = $1`, [SP]);
    await header(null);
    expect(await nhatKy()).toEqual([{ bang: "san_pham", ban_ghi_id: SP, hanh_dong: "sua", truoc: { gia_ban: 100000, ma: "SPNK", ten: "Kem mới" }, sau: { gia_ban: 120000 }, nguoi_id: NV, ip: "1.2.3.4", ly_do: "Nhà cung cấp tăng giá đợt Tết" }]);
  });

  it("header hỏng không làm hỏng giao dịch, người để trống", async () => {
    for (const xau of ["!!!không phải base64", b64("chuỗi"), b64({ nguoi: "abc" })]) {
      await danhDau();
      await header(xau);
      await q(`update san_pham set gia_ban = gia_ban + 1 where id = $1`, [SP]);
      expect((await nhatKy()).map((r) => r.nguoi_id)).toEqual([null]);
    }
    await q(`select set_config('request.headers', 'x-amia-nhat-ky không phải json', false)`);
    await q(`update san_pham set gia_ban = gia_ban + 1 where id = $1`, [SP]);
    await header(null);
  });

  it("huỷ hoá đơn: 1 dòng 'huy' chỉ gồm cột đổi, lý do lấy từ ly_do_huy", async () => {
    const { h } = await taoDon();
    await danhDau();
    await q(`select huy_hoa_don($1,'Khách đổi ý không mua nữa',$2)`, [h, NV]);
    const r = (await nhatKy()).filter((x) => x.bang === "hoa_don");
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ ban_ghi_id: h, hanh_dong: "huy", ly_do: "Khách đổi ý không mua nữa", truoc: { trang_thai: "hoan_thanh" } });
    expect(Object.keys(r[0].sau!).sort()).toEqual(["huy_luc", "ly_do_huy", "trang_thai"]);
  });

  it("mở lại để sửa: ghi hoá đơn, dòng đảo tiền; sửa/xoá dòng và chốt lại đều ghi", async () => {
    const { h, d } = await taoDon();
    await danhDau();
    await header(b64({ nguoi: NV, ly_do: "Nhập sai đơn giá gói" }));
    await q(`select mo_lai_hoa_don($1,'Nhập sai đơn giá gói',$2)`, [h, NV]);
    await q(`update hoa_don_dong set don_gia = 1500000 where id = $1`, [d]);
    await header(null);
    const r = await nhatKy();
    expect(r.filter((x) => x.bang === "thanh_toan").map((x) => [x.hanh_dong, x.truoc!.so_tien, x.nguoi_id])).toEqual([["huy", 1000000, NV]]);
    expect(r.filter((x) => x.bang === "hoa_don_dong").map((x) => [x.hanh_dong, x.truoc, x.sau])).toEqual([["sua", { don_gia: 1900000, thanh_tien: 1900000, ten: "Gói", hoa_don_id: h }, { don_gia: 1500000, thanh_tien: 1500000 }]]);
    expect(r.some((x) => x.bang === "hoa_don" && x.sau?.trang_thai === "nhap" && x.ly_do === "Nhập sai đơn giá gói")).toBe(true);
    await danhDau();
    await q(`delete from hoa_don_dong where id = $1`, [d]);
    expect((await nhatKy()).map((x) => [x.bang, x.hanh_dong])).toEqual([["hoa_don_dong", "xoa"]]);
  });

  it("đảo phiếu sổ quỹ ghi 'huy'; phiếu thường không ghi", async () => {
    const quy = (await q<{ id: string }>(`select id from quy where chi_nhanh_id = $1 and loai = 'tien_mat' limit 1`, [CN]))[0].id;
    await danhDau();
    const goc = (await q<{ id: string }>(`insert into so_quy (ma, quy_id, loai, so_tien, noi_dung, nguoi_id) values ('PCNK1',$1,'chi',5000,'Mua nước',$2) returning id`, [quy, NV]))[0].id;
    expect(await nhatKy()).toEqual([]);
    await q(`insert into so_quy (ma, quy_id, loai, so_tien, noi_dung, nguon, phieu_goc_id, nguoi_id) values ('DPPCNK1',$1,'thu',5000,'Đảo','dao_phieu',$2,$3)`, [quy, goc, NV]);
    expect((await nhatKy()).map((x) => [x.bang, x.ban_ghi_id === goc, x.hanh_dong, x.truoc!.ma])).toEqual([["so_quy", true, "huy", "PCNK1"]]);
  });

  it("sổ kho vẫn nhận dòng điều chỉnh âm, không ghi nhật ký", async () => {
    await danhDau();
    await q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong) values ($1,$2,'nhap',5)`, [CN, SP]);
    await q(`insert into kho_so_cai (chi_nhanh_id, san_pham_id, loai, so_luong) values ($1,$2,'dieu_chinh',-2)`, [CN, SP]);
    expect(await nhatKy()).toEqual([]);
  });

  it("đổi trạng thái thẻ được ghi", async () => {
    const the = (await q<{ id: string }>(`select id from the_khach where trang_thai = 'hoat_dong' limit 1`))[0].id;
    await danhDau();
    await q(`update the_khach set trang_thai = 'khoa' where id = $1`, [the]);
    expect((await nhatKy()).map((x) => [x.bang, x.hanh_dong, x.sau])).toEqual([["the_khach", "sua", { trang_thai: "khoa" }]]);
  });
});

describe("0434 nhật ký chỉ đọc", () => {
  it("không sửa, xoá, truncate được kể cả chủ bảng; service_role chỉ đọc", async () => {
    for (const s of [`update nhat_ky_sua set ly_do = 'x'`, `delete from nhat_ky_sua`, `truncate nhat_ky_sua`])
      await expect(db.query(s)).rejects.toThrow(/chỉ được đọc/);
    const [p] = await q<Record<string, boolean>>(`select has_table_privilege('service_role','nhat_ky_sua','select') as doc, has_table_privilege('service_role','nhat_ky_sua','insert') as ghi,
      has_table_privilege('service_role','nhat_ky_sua','update') as sua, has_table_privilege('authenticated','nhat_ky_sua','select') as ngoai`);
    expect(p).toEqual({ doc: true, ghi: false, sua: false, ngoai: false });
  });

  it("service_role (app) sửa chứng từ vẫn ghi được nhật ký qua trigger", async () => {
    await danhDau();
    await db.exec(`set role service_role`);
    try { await db.query(`update san_pham set gia_ban = 1 where id = $1`, [SP]); } finally { await db.exec(`reset role`); }
    expect(await nhatKy()).toHaveLength(1);
  });
});

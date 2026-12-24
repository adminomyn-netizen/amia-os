import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0428 — CRM Đợt 1: loại gốc mới của sổ gọi + tỉ lệ chốt đọc từ luật "Đến mà không mua".
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
let CN: string, CN2: string, GOI: string, DV: string;
let seq = 0;
async function khach(ma: string, cn = CN, an = false) {
  seq++;
  return (await q<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id, an_sh_xoa) values ($1,$1,$2,$3,'mkt','${u(1)}',$4) returning id`,
    [ma, `09100${String(seq).padStart(5, "0")}`, cn, an]))[0].id;
}
async function lich(khachId: string, ngay: number, tt: string, cn = CN) {
  return (await q<{ id: string }>(`insert into lich_hen (khach_id, chi_nhanh_id, bat_dau, ket_thuc, trang_thai) values ($1,$2, (hom_nay() + $3::int)::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '10 hours', (hom_nay() + $3::int)::timestamp at time zone 'Asia/Ho_Chi_Minh' + interval '11 hours', $4) returning id`, [khachId, cn, ngay, tt]))[0].id;
}

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await q<{ id: string }>(`select id from chi_nhanh where ma='VINH'`))[0].id;
  CN2 = (await q<{ id: string }>(`insert into chi_nhanh (ma, ten) values ('DL2','Đà Lạt') returning id`))[0].id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${u(1)}','Tư Vấn A','tu_van',$1), ('${u(2)}','Tư Vấn B','tu_van',$1)`, [CN]);
  GOI = (await q<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('G1','Triệt lông','lan',1000,10) returning id`))[0].id;
  const nhom = (await q<{ id: string }>(`select id from dich_vu_nhom limit 1`))[0].id;
  DV = (await q<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('DV1',$1,'Laser',500000) returning id`, [nhom]))[0].id;
});

describe("0428 sổ gọi nhận loại thẻ sắp hết / cọc đến hạn", () => {
  it("ghi được 2 loại mới, loại lạ vẫn bị chặn; hẹn gọi lại của loại mới hiện ở hàng Hẹn gọi lại", async () => {
    const k = await khach("SG-A");
    await q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai) values ($1,'the_sap_het', hom_nay(), 'da_lien_lac')`, [k]);
    await q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai, ngay_goi_lai) values ($1,'coc_den_han', hom_nay(), 'hen_goi_lai', hom_nay())`, [k]);
    await expect(q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai) values ($1,'loai_la', hom_nay(), 'da_lien_lac')`, [k])).rejects.toThrow();
    const hen = await q<{ ma: string; loai: string }>(`select ma, loai from ds_cham_soc('hen_goi_lai') where ma = 'SG-A'`);
    expect(hen).toEqual([{ ma: "SG-A", loai: "coc_den_han" }]);
  });
});

describe("0428 bc_chot_luot_den khớp hàng đợi Đến mà không mua", () => {
  it("lượt đến không hoá đơn / không trừ thẻ = không chốt; gắn tư vấn viên theo phiếu tư vấn trong ngày; bỏ hôm nay, chi nhánh khác, hồ sơ ẩn", async () => {
    const a = await khach("TC-A"), b = await khach("TC-B"), c = await khach("TC-C"), d = await khach("TC-D"), e = await khach("TC-E"), f = await khach("TC-F", CN2), g = await khach("TC-G", CN, true);
    await lich(a, -2, "hoan_thanh");                                      // không mua
    const lb = await lich(b, -2, "hoan_thanh");                           // hoá đơn gắn lịch
    await q(`insert into hoa_don (ma, chi_nhanh_id, khach_id, lich_hen_id, trang_thai, ngay_hd, nguoi_lap_id) values ('HD-TC-B',$1,$2,$3,'hoan_thanh', hom_nay() - 2,'${u(1)}')`, [CN, b, lb]);
    await lich(c, -3, "hoan_thanh");                                      // hoá đơn cùng ngày không gắn lịch
    await q(`insert into hoa_don (ma, chi_nhanh_id, khach_id, trang_thai, ngay_hd, nguoi_lap_id) values ('HD-TC-C',$1,$2,'hoan_thanh', hom_nay() - 3,'${u(1)}')`, [CN, c]);
    const ld = await lich(d, -2, "hoan_thanh");                           // trừ buổi thẻ
    const the = (await q<{ id: string }>(`insert into the_khach (ma, khach_id, goi_id, chi_nhanh_id, loai, so_buoi_tong, ngay_cap, cap_tay) values ('T-TC',$1,$2,$3,'lan',5, hom_nay() - 30, true) returning id`, [d, GOI, CN]))[0].id;
    await q(`insert into buoi_thuc_hien (khach_id, the_id, dich_vu_id, lich_hen_id, chi_nhanh_id, ngay_lam, nv_thuc_hien_id, tao_boi) values ($1,$2,$3,$4,$5, hom_nay() - 2, '${u(1)}','${u(1)}')`, [d, the, DV, ld, CN]);
    await lich(e, -4, "hoan_thanh");                                      // không mua, có phiếu tư vấn của B
    await q(`insert into phieu_tu_van (ma, khach_id, chi_nhanh_id, tu_van_vien_id, ngay_tu_van, ket_qua) values ('TV-TC-E',$1,$2,'${u(2)}', hom_nay() - 4, 'cho_chot')`, [e, CN]);
    await lich(a, 0, "hoan_thanh");                                       // hôm nay: chưa tính
    await lich(f, -2, "hoan_thanh", CN2);                                 // chi nhánh khác
    await lich(g, -2, "hoan_thanh");                                      // hồ sơ ẩn
    const queue = (await q<{ ma: string }>(`select ma from ds_cham_soc('den_khong_mua', $1::uuid) where ma like 'TC-%' order by ma`, [CN])).map((x) => x.ma);
    expect(queue).toEqual(["TC-A", "TC-E"]);
    const r = await q<{ thang: number; tu_van_id: string | null; den: number; chot: number }>(`select x.* from (select distinct extract(year from hom_nay() - i)::int y from generate_series(1, 4) i) n, bc_chot_luot_den(n.y, $1::uuid) x`, [CN]);
    const tong = r.reduce((s, x) => ({ den: s.den + x.den, chot: s.chot + x.chot }), { den: 0, chot: 0 });
    // Các lượt cùng nằm trong cửa sổ 7 ngày của hàng đợi (có thể khác tháng nếu chạy đầu tháng): số không chốt = số khách trong hàng đợi.
    expect(tong.den).toBe(5);
    expect(tong.den - tong.chot).toBe(queue.length);
    expect(r.filter((x) => x.tu_van_id === u(2)).reduce((s, x) => s + x.den - x.chot, 0)).toBe(1);
  });
  it("hàm chỉ cho service_role gọi", async () => {
    const quyen = await q<{ ok: boolean }>(`select has_function_privilege('authenticated', 'public.bc_chot_luot_den(int, uuid)', 'execute') ok`);
    expect(quyen[0].ok).toBe(false);
  });
});

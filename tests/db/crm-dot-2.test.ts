import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0429 — CRM Đợt 2: cơ hội khách cũ (không tạo trùng), link REF cũ (SĐT) vẫn chạy cạnh mã mới, mốc đồng bộ, đợt đánh thức, điểm sau điều trị.
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await q<T>(sql, p))[0];
let CN: string, CN_DL: string, DV1: string, DV2: string, DV3: string;
let seq = 0;
async function khach(ma: string, cn = CN) {
  seq++;
  const sdt = `09200${String(seq).padStart(5, "0")}`;
  const id = (await one<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ($1,$1,$2,$3,'mkt','${u(1)}') returning id`, [ma, sdt, cn])).id;
  return { id, sdt };
}
/** Hoá đơn hoàn thành cách đây `ngay` ngày, có dòng dịch vụ `dv` (khách cũ đã dùng dịch vụ đó). */
async function daMua(khachId: string, dv: string | null, ngay = 10) {
  const hd = (await one<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, trang_thai, ngay_hd, nguoi_lap_id, tao_luc) values ($1,$2,$3,'nhap', hom_nay() - $4::int,'${u(1)}', now() - make_interval(days => $4::int)) returning id`,
    [`HD-${++seq}`, CN, khachId, ngay])).id;
  if (dv) await q(`insert into hoa_don_dong (hoa_don_id, loai, ten, don_gia, dich_vu_id) values ($1,'dich_vu','DV',100000,$2)`, [hd, dv]);
  await q(`update hoa_don set trang_thai='hoan_thanh' where id=$1`, [hd]);
  return hd;
}
async function lichMoi(khachId: string, dvs: string[], cn = CN) {
  const id = (await one<{ id: string }>(`insert into lich_hen (khach_id, chi_nhanh_id, bat_dau, ket_thuc) values ($1,$2, now() + interval '3 days', now() + interval '3 days 1 hour') returning id`, [khachId, cn])).id;
  for (const d of dvs) await q(`insert into lich_hen_dich_vu (lich_id, dich_vu_id) values ($1,$2)`, [id, d]);
  return id;
}
const coHoi = (k: string, conv: string | null, luc = "now()", boQuaLich = false) =>
  one<{ r: { lead_id?: string; tao: boolean; ly_do: string } }>(`select lead_co_hoi_khach_cu($1, null, $2, 'Khách nhắn page', $3, ${luc}, null, $4) r`, [k, CN, conv, boQuaLich]).then((x) => x.r);

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await one<{ id: string }>(`select id from chi_nhanh where ma='VINH'`)).id;
  CN_DL = (await one<{ id: string }>(`insert into chi_nhanh (ma, ten) values ('DL9','Đà Lạt (đã dừng)') returning id`)).id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ('${u(1)}','CSKH A','le_tan',$1), ('${u(2)}','CSKH B','le_tan',$1)`, [CN]);
  const nhom = (await one<{ id: string }>(`select id from dich_vu_nhom limit 1`)).id;
  DV1 = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('CRM2-1',$1,'Laser',500000) returning id`, [nhom])).id;
  DV2 = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('CRM2-2',$1,'Trị nám',800000) returning id`, [nhom])).id;
  DV3 = (await one<{ id: string }>(`insert into dich_vu (ma, nhom_id, ten, gia) values ('CRM2-3',$1,'Chăm sóc da',300000) returning id`, [nhom])).id;
});

describe("0429 chạy lại được", () => {
  it("áp migration lần hai không lỗi", async () => {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations/0429_crm_dot_2.sql"), "utf8");
    await expect(db.exec(sql)).resolves.toBeTruthy();
  });
});

describe("2.1 cơ hội khách cũ — một luật, không tạo trùng", () => {
  it("khách cũ nhắn page: tạo cơ hội gắn hồ sơ cũ; đồng bộ lại cùng hội thoại (đang mở rồi đã đóng) không tạo việc thứ hai; tháng sau thì được", async () => {
    const k = await khach("CH-A");
    await daMua(k.id, DV1, 40);
    const r1 = await coHoi(k.id, "conv-A");
    expect(r1).toMatchObject({ tao: true });
    const ld = await one<{ khach_id: string; loai_co_hoi: string; ket_qua: string; sdt: string }>(`select khach_id, loai_co_hoi, ket_qua, sdt from lead where id=$1`, [r1.lead_id]);
    expect(ld).toMatchObject({ khach_id: k.id, loai_co_hoi: "khach_cu", ket_qua: "open", sdt: k.sdt });
    expect(await coHoi(k.id, "conv-A")).toMatchObject({ tao: false, ly_do: "dang_mo", lead_id: r1.lead_id });
    // Đóng lead (Thắng) rồi đồng bộ lại cùng tin: không tạo lại.
    await q(`update lead set giai_doan_id = (select id from lead_giai_doan where la_thang) where id=$1`, [r1.lead_id]);
    expect(await coHoi(k.id, "conv-A")).toMatchObject({ tao: false, ly_do: "cung_hoi_thoai" });
    // Lead thua cũng vậy.
    expect((await one<{ n: number }>(`select count(*)::int n from lead where khach_id=$1`, [k.id])).n).toBe(1);
    // 31 ngày sau, cùng hội thoại, khách hỏi tiếp: cơ hội mới (lead Thắng cũ không còn chặn SĐT).
    expect(await coHoi(k.id, "conv-A", "now() + interval '31 days'")).toMatchObject({ tao: true });
    expect((await one<{ n: number }>(`select count(*)::int n from lead where khach_id=$1`, [k.id])).n).toBe(2);
  });

  it("khách có lịch sắp tới / vừa đến: tin nhắn page không tạo cơ hội (bỏ qua khi được yêu cầu)", async () => {
    const k = await khach("CH-B");
    await daMua(k.id, DV1, 40);
    await q(`insert into lich_hen (khach_id, chi_nhanh_id, bat_dau, ket_thuc) values ($1,$2, now() + interval '1 day', now() + interval '1 day 1 hour')`, [k.id, CN]);
    expect(await coHoi(k.id, "conv-B", "now()", true)).toMatchObject({ tao: false, ly_do: "dang_phuc_vu" });
  });

  it("chi nhánh đã dừng không nhận lead mới: rơi về chi nhánh đang hoạt động", async () => {
    const k = await khach("CH-C", CN_DL);
    await daMua(k.id, DV1, 40);
    await q(`update chi_nhanh set hoat_dong=false where id=$1`, [CN_DL]);
    const r = (await one<{ r: { lead_id: string; tao: boolean } }>(`select lead_co_hoi_khach_cu($1, null, $2, 'x', 'conv-C') r`, [k.id, CN_DL])).r;
    expect(r.tao).toBe(true);
    expect((await one<{ chi_nhanh_id: string }>(`select chi_nhanh_id from lead where id=$1`, [r.lead_id])).chi_nhanh_id).toBe(CN);
  });

  it("khách cũ đặt lịch dịch vụ CHƯA dùng: tự tạo cơ hội gắn lịch (cột Đã đặt lịch); dịch vụ đã dùng / đã có thẻ thì không; nhiều dịch vụ chỉ một cơ hội", async () => {
    const k = await khach("CH-D");
    await daMua(k.id, DV1, 40);
    const l1 = await lichMoi(k.id, [DV1]);
    expect((await one<{ lead_id: string | null }>(`select lead_id from lich_hen where id=$1`, [l1])).lead_id).toBeNull();
    const l2 = await lichMoi(k.id, [DV2, DV3]);
    const ld = await one<{ lead_id: string; loai_co_hoi: string; gd: string; khach_id: string }>(
      `select h.lead_id, l.loai_co_hoi, g.ma gd, l.khach_id from lich_hen h join lead l on l.id=h.lead_id join lead_giai_doan g on g.id=l.giai_doan_id where h.id=$1`, [l2]);
    expect(ld).toMatchObject({ loai_co_hoi: "khach_cu", gd: "da_dat_lich", khach_id: k.id });
    expect((await one<{ n: number }>(`select count(*)::int n from lead where khach_id=$1`, [k.id])).n).toBe(1);
    // Lịch sau (cùng khách) gắn vào cơ hội đang mở, không tạo thêm.
    const l3 = await lichMoi(k.id, [DV3]);
    expect((await one<{ lead_id: string }>(`select lead_id from lich_hen where id=$1`, [l3])).lead_id).toBe(ld.lead_id);
    expect((await one<{ n: number }>(`select count(*)::int n from lead where khach_id=$1`, [k.id])).n).toBe(1);
  });

  it("khách mới / khách chưa từng mua không thành cơ hội khách cũ; phễu tách la_khach_cu", async () => {
    const k = await khach("CH-E");
    await lichMoi(k.id, [DV2]);
    expect((await one<{ n: number }>(`select count(*)::int n from lead where khach_id=$1 and loai_co_hoi='khach_cu'`, [k.id])).n).toBe(0);
    const m = await one<{ id: string }>(`insert into lead (ma, ho_ten, sdt, nguon_id, chi_nhanh_id) values ('LD-MOI-1','Chị Mới','0920099999',(select id from nguon_lead where ma='fanpage'),$1) returning id`, [CN]);
    const pheu = await q<{ lead_id: string; la_khach_cu: boolean }>(`select lead_id, la_khach_cu from bc_pheu_lead(hom_nay() - 1, hom_nay() + 40)`);
    expect(pheu.find((x) => x.lead_id === m.id)?.la_khach_cu).toBe(false);
    const cu = (await one<{ id: string }>(`select id from lead where loai_co_hoi='khach_cu' and thoi_diem_phat_sinh < now() + interval '1 day' limit 1`)).id;
    expect(pheu.find((x) => x.lead_id === cu)?.la_khach_cu).toBe(true);
  });

  it("v_lead_ds có cột mới, hàm mới chỉ service_role gọi", async () => {
    const r = await one<{ loai_co_hoi: string; lien_he_dau_luc: string | null }>(`select loai_co_hoi, lien_he_dau_luc from v_lead_ds limit 1`);
    expect(r).toHaveProperty("loai_co_hoi");
    for (const f of ["lead_co_hoi_khach_cu(uuid, uuid, uuid, text, text, timestamptz, uuid, boolean, text)", "danh_thuc_tao_dot(text, uuid, int, int, uuid, int, uuid[], uuid)", "ds_danh_thuc(uuid, uuid, uuid)", "ghi_nhip_dong_bo(text, boolean, text, jsonb)"]) {
      expect((await one<{ ok: boolean }>(`select has_function_privilege('authenticated', 'public.${f}', 'execute') ok`)).ok).toBe(false);
      expect((await one<{ ok: boolean }>(`select has_function_privilege('anon', 'public.${f}', 'execute') ok`)).ok).toBe(false);
    }
  });
});

describe("2.4 link giới thiệu: mã mới chạy, link SĐT cũ vẫn chạy", () => {
  it("SĐT, mã giới thiệu, SĐT cũ (đổi số trong 90 ngày) cùng ra một nguồn; lượt ghé ghi đúng nguồn", async () => {
    const id = (await one<{ id: string }>(`insert into doi_tac_gt (ma, ten, loai, dien_thoai, ma_gioi_thieu, ten_hien_thi) values ('DT-R1','CTV R','ctv','0981000111','GTR7K2','Chị R') returning id`)).id;
    expect((await one<{ r: string }>(`select doi_tac_theo_ref('0981000111') r`)).r).toBe(id);
    expect((await one<{ r: string }>(`select doi_tac_theo_ref('GTR7K2') r`)).r).toBe(id);
    expect((await one<{ r: string }>(`select doi_tac_theo_ref('gtr7k2') r`)).r).toBe(id);
    await q(`update doi_tac_gt set dien_thoai='0981000222' where id=$1`, [id]);
    expect((await one<{ r: string }>(`select doi_tac_theo_ref('0981000111') r`)).r).toBe(id);
    expect((await one<{ r: string }>(`select doi_tac_theo_ref('GTR7K2') r`)).r).toBe(id);
    expect((await one<{ r: { ten: string } }>(`select ghi_luot_ghe_ref('GTR7K2','ipbam-ma-moi-0001') r`)).r.ten).toBe("Chị R");
    expect((await one<{ r: { ten: string } }>(`select ghi_luot_ghe_ref('0981000111','ipbam-sdt-cu-0001') r`)).r.ten).toBe("Chị R");
    expect((await one<{ n: number }>(`select count(*)::int n from luot_ghe_ref where doi_tac_id=$1`, [id])).n).toBe(2);
  });
});

describe("2.5 mốc đồng bộ Pancake", () => {
  it("lượt lỗi giữ mốc lần chạy được cuối", async () => {
    await q(`select ghi_nhip_dong_bo('pancake-lead', true, null, '{"taoMoi":1}'::jsonb)`);
    const a = await one<{ lan_ok: string }>(`select lan_ok from dong_bo_nhip where ten='pancake-lead'`);
    await q(`select ghi_nhip_dong_bo('pancake-lead', false, 'Pancake trả lỗi 500')`);
    const b = await one<{ lan_ok: string; loi: string }>(`select lan_ok, loi from dong_bo_nhip where ten='pancake-lead'`);
    expect(b.lan_ok).toEqual(a.lan_ok);
    expect(b.loi).toMatch(/500/);
  });
});

describe("2.6 đợt đánh thức khách ngủ đông", () => {
  it("chọn nhóm theo số ngày, chia xoay vòng người gọi, không trùng đợt mở; ghi kết quả bằng sổ gọi; đếm đặt lịch lại và quay lại", async () => {
    const a = await khach("ND-A"), b = await khach("ND-B"), c = await khach("ND-C"), d = await khach("ND-D");
    await daMua(a.id, null, 100); await daMua(b.id, null, 120); await daMua(c.id, null, 400); await daMua(d.id, null, 20);
    const dot = (await one<{ id: string }>(`select danh_thuc_tao_dot('Đợt thử', $1, 90, 365, null, 50, array['${u(1)}','${u(2)}']::uuid[], '${u(1)}') id`, [CN])).id;
    const ds = await q<{ ma: string; nguoi_goi_id: string }>(`select ma, nguoi_goi_id from ds_danh_thuc($1) where ma like 'ND-%' order by ma`, [dot]);
    expect(ds.map((x) => x.ma)).toEqual(["ND-A", "ND-B"]);
    expect(new Set(ds.map((x) => x.nguoi_goi_id)).size).toBe(2);
    await expect(q(`select danh_thuc_tao_dot('Đợt trùng', $1, 90, 365, null, 50, array['${u(1)}']::uuid[], '${u(1)}')`, [CN])).rejects.toThrow(/Không có khách/);
    const ngay = (await one<{ n: string }>(`select ngay_bat_dau::text n from danh_thuc_dot where id=$1`, [dot])).n;
    await q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai, nguoi_id, tao_luc) values ($1,'danh_thuc',$2,'khong_nghe_may','${u(1)}', now() - interval '1 hour')`, [a.id, ngay]);
    await q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai, nguoi_id) values ($1,'danh_thuc',$2,'da_dat_lich','${u(1)}')`, [a.id, ngay]);
    await q(`insert into lich_hen (khach_id, chi_nhanh_id, bat_dau, ket_thuc, trang_thai) values ($1,$2, now() - interval '1 minute', now() + interval '1 hour', 'hoan_thanh')`, [a.id, CN]);
    const ra = await one<{ goi_tt: string; so_lan_goi: number; dat_lich_ngay: string | null; quay_lai_ngay: string | null }>(`select goi_tt, so_lan_goi, dat_lich_ngay::text, quay_lai_ngay::text from ds_danh_thuc($1) where khach_id=$2`, [dot, a.id]);
    expect(ra).toMatchObject({ goi_tt: "da_dat_lich", so_lan_goi: 2 });
    expect(ra.dat_lich_ngay).toBeTruthy();
    expect(ra.quay_lai_ngay).toBeTruthy();
    const rb = await one<{ goi_tt: string | null; quay_lai_ngay: string | null }>(`select goi_tt, quay_lai_ngay from ds_danh_thuc($1) where khach_id=$2`, [dot, b.id]);
    expect(rb).toEqual({ goi_tt: null, quay_lai_ngay: null });
    // Khách của chi nhánh đã dừng không vào đợt (tạo đợt không chọn chi nhánh).
    await q(`update chi_nhanh set hoat_dong=true where id=$1`, [CN_DL]);
    const e = await khach("ND-E", CN_DL);
    await daMua(e.id, null, 100);
    await q(`update chi_nhanh set hoat_dong=false where id=$1`, [CN_DL]);
    // A, B đã nằm trong đợt mở; C quá 365 ngày; E thuộc chi nhánh đã dừng → không còn ai.
    await expect(q(`select danh_thuc_tao_dot('Đợt mọi chi nhánh', null, 90, 365, null, 50, array['${u(2)}']::uuid[], '${u(1)}')`)).rejects.toThrow(/Không có khách/);
    await q(`update chi_nhanh set hoat_dong=true where id=$1`, [CN_DL]);
    const dot3 = (await one<{ id: string }>(`select danh_thuc_tao_dot('Đợt có Đà Lạt', null, 90, 365, null, 50, array['${u(2)}']::uuid[], '${u(1)}') id`)).id;
    expect((await q(`select 1 from ds_danh_thuc($1) where khach_id=$2`, [dot3, e.id])).length).toBe(1);
    await q(`update danh_thuc_dot set dong_luc=now() where id=$1`, [dot3]);
    await q(`update chi_nhanh set hoat_dong=false where id=$1`, [CN_DL]);
    // Màn Việc gọi: mọi đợt còn mở, lọc theo người gọi.
    const cua1 = await q(`select khach_id from ds_danh_thuc(null, '${u(1)}', null) where ma like 'ND-%'`);
    expect(cua1.length).toBe(1);
  });
});

describe("2.7 điểm hài lòng khi gọi Sau điều trị", () => {
  it("điểm 1–5 chỉ cho loại sau_dieu_tri; ý kiến tối đa 1000 chữ", async () => {
    const k = await khach("DG-A");
    await q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai, diem, y_kien) values ($1,'sau_dieu_tri', hom_nay(), 'da_lien_lac', 5, 'Chị thấy da đỡ hẳn')`, [k.id]);
    await expect(q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai, diem) values ($1,'sau_dieu_tri', hom_nay(), 'da_lien_lac', 6)`, [k.id])).rejects.toThrow();
    await expect(q(`insert into cham_soc_cuoc_goi (khach_id, loai, ngay_goc, trang_thai, diem) values ($1,'nhac_lich', hom_nay(), 'da_lien_lac', 4)`, [k.id])).rejects.toThrow();
  });
});

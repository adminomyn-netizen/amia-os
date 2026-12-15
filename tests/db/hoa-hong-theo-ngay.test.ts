import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";
import { gopTheoNgay, type DongThuNgay } from "@/lib/hoa-hong-ngay";

// 0393: hoa hồng bán theo ngày thu. Phải cộng lại đúng bằng số cả tháng mà bảng tính đang dùng (bc_cs_hh_dong_hh).
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = u(1), NV2 = u(2);
let db: PGlite, CN: string, KH: string, GOI: string, SP: string;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const mot = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await q<T>(sql, p))[0];

const thu = (hd: string, n: number, ngay: string, loai = "thu") =>
  q(`insert into thanh_toan (hoa_don_id, loai, phuong_thuc, so_tien, nguoi_id, ngay) values ($1,$2,'tien_mat',$3,$4,$5)`, [hd, loai, n, NV, ngay]);
type Dong = { loai: "goi_the" | "san_pham"; ref: string; gia: number; no?: number; nv?: [string, number][] };
async function don(ngay: string, dong: Dong[], tra: number) {
  const h = (await mot<{ id: string }>(`insert into hoa_don (ma, chi_nhanh_id, khach_id, nguoi_lap_id, ngay_hd) values ('HD'||lpad(so_tiep_theo('hd')::text,6,'0'),$1,$2,$3,$4) returning id`, [CN, KH, NV, ngay])).id;
  const ids: string[] = [];
  for (const d of dong) {
    const cot = d.loai === "goi_the" ? "goi_id" : "san_pham_id";
    const dg = (await mot<{ id: string }>(`insert into hoa_don_dong (hoa_don_id, loai, ${cot}, ten, so_luong, don_gia, no_dong) values ($1,$2,$3,'Món',1,$4,$5) returning id`, [h, d.loai, d.ref, d.gia, d.no ?? null])).id;
    for (const [nv, tl] of d.nv ?? [[NV, 100]]) await q(`insert into dong_nhan_vien (dong_id, nhan_vien_id, vai, ti_le) values ($1,$2,'ban',$3)`, [dg, nv, tl]);
    ids.push(dg);
  }
  if (tra) await thu(h, tra, ngay);
  await q(`select chot_hoa_don($1,$2)`, [h, NV]);
  return { h, ids };
}
const theoNgay = async (tu: string, den: string, nv = NV) => (await mot<{ j: DongThuNgay[] }>(`select bc_hh_ban_ngay($1,$2,$3) as j`, [tu, den, nv])).j;
const caKy = async (tu: string, den: string) => q<{ dong_id: string; tt: string }>(`select dong_id, tt from bc_cs_hh_dong_hh($1,$2)`, [tu, den]);
const cong = (ds: { dong_id: string; tt: number | string }[]) => {
  const m = new Map<string, number>();
  for (const x of ds) m.set(x.dong_id, (m.get(x.dong_id) ?? 0) + Number(x.tt));
  return Object.fromEntries([...m].map(([k, v]) => [k, Math.round(v)]).filter(([, v]) => v !== 0));
};

let A: { h: string; ids: string[] }, B: { h: string; ids: string[] };

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await mot<{ id: string }>(`select id from chi_nhanh where ma='VINH'`)).id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id) values ($1,'Một','thu_ngan',$3), ($2,'Hai','thu_ngan',$3)`, [NV, NV2, CN]);
  KH = (await mot<{ id: string }>(`insert into khach_hang (ma, ho_ten, dien_thoai, chi_nhanh_id, nguon, nguoi_phu_trach_id) values ('K1','Khách Một','0900000201',$1,'mkt',$2) returning id`, [CN, NV])).id;
  GOI = (await mot<{ id: string }>(`insert into goi_the (ma, ten, loai, gia, so_buoi) values ('LT10','Liệu trình 10 buổi','lan',10000000,10) returning id`)).id;
  SP = (await mot<{ id: string }>(`insert into san_pham (ma, ten, nhom_cap, don_vi, gia_nhap_don_vi, tieu_hao, gia_ban, ban_le) values ('KEM','Kem','C','cái',100,false,2000000,true) returning id`)).id;
  // A: hoá đơn tháng 11, trả trước một phần, trả nợ tiếp trong tháng 12 hai lần, hoàn lại một ít
  A = await don("2026-11-25", [{ loai: "goi_the", ref: GOI, gia: 10_000_000 }, { loai: "san_pham", ref: SP, gia: 2_000_000 }], 5_000_000);
  await thu(A.h, 3_000_000, "2026-12-03");
  await thu(A.h, 1_000_000, "2026-12-10");
  await thu(A.h, 500_000, "2026-12-12", "hoan");
  // B: tháng 12, chia hai người 70/30, có ghi nợ từng dòng
  B = await don("2026-12-03", [{ loai: "goi_the", ref: GOI, gia: 10_000_000, no: 4_000_000, nv: [[NV, 70], [NV2, 30]] }, { loai: "san_pham", ref: SP, gia: 2_000_000, no: 0, nv: [[NV2, 100]] }], 8_000_000);
  await thu(B.h, 2_000_000, "2026-12-10");
});

describe("bc_hh_ban_ngay", () => {
  it("cộng các ngày đúng bằng số cả kỳ của bảng tính, cả khi đơn cũ trả nợ tháng này", async () => {
    for (const [tu, den] of [["2026-11-01", "2026-11-30"], ["2026-12-01", "2026-12-31"]]) {
      const cua = new Set((await q<{ dong_id: string }>(`select dong_id from dong_nhan_vien where nhan_vien_id=$1`, [NV])).map((x) => x.dong_id));
      expect(cong(await theoNgay(tu, den))).toEqual(cong((await caKy(tu, den)).filter((x) => cua.has(x.dong_id))));
    }
  });

  it("tiền trả nợ hiện vào ngày thu, không phải ngày hoá đơn", async () => {
    const r = (await theoNgay("2026-12-01", "2026-12-31")).filter((x) => x.dong_id === A.ids[0]);
    expect(r.map((x) => [x.ngay, Math.round(Number(x.tt))])).toEqual([["2026-12-12", -500_000], ["2026-12-10", 1_000_000], ["2026-12-03", 3_000_000]]);
    expect(r[0]).toMatchObject({ khach: "Khách Một", ten: "Món" });
  });

  it("chỉ trả dòng có người đó tham gia", async () => {
    const dong = new Set((await theoNgay("2026-12-01", "2026-12-31", NV2)).map((x) => x.dong_id));
    expect(dong).toEqual(new Set(B.ids));
  });
});

describe("gopTheoNgay", () => {
  const tyLe = { d1: { tl: 0.05, nhan: "Gói", ngayHd: "2026-11-20", nguoi: [{ nv: NV, tl: 70 }, { nv: NV2, tl: 30 }] }, cu: { tl: 0.05, nhan: "Gói", ngayHd: "2026-11-10", nguoi: [{ nv: NV, tl: 100 }] } };
  const t = (dong_id: string, ngay: string, tt: number): DongThuNgay => ({ ngay, dong_id, ma_hd: "HD1", khach: null, ten: "Gói", tt });
  const ca = { dongId: "c1", ngay: "2026-12-10", maHd: "HD2", khach: "A", ten: "Peel", soDv: 1, nv: NV, doiTuong: "tri_lieu" as const, tien: 100_000 };

  it("chia theo tỉ lệ người, nhân hệ số trần, cộng dồn từ ngày cũ đến ngày mới", () => {
    const r = gopTheoNgay({ nv: NV, duocHhBan: true, tuTra: "2026-11-17", tyLe, thu: [t("d1", "2026-12-03", 10_000_000), t("cu", "2026-12-03", 1_000_000)],
      ca: [ca, { ...ca, dongId: "c2", chuaGia: true }, { ...ca, dongId: "c3", nv: NV2 }], heSo: { bac_si: 1, tri_lieu: 0.5 } });
    expect(r.ngay.map((x) => [x.ngay, x.hhBan, x.phi, x.tong, x.luyKe])).toEqual([["2026-12-10", 0, 50_000, 50_000, 400_000], ["2026-12-03", 350_000, 0, 350_000, 350_000]]);
    expect(r.ngay[0].ca.map((c) => [c.dongId, c.chuaGia])).toEqual([["c1", false], ["c2", true]]);
    expect([r.hhBan, r.phi, r.tong]).toEqual([350_000, 50_000, 400_000]);
  });

  it("tháng không có mốc phần mềm: hoá đơn tháng trước khách trả trong tháng này vẫn tính", () => {
    const r = gopTheoNgay({ nv: NV, duocHhBan: true, tuTra: null, tyLe, thu: [t("cu", "2026-12-03", 1_000_000)], ca: [], heSo: { bac_si: 1, tri_lieu: 1 } });
    expect(r.hhBan).toBe(50_000);
  });

  it("không thuộc nhóm hưởng hoa hồng bán thì chỉ còn phí", () => {
    const r = gopTheoNgay({ nv: NV, duocHhBan: false, tuTra: "2026-11-17", tyLe, thu: [t("d1", "2026-12-03", 10_000_000)], ca: [ca], heSo: { bac_si: 1, tri_lieu: 1 } });
    expect([r.hhBan, r.phi]).toEqual([0, 100_000]);
  });
});

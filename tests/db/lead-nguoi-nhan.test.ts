import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { taoDbVoiMigration } from "./khung";

// 0430: người nhận lead theo chi nhánh (xoay vòng, đang trực), rơi về phụ trách cũ, lead trùng không giao, mã chuông "leadsla".
const u = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const NV = { a: u(11), b: u(12), c: u(13), nghi: u(14), pt: u(15) };

let db: PGlite;
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const one = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await q<T>(sql, p))[0];
let CN: string, NGUON: string, so = 0;
const taoLead = async (them: Record<string, unknown> = {}) => {
  const cot = ["ma", "ho_ten", "sdt", "nguon_id", "chi_nhanh_id", ...Object.keys(them)];
  const gt = [`LNN${++so}`, "Chị Hoa", `09120000${String(so).padStart(2, "0")}`, NGUON, CN, ...Object.values(them)];
  return (await one<{ id: string; owner_id: string | null; trang_thai_phan_bo: string }>(`insert into lead (${cot.join(",")}) values (${cot.map((_, i) => `$${i + 1}`).join(",")}) returning id, owner_id, trang_thai_phan_bo`, gt));
};

beforeAll(async () => {
  db = await taoDbVoiMigration();
  CN = (await one<{ id: string }>(`select id from chi_nhanh where ma='VINH'`)).id;
  NGUON = (await one<{ id: string }>(`select id from nguon_lead where ma='fanpage'`)).id;
  await q(`insert into nhan_vien (id, ho_ten, vai_tro, chi_nhanh_id, hoat_dong) values ($1,'Telesale A','tu_van',$6,true),($2,'Telesale B','tu_van',$6,true),($3,'Telesale C','tu_van',$6,true),($4,'Đã nghỉ','tu_van',$6,false),($5,'Phụ trách cũ','tu_van',$6,true)`,
    [NV.a, NV.b, NV.c, NV.nghi, NV.pt, CN]);
});

describe("Người nhận lead theo chi nhánh (0430)", () => {
  it("chưa cấu hình ai → rơi về phụ trách lead cũ; phụ trách cũ trống → chưa nhận", async () => {
    await q(`update chi_nhanh set phu_trach_lead_id=$1 where id=$2`, [NV.pt, CN]);
    const l = await taoLead();
    expect(l.owner_id).toBe(NV.pt);
    expect(l.trang_thai_phan_bo).toBe("da_phan_bo");
    await q(`update chi_nhanh set phu_trach_lead_id=null where id=$1`, [CN]);
    expect((await taoLead()).owner_id).toBeNull();
  });

  it("xoay vòng giữa người nhận đang trực, bỏ qua người nghỉ trực và nhân viên đã nghỉ", async () => {
    await q(`update chi_nhanh set phu_trach_lead_id=$1 where id=$2`, [NV.pt, CN]);
    await q(`insert into lead_nguoi_nhan (chi_nhanh_id, nhan_vien_id, tao_luc) values ($1,$2,now()-interval '3 min'),($1,$3,now()-interval '2 min'),($1,$4,now()-interval '1 min'),($1,$5,now())`, [CN, NV.a, NV.b, NV.c, NV.nghi]);
    await q(`update lead_nguoi_nhan set dang_truc=false where nhan_vien_id=$1`, [NV.c]);
    const ds = [];
    for (let i = 0; i < 4; i++) ds.push((await taoLead()).owner_id);
    expect(ds).toEqual([NV.a, NV.b, NV.a, NV.b]);
    // Bật trực lại C: C chưa được giao lần nào → tới lượt C trước.
    await q(`update lead_nguoi_nhan set dang_truc=true where nhan_vien_id=$1`, [NV.c]);
    expect((await taoLead()).owner_id).toBe(NV.c);
    expect((await one<{ so_lan_giao: number }>(`select so_lan_giao from lead_nguoi_nhan where nhan_vien_id=$1`, [NV.a])).so_lan_giao).toBe(2);
  });

  it("nhiều lead trong CÙNG một câu lệnh vẫn xoay vòng (không dồn một người)", async () => {
    const r = await q<{ owner_id: string }>(`insert into lead (ma, ho_ten, sdt, nguon_id, chi_nhanh_id)
      select 'LNB' || g, 'Chị Mai', '09130000' || lpad(g::text, 2, '0'), $1, $2 from generate_series(1, 3) g returning owner_id`, [NGUON, CN]);
    expect(new Set(r.map((x) => x.owner_id)).size).toBe(3);
  });

  it("lead đã chọn người phụ trách giữ nguyên, không tính lượt", async () => {
    const truoc = await q(`select nhan_vien_id, so_lan_giao from lead_nguoi_nhan order by nhan_vien_id`);
    expect((await taoLead({ owner_id: NV.pt })).owner_id).toBe(NV.pt);
    expect(await q(`select nhan_vien_id, so_lan_giao from lead_nguoi_nhan order by nhan_vien_id`)).toEqual(truoc);
  });

  it("lead trùng / không hợp lệ không giao cho ai (kể cả phụ trách cũ)", async () => {
    const truoc = await q(`select nhan_vien_id, so_lan_giao from lead_nguoi_nhan order by nhan_vien_id`);
    const ld = (await one<{ id: string }>(`select id from lead_ly_do_thua where ma='trung_lead'`)).id;
    const t = await taoLead({ trang_thai_phan_bo: "lead_trung", ly_do_thua_id: ld });
    expect(t.owner_id).toBeNull();
    const k = await taoLead({ trang_thai_phan_bo: "khong_hop_le", ly_do: "Số ảo" });
    expect(k.owner_id).toBeNull();
    expect(await q(`select nhan_vien_id, so_lan_giao from lead_nguoi_nhan order by nhan_vien_id`)).toEqual(truoc);
  });

  it("mọi người nhận đều nghỉ trực → rơi về phụ trách lead cũ", async () => {
    await q(`update lead_nguoi_nhan set dang_truc=false where chi_nhanh_id=$1`, [CN]);
    expect((await taoLead()).owner_id).toBe(NV.pt);
    await q(`update lead_nguoi_nhan set dang_truc=true where chi_nhanh_id=$1`, [CN]);
  });

  it("người theo dõi: một người một lần mỗi chi nhánh; chuông nhận mã leadsla", async () => {
    await q(`insert into lead_nguoi_theo_doi (chi_nhanh_id, nhan_vien_id) values ($1,$2) on conflict do nothing`, [CN, NV.pt]);
    await q(`insert into lead_nguoi_theo_doi (chi_nhanh_id, nhan_vien_id) values ($1,$2) on conflict do nothing`, [CN, NV.pt]);
    expect((await one<{ n: number }>(`select count(*)::int n from lead_nguoi_theo_doi where chi_nhanh_id=$1`, [CN])).n).toBe(1);
    for (const ma of ["leadsla", "qdmuon", "coc", "bluu"]) await q(`insert into thong_bao_trang_thai (nhan_vien_id, ma, dau_van, trang_thai) values ($1,$2,'x','da_doc')`, [NV.pt, ma]);
  });

  it("chạy lại migration 0430 không lỗi, giữ cấu hình", async () => {
    const sql = readFileSync(join(process.cwd(), "supabase", "migrations", "0430_lead_nguoi_nhan.sql"), "utf8");
    await db.exec(sql);
    expect((await one<{ n: number }>(`select count(*)::int n from lead_nguoi_nhan where chi_nhanh_id=$1`, [CN])).n).toBe(4);
    expect([NV.a, NV.b, NV.c]).toContain((await taoLead()).owner_id);
  });
});

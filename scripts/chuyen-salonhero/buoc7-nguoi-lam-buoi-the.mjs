// BƯỚC 7 — Người làm / tư vấn GỐC của từng buổi dùng thẻ SalonHero → bảng tra hoa_don_dong_nguoi_lam_sh (migration 0479). 01/01/2027.
// Dòng dùng thẻ (hoa_don_dong.the_khach_sh_id) đã chuyển đủ ở bước 2; chỉ tên người làm là thiếu khi nhân viên SalonHero không còn trong nhan_vien.
// Chỉ THÊM vào bảng tra (khoá dong_sh_id, on conflict do nothing → chạy lại thêm 0). Không đụng hoa_don_dong / dong_nhan_vien / the_so_cai /
// buoi_thuc_hien / thanh_toan / kho: không trừ kho, không chuông, không hoa hồng, không đổi số báo cáo.
// Dùng: PW=… node scripts/chuyen-salonhero/buoc7-nguoi-lam-buoi-the.mjs <thư-mục-sao-luu> kho|that
//   <thư-mục-sao-luu> chứa salonhero-20261028-1753/ (bản xuất lần 2) và các dong-bo-*/ (đồng bộ đêm tới 16/11/2026); tệp sau đè tệp trước.
//   kho  = giao dịch rồi rollback (bảng chưa có thì dựng tạm theo 0479 trong giao dịch), nạp 2 lượt để thấy lượt 2 thêm 0.
//   that = commit; bảng phải có sẵn (đã chạy 0479 thật).
import { ketNoi, docNdjson, theoLo, taoDot, sach } from "./lib.mjs";
import { readdirSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [goc, cheDo] = process.argv.slice(2);
if (!goc || !["kho", "that"].includes(cheDo)) throw new Error("Dùng: buoc7-nguoi-lam-buoi-the.mjs <thư-mục-sao-luu> kho|that");
const DOT = "SH-0101-NL";
const X = `${goc}/salonhero-20261028-1753`;
const teps = [`${X}/hoa_don.ndjson`, `${X}/hoa_don_bosung.ndjson`, `${X}/hoa_don_2026_10.ndjson`];
for (const d of readdirSync(goc).filter((d) => d.startsWith("dong-bo-2")).sort()) if (existsSync(`${goc}/${d}/hoa_don.ndjson`)) teps.push(`${goc}/${d}/hoa_don.ndjson`);

// ── Nguồn: đơn không nháp, dòng chưa xoá có member_card_id, có ít nhất 1 tên người làm / tư vấn ──
const don = new Map();
for (const t of teps) for await (const r of docNdjson(t)) { const d = r.d ?? r; if (d?.id) don.set(Number(d.id), d); }
const ten = (it, tien) => { const ds = []; for (let k = 1; k <= 5; k++) { const n = sach(it[`${tien}${k}`]); if (n && !ds.includes(n)) ds.push(n); } return ds.length ? ds.join(", ") : null; };
const dong = []; let dongThe = 0;
for (const d of don.values()) {
  if (d.status === "DRAFT") continue;
  for (const it of d.orderItems ?? []) {
    if (it.is_delete || !it.member_card_id) continue;
    dongThe++;
    const nguoiLam = ten(it, "operator_name_"), tuVan = ten(it, "presale_operator_name_");
    if (!nguoiLam && !tuVan) continue;
    const ids = [...new Set([1, 2, 3, 4, 5].map((k) => Number(it[`operator_id_${k}`])).filter(Boolean))];
    dong.push({ sh: Number(it.id), the_sh: Number(it.member_card_id), nguoi_lam: nguoiLam, ids, tu_van: tuVan });
  }
}
console.log(`Nguồn: ${teps.length} tệp, ${don.size} đơn, ${dongThe} dòng dùng thẻ, ${dong.length} dòng có tên người làm/tư vấn`);

const db = await ketNoi(); const q = async (s, p) => (await db.query(s, p)).rows;
try {
  await db.query("begin");
  const coBang = (await q(`select to_regclass('public.hoa_don_dong_nguoi_lam_sh') is not null co`))[0].co;
  if (!coBang) {
    if (cheDo === "that") throw new Error("Chưa có bảng hoa_don_dong_nguoi_lam_sh — chạy migration 0479 thật trước");
    const mig = fileURLToPath(new URL("../../supabase/migrations/0479_lich_su_buoi_the_salonhero.sql", import.meta.url));
    await db.query(readFileSync(mig, "utf8")); console.log("(khô) đã dựng tạm 0479 trong giao dịch");
  }
  await db.query("set local lock_timeout = '30s'"); // 0479 đặt 4s cho DDL; phần nạp chỉ thêm dòng vào bảng tra
  await taoDot(db, DOT, "Người làm / tư vấn gốc của buổi dùng thẻ SalonHero (bảng tra, 01/01/2027)");
  const nap = async () => {
    let n = 0;
    await theoLo(dong, 2000, async (lo) => {
      const r = await q(`insert into public.hoa_don_dong_nguoi_lam_sh (dong_sh_id, dong_id, the_sh_id, nguoi_lam, nguoi_lam_sh_ids, tu_van, nhap_dot)
          select x.sh, d.id, x.the_sh, x.nguoi_lam, coalesce(array(select jsonb_array_elements_text(x.ids)::bigint), '{}'), x.tu_van, $2
          from jsonb_to_recordset($1::jsonb) as x(sh bigint, the_sh bigint, nguoi_lam text, ids jsonb, tu_van text)
          join public.hoa_don_dong d on d.sh_id = x.sh and d.the_khach_sh_id = x.the_sh
          on conflict (dong_sh_id) do nothing returning 1`, [JSON.stringify(lo), DOT]);
      n += r.length;
    });
    return n;
  };
  const lan1 = await nap();
  const lan2 = await nap();
  const kq = (await q(`select count(*)::int tong, count(distinct the_sh_id)::int so_the, count(*) filter (where nguoi_lam is not null)::int co_nguoi_lam,
      count(*) filter (where not exists (select 1 from public.dong_nhan_vien n where n.dong_id = l.dong_id and n.vai = 'phuc_vu') and nguoi_lam is not null)::int bu_nguoi_lam
      from public.hoa_don_dong_nguoi_lam_sh l`))[0];
  console.log(JSON.stringify({ che_do: cheDo, dot: DOT, nguon_co_ten: dong.length, them_lan_1: lan1, them_lan_2: lan2, khong_khop_dong: dong.length - lan1, ...kq }));
  if (lan2 !== 0) throw new Error("Lượt 2 vẫn thêm dòng — khoá không giữ, huỷ");
  if (cheDo === "that") { await db.query("commit"); console.log("ĐÃ GHI THẬT (commit)."); }
  else { await db.query("rollback"); console.log("CHẠY KHÔ XONG (đã rollback, chưa ghi)."); }
} catch (e) { await db.query("rollback").catch(() => {}); console.error("LỖI → đã huỷ:", e.message); process.exitCode = 1; }
await db.end();

// Đối chiếu SỐ BUỔI CÒN của từng thẻ buổi: AMIA OS vs SalonHero (01/01/2027). CHỈ ĐỌC (giao dịch read only), không ghi DB.
// SalonHero: gộp mọi bản chụp thẻ (the_het + the của bản xuất lần 2, rồi the / the_chi_tiet của từng đêm dong-bo-*), bản có updatedAt mới nhất thắng.
//   còn SH = use_limit − min(use_limit, use_count) — đúng công thức bước 1 (buoc1-khach-the.mjs).
// AMIA: tổng the_so_cai.so_buoi TẠI MỐC CHỐT (dòng của các đợt chuyển + dòng ghi trước --moc, mặc định 2026-11-17 00:00 giờ VN = sau lượt đồng bộ cuối 16/11).
//   Sau mốc là việc thật trên AMIA (dùng buổi, hoàn buổi, điều chỉnh tay) nên không tính là lệch; cột con_amia_hien_tai + bien_dong_sau_moc để tra.
// Thêm: buoi_lich_su = tổng số lượng dòng dùng thẻ trên hoá đơn SH không huỷ (hoa_don_dong.the_khach_sh_id) — so với SH đã dùng − dùng ban đầu.
// Dùng: PW=… node scripts/chuyen-salonhero/doi-chieu-buoi-the.mjs <thư-mục-sao-luu> <tệp-ra.csv> [--moc 2026-11-17T00:00:00+07:00]
// Tệp ra KHÔNG có tên / SĐT khách: mã thẻ, tên thẻ, số buổi.
import { ketNoi, docNdjson } from "./lib.mjs";
import { readdirSync, existsSync, writeFileSync } from "node:fs";

const [goc, ra] = process.argv.slice(2);
if (!goc || !ra) throw new Error("Dùng: doi-chieu-buoi-the.mjs <thư-mục-sao-luu> <tệp-ra.csv> [--moc iso]");
const iMoc = process.argv.indexOf("--moc"), MOC = iMoc > 0 ? process.argv[iMoc + 1] : "2026-11-17T00:00:00+07:00";
const X = `${goc}/salonhero-20261028-1753`;
const teps = [`${X}/the_het.ndjson`, `${X}/the.ndjson`];
for (const d of readdirSync(goc).filter((d) => d.startsWith("dong-bo-2")).sort()) for (const f of ["the.ndjson", "the_chi_tiet.ndjson"]) if (existsSync(`${goc}/${d}/${f}`)) teps.push(`${goc}/${d}/${f}`);
const sh = new Map();
for (const t of teps) for await (const c of docNdjson(t)) {
  if (!c?.id) continue;
  const cu = sh.get(Number(c.id)), luc = String(c.updatedAt ?? c.updated_at ?? "");
  if (!cu || luc >= String(cu.updatedAt ?? cu.updated_at ?? "")) sh.set(Number(c.id), c);
}
const conSh = (c) => { const lim = Math.max(1, Math.round(Number(c.use_limit) || 1)); return lim - Math.min(lim, Math.max(0, Math.round(Number(c.use_count) || 0))); };

const db = await ketNoi();
await db.query("begin read only");
const am = (await db.query(`with ls as (select d.the_khach_sh_id sh, sum(d.so_luong)::int n from public.hoa_don_dong d join public.hoa_don h on h.id = d.hoa_don_id
      where d.the_khach_sh_id is not null and h.trang_thai <> 'huy' group by 1),
    sc as (select s.the_id, coalesce(sum(s.so_buoi) filter (where s.nhap_dot is not null or s.tao_luc < $1::timestamptz), 0)::int con_moc, sum(s.so_buoi)::int con_nay
      from public.the_so_cai s group by 1)
  select t.sh_id, t.ma, coalesce(g.ten, '') ten, t.loai, t.so_buoi_tong, t.trang_thai, coalesce(sc.con_moc, 0) con_moc, coalesce(sc.con_nay, 0) con_nay, coalesce(ls.n, 0) buoi_ls
  from public.the_khach t left join public.goi_the g on g.id = t.goi_id left join sc on sc.the_id = t.id left join ls on ls.sh = t.sh_id
  where t.sh_id is not null`, [MOC])).rows;
await db.query("rollback"); await db.end();

const csv = (v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const dongRa = [["ma_the", "ten_the", "con_amia_moc_chot", "con_sh", "lech", "con_amia_hien_tai", "bien_dong_sau_moc", "sh_da_dung", "sh_dung_ban_dau", "buoi_lich_su", "ghi_chu"]];
const tk = { the_buoi_so_sanh: 0, khop: 0, lech: 0, khong_gioi_han: 0, khong_gioi_han_khop: 0, khong_gioi_han_lech: 0, chi_amia: 0, the_tien_bo_qua: 0, lich_su_khop_da_dung: 0, lich_su_lech_da_dung: 0 };
const daXet = new Set();
for (const a of am) {
  const c = sh.get(Number(a.sh_id)); daXet.add(Number(a.sh_id));
  if (a.loai !== "lan") { tk.the_tien_bo_qua++; continue; }
  if (!c) { tk.chi_amia++; dongRa.push([a.ma, a.ten, a.con_moc, "", "", a.con_nay, a.con_nay - a.con_moc, "", "", a.buoi_ls, "Không có trong bản chụp SalonHero"]); continue; }
  const khongGh = Number(c.use_limit) >= 999999 || Number(a.so_buoi_tong) >= 999999; // thẻ không giới hạn: vẫn so (AMIA ghi 999999 − đã dùng), đếm riêng
  tk.the_buoi_so_sanh++; if (khongGh) tk.khong_gioi_han++;
  const s = conSh(c), daDung = Math.round(Number(c.use_count) || 0), banDau = Math.round(Number(c.initial_use_count) || 0);
  const lsKhop = a.buoi_ls === daDung - banDau; lsKhop ? tk.lich_su_khop_da_dung++ : tk.lich_su_lech_da_dung++;
  if (a.con_moc === s) {
    tk.khop++; if (khongGh) tk.khong_gioi_han_khop++;
    if (!lsKhop) dongRa.push([a.ma, a.ten || c.card_name, a.con_moc, s, 0, a.con_nay, a.con_nay - a.con_moc, daDung, banDau, a.buoi_ls, "Số buổi còn khớp; số buổi có lịch sử ≠ SH đã dùng − dùng ban đầu"]);
    continue;
  }
  tk.lech++; if (khongGh) tk.khong_gioi_han_lech++;
  dongRa.push([a.ma, a.ten || c.card_name, a.con_moc, s, a.con_moc - s, a.con_nay, a.con_nay - a.con_moc, daDung, banDau, a.buoi_ls,
    [c.is_deleted ? "SH đã xoá" : "", c.is_revoked ? "SH thu hồi" : "", c.is_locked ? "SH khoá" : "", a.trang_thai !== "hoat_dong" ? `AMIA ${a.trang_thai}` : "", khongGh ? "không giới hạn" : ""].filter(Boolean).join("; ")]);
}
let chiSh = 0;
for (const [id, c] of sh) if (!daXet.has(id) && c.card_type === "USING" && !c.is_deleted) {
  chiSh++;
  const gh = Number(c.use_limit) >= 999999;
  dongRa.push([c.code, c.card_name, "", gh ? "không giới hạn" : conSh(c), "", "", "", Math.round(Number(c.use_count) || 0), Math.round(Number(c.initial_use_count) || 0), "", "Chỉ có trên SalonHero, AMIA không có thẻ"]);
}
writeFileSync(ra, "\ufeff" + dongRa.map((r) => r.map(csv).join(",")).join("\n") + "\n");
console.log(JSON.stringify({ moc: MOC, the_sh_trong_ban_chup: sh.size, the_sh_tren_amia: am.length, ...tk, the_buoi_sh_chua_xoa_khong_co_tren_amia: chiSh, the_amia_co_bien_dong_sau_moc: am.filter((a) => a.con_nay !== a.con_moc).length, tep: ra, so_dong_ra: dongRa.length - 1 }));

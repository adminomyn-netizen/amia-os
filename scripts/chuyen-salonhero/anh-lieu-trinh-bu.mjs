// BÙ ẢNH LIỆU TRÌNH (album khách) SalonHero chưa có trong bản 25/10 (sao-luu/salonhero/anh.json) — 15/11/2026, ngày SalonHero hết hạn.
// Nguồn: tệp quét album (ndjson [khách_sh, ảnh_id, url, createdAt, is_deleted, người chụp, ghi chú]) kéo bằng CustomerService.getImagesCustomer (chỉ đọc).
// Ghi: bản GỐC → du-phong-salonhero-15-11/anh-lieu-trinh/<khách>/<ảnh>.jpg; bản thu nhỏ 1200px (y như lay-anh-cu.mjs) → ~/amia-anh-tam/<khách>/<ngày>/sh-<ảnh>.jpg
// để nút "Lấy ảnh cũ về xem" vẫn ra ảnh khi SalonHero tắt; rồi nối các dòng mới vào anh.json (sao lưu bản cũ trước).
// Dùng: node scripts/chuyen-salonhero/anh-lieu-trinh-bu.mjs <alb-all.ndjson> [--that]
import sharp from "sharp";
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, appendFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const GOC = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const tep = process.argv[2], that = process.argv.includes("--that");
const ANH = join(GOC, "sao-luu/salonhero/anh.json"), RAW = join(GOC, "du-phong-salonhero-15-11/anh-lieu-trinh"), TAM = join(homedir(), "amia-anh-tam");
const cdn = (u) => "https://salonhero-wasabi.becdn.net/" + u.split("/PROD/")[1];
const vnNgay = (iso) => new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
const cu = JSON.parse(readFileSync(ANH, "utf8")); const co = new Set(cu.map((a) => a[1]));
const tat = readFileSync(tep, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const moi = []; const thay = new Set();
for (const a of tat) { if (a[4] || co.has(a[1]) || thay.has(a[1])) continue; thay.add(a[1]); moi.push(a); }
console.log({ quet: tat.length, da_co: tat.filter((a) => co.has(a[1])).length, da_xoa_tren_sh: tat.filter((a) => a[4]).length, moi: moi.length, that });
if (!that) process.exit(0);
let ok = 0, loi = []; let i = 0;
async function lam() {
  while (i < moi.length) {
    const a = moi[i++]; const [kh, id, url, luc] = a;
    const goc = join(RAW, String(kh), `${id}.jpg`), nho = join(TAM, String(kh), vnNgay(luc), `sh-${id}.jpg`);
    try {
      let buf = existsSync(goc) ? readFileSync(goc) : null;
      for (let lan = 0; !buf && lan < 3; lan++) { const r = await fetch(cdn(url), { signal: AbortSignal.timeout(60_000) }).catch(() => null); if (r?.ok) buf = Buffer.from(await r.arrayBuffer()); else await new Promise((x) => setTimeout(x, 1500)); }
      if (!buf) throw new Error("tải không được");
      mkdirSync(dirname(goc), { recursive: true }); writeFileSync(goc, buf);
      mkdirSync(dirname(nho), { recursive: true });
      writeFileSync(nho, await sharp(buf).rotate().resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 78, mozjpeg: true }).toBuffer());
      ok++;
    } catch (e) { loi.push([id, e.message]); }
  }
}
await Promise.all(Array.from({ length: 8 }, lam));
const tot = moi.filter((a) => !loi.some((l) => l[0] === a[1]));
copyFileSync(ANH, ANH.replace(".json", "-truoc-bu-15-11.json"));
writeFileSync(ANH, JSON.stringify([...cu, ...tot]));
console.log({ tai_ok: ok, loi: loi.length, mau_loi: loi.slice(0, 5), anh_json_moi: cu.length + tot.length });

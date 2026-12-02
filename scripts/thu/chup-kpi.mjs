// Chụp màn hình THẬT (Chrome không đầu, cỡ máy tính) các trang KPI bằng tài khoản Chủ tạm (xoá cuối). Dùng: node scripts/thu/chup-kpi.mjs <thư mục ra> [BASE] -- /duong/dan ...
import { createClient } from "@supabase/supabase-js";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const a = process.argv.slice(2), k = a.indexOf("--"); const RA = a[0]; mkdirSync(RA, { recursive: true });
const BASE = k > 1 ? a[1] : "https://lammec.mscvn.com"; const TRANG = k >= 0 ? a.slice(k + 1) : [];
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const i = l.indexOf("="); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")]; }));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, ref = new URL(URL_).host.split(".")[0];
const db = createClient(URL_, env[Object.keys(env).find((x) => /SERVICE/.test(x))]);
const anonKey = env[Object.keys(env).find((x) => /ANON|PUBLISHABLE/.test(x))];
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", PORT = 9338, THU_MUC = mkdtempSync(join(tmpdir(), "amia-chup-"));
const doi = (ms) => new Promise((r) => setTimeout(r, ms));
class CDP {
  constructor(ws) { this.ws = ws; this.id = 0; this.cho = new Map(); this.sk = []; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && this.cho.has(m.id)) { this.cho.get(m.id)(m); this.cho.delete(m.id); } else this.sk.push(m); }; }
  gui(method, params = {}) { const id = ++this.id; this.ws.send(JSON.stringify({ id, method, params })); return new Promise((r, j) => { this.cho.set(id, (m) => (m.error ? j(new Error(method + ": " + m.error.message)) : r(m.result))); }); }
}
let chrome, uid, nvId;
try {
  const pw = "Th-" + Math.random().toString(36).slice(2) + "A9!", email = `thu-kpi-${Date.now()}@amia-os.invalid`;
  uid = (await db.auth.admin.createUser({ email, password: pw, email_confirm: true })).data.user.id;
  nvId = (await db.from("nhan_vien").insert({ user_id: uid, ho_ten: "[THỬ] Chủ chụp KPI", vai_tro: "chu", email }).select("id").single()).data.id;
  const s = await createClient(URL_, anonKey).auth.signInWithPassword({ email, password: pw });
  const val = "base64-" + Buffer.from(JSON.stringify(s.data.session)).toString("base64url"); const parts = []; for (let i = 0; i < val.length; i += 3180) parts.push(val.slice(i, i + 3180));
  const cookies = parts.map((p, i) => ({ name: parts.length === 1 ? `sb-${ref}-auth-token` : `sb-${ref}-auth-token.${i}`, value: encodeURIComponent(p) }));
  chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${PORT}`, `--user-data-dir=${THU_MUC}`, "--no-first-run", "--disable-gpu", "about:blank"], { stdio: "ignore" });
  let tg; for (let i = 0; i < 40 && !tg; i++) { await doi(250); tg = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === "page")).catch(() => null); }
  const ws = new WebSocket(tg.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); const c = new CDP(ws);
  await c.gui("Page.enable"); await c.gui("Network.enable"); await c.gui("DOM.enable"); await c.gui("Runtime.enable");
  for (const kk of cookies) await c.gui("Network.setCookie", { name: kk.name, value: kk.value, url: BASE });
  await c.gui("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const u of TRANG) {
    await c.gui("Page.navigate", { url: BASE + u }); await doi(7000);
    const r = await c.gui("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    const f = join(RA, u.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") + ".png"); writeFileSync(f, Buffer.from(r.data, "base64")); console.log("ảnh:", f);
  }
} finally {
  try { chrome?.kill(); } catch {}
  if (nvId) { let r; for (let i = 0; i < 3; i++) { r = await db.from("nhan_vien").delete().eq("id", nvId); if (!r.error) break; await doi(2000); } if (r.error) { await db.from("nhan_vien").update({ hoat_dong: false }).eq("id", nvId); console.error("CẢNH BÁO: chưa xoá nhân viên tạm", nvId); } }
  if (uid) await db.auth.admin.deleteUser(uid);
}
process.exit(0);

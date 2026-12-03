// Áp MỘT tệp migration lên DB AMIA trong một giao dịch (lỗi là huỷ hết). Dùng: PW=… node scripts/thu/ap-migration.mjs supabase/migrations/<tệp>.sql
import { readFileSync } from "node:fs";
import { ketNoi } from "../chuyen-salonhero/lib.mjs";
const tep = process.argv[2];
if (!tep || !/^supabase\/migrations\/\d{4}_[\w-]+\.sql$/.test(tep)) throw new Error("Đưa đường dẫn supabase/migrations/NNNN_ten.sql");
const sql = readFileSync(tep, "utf8");
const db = await ketNoi();
try { await db.query("begin"); await db.query(sql); await db.query("commit"); console.log("ĐÃ ÁP", tep); }
catch (e) { await db.query("rollback").catch(() => {}); console.error("LỖI → đã huỷ, DB không đổi:", e.message); process.exitCode = 1; }
finally { await db.end(); }

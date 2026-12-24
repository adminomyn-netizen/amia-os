// Pancake → Hộp lead AMIA OS (chị Diệu Thuý / chị Lâm 18/11/2026: "đổ lead Pancake về luôn phần mềm").
// Kéo các hội thoại của fanpage AMIA cập nhật trong N phút gần nhất qua API công khai Pancake (page_access_token),
// hội thoại nào khách đã để SĐT thì tạo lead nguồn "Fanpage". Trigger của bảng lead tự xếp cột "Mới" và tự giao người phụ trách lead của chi nhánh (nếu đã đặt).
// CRM Đợt 2 (24/12/2026, Sếp duyệt P4 câu 3):
//   - SĐT mới: tạo "lead mới" như cũ; SĐT đang có lead MỞ thì bỏ qua (không trùng).
//   - SĐT đã là khách: tạo "cơ hội khách cũ" gắn hồ sơ cũ qua hàm DB lead_co_hoi_khach_cu (một luật chung với lịch hẹn):
//     không tạo khi đang có lead mở, khi cùng hội thoại đã sinh lead trong 30 ngày (đồng bộ lại cùng tin), hoặc khách đang có lịch sắp tới / vừa đến.
//   - Cơ sở của lead theo thẻ khách chọn → chiến dịch → hồ sơ khách → mặc định (luat-lead.mjs), chỉ chi nhánh đang hoạt động.
//   - Mỗi lượt ghi mốc vào dong_bo_nhip ('pancake-lead') để phần mềm cảnh báo khi đồng bộ ngừng quá 30 phút.
// CHỈ ĐỌC Pancake (không nhắn khách, không gắn thẻ). Chỉ ghi bảng lead (+ dòng thời gian do trigger tự ghi) và dong_bo_nhip. Không tiền, không thẻ, không kho.
// Dùng: PW=… node scripts/pancake/dong-bo-lead.mjs [phút=30] [--ghi]   (không có --ghi = chạy thử, chỉ in)
// Mã trang lấy từ Keychain amia-pancake-page-token (hoặc biến PANCAKE_PAGE_TOKEN). Không in mã, SĐT in đã che.
import { execFileSync } from "node:child_process";
import { ketNoi } from "../chuyen-salonhero/lib.mjs";
import { chienDichTheoThe, chonChiNhanhLead, chuanSdt, lucUtc } from "./luat-lead.mjs";

const PAGE = process.env.PANCAKE_PAGE_ID || "125397971450402";
const NGUON = "Fanpage", CHI_NHANH = process.env.PANCAKE_CHI_NHANH || "VINH";
const args = process.argv.slice(2);
const PHUT = Number(args.find((a) => !a.startsWith("--")) ?? 30);
const GHI = args.includes("--ghi");
const token = process.env.PANCAKE_PAGE_TOKEN || execFileSync("security", ["find-generic-password", "-s", "amia-pancake-page-token", "-w"], { encoding: "utf8" }).trim();
const che = (s) => String(s).replace(/(\d{3})\d{4}(\d{3})/, "$1****$2");

export { chuanSdt };

async function keoHoiThoai() {
  const until = Math.floor(Date.now() / 1000), since = until - PHUT * 60, out = [], co = new Set();
  for (let trang = 1; trang <= 30; trang++) {
    const u = `https://pages.fm/api/public_api/v1/pages/${PAGE}/conversations?page_access_token=${encodeURIComponent(token)}&since=${since}&until=${until}&page_number=${trang}`;
    const r = await fetch(u, { signal: AbortSignal.timeout(30_000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success === false) throw new Error(`Pancake trả lỗi ${r.status}: ${String(j.message ?? "").slice(0, 120)}`);
    const moi = (j.conversations ?? []).filter((c) => !co.has(c.id));
    if (!moi.length) break; // hết trang (hoặc Pancake trả lại trang cũ)
    for (const c of moi) co.add(c.id);
    out.push(...moi);
  }
  return out;
}

const db = await ketNoi();
/** Mốc đồng bộ (2.5). Hỏng (vd chưa chạy migration 0429) thì bỏ qua, không làm hỏng lượt. */
const ghiNhip = (ok, loi, chiTiet) => (GHI ? db.query("select public.ghi_nhip_dong_bo('pancake-lead', $1, $2, $3)", [ok, loi, chiTiet ? JSON.stringify(chiTiet) : null]).catch(() => {}) : Promise.resolve());
try {
  const hts = await keoHoiThoai();
  const [{ rows: [ng] }, { rows: dsCn }] = await Promise.all([
    db.query("select id from public.nguon_lead where ten = $1 and hoat_dong", [NGUON]),
    db.query("select id, ma, ten, hoat_dong from public.chi_nhanh"),
  ]);
  if (!ng || !dsCn.some((c) => c.ma === CHI_NHANH && c.hoat_dong)) throw new Error("Thiếu nguồn Fanpage hoặc chi nhánh mặc định");
  const { rows: cds } = await db.query("select id, ma, ten, chi_nhanh_id from public.chien_dich where trang_thai not in ('ket_thuc')");
  const dem = { hoiThoai: hts.length, coSdt: 0, taoMoi: 0, coHoiKhachCu: 0, khachCuBoQua: 0, trungLead: 0, sdtLoi: 0 };
  const daXet = new Set();
  for (const c of hts) {
    const sdts = [...new Set((c.recent_phone_numbers ?? []).map((p) => chuanSdt(p.phone_number ?? p.captured)).filter(Boolean))];
    if (!sdts.length) { if ((c.recent_phone_numbers ?? []).length) dem.sdtLoi++; continue; }
    dem.coSdt++;
    const sdt = sdts[sdts.length - 1]; // số khách để lại gần nhất
    if (daXet.has(sdt)) continue;
    daXet.add(sdt);
    const the = (c.tags ?? []).map((t) => t.text).filter(Boolean);
    const qc = (c.ads ?? [])[0] ?? null; // tin đầu đến từ quảng cáo click-to-message: có ad_id + post_id
    const adId = qc?.ad_id ? String(qc.ad_id) : (c.ad_ids ?? [])[0] ? String(c.ad_ids[0]) : null;
    // Thẻ Pancake trùng tên/mã chiến dịch trong AMIA OS → gắn chiến dịch cho lead.
    const cd = chienDichTheoThe(the, cds);
    const utm = { medium: adId ? "paid" : c.type === "COMMENT" ? "comment" : "organic", content: qc?.post_id ?? c.post_id ?? null };
    const nhuCau = (dau) => [
      `${dau} (${c.type === "COMMENT" ? "bình luận" : "tin nhắn"} fanpage)${the.length ? ` · Thẻ: ${the.join(", ")}` : ""}`,
      c.snippet ? `Tin gần nhất: ${String(c.snippet).slice(0, 200)}` : null,
      `Mở hội thoại: https://pancake.vn/${PAGE}?c_id=${c.id}`,
    ].filter(Boolean).join("\n").slice(0, 1000);

    const { rows: [kh] } = await db.query("select id, ma, chi_nhanh_id from public.khach_hang where dien_thoai = $1 order by coalesce(an_sh_xoa, false), tao_luc limit 1", [sdt]);
    if (kh) {
      // Khách cũ nhắn page: cơ hội khách cũ (luật không trùng nằm trong DB).
      const cnId = chonChiNhanhLead({ chienDichCn: cd?.chi_nhanh_id, khachCn: kh.chi_nhanh_id, the, dsCn, macDinhMa: CHI_NHANH });
      if (!GHI) { console.log(`  khách cũ ${che(sdt)} (${kh.ma}) — sẽ xét cơ hội khách cũ`); dem.khachCuBoQua++; continue; }
      try {
        await db.query("begin");
        const luc = lucUtc(c.updated_at) ?? new Date();
        const { rows: [{ r }] } = await db.query("select public.lead_co_hoi_khach_cu($1, $2, $3, $4, $5, $6, null, true, 'lead_moi') r",
          [kh.id, ng.id, cnId, nhuCau("Khách cũ hỏi qua Pancake"), String(c.id), luc]);
        if (r?.tao) {
          await db.query(`update public.lead set the_nguon = $2::text[], ad_id = coalesce(ad_id, $3), chien_dich_id = coalesce(chien_dich_id, $4),
              utm_source = coalesce(utm_source, 'facebook'), utm_medium = coalesce(utm_medium, $5), utm_content = coalesce(utm_content, $6) where id = $1`,
            [r.lead_id, the, adId, cd?.id ?? null, utm.medium, utm.content]);
          dem.coHoiKhachCu++;
          console.log(`  TẠO cơ hội khách cũ ${che(sdt)} (${kh.ma})`);
        } else dem.khachCuBoQua++;
        await db.query("commit");
      } catch (e) { await db.query("rollback").catch(() => {}); console.error(`  LỖI cơ hội ${che(sdt)}: ${e.message}`); }
      continue;
    }
    const { rows: [mo] } = await db.query("select ma from public.lead where sdt = $1 and ket_qua = 'open' and trang_thai_phan_bo not in ('lead_trung','khong_hop_le') limit 1", [sdt]);
    if (mo) {
      dem.trungLead++;
      // Lead đã có: bổ sung dấu vết nguồn nếu còn trống (không ghi đè).
      if (GHI) await db.query(`update public.lead set ma_ngoai = coalesce(ma_ngoai, $2), ad_id = coalesce(ad_id, $3), chien_dich_id = coalesce(chien_dich_id, $4),
          the_nguon = case when cardinality(the_nguon) = 0 then $5::text[] else the_nguon end where ma = $1`, [mo.ma, String(c.id), adId, cd?.id ?? null, the]).catch((e) => console.error(`  LỖI bổ sung ${mo.ma}: ${e.message}`));
      continue;
    }
    // Đã có lead cùng hội thoại trong 30 ngày (đã thắng / thua): đồng bộ lại cùng tin không tạo lead thứ hai.
    const { rows: [cu] } = await db.query("select ma from public.lead where ma_ngoai = $1 and thoi_diem_phat_sinh >= now() - interval '30 days' limit 1", [String(c.id)]);
    if (cu) { dem.trungLead++; continue; }
    const kh0 = (c.customers ?? [])[0] ?? {};
    const ten = String(kh0.name ?? c.from?.name ?? "").trim().slice(0, 120) || `Khách Pancake ${sdt.slice(-4)}`;
    const cnId = chonChiNhanhLead({ chienDichCn: cd?.chi_nhanh_id, the, dsCn, macDinhMa: CHI_NHANH });
    console.log(`  ${GHI ? "TẠO" : "sẽ tạo"} lead ${che(sdt)} · ${ten} · ${c.type}`);
    dem.taoMoi++;
    if (!GHI) continue;
    try {
      await db.query("begin");
      const { rows: [s] } = await db.query("select public.so_tiep_theo('lead') n");
      const ma = `LD${String(s.n).padStart(6, "0")}`;
      await db.query(`insert into public.lead (ma, ho_ten, sdt, nguon_id, chi_nhanh_id, nhu_cau, thoi_diem_phat_sinh, ma_ngoai, the_nguon, ad_id, chien_dich_id, utm_source, utm_medium, utm_content)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'facebook',$12,$13)`,
        [ma, ten, sdt, ng.id, cnId, nhuCau("Từ Pancake"), c.inserted_at ? new Date(c.inserted_at + "Z") : new Date(),
         String(c.id), the, adId, cd?.id ?? null, utm.medium, utm.content]);
      await db.query("commit");
    } catch (e) {
      await db.query("rollback").catch(() => {});
      dem.taoMoi--;
      if (e.code === "23505") dem.trungLead++; else console.error(`  LỖI ${che(sdt)}: ${e.message}`);
    }
  }
  console.log(`${new Date().toISOString()} ${GHI ? "GHI" : "THỬ"} ${PHUT}p ${JSON.stringify(dem)}`);
  await ghiNhip(true, null, dem);
} catch (e) { console.error("LỖI:", e.message); process.exitCode = 1; await ghiNhip(false, String(e.message).slice(0, 300), null); }
finally { await db.end(); }

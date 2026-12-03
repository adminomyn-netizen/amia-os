// Kiểm bản thật: Mô tả công việc (JD), Checklist ngày theo vai, nhập tay số gọi (29/11/2026). Tạo tài khoản thử MỖI VAI, tải từng trang, soi nội dung, gọi thử server action trái quyền, rồi dọn sạch.
// Dùng: node scripts/thu/kiem-jd-checklist.mjs https://lammec.mscvn.com
// GHI THẬT trong thời gian ngắn: tick / số nhập tay của tài khoản thử (xoá theo nhân viên), JD + mục checklist của Vinh (chụp lại rồi khôi phục đúng bản cũ), một JD tạm ở chi nhánh khác (xoá). Không gọi Excel, không gửi tin ra ngoài.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const BASE = process.argv[2] ?? "https://lammec.mscvn.com";
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const k = l.indexOf("="); return [l.slice(0, k), l.slice(k + 1).replace(/^["']|["']$/g, "")]; }));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, ref = new URL(URL_).host.split(".")[0];
const db = createClient(URL_, env.SUPABASE_SERVICE_ROLE_KEY);
const VINH = "65636a91-511f-449c-a57a-1c53382bd8f4";
const HOM = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const made = [], tamJd = [], khoiPhucJd = [], khoiPhucMuc = [], themMuc = [];
let ok = 0, hong = 0;
const kiem = (ten, dieuKien, them = "") => { if (dieuKien) ok++; else hong++; console.log(`${dieuKien ? "ĐẠT " : "HỎNG"} ${ten}${them ? "  " + them : ""}`); };

async function taoTk(vai, o = {}) {
  const pw = "Th-" + Math.random().toString(36).slice(2) + "A9!", email = `thu-jd-${o.khoa ?? vai}-${Date.now()}@amia-os.invalid`;
  const uid = (await db.auth.admin.createUser({ email, password: pw, email_confirm: true })).data.user.id;
  const ins = await db.from("nhan_vien").insert({ user_id: uid, ho_ten: `[THỬ] jd ${o.nhan ?? vai}`, vai_tro: vai, email, chi_nhanh_id: o.cn === undefined ? VINH : o.cn, nhom_hh: o.nhomHh ?? null, chuc_danh: o.chucDanh ?? null }).select("id").single();
  if (ins.error) throw new Error(ins.error.message);
  made.push({ uid, nvId: ins.data.id });
  const s = await createClient(URL_, env.NEXT_PUBLIC_SUPABASE_ANON_KEY).auth.signInWithPassword({ email, password: pw });
  const val = "base64-" + Buffer.from(JSON.stringify(s.data.session)).toString("base64url"); const parts = [];
  for (let j = 0; j < val.length; j += 3180) parts.push(val.slice(j, j + 3180));
  const cookie = parts.map((p, j) => `${parts.length === 1 ? `sb-${ref}-auth-token` : `sb-${ref}-auth-token.${j}`}=${encodeURIComponent(p)}`).join("; ");
  return { cookie, nvId: ins.data.id, vai, ten: `[THỬ] jd ${o.nhan ?? vai}` };
}
const lay = async (tk, p) => { const r = await fetch(BASE + p, { headers: { cookie: tk.cookie }, redirect: "manual" }); return { status: r.status, html: r.status === 200 ? await r.text() : "", loc: r.headers.get("location") }; };
const chua = (html, ...cacChu) => cacChu.filter((c) => html.includes(c));

async function idAction(tk, trang, ten, nhanNut) {
  const { html } = await lay(tk, trang);
  const ft = html.replace(/\\"/g, '"').replace(/\\n/g, "\n");
  if (nhanNut) {
    const i = ft.indexOf(`"nhan":"${nhanNut}"`);
    const m = i >= 0 ? /"action":"\$[Fh]([0-9a-z]+)"/.exec(ft.slice(i, i + 4000)) : null;
    const d = m ? new RegExp(`\\n${m[1]}:\\{"id":"([0-9a-f]+)"`).exec(ft) : null;
    if (d) return d[1];
  }
  const js = [...new Set([...html.matchAll(/\/_next\/static\/[^"'\\ ]+\.js/g)].map((m) => m[0]))];
  for (const u of js) {
    const t = await (await fetch(BASE + u)).text();
    const m = new RegExp(`createServerReference\\)?\\("([0-9a-f]+)"[^)]*?"${ten}"\\)`).exec(t);
    if (m) return m[1];
  }
  return null;
}
const dich = (r, t) => ({ status: r.status, loi: /"loi":"([^"]*)"/.exec(t)?.[1] ?? null, ok: /"ok":true/.test(t), raw: t.slice(0, 200) });
async function goiForm(tk, trang, id, truong) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(truong)) fd.append(`_1_${k}`, String(v));
  fd.append("0", JSON.stringify(["$K1"]));
  const r = await fetch(BASE + trang, { method: "POST", headers: { cookie: tk.cookie, "Next-Action": id, Accept: "text/x-component" }, body: fd, redirect: "manual" });
  return dich(r, await r.text());
}
async function goiArgs(tk, trang, id, args) {
  const r = await fetch(BASE + trang, { method: "POST", headers: { cookie: tk.cookie, "Next-Action": id, Accept: "text/x-component", "Content-Type": "text/plain;charset=UTF-8" }, body: JSON.stringify(args), redirect: "manual" });
  return dich(r, await r.text());
}
const tickCua = async (nv) => (await db.from("checklist_tick").select("muc_id, ngay, luc_tick").eq("nhan_vien_id", nv).eq("ngay", HOM)).data ?? [];
const tayCua = async (nv) => (await db.from("goi_nhap_tay").select("chi_so, so_luong, nhap_boi").eq("nhan_vien_id", nv).eq("ngay", HOM)).data ?? [];

try {
  const chu = await taoTk("chu", { nhan: "chủ", cn: null });
  const gd = await taoTk("quan_ly", { nhomHh: "gd_chi_nhanh", nhan: "GĐ chi nhánh", chucDanh: "Giám đốc chi nhánh thử" });
  const ql = await taoTk("quan_ly", { nhan: "quản lý", khoa: "ql" });
  const tv = await taoTk("tu_van", { nhomHh: "tu_van", nhan: "Tư vấn", khoa: "tv", chucDanh: "Nhân viên Tư vấn thử" });
  const tv2 = await taoTk("tu_van", { nhomHh: "tu_van", nhan: "Tư vấn hai", khoa: "tv2" });
  const tele = await taoTk("tu_van", { nhomHh: "telesale", nhan: "Telesales", khoa: "tele" });
  const tn = await taoTk("thu_ngan", { nhan: "thu ngân" });
  const bs = await taoTk("bac_si", { nhomHh: "bac_si", nhan: "bác sĩ" });
  const ke = await taoTk("ke_toan", { nhan: "kế toán", cn: null });

  console.log("== Mô tả công việc của tôi: mỗi người đúng vai của mình");
  const JD = { gd: "Giám đốc Chi nhánh (kiêm", tv: "Chuyên viên / Nhân viên Tư vấn", tele: "Telesales", tn: "Nhân viên Thu ngân - Lễ tân", bs: "Bác sĩ Da liễu" };
  for (const [k, tk] of Object.entries({ gd, tv, tele, tn, bs })) {
    const r = await lay(tk, "/noi-lam-viec/mo-ta-cong-viec");
    const khac = Object.entries(JD).filter(([x]) => x !== k).map(([, v]) => v).filter((v) => v !== "Telesales" && v !== "Bác sĩ Da liễu");
    kiem(`${k}: thấy JD đúng vai (${JD[k]})`, r.status === 200 && r.html.includes(JD[k]) && r.html.includes("Dự thảo 2027"), `${r.status}`);
    kiem(`${k}: KHÔNG thấy JD của vai khác`, chua(r.html, ...khac).length === 0, chua(r.html, ...khac).join(" | "));
  }
  const rChu = await lay(chu, "/noi-lam-viec/mo-ta-cong-viec");
  kiem("Chủ (không thuộc vai nào): báo chưa có JD cho mình, không hiện JD nào", rChu.status === 200 && rChu.html.includes("Chưa có mô tả công việc cho bạn") && !rChu.html.includes("Nhiệm vụ chính"));
  kiem("JD bản Lễ tân cũ (chỉ đối chiếu) không hiện cho ai ở trang cá nhân", chua((await lay(tn, "/noi-lam-viec/mo-ta-cong-viec")).html, "tài liệu cũ", "MTCV- LỄ TÂN").length === 0);

  console.log("== Trang quản lý JD + checklist mẫu: chỉ người có quyền xem");
  for (const [k, tk] of Object.entries({ chu, gd, ql, ke })) {
    const q = `/noi-lam-viec/mo-ta-cong-viec/quan-ly${k === "chu" || k === "ke" ? `?cn=${VINH}` : ""}`;
    const r = await lay(tk, q), m = await lay(tk, `/noi-lam-viec/checklist/mau${k === "chu" || k === "ke" ? `?cn=${VINH}` : ""}`);
    kiem(`${k}: vào được trang quản lý JD (8 bản) và checklist mẫu`, r.status === 200 && r.html.includes("Quản lý mô tả công việc") && r.html.includes("Chỉ tiêu gọi data (18") && m.status === 200 && m.html.includes("Checklist mẫu theo vai"), `${r.status}/${m.status}`);
    const sua = r.html.includes("Sửa mô tả công việc"), suaMuc = m.html.includes("Thêm mục");
    kiem(`${k}: nút Sửa/Thêm mục ${k === "chu" || k === "gd" ? "CÓ" : "KHÔNG"}`, k === "chu" || k === "gd" ? sua && suaMuc : !sua && !suaMuc);
  }
  for (const [k, tk] of Object.entries({ tv, tele, tn, bs })) {
    const r = await lay(tk, "/noi-lam-viec/mo-ta-cong-viec/quan-ly"), m = await lay(tk, "/noi-lam-viec/checklist/mau");
    kiem(`${k}: bị chuyển đi khỏi trang quản lý JD và checklist mẫu`, r.status !== 200 && m.status !== 200 && !r.html.includes("Nhiệm vụ chính"), `${r.status}/${m.status}`);
  }

  console.log("== Checklist hôm nay: theo vai, đúng phạm vi");
  const rTv = await lay(tv, "/noi-lam-viec/checklist");
  kiem("Tư vấn: thấy checklist vai Tư vấn, có mục bắt buộc và nhãn tự đo/tick tay", rTv.status === 200 && rTv.html.includes("Xác nhận 100% lịch hẹn trong ngày") && rTv.html.includes("Tự đo từ phần mềm") && rTv.html.includes("Tick tay") && rTv.html.includes("mục bắt buộc hằng ngày"));
  kiem("Tư vấn: KHÔNG thấy bảng cả đội, không thấy tên người khác", !rTv.html.includes("Cả đội hôm nay") && chua(rTv.html, tv2.ten, tele.ten, gd.ten).length === 0, chua(rTv.html, tv2.ten, tele.ten, gd.ten).join(" | "));
  kiem("Tư vấn: không thấy mục của vai khác (Gọi data mới của Telesales, Giao ban chi chi nhánh)", chua(rTv.html, "Gọi data mới, data tồn", "Giao ban chi nhánh").length === 0);
  const xemHo = await lay(tv, `/noi-lam-viec/checklist?nv=${tv2.nvId}`);
  kiem("Tư vấn xin xem checklist người khác (?nv=): chỉ ra của mình, không lộ", xemHo.status === 200 && !xemHo.html.includes("Đang xem checklist của") && !xemHo.html.includes(tv2.ten));
  const rTele = await lay(tele, "/noi-lam-viec/checklist");
  kiem("Telesales: thấy checklist Telesales (khung gọi 08:00 - 20:30), không có mục của Tư vấn", rTele.status === 200 && rTele.html.includes("Gọi data mới, data tồn") && !rTele.html.includes("Xác nhận 100% lịch hẹn trong ngày"));
  kiem("Thu ngân: thấy mục hoá đơn thu tiền; Bác sĩ: thấy mục khám", (await lay(tn, "/noi-lam-viec/checklist")).html.includes("Lập hóa đơn, thu tiền") && (await lay(bs, "/noi-lam-viec/checklist")).html.includes("Khám, soi da, chẩn đoán"));
  for (const [k, tk] of Object.entries({ gd, chu, ke })) {
    const r = await lay(tk, `/noi-lam-viec/checklist${k === "gd" ? "" : `?cn=${VINH}`}`);
    kiem(`${k}: thấy bảng cả đội kèm % từng người`, r.status === 200 && r.html.includes("Cả đội hôm nay") && r.html.includes(tv.ten) && r.html.includes(tele.ten), `${r.status}`);
  }
  const xGd = await lay(gd, `/noi-lam-viec/checklist?nv=${tv.nvId}`);
  kiem("Giám đốc chi nhánh xem được checklist của Tư vấn (chỉ xem, không có ô tick)", xGd.status === 200 && xGd.html.includes("Đang xem checklist của") && !xGd.html.includes('aria-label="Tick đã xong mục này"'));
  const xQl = await lay(ql, "/noi-lam-viec/checklist");
  kiem("Quản lý (vai quản lý chi nhánh): thấy cả đội của chi nhánh mình", xQl.status === 200 && xQl.html.includes("Cả đội hôm nay"));

  console.log("== Tick tay (server action)");
  const idTick = await idAction(tv, "/noi-lam-viec/checklist", "tickMuc", null);
  kiem("tìm được mã action tickMuc", !!idTick);
  const mucTv = (await db.from("checklist_mau").select("id, do_bang, bat_buoc, tan_suat, noi_dung").eq("chi_nhanh_id", VINH).eq("vai", "tu_van").eq("hoat_dong", true).order("thu_tu")).data;
  const tay = mucTv.find((m) => !m.do_bang && m.bat_buoc && m.tan_suat === "hang_ngay"), tuDo = mucTv.find((m) => m.do_bang);
  const mucTele = (await db.from("checklist_mau").select("id, do_bang").eq("chi_nhanh_id", VINH).eq("vai", "telesales").is("do_bang", null).limit(1)).data[0];
  const chip = async (tk) => (await (await fetch(BASE + "/api/kpi/hom-nay", { headers: { cookie: tk.cookie } })).json()).checklist ?? null;
  if (idTick && tay) {
    const truoc = await chip(tv);
    kiem("dải đầu trang có chip checklist của Tư vấn (có mục bắt buộc, chưa xong mục tick tay)", !!truoc && truoc.batBuoc > 0 && truoc.href === "/noi-lam-viec/checklist", JSON.stringify(truoc));
    let r = await goiArgs(tv, "/noi-lam-viec/checklist", idTick, [tay.id, true]);
    let rows = await tickCua(tv.nvId);
    kiem("Tư vấn tick mục tick tay của mình: được, đúng người, đúng ngày, có thời điểm tick", r.ok && rows.length === 1 && rows[0].muc_id === tay.id && !!rows[0].luc_tick, r.loi ?? JSON.stringify(rows));
    const sau = await chip(tv);
    kiem("chip % tăng đúng 1 mục bắt buộc sau khi tick", !!truoc && !!sau && sau.xong === truoc.xong + 1, `${truoc?.xong} → ${sau?.xong}`);
    const htmlSau = (await lay(tv, "/noi-lam-viec/checklist")).html;
    kiem("trang checklist hiện mục đã tick + giờ tick", htmlSau.includes("tick lúc"));
    r = await goiArgs(tv, "/noi-lam-viec/checklist", idTick, [tay.id, true]);
    kiem("tick lặp lại không nhân đôi dòng", r.ok && (await tickCua(tv.nvId)).length === 1);
    r = await goiArgs(tv, "/noi-lam-viec/checklist", idTick, [tay.id, false]);
    kiem("bỏ tick: xoá dòng", r.ok && (await tickCua(tv.nvId)).length === 0, r.loi ?? "");
    if (tuDo) { r = await goiArgs(tv, "/noi-lam-viec/checklist", idTick, [tuDo.id, true]); kiem("tick mục TỰ ĐO: từ chối, không ghi", !!r.loi && (await tickCua(tv.nvId)).length === 0, r.loi ?? r.raw); }
    if (mucTele) { r = await goiArgs(tv, "/noi-lam-viec/checklist", idTick, [mucTele.id, true]); kiem("Tư vấn tick mục của vai Telesales: từ chối, không ghi", !!r.loi && (await tickCua(tv.nvId)).length === 0, r.loi ?? r.raw); }
    r = await goiArgs(tele, "/noi-lam-viec/checklist", idTick, [tay.id, true]);
    kiem("Telesales tick mục của vai Tư vấn: từ chối, không ghi", !!r.loi && (await tickCua(tele.nvId)).length === 0, r.loi ?? r.raw);
    r = await goiArgs(chu, "/noi-lam-viec/checklist", idTick, [tay.id, true]);
    kiem("Chủ (không có vai) tick: từ chối", !!r.loi, r.loi ?? r.raw);
    r = await goiArgs(tv, "/noi-lam-viec/checklist", idTick, ["không-phải-uuid", true]);
    kiem("mã mục sai: từ chối", !!r.loi);
    // Người khác không tick hộ được: gọi với mã mục của Tư vấn nhưng bằng tài khoản Tư vấn hai chỉ ghi cho CHÍNH tv2
    r = await goiArgs(tv2, "/noi-lam-viec/checklist", idTick, [tay.id, true]);
    const r1 = await tickCua(tv.nvId), r2 = await tickCua(tv2.nvId);
    kiem("tv2 tick: chỉ ghi cho CHÍNH tv2, không đụng tv", r.ok && r1.length === 0 && r2.length === 1);
    await db.from("checklist_tick").delete().in("nhan_vien_id", [tv.nvId, tv2.nvId]);
  }

  console.log("== Nhập tay số gọi (server action)");
  const idTay = await idAction(tv, "/noi-lam-viec/checklist", "luuNhapTayGoi", "Nhập số gọi");
  kiem("tìm được mã action luuNhapTayGoi", !!idTay);
  if (idTay) {
    const T = "/noi-lam-viec/checklist";
    let r = await goiForm(tv, T, idTay, { ngay: HOM, chi_so: "goi_cuoc", so_luong: 12, ghi_chu: "gọi bằng Zalo cá nhân" });
    let rows = await tayCua(tv.nvId);
    kiem("Tư vấn nhập tay số gọi của mình: được (nhap_boi = chính mình)", r.ok && rows.length === 1 && Number(rows[0].so_luong) === 12 && rows[0].nhap_boi === tv.nvId, r.loi ?? JSON.stringify(rows));
    const h = (await lay(tv, T)).html;
    kiem("mục liên lạc hiện số nhập tay, ghi rõ 'nhập tay' và chỉ tiêu mặc định 2023 (50)", h.includes("nhập tay 12") && h.includes("/50") && h.includes("mặc định theo checklist 2023"), "");
    kiem("hiện danh sách số nhập tay hôm nay", h.includes("(nhập tay)"));
    r = await goiForm(tv, T, idTay, { ngay: HOM, chi_so: "goi_cuoc", so_luong: 5 });
    kiem("nhập lại thay số cũ, không cộng dồn", r.ok && (await tayCua(tv.nvId)).length === 1 && Number((await tayCua(tv.nvId))[0].so_luong) === 5);
    const mai = new Date(Date.now() + 86400000 + 7 * 3600000).toISOString().slice(0, 10);
    r = await goiForm(tv, T, idTay, { ngay: mai, chi_so: "goi_cuoc", so_luong: 1 });
    kiem("ngày tương lai: từ chối", !!r.loi && !r.ok, r.loi ?? r.raw);
    r = await goiForm(tv, T, idTay, { ngay: "2020-01-01", chi_so: "goi_cuoc", so_luong: 1 });
    kiem("ngày quá cũ (hơn 31 ngày): từ chối", !!r.loi && !r.ok, r.loi ?? r.raw);
    r = await goiForm(tv, T, idTay, { ngay: HOM, chi_so: "goi_cuoc", so_luong: -3 });
    kiem("số âm: từ chối", !!r.loi && !r.ok);
    r = await goiForm(tv, T, idTay, { ngay: HOM, chi_so: "doanh_thu", so_luong: 3 });
    kiem("chỉ số lạ: từ chối", !!r.loi && !r.ok);
    r = await goiForm(tv, T, idTay, { ngay: HOM, chi_so: "goi_lich", so_luong: 2, nhan_vien_id: tv2.nvId });
    kiem("Tư vấn nhập hộ cho người khác: từ chối, không ghi", !!r.loi && (await tayCua(tv2.nvId)).length === 0, r.loi ?? r.raw);
    r = await goiForm(ql, T, idTay, { ngay: HOM, chi_so: "goi_lich", so_luong: 2, nhan_vien_id: tv2.nvId });
    kiem("Quản lý thường (không phải Giám đốc) nhập hộ: từ chối", !!r.loi && (await tayCua(tv2.nvId)).length === 0, r.loi ?? r.raw);
    r = await goiForm(gd, T, idTay, { ngay: HOM, chi_so: "goi_lich", so_luong: 2, nhan_vien_id: tv2.nvId });
    rows = await tayCua(tv2.nvId);
    kiem("Giám đốc chi nhánh nhập hộ người trong chi nhánh: được, nhap_boi = Giám đốc", r.ok && rows.length === 1 && rows[0].nhap_boi === gd.nvId, r.loi ?? "");
    r = await goiForm(tv, T, idTay, { ngay: HOM, chi_so: "goi_cuoc", so_luong: 0 });
    kiem("nhập 0 = xoá số nhập tay của ngày đó", r.ok && (await tayCua(tv.nvId)).length === 0);
    // Cần đạt gọi: lưu qua hệ chỉ số có sẵn (Giám đốc), thấy trên trang KPI mục tiêu, hiệu lực cho checklist
    const idCd = await idAction(gd, `/bao-cao/kpi?cn=${VINH}`, "luuCanDatNhanVien", "Nhập Cần đạt");
    kiem("tìm được mã action luuCanDatNhanVien (hệ Cần đạt có sẵn)", !!idCd);
    if (idCd) {
      const nam = Number(HOM.slice(0, 4)), thang = Number(HOM.slice(5, 7));
      r = await goiForm(gd, "/bao-cao/kpi", idCd, { chi_nhanh_id: VINH, nam, thang, nhan_vien_id: tv.nvId, cd_goi_cuoc: 40, cd_goi_lich: "", cd_goi_phut: 60 });
      const cd = (await db.from("muc_tieu_chi_so_nv").select("chi_so, gia_tri").eq("nhan_vien_id", tv.nvId).eq("nam", nam).eq("thang", thang)).data ?? [];
      kiem("Giám đốc nhập Cần đạt gọi data cho người: được (goi_cuoc 40, goi_phut 60)", r.ok && cd.length === 2, r.loi ?? JSON.stringify(cd));
      const h2 = (await lay(tv, T)).html;
      kiem("checklist dùng Cần đạt đã giao (40) thay mặc định 2023 (50)", h2.includes("/40") && h2.includes("chỉ tiêu quản lý đã giao"));
      const k = await lay(gd, `/bao-cao/kpi?cn=${VINH}&nv=${tv.nvId}`);
      kiem("trang KPI từng nhân viên có nhóm Gọi data (mỗi ngày)", k.status === 200 && k.html.includes("Gọi data (trung bình mỗi ngày làm việc)") && k.html.includes("Khách liên lạc / ngày"));
      r = await goiForm(tv, "/bao-cao/kpi", idCd, { chi_nhanh_id: VINH, nam, thang, nhan_vien_id: tv.nvId, cd_goi_cuoc: 1 });
      kiem("Tư vấn tự đổi Cần đạt: từ chối", !!r.loi && !r.ok, r.loi ?? r.raw);
      await db.from("muc_tieu_chi_so_nv").delete().eq("nhan_vien_id", tv.nvId);
    }
    await db.from("goi_nhap_tay").delete().in("nhan_vien_id", [tv.nvId, tv2.nvId]);
  }

  console.log("== Sửa JD / checklist mẫu (server action, khôi phục sau)");
  const jdTv = (await db.from("mo_ta_cong_viec").select("*").eq("chi_nhanh_id", VINH).eq("ma", "tu_van").single()).data;
  khoiPhucJd.push(jdTv);
  const idJd = await idAction(chu, `/noi-lam-viec/mo-ta-cong-viec/quan-ly?cn=${VINH}`, "luuJd", "Sửa");
  kiem("tìm được mã action luuJd", !!idJd);
  if (idJd) {
    const P = "/noi-lam-viec/mo-ta-cong-viec/quan-ly";
    const f = (o = {}) => ({ id: jdTv.id, chuc_danh: jdTv.chuc_danh, trang_thai: jdTv.trang_thai, bao_cao_cho: jdTv.bao_cao_cho ?? "", muc_dich: jdTv.muc_dich ?? "", nhiem_vu: jdTv.nhiem_vu.join("\n"), quyen_han: jdTv.quyen_han.join("\n"), kpi: jdTv.kpi.join("\n"), hoat_dong: "1", ...o });
    const doc = async () => (await db.from("mo_ta_cong_viec").select("muc_dich, sua_boi").eq("id", jdTv.id).single()).data;
    for (const [k, tk] of Object.entries({ tv, tele, ql, ke, tn })) {
      const r = await goiForm(tk, P, idJd, f({ muc_dich: `HACK ${k}` }));
      kiem(`${k} sửa JD: từ chối, JD không đổi`, !!r.loi && (await doc()).muc_dich === jdTv.muc_dich, r.loi ?? r.raw);
    }
    let r = await goiForm(gd, P, idJd, f({ muc_dich: "THỬ GĐ sửa" }));
    let d = await doc();
    kiem("Giám đốc chi nhánh sửa JD của chi nhánh mình: được, ghi người sửa", r.ok && d.muc_dich === "THỬ GĐ sửa" && d.sua_boi === gd.nvId, r.loi ?? JSON.stringify(d));
    kiem("nhân viên Tư vấn thấy JD mới ngay", (await lay(tv, "/noi-lam-viec/mo-ta-cong-viec")).html.includes("THỬ GĐ sửa"));
    r = await goiForm(chu, P, idJd, f({ muc_dich: "THỬ Chủ sửa" }));
    kiem("Chủ sửa JD: được", r.ok && (await doc()).muc_dich === "THỬ Chủ sửa", r.loi ?? "");
    r = await goiForm(chu, P, idJd, f({ chuc_danh: "x" }));
    kiem("chức danh quá ngắn: từ chối", !!r.loi && !r.ok);
    r = await goiForm(chu, P, idJd, f({ trang_thai: "bay_ba" }));
    kiem("trạng thái lạ: từ chối", !!r.loi && !r.ok);
    // JD của chi nhánh KHÁC: Giám đốc Vinh không sửa được
    const { data: cnKhac } = await db.from("chi_nhanh").select("id").eq("hoat_dong", true).neq("id", VINH).limit(1);
    if (cnKhac?.[0]) {
      const tam = (await db.from("mo_ta_cong_viec").insert({ chi_nhanh_id: cnKhac[0].id, ma: "tu_van", chuc_danh: "[THỬ] JD tạm chi nhánh khác", muc_dich: "gốc" }).select("id").single()).data;
      tamJd.push(tam.id);
      r = await goiForm(gd, P, idJd, { ...f(), id: tam.id, muc_dich: "GĐ Vinh sửa chi nhánh khác" });
      kiem("Giám đốc chi nhánh sửa JD của CHI NHÁNH KHÁC: từ chối", !!r.loi && (await db.from("mo_ta_cong_viec").select("muc_dich").eq("id", tam.id).single()).data.muc_dich === "gốc", r.loi ?? r.raw);
      r = await goiForm(chu, P, idJd, { ...f(), id: tam.id, muc_dich: "Chủ sửa" });
      kiem("Chủ sửa JD của chi nhánh khác: được", r.ok, r.loi ?? "");
    } else console.log("(chỉ có một chi nhánh hoạt động: bỏ qua thử chi nhánh khác)");

    const mucTvDb = (await db.from("checklist_mau").select("*").eq("chi_nhanh_id", VINH).eq("vai", "tu_van").eq("thu_tu", 15).single()).data;
    khoiPhucMuc.push(mucTvDb);
    const idMuc = await idAction(chu, `/noi-lam-viec/checklist/mau?cn=${VINH}`, "luuMucChecklist", "Sửa");
    const idThem = await idAction(chu, `/noi-lam-viec/checklist/mau?cn=${VINH}`, "themMucChecklist", "Thêm mục");
    kiem("tìm được mã action luuMucChecklist và themMucChecklist", !!idMuc && !!idThem);
    if (idMuc && idThem) {
      const M = "/noi-lam-viec/checklist/mau";
      const g = (o = {}) => ({ id: mucTvDb.id, noi_dung: mucTvDb.noi_dung, gio: mucTvDb.gio, han_gio: mucTvDb.han_gio ?? "", tan_suat: mucTvDb.tan_suat, bat_buoc: mucTvDb.bat_buoc ? "1" : "0", hoat_dong: "1", ...o });
      const docM = async () => (await db.from("checklist_mau").select("han_gio, bat_buoc").eq("id", mucTvDb.id).single()).data;
      for (const [k, tk] of Object.entries({ tv, ql, tn })) { const x = await goiForm(tk, M, idMuc, g({ han_gio: "03:33" })); kiem(`${k} sửa mục checklist mẫu: từ chối`, !!x.loi && (await docM()).han_gio === mucTvDb.han_gio, x.loi ?? x.raw); }
      let x = await goiForm(gd, M, idMuc, g({ han_gio: "16:45", bat_buoc: "1" }));
      kiem("Giám đốc sửa hạn giờ + bắt buộc của mục mẫu: được", x.ok && (await docM()).han_gio === "16:45" && (await docM()).bat_buoc === true, x.loi ?? "");
      x = await goiForm(gd, M, idMuc, g({ han_gio: "25:99" }));
      kiem("hạn giờ sai định dạng: từ chối", !!x.loi && (await docM()).han_gio === "16:45", x.loi ?? x.raw);
      x = await goiForm(tv, M, idThem, { chi_nhanh_id: VINH, vai: "tu_van", noi_dung: "THỬ mục thêm", gio: "trong ngày", han_gio: "", tan_suat: "hang_ngay", bat_buoc: "0", hoat_dong: "1" });
      kiem("Tư vấn thêm mục checklist: từ chối", !!x.loi);
      x = await goiForm(gd, M, idThem, { chi_nhanh_id: VINH, vai: "truong_bp_tri_lieu", noi_dung: "THỬ sai vai", gio: "", han_gio: "", tan_suat: "hang_ngay", bat_buoc: "0", hoat_dong: "1" });
      kiem("thêm mục cho vai không có checklist riêng: từ chối", !!x.loi);
      x = await goiForm(gd, M, idThem, { chi_nhanh_id: VINH, vai: "tu_van", noi_dung: "THỬ mục thêm", gio: "trong ngày", han_gio: "", tan_suat: "hang_ngay", bat_buoc: "0", hoat_dong: "1" });
      const them = (await db.from("checklist_mau").select("id, thu_tu, do_bang, tu_do_so_lieu").eq("chi_nhanh_id", VINH).eq("vai", "tu_van").eq("noi_dung", "THỬ mục thêm")).data ?? [];
      themMuc.push(...them.map((t) => t.id));
      kiem("Giám đốc thêm mục: được, xếp cuối, là mục tick tay", x.ok && them.length === 1 && them[0].thu_tu === 17 && !them[0].do_bang, x.loi ?? JSON.stringify(them));
      kiem("mục mới hiện trên checklist của Tư vấn", (await lay(tv, "/noi-lam-viec/checklist")).html.includes("THỬ mục thêm"));
    }
  }
  const { count: nk } = await db.from("nhat_ky_truy_cap").select("id", { count: "exact", head: true }).in("hanh_dong", ["sua_mo_ta_cong_viec", "sua_checklist_mau", "them_checklist_mau", "nhap_tay_goi"]).in("nguoi_id", made.map((m) => m.nvId));
  kiem("có nhật ký truy cập cho sửa JD, sửa/thêm mục, nhập tay", (nk ?? 0) >= 5, String(nk));
} finally {
  for (const j of khoiPhucJd) { const { id, ...phan } = j; await db.from("mo_ta_cong_viec").update(phan).eq("id", id); }
  for (const m of khoiPhucMuc) { const { id, ...phan } = m; await db.from("checklist_mau").update(phan).eq("id", id); }
  if (themMuc.length) await db.from("checklist_mau").delete().in("id", themMuc);
  if (tamJd.length) await db.from("mo_ta_cong_viec").delete().in("id", tamJd);
  const ids = made.map((m) => m.nvId);
  if (ids.length) {
    await db.from("checklist_tick").delete().in("nhan_vien_id", ids); await db.from("goi_nhap_tay").delete().in("nhan_vien_id", ids); await db.from("muc_tieu_chi_so_nv").delete().in("nhan_vien_id", ids);
    await db.from("nhat_ky_truy_cap").delete().in("nguoi_id", ids);
    await db.from("mo_ta_cong_viec").update({ sua_boi: null }).in("sua_boi", ids); await db.from("checklist_mau").update({ sua_boi: null }).in("sua_boi", ids);
  }
  for (const m of made) {
    let r; for (let k = 0; k < 3; k++) { r = await db.from("nhan_vien").delete().eq("id", m.nvId); if (!r.error) break; await new Promise((x) => setTimeout(x, 2000)); }
    if (r.error) { await db.from("nhan_vien").update({ hoat_dong: false }).eq("id", m.nvId); console.error("CẢNH BÁO: chưa xoá được nhân viên tạm", m.nvId, r.error.message, "→ đã khoá"); }
    await db.auth.admin.deleteUser(m.uid);
  }
  const [a, b, c, d2] = await Promise.all([db.from("mo_ta_cong_viec").select("id", { count: "exact", head: true }), db.from("checklist_mau").select("id", { count: "exact", head: true }), db.from("checklist_tick").select("nhan_vien_id", { count: "exact", head: true }), db.from("goi_nhap_tay").select("nhan_vien_id", { count: "exact", head: true })]);
  console.log(`\nKết quả: ${ok} đạt, ${hong} hỏng. Còn lại: JD ${a.count} (phải 8), mục checklist ${b.count} (phải 66), tick ${c.count} (phải 0), nhập tay ${d2.count} (phải 0)`);
}

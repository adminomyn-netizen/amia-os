// Kiểm phân quyền KPI trên bản thật (29/11/2026): tạo tài khoản thử MỖI VAI (Chủ, Giám đốc chi nhánh, thu ngân có baocao.xem, marketing), tải từng trang, soi nội dung, gọi thử server action trái quyền, rồi dọn sạch.
// Dùng: node scripts/thu/kiem-kpi-phan-quyen.mjs https://lammec.mscvn.com
// Chỉ GHI ở tháng 2030-01 (xa tương lai) rồi xoá; tài khoản thử xoá cuối (không xoá được thì khoá hoat_dong=false). Không gọi Excel, không gửi tin ra ngoài.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const BASE = process.argv[2] ?? "https://lammec.mscvn.com";
const env = Object.fromEntries(readFileSync(new URL("../../.env.local", import.meta.url), "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => { const k = l.indexOf("="); return [l.slice(0, k), l.slice(k + 1).replace(/^"|"$/g, "")]; }));
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, ref = new URL(URL_).host.split(".")[0];
const db = createClient(URL_, env.SUPABASE_SERVICE_ROLE_KEY);
const made = [];
const truoc2030 = (await db.from("muc_tieu_doanh_so").select("id", { count: "exact", head: true }).eq("nam", 2030)).count;
let ok = 0, hong = 0;
const kiem = (ten, dieuKien, them = "") => { if (dieuKien) ok++; else hong++; console.log(`${dieuKien ? "ĐẠT " : "HỎNG"} ${ten}${them ? "  " + them : ""}`); };

async function taoTk(vai, o = {}) {
  const pw = "Th-" + Math.random().toString(36).slice(2) + "A9!", email = `thu-pq-${vai}-${Date.now()}@amia-os.invalid`;
  const uid = (await db.auth.admin.createUser({ email, password: pw, email_confirm: true })).data.user.id;
  const ins = await db.from("nhan_vien").insert({ user_id: uid, ho_ten: `[THỬ] pq ${o.nhan ?? vai}`, vai_tro: vai, email, chi_nhanh_id: o.cn ?? null, nhom_hh: o.nhomHh ?? null }).select("id").single();
  if (ins.error) throw new Error(ins.error.message);
  made.push({ uid, nvId: ins.data.id });
  const s = await createClient(URL_, env.NEXT_PUBLIC_SUPABASE_ANON_KEY).auth.signInWithPassword({ email, password: pw });
  const val = "base64-" + Buffer.from(JSON.stringify(s.data.session)).toString("base64url"); const parts = [];
  for (let j = 0; j < val.length; j += 3180) parts.push(val.slice(j, j + 3180));
  const cookie = parts.map((p, j) => `${parts.length === 1 ? `sb-${ref}-auth-token` : `sb-${ref}-auth-token.${j}`}=${encodeURIComponent(p)}`).join("; ");
  return { cookie, nvId: ins.data.id, vai };
}
const lay = async (tk, p) => { const r = await fetch(BASE + p, { headers: { cookie: tk.cookie }, redirect: "manual" }); return { status: r.status, html: r.status === 200 ? await r.text() : "" }; };
const chua = (html, ...cacChu) => cacChu.filter((c) => html.includes(c));

// Mã server action: lấy từ dữ liệu RSC của trang (ô "action":"$F<id>" cạnh nhãn nút) hoặc từ các tệp JS (createServerReference có tên hàm).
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
async function goiAction(tk, trang, id, truong) {
  // Như trình duyệt (react encodeReply): các ô của FormData đi trước (tiền tố _1_), dòng gốc "0" đi SAU CÙNG.
  const fd = new FormData();
  for (const [k, v] of Object.entries(truong)) fd.append(`_1_${k}`, String(v));
  fd.append("0", JSON.stringify(["$K1"]));
  const r = await fetch(BASE + trang, { method: "POST", headers: { cookie: tk.cookie, "Next-Action": id, Accept: "text/x-component" }, body: fd, redirect: "manual" });
  const t = await r.text();
  return { status: r.status, loi: /"loi":"([^"]*)"/.exec(t)?.[1] ?? null, ok: /"ok":true/.test(t), raw: t.slice(0, 200) };
}

try {
  const { data: dsCn } = await db.from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu").limit(1);
  const cn = dsCn[0].id;
  const chu = await taoTk("chu", { nhan: "chủ" });
  const gd = await taoTk("quan_ly", { cn, nhomHh: "gd_chi_nhanh", nhan: "GĐ chi nhánh" });
  const thu = await taoTk("thu_ngan", { cn, nhan: "thu ngân" });
  const mkt = await taoTk("marketing", { cn, nhan: "marketing" });
  const NGOAI = ["Tiếp thị", "Hành chính - Nhân sự", "Tài chính - Kế toán - Cung ứng", "Ban Giám đốc"];
  const NGUOI = ["Hoài Thương", "Thị Bích", "Hôngg Mây", "Diệu Thuý"];

  console.log("== Trang giao chỉ tiêu (cây)");
  for (const tk of [chu, gd]) {
    const r = await lay(tk, "/bao-cao/kpi/giao-chi-tieu");
    kiem(`${tk.vai}: vào được cây`, r.status === 200 && r.html.includes("Cây chỉ tiêu"));
    kiem(`${tk.vai}: cây KHÔNG có phòng ngoài phạm vi`, chua(r.html, ...NGOAI).length === 0, chua(r.html, ...NGOAI).join(" | "));
    kiem(`${tk.vai}: cây có phòng trong phạm vi`, chua(r.html, "Chuyên môn - Trị liệu").length === 1);
  }
  for (const tk of [thu, mkt]) {
    const r = await lay(tk, "/bao-cao/kpi/giao-chi-tieu");
    kiem(`${tk.vai}: KHÔNG thấy cây giao`, r.status === 200 && !r.html.includes("Cây chỉ tiêu") && r.html.includes("Bạn không có quyền xem cây chỉ tiêu"));
  }

  console.log("== Trang KPI mục tiêu (bảng từng người)");
  for (const tk of [thu, mkt]) {
    const r = await lay(tk, "/bao-cao/kpi");
    kiem(`${tk.vai}: vào được, thấy tổng chi nhánh`, r.status === 200 && r.html.includes("Toàn chi nhánh"));
    kiem(`${tk.vai}: KHÔNG thấy tên người khác`, chua(r.html, ...NGUOI).length === 0, chua(r.html, ...NGUOI).join(" | "));
    kiem(`${tk.vai}: không có Top 5, không có Cần kiểm soát, không có nút Lập mục tiêu`, !r.html.includes("Top 5 doanh số") && !r.html.includes("Cần kiểm soát") && !r.html.includes("Lập mục tiêu tháng"));
    const t = await lay(tk, "/bao-cao/kpi/theo-doi");
    kiem(`${tk.vai}: theo dõi không lộ người khác`, t.status === 200 && chua(t.html, ...NGUOI).length === 0, chua(t.html, ...NGUOI).join(" | "));
    const k = await lay(tk, "/bao-cao/kpi/khach-muc-tieu");
    kiem(`${tk.vai}: khách mục tiêu chỉ của mình`, k.status === 200 && k.html.includes("Bạn chỉ thấy khách do chính bạn ghi"));
    const so = await lay(tk, "/so-lieu-cua-toi");
    kiem(`${tk.vai}: vẫn vào Số liệu của tôi`, so.status === 200 && so.html.includes("Số liệu của tôi"));
  }
  for (const tk of [chu, gd]) {
    const r = await lay(tk, `/bao-cao/kpi?cn=${cn}`);
    kiem(`${tk.vai}: thấy bảng từng người`, r.status === 200 && chua(r.html, ...NGUOI).length > 0, chua(r.html, ...NGUOI).join(" | "));
    kiem(`${tk.vai}: ghi chú phòng khác làm riêng sau`, r.html.includes("KPI chi tiết các phòng ban khác: làm riêng sau"));
    kiem(`${tk.vai}: ô chung ${tk.vai === "chu" ? "SỬA được (không voHieu)" : "bị khoá (voHieu)"}`, tk.vai === "chu" ? !/voHieu/.test(r.html) : /voHieu/.test(r.html));
  }

  console.log("== Server action trái quyền (tháng 2030-01, dọn sau)");
  const idLuu = await idAction(gd, `/bao-cao/kpi?cn=${cn}`, "luuMucTieuThang", "Lập mục tiêu tháng");
  kiem("tìm được mã action luuMucTieuThang", !!idLuu, idLuu ? idLuu.slice(0, 10) + "…" : "");
  if (idLuu) {
    const co = { chi_nhanh_id: cn, nam: 2030, thang: 1 };
    // 1. thu ngân/marketing (baocao.xem nhưng không phải GĐ/Chủ) bị từ chối
    for (const tk of [thu, mkt]) {
      const r = await goiAction(tk, "/bao-cao/kpi", idLuu, { ...co, chung: 999000 });
      kiem(`${tk.vai} gọi luuMucTieuThang bị từ chối`, !!r.loi && !r.ok, r.loi ?? r.raw);
    }
    // 2. GĐ đổi số chung (chưa có) bị từ chối, không ghi
    let r = await goiAction(gd, "/bao-cao/kpi", idLuu, { ...co, chung: 777000000 });
    kiem("GĐ đổi mục tiêu chung chi nhánh bị từ chối", !!r.loi && r.loi.includes("Chủ giao"), r.loi ?? r.raw);
    // 3. GĐ lưu số ngày khi chưa có dòng chi nhánh: từ chối rõ ràng
    r = await goiAction(gd, "/bao-cao/kpi", idLuu, { ...co, chung: "", so_ngay_lam: 20 });
    kiem("GĐ lưu số ngày khi Chủ chưa giao số chung: từ chối rõ", !!r.loi && r.loi.includes("Chủ chưa giao"), r.loi ?? r.raw);
    // 4. GĐ lưu chỉ tiêu một người: được
    r = await goiAction(gd, "/bao-cao/kpi", idLuu, { ...co, chung: "", [`mt_${gd.nvId}`]: 5000000 });
    const { data: dNguoi } = await db.from("muc_tieu_doanh_so").select("muc_tieu").eq("chi_nhanh_id", cn).eq("nam", 2030).eq("thang", 1).eq("nhan_vien_id", gd.nvId);
    kiem("GĐ lưu chỉ tiêu từng người: được", r.ok && Number(dNguoi?.[0]?.muc_tieu) === 5000000, r.loi ?? "");
    // 5. Chủ đặt số chung + số ngày: được; sau đó GĐ đổi số ngày (giữ nguyên số chung): được; đổi số chung: từ chối; xoá số chung (trống): từ chối
    r = await goiAction(chu, "/bao-cao/kpi", idLuu, { ...co, chung: 100000000, so_ngay_lam: 25 });
    kiem("Chủ đặt mục tiêu chung + số ngày: được", r.ok, r.loi ?? "");
    r = await goiAction(gd, "/bao-cao/kpi", idLuu, { ...co, chung: 100000000, so_ngay_lam: 22 });
    let { data: cnRow } = await db.from("muc_tieu_doanh_so").select("muc_tieu, so_ngay_lam").eq("chi_nhanh_id", cn).eq("nam", 2030).eq("thang", 1).is("nhan_vien_id", null);
    kiem("GĐ đổi số ngày làm việc, số chung giữ nguyên", r.ok && Number(cnRow?.[0]?.muc_tieu) === 100000000 && cnRow?.[0]?.so_ngay_lam === 22, r.loi ?? JSON.stringify(cnRow));
    r = await goiAction(gd, "/bao-cao/kpi", idLuu, { ...co, chung: 200000000 });
    kiem("GĐ đổi số chung đã có: từ chối", !!r.loi && r.loi.includes("Chủ giao"), r.loi ?? r.raw);
    r = await goiAction(gd, "/bao-cao/kpi", idLuu, { ...co, chung: "" });
    ({ data: cnRow } = await db.from("muc_tieu_doanh_so").select("muc_tieu").eq("chi_nhanh_id", cn).eq("nam", 2030).eq("thang", 1).is("nhan_vien_id", null));
    kiem("GĐ xoá số chung (ô trống): từ chối, dòng chi nhánh còn nguyên", !!r.loi && Number(cnRow?.[0]?.muc_tieu) === 100000000, r.loi ?? r.raw);
  }
  // chỉ tiêu năm: GĐ đổi chung bị từ chối
  const idNam = await idAction(gd, `/bao-cao/kpi/theo-doi?cn=${cn}`, "luuChiTieuNam", "Đặt chỉ tiêu năm 2026");
  const thang = await lay(gd, "/bao-cao/kpi/theo-doi");
  kiem("GĐ vào được Theo dõi", thang.status === 200);
  if (idNam) {
    const r = await goiAction(gd, "/bao-cao/kpi/theo-doi", idNam, { chi_nhanh_id: cn, nam: 2030, chung: 555000000000 });
    kiem("GĐ đổi chỉ tiêu NĂM chung: từ chối", !!r.loi && r.loi.includes("Chủ giao"), r.loi ?? r.raw);
  } else console.log("(bỏ qua luuChiTieuNam: không tìm được mã action)");
  const idDien = await idAction(gd, `/bao-cao/kpi/theo-doi?cn=${cn}`, "dienNhanhCaNam", null);
  if (idDien) {
    const r = await goiAction(gd, "/bao-cao/kpi/theo-doi", idDien, { chi_nhanh_id: cn, nam: 2030, so_tien: 1000000000, xac_nhan: 1 });
    kiem("GĐ điền nhanh cả năm: từ chối", !!r.loi && r.loi.includes("Chủ giao"), r.loi ?? r.raw);
    const { count } = await db.from("muc_tieu_doanh_so").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).eq("nam", 2030).is("nhan_vien_id", null).gt("thang", 1);
    kiem("không có dòng nào bị ghi sau lần điền nhanh bị từ chối", (count ?? 0) === 0);
  } else console.log("(bỏ qua dienNhanhCaNam: không tìm được mã action)");

  console.log("== Xác nhận chỉ tiêu tháng + khách hàng mới (tháng 2030-01, dọn sau)");
  {
    const co = { chi_nhanh_id: cn, nam: 2030, thang: 1 };
    // gieo dữ liệu thử cho tài khoản thử (đúng tháng xa, tự xoá ở cuối)
    await db.from("muc_tieu_doanh_so").insert({ chi_nhanh_id: cn, nam: 2030, thang: 1, nhan_vien_id: thu.nvId, muc_tieu: 7000000, sua_boi: chu.nvId });
    const km = await db.from("muc_tieu_khach_moi").insert([
      { chi_nhanh_id: cn, nam: 2030, thang: 1, kenh: "Thử kênh A", nhan_vien_id: thu.nvId, chi_tieu: 2, sua_boi: chu.nvId },
      { chi_nhanh_id: cn, nam: 2030, thang: 1, kenh: "Thử kênh B", nhan_vien_id: null, chi_tieu: 5, sua_boi: chu.nvId },
    ]).select("id, kenh");
    const idA = km.data.find((x) => x.kenh === "Thử kênh A").id, idB = km.data.find((x) => x.kenh === "Thử kênh B").id;
    // khối khách mới trên trang KPI: Chủ và GĐ thấy; marketing/thu ngân không thấy dòng người khác
    const trangCn = await Promise.all([chu, gd, mkt].map((tk) => lay(tk, `/bao-cao/kpi?cn=${cn}`)));
    kiem("Chủ và GĐ thấy khối 'Khách hàng mới theo kênh'", trangCn[0].html.includes("Khách hàng mới theo kênh") && trangCn[1].html.includes("Khách hàng mới theo kênh"));
    kiem("trang KPI có ghi chú chồng chéo / người chốt", trangCn[0].html.includes("không cộng chồng"));
    // xác nhận chỉ tiêu: mã action lấy từ dải đầu trang (NutXacNhanChiTieu nằm ở layout)
    const idXn = await idAction(thu, "/so-lieu-cua-toi", "xacNhanChiTieu", null);
    kiem("tìm được mã action xacNhanChiTieu", !!idXn);
    if (idXn) {
      let r = await goiAction(mkt, "/so-lieu-cua-toi", idXn, { ...co });
      kiem("marketing (không có chỉ tiêu) xác nhận: từ chối", !!r.loi && r.loi.includes("chưa có chỉ tiêu"), r.loi ?? r.raw);
      r = await goiAction(thu, "/so-lieu-cua-toi", idXn, { ...co, ghi_chu: "Em cam kết" });
      const { data: ack } = await db.from("kpi_xac_nhan_chi_tieu").select("nhan_vien_id, muc_tieu").eq("nam", 2030).eq("thang", 1);
      kiem("thu ngân có chỉ tiêu xác nhận được, đúng 1 dòng, đúng của mình, lưu số lúc xác nhận", r.ok && ack?.length === 1 && ack[0].nhan_vien_id === thu.nvId && Number(ack[0].muc_tieu) === 7000000, r.loi ?? "");
      // sửa chỉ tiêu sau xác nhận: số lưu khác số hiện tại => cần xác nhận lại
      await db.from("muc_tieu_doanh_so").update({ muc_tieu: 9000000 }).eq("nam", 2030).eq("thang", 1).eq("nhan_vien_id", thu.nvId);
      const { data: ack2 } = await db.from("kpi_xac_nhan_chi_tieu").select("muc_tieu").eq("nam", 2030).eq("thang", 1);
      kiem("chỉ tiêu đổi thì số xác nhận cũ khác số mới (ứng dụng coi là cần xác nhận lại)", Number(ack2?.[0]?.muc_tieu) === 7000000);
    }
    // khách mới: quyền sửa
    const idKm = await idAction(chu, `/bao-cao/kpi?cn=${cn}`, "capNhatKhachMoi", null);
    kiem("tìm được mã action capNhatKhachMoi", !!idKm);
    if (idKm) {
      const lay2 = async (id) => (await db.from("muc_tieu_khach_moi").select("chi_tieu, thuc_dat").eq("id", id).single()).data;
      let r = await goiAction(thu, "/bao-cao/kpi", idKm, { id: idA, thuc_dat: 1 });
      kiem("người của dòng nhập số đã có của mình: được", r.ok && (await lay2(idA)).thuc_dat === 1, r.loi ?? "");
      r = await goiAction(thu, "/bao-cao/kpi", idKm, { id: idA, chi_tieu: 50 });
      kiem("người của dòng tự đổi chỉ tiêu: từ chối", !!r.loi && (await lay2(idA)).chi_tieu === 2, r.loi ?? r.raw);
      r = await goiAction(mkt, "/bao-cao/kpi", idKm, { id: idA, thuc_dat: 9 });
      kiem("người khác nhập số cho dòng không phải của mình: từ chối", !!r.loi && (await lay2(idA)).thuc_dat === 1, r.loi ?? r.raw);
      r = await goiAction(thu, "/bao-cao/kpi", idKm, { id: idB, thuc_dat: 3 });
      kiem("nhân viên sửa dòng chung của kênh: từ chối", !!r.loi && (await lay2(idB)).thuc_dat == null, r.loi ?? r.raw);
      r = await goiAction(gd, "/bao-cao/kpi", idKm, { id: idA, chi_tieu: 4 });
      kiem("GĐ chi nhánh giao chỉ tiêu cho người: được", r.ok && (await lay2(idA)).chi_tieu === 4, r.loi ?? "");
      r = await goiAction(gd, "/bao-cao/kpi", idKm, { id: idB, chi_tieu: 6, thuc_dat: 2 });
      kiem("GĐ sửa dòng chung của kênh: được", r.ok && (await lay2(idB)).chi_tieu === 6, r.loi ?? "");
    }

    // ── Thêm / sửa / xoá / sao chép kênh khách mới (29/11/2026): tháng 2030-01 và 2030-02, dọn ở cuối
    console.log("== Thêm / sửa / xoá / sao chép kênh khách mới");
    const T = `/bao-cao/kpi?cn=${cn}`;
    const [idThem, idSua, idXoa, idChep] = await Promise.all([idAction(chu, T, "themKenhKhachMoi", null), idAction(chu, T, "suaKenhKhachMoi", null), idAction(chu, T, "xoaKenhKhachMoi", null), idAction(chu, T, "saoChepKhachMoi", null)]);
    kiem("tìm được mã 4 action thêm/sửa/xoá/sao chép kênh", !!(idThem && idSua && idXoa && idChep), [idThem, idSua, idXoa, idChep].map((x) => !!x).join("/"));
    if (idThem && idSua && idXoa && idChep) {
      const dong = async (kenh, thang = 1) => (await db.from("muc_tieu_khach_moi").select("id, kenh, nhan_vien_id, chi_tieu, thuc_dat, ghi_chu").eq("chi_nhanh_id", cn).eq("nam", 2030).eq("thang", thang).eq("kenh", kenh)).data ?? [];
      const dem = async (thang) => (await db.from("muc_tieu_khach_moi").select("id", { count: "exact", head: true }).eq("chi_nhanh_id", cn).eq("nam", 2030).eq("thang", thang)).count;
      const them = (tk, o) => goiAction(tk, "/bao-cao/kpi", idThem, { ...co, nhan_vien_id: "", ghi_chu: "", ...o });
      // giao diện: GĐ/Chủ thấy nút Thêm kênh; thu ngân, marketing thì không
      const [hG, hC, hT, hM] = await Promise.all([gd, chu, thu, mkt].map((tk) => lay(tk, `${T}&thang=2030-01`)));
      kiem("GĐ và Chủ thấy nút 'Thêm kênh'", hG.html.includes("Thêm kênh") && hC.html.includes("Thêm kênh"));
      kiem("thu ngân và marketing KHÔNG thấy nút 'Thêm kênh' / 'Sửa kênh' / 'Xoá'", !/Thêm kênh|Sửa kênh/.test(hT.html + hM.html));
      kiem("GĐ thấy nút 'Sửa kênh' ở dòng", hG.html.includes("Sửa kênh"));
      // thêm: trái quyền
      let r = await them(thu, { kenh: "Thử kênh C", chi_tieu: 3, nhan_vien_id: thu.nvId });
      kiem("nhân viên thêm kênh cho chính mình: từ chối", !!r.loi && (await dong("Thử kênh C")).length === 0, r.loi ?? r.raw);
      r = await them(mkt, { kenh: "Thử kênh C", chi_tieu: 3 });
      kiem("marketing thêm dòng nhóm/chung: từ chối", !!r.loi && (await dong("Thử kênh C")).length === 0, r.loi ?? r.raw);
      // thêm: hợp lệ hoá
      r = await them(gd, { kenh: "A", chi_tieu: 3 });
      kiem("tên kênh 1 ký tự: lỗi rõ", !!r.loi && r.loi.includes("2 ký tự"), r.loi ?? r.raw);
      r = await them(gd, { kenh: "x".repeat(61), chi_tieu: 3 });
      kiem("tên kênh 61 ký tự: lỗi rõ", !!r.loi && r.loi.includes("60"), r.loi ?? r.raw);
      for (const bad of ["-1", "2,5", "abc", ""]) { r = await them(gd, { kenh: "Thử kênh C", chi_tieu: bad }); kiem(`chỉ tiêu '${bad}': lỗi`, !!r.loi && (await dong("Thử kênh C")).length === 0, r.loi ?? r.raw); }
      r = await them(gd, { kenh: "Thử kênh C", chi_tieu: 3, nhan_vien_id: "00000000-0000-4000-8000-000000000000" });
      kiem("người phụ trách không tồn tại: lỗi", !!r.loi, r.loi ?? r.raw);
      // thêm: đúng quyền
      r = await them(gd, { kenh: "  Thử   kênh C ", chi_tieu: 3, nhan_vien_id: thu.nvId });
      let c = await dong("Thử kênh C");
      kiem("GĐ thêm kênh cho một người: được (gọn khoảng trắng, đã có = chưa nhập)", r.ok && c.length === 1 && c[0].nhan_vien_id === thu.nvId && c[0].chi_tieu === 3 && c[0].thuc_dat == null, r.loi ?? "");
      r = await them(gd, { kenh: "thử KÊNH c", chi_tieu: 9, nhan_vien_id: thu.nvId });
      kiem("thêm trùng (kênh, người, tháng): từ chối, không ghi thêm", !!r.loi && r.loi.includes("đã có") && (await dong("Thử kênh C")).length === 1, r.loi ?? r.raw);
      r = await them(gd, { kenh: "Thử kênh D", chi_tieu: 8, ghi_chu: "Nhóm 2 người: A + B" });
      let d = await dong("Thử kênh D");
      kiem("GĐ thêm dòng nhóm/chung + ghi chú tên thành viên: được", r.ok && d.length === 1 && d[0].nhan_vien_id == null && d[0].ghi_chu === "Nhóm 2 người: A + B", r.loi ?? "");
      r = await them(chu, { kenh: "Thử kênh D", chi_tieu: 1 });
      kiem("thêm trùng dòng nhóm/chung cùng kênh: từ chối", !!r.loi && r.loi.includes("đã có"), r.loi ?? r.raw);
      const idC = c[0].id, idD = d[0].id;
      // sửa
      r = await goiAction(thu, "/bao-cao/kpi", idSua, { id: idC, kenh: "Thử kênh C", chi_tieu: 50, nhan_vien_id: thu.nvId, ghi_chu: "" });
      kiem("người được gán tự sửa chỉ tiêu qua form kênh: từ chối", !!r.loi && (await dong("Thử kênh C"))[0].chi_tieu === 3, r.loi ?? r.raw);
      await db.from("muc_tieu_khach_moi").update({ thuc_dat: 1 }).eq("id", idC);
      r = await goiAction(gd, "/bao-cao/kpi", idSua, { id: idC, kenh: "Thử kênh C2", chi_tieu: 4, nhan_vien_id: thu.nvId, ghi_chu: "ghi chú mới" });
      c = await dong("Thử kênh C2");
      kiem("GĐ đổi tên + chỉ tiêu + ghi chú: được, 'đã có' giữ nguyên", r.ok && c.length === 1 && c[0].chi_tieu === 4 && c[0].thuc_dat === 1 && c[0].ghi_chu === "ghi chú mới", r.loi ?? "");
      r = await goiAction(gd, "/bao-cao/kpi", idSua, { id: idD, kenh: "thử kenh c2", chi_tieu: 8, nhan_vien_id: thu.nvId, ghi_chu: "" });
      kiem("sửa thành tên + người trùng dòng khác: từ chối", !!r.loi && r.loi.includes("đã có"), r.loi ?? r.raw);
      r = await goiAction(gd, "/bao-cao/kpi", idSua, { id: idC, kenh: "Thử kênh C2", chi_tieu: 4, nhan_vien_id: thu.nvId, ghi_chu: "ghi chú mới" });
      kiem("lưu không đổi gì: báo không có thay đổi", !!r.loi && r.loi.includes("Không có thay đổi"), r.loi ?? r.raw);
      r = await goiAction(gd, "/bao-cao/kpi", idSua, { id: idC, kenh: "Thử kênh C2", chi_tieu: 4, nhan_vien_id: mkt.nvId, ghi_chu: "ghi chú mới" });
      c = await dong("Thử kênh C2");
      kiem("GĐ đổi người phụ trách: được, 'đã có' về chưa nhập", r.ok && c[0].nhan_vien_id === mkt.nvId && c[0].thuc_dat == null, r.loi ?? "");
      // xoá
      for (const [tk, ten] of [[thu, "nhân viên"], [mkt, "marketing"]]) { r = await goiAction(tk, "/bao-cao/kpi", idXoa, { id: idD }); kiem(`${ten} xoá dòng nhóm/chung: từ chối`, !!r.loi && (await dong("Thử kênh D")).length === 1, r.loi ?? r.raw); }
      r = await goiAction(mkt, "/bao-cao/kpi", idXoa, { id: idC });
      kiem("người được gán (marketing) tự xoá dòng của mình: từ chối", !!r.loi && (await dong("Thử kênh C2")).length === 1, r.loi ?? r.raw);
      r = await goiAction(gd, "/bao-cao/kpi", idXoa, { id: idC });
      kiem("GĐ xoá dòng một người: được", r.ok && (await dong("Thử kênh C2")).length === 0, r.loi ?? "");
      r = await goiAction(gd, "/bao-cao/kpi", idXoa, { id: idC });
      kiem("xoá dòng đã mất: báo rõ, không lỗi hệ thống", !!r.loi && r.loi.includes("Không thấy"), r.loi ?? r.raw);
      r = await goiAction(chu, "/bao-cao/kpi", idXoa, { id: idD });
      kiem("Chủ xoá dòng nhóm/chung: được", r.ok && (await dong("Thử kênh D")).length === 0, r.loi ?? "");
      // sao chép: tháng 2030-02 đang trống, tháng 2030-01 còn dòng A (thu) và B (nhóm)
      const nguon = await dem(1);
      const sc = (tk, thang) => goiAction(tk, "/bao-cao/kpi", idChep, { chi_nhanh_id: cn, nam: 2030, thang });
      r = await sc(thu, 2);
      kiem("nhân viên sao chép từ tháng trước: từ chối, không ghi", !!r.loi && (await dem(2)) === 0, r.loi ?? r.raw);
      r = await sc(gd, 1);
      kiem("sao chép vào tháng ĐÃ có dòng: từ chối", !!r.loi && r.loi.includes("đã có"), r.loi ?? r.raw);
      r = await sc(gd, 4);
      kiem("sao chép khi tháng trước (2030-03) chưa có gì: báo rõ", !!r.loi && r.loi.includes("chưa có"), r.loi ?? r.raw);
      r = await sc(gd, 2);
      const sao = (await db.from("muc_tieu_khach_moi").select("kenh, thuc_dat, ghi_chu").eq("chi_nhanh_id", cn).eq("nam", 2030).eq("thang", 2)).data ?? [];
      kiem("GĐ sao chép từ tháng trước: đủ dòng, không chép 'đã có', ghi chú chờ xác nhận", r.ok && sao.length === nguon && sao.every((x) => x.thuc_dat == null && x.ghi_chu?.startsWith("Sao chép từ tháng 1/2030, chờ xác nhận")), r.loi ?? `${sao.length}/${nguon}`);
      r = await sc(gd, 2);
      kiem("sao chép lần hai (tháng đã có dòng): từ chối, không nhân đôi", !!r.loi && (await dem(2)) === nguon, r.loi ?? r.raw);
      const [hC2, hT2] = await Promise.all([lay(chu, `${T}&thang=2030-03`), lay(thu, `${T}&thang=2030-03`)]);
      kiem("tháng trống có tháng trước có dòng: Chủ thấy nút 'Sao chép từ tháng 2/2030', thu ngân không", hC2.html.includes("Sao chép từ tháng 2/2030") && !hT2.html.includes("Sao chép từ tháng"));
      const { count: ls } = await db.from("nhat_ky_truy_cap").select("id", { count: "exact", head: true }).in("hanh_dong", ["them_muc_tieu_khach_moi", "sua_kenh_khach_moi", "xoa_kenh_khach_moi", "sao_chep_khach_moi"]).in("nguoi_id", [gd.nvId, chu.nvId]);
      kiem("có nhật ký thêm/sửa/xoá/sao chép", (ls ?? 0) >= 6, String(ls));
    }
  }
} finally {
  const ids = made.map((m) => m.nvId);
  if (ids.length) { await db.from("kpi_xac_nhan_chi_tieu").delete().eq("nam", 2030).in("nhan_vien_id", ids); await db.from("muc_tieu_khach_moi").delete().eq("nam", 2030).in("sua_boi", ids); await db.from("muc_tieu_khach_moi").delete().eq("nam", 2030).in("nhan_vien_id", ids); }
  if (ids.length) { await db.from("muc_tieu_doanh_so").delete().eq("nam", 2030).in("sua_boi", ids); await db.from("muc_tieu_doanh_so").delete().eq("nam", 2030).in("nhan_vien_id", ids); }
  await db.from("muc_tieu_nam").delete().eq("nam", 2030).in("sua_boi", ids);
  await db.from("muc_tieu_lich_su").delete().eq("nam", 2030).in("nguoi_id", ids);
  if (ids.length) await db.from("nhat_ky_truy_cap").delete().in("nguoi_id", ids);
  for (const m of made) {
    let r; for (let k = 0; k < 3; k++) { r = await db.from("nhan_vien").delete().eq("id", m.nvId); if (!r.error) break; await new Promise((x) => setTimeout(x, 2000)); }
    if (r.error) { await db.from("nhan_vien").update({ hoat_dong: false }).eq("id", m.nvId); console.error("CẢNH BÁO: chưa xoá được nhân viên tạm", m.nvId, r.error.message, "→ đã khoá"); }
    await db.auth.admin.deleteUser(m.uid);
  }
  const { count } = await db.from("muc_tieu_doanh_so").select("id", { count: "exact", head: true }).eq("nam", 2030);
  console.log(`\nKết quả: ${ok} đạt, ${hong} hỏng. Dòng muc_tieu_doanh_so năm 2030 còn lại: ${count} (phải bằng số có sẵn trước khi thử, ban đầu ${truoc2030})`);
}

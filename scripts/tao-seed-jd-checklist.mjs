// Sinh migration nạp JD + checklist mẫu + danh mục chỉ số gọi cho chi nhánh Vinh từ JSON rà soát Drive (29/11/2026).
// Chạy: node scripts/tao-seed-jd-checklist.mjs   → ghi supabase/migrations/0363_nap_jd_checklist_vinh.sql
// Idempotent: on conflict do nothing (chạy lại KHÔNG đè phần quản lý đã sửa trên phần mềm). Không có chế tài tiền; không bịa chỉ tiêu (chỉ số "chưa có" giữ nguyên chữ của tài liệu).
import { readFileSync, writeFileSync } from "node:fs";
import { BANG_DO_TU_DONG, hanGioTuGio, tanSuatTuGio } from "../src/lib/jd-checklist-seed.ts";

const VINH = "65636a91-511f-449c-a57a-1c53382bd8f4";
const nguon = JSON.parse(readFileSync("supabase/seed/jd-checklist-nguon-drive-29-11-2026.json", "utf8"));
const MA_PHAN_MEM = { CG01: "goi_cuoc", CG02: "goi_cuoc", CG03: "goi_cuoc", CG04: "goi_phut", CG09: "goi_lich", CG15: "goi_cskh" };

const jd = nguon.jd.map((j) => ({
  chi_nhanh_id: VINH, ma: j.vai, chuc_danh: j.chuc_danh, muc_dich: j.muc_dich, nhiem_vu: j.nhiem_vu, quyen_han: j.quyen_han, kpi: j.kpi, bao_cao_cho: j.bao_cao_cho,
  nguon: j.nguon, trang_thai: j.vai === "le_tan_cu" ? "chi_doi_chieu" : "du_thao_2027",
}));
const checklist = [];
for (const c of nguon.checklist) {
  c.muc.forEach((m, i) => {
    const tan = tanSuatTuGio(m.gio);
    checklist.push({
      chi_nhanh_id: VINH, vai: c.vai, thu_tu: i, gio: m.gio, han_gio: hanGioTuGio(m.gio, tan, c.vai), noi_dung: m.noi_dung, bat_buoc: !!m.bat_buoc, tan_suat: tan,
      tu_do_so_lieu: !!m.tu_do_so_lieu, do_bang: BANG_DO_TU_DONG[c.vai]?.[i] ?? null, nguon: c.nguon,
    });
  });
}
const chiSo = nguon.chi_so_goi.map((x, i) => ({ ma: x.ma, thu_tu: i, ten: x.ten, dinh_nghia: x.dinh_nghia, ap_dung: x.ap_dung, chi_tieu_mac_dinh: x.chi_tieu_mac_dinh, nguon: x.nguon, chi_so_phan_mem: MA_PHAN_MEM[x.ma] ?? null }));

const lit = (o) => `$j$${JSON.stringify(o)}$j$::jsonb`;
const sql = `-- 0363 — NẠP JD, checklist mẫu và danh mục chỉ số gọi cho chi nhánh Vinh (SINH TỰ ĐỘNG bằng scripts/tao-seed-jd-checklist.mjs từ supabase/seed/jd-checklist-nguon-drive-29-11-2026.json; đừng sửa tay).
-- Nguồn: MSC Group - Sơ đồ tổ chức & Mô tả công việc 2027 (DỰ THẢO, chờ duyệt, áp dụng từ 01/01/2027); Checklist Tư vấn / Trị liệu 2023; KPI T11/2026; MTCV Lễ tân 2019-2020 (chỉ đối chiếu).
-- Idempotent: on conflict do nothing → chạy lại không đè chỗ đã sửa trên phần mềm. Không có chế tài phạt tiền (chưa chốt). Chỉ tiêu bỏ trống trong tài liệu giữ chữ "chưa có", không tự đặt số.
insert into public.mo_ta_cong_viec (chi_nhanh_id, ma, chuc_danh, muc_dich, nhiem_vu, quyen_han, kpi, bao_cao_cho, nguon, trang_thai)
select x.chi_nhanh_id, x.ma, x.chuc_danh, x.muc_dich, x.nhiem_vu, x.quyen_han, x.kpi, x.bao_cao_cho, x.nguon, x.trang_thai
  from jsonb_to_recordset(${lit(jd)}) as x (chi_nhanh_id uuid, ma text, chuc_danh text, muc_dich text, nhiem_vu jsonb, quyen_han jsonb, kpi jsonb, bao_cao_cho text, nguon text, trang_thai text)
 where exists (select 1 from public.chi_nhanh c where c.id = x.chi_nhanh_id)
on conflict (chi_nhanh_id, ma) do nothing;

insert into public.checklist_mau (chi_nhanh_id, vai, thu_tu, gio, han_gio, noi_dung, bat_buoc, tan_suat, tu_do_so_lieu, do_bang, nguon)
select x.chi_nhanh_id, x.vai, x.thu_tu, x.gio, x.han_gio, x.noi_dung, x.bat_buoc, x.tan_suat, x.tu_do_so_lieu, x.do_bang, x.nguon
  from jsonb_to_recordset(${lit(checklist)}) as x (chi_nhanh_id uuid, vai text, thu_tu int, gio text, han_gio text, noi_dung text, bat_buoc boolean, tan_suat text, tu_do_so_lieu boolean, do_bang text, nguon text)
 where exists (select 1 from public.chi_nhanh c where c.id = x.chi_nhanh_id)
on conflict (chi_nhanh_id, vai, thu_tu) do nothing;

insert into public.chi_so_goi (ma, thu_tu, ten, dinh_nghia, ap_dung, chi_tieu_mac_dinh, nguon, chi_so_phan_mem)
select x.ma, x.thu_tu, x.ten, x.dinh_nghia, x.ap_dung, x.chi_tieu_mac_dinh, x.nguon, x.chi_so_phan_mem
  from jsonb_to_recordset(${lit(chiSo)}) as x (ma text, thu_tu int, ten text, dinh_nghia text, ap_dung text, chi_tieu_mac_dinh text, nguon text, chi_so_phan_mem text)
on conflict (ma) do nothing;

select public.khoa_tat_ca_bang();
`;
writeFileSync("supabase/migrations/0363_nap_jd_checklist_vinh.sql", sql);
const dem = (k) => checklist.filter(k).length;
console.log(`JD ${jd.length} · checklist ${checklist.length} mục (${new Set(checklist.map((c) => c.vai)).size} vai; bắt buộc hằng ngày: ${dem((c) => c.bat_buoc && c.tan_suat === "hang_ngay")}; tự đo thật: ${dem((c) => c.do_bang)}; tài liệu ghi tự đo: ${dem((c) => c.tu_do_so_lieu)}) · chỉ số gọi ${chiSo.length} (nối phần mềm: ${chiSo.filter((c) => c.chi_so_phan_mem).length})`);
for (const c of checklist) console.log(c.vai.padEnd(18), String(c.thu_tu).padStart(2), c.tan_suat.padEnd(9), (c.han_gio ?? "-").padEnd(5), c.bat_buoc ? "BB" : "  ", c.do_bang ?? "tick", "|", c.gio.slice(0, 40), "|", c.noi_dung.slice(0, 40));

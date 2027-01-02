import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { kiemChuyenNganSach, kiemDaoChi, nguonThucChi, thucChiKhoan, tinhKhoan, tongNganSach, trungNguonKhoan, type NguoiThaoTac } from "@/lib/mkt-quan-tri";

// Quản trị Marketing P1 (migration 0487–0490): Ngân sách, Kho tài nguyên, SOP, Đề xuất & phê duyệt. Số liệu giả, tròn.
const QT: NguoiThaoTac = { nhanVienId: "ql", vaiTro: "marketing", quanTri: true, duyet: true, sua: true };
const NV: NguoiThaoTac = { nhanVienId: "nv", vaiTro: "marketing", quanTri: false, duyet: false, sua: true };
const CHU: NguoiThaoTac = { nhanVienId: "chu", vaiTro: "chu", quanTri: false, duyet: false, sua: false };

/** Kiểm chung cho migration P1: không begin/commit, có lock_timeout + khoá bảng, không đụng dữ liệu cũ. */
function kiemMigration(tep: string, bangCuDuocAlter: string[] = []) {
  const sql = readFileSync(join(__dirname, "../supabase/migrations", tep), "utf8");
  const code = sql.replace(/--.*$/gm, "");
  expect(/^\s*(begin|commit)\s*;/im.test(code)).toBe(false);
  expect(sql).toContain("set local lock_timeout");
  expect(sql.trim().split("\n").slice(-2).join("\n")).toContain("select public.khoa_tat_ca_bang();");
  expect([...new Set([...code.matchAll(/^alter table public\.(\w+)/gm)].map((m) => m[1]))]).toEqual(bangCuDuocAlter);
  expect(/\b(update|delete from|truncate)\s+public\./i.test(code)).toBe(false);
  expect(/\bdrop\s+(table|column)\b/i.test(code)).toBe(false);
  // Không chạm bảng kế toán / sổ quỹ.
  expect(/\bpublic\.(thanh_toan|phieu_chi|so_quy|cong_no)\b/i.test(code)).toBe(false);
  return code;
}

describe("ngân sách (đặc tả 9)", () => {
  it("luồng trạng thái: nháp → gửi → duyệt / từ chối / trả về → cam kết → đóng", () => {
    const o = (x: Partial<Parameters<typeof kiemChuyenNganSach>[2]> = {}) => ({ ng: QT, laNguoiDeXuat: false, camKet: null, lyDo: "", ...x });
    expect(kiemChuyenNganSach("nhap", "da_gui", o({ ng: NV, laNguoiDeXuat: true }))).toEqual({ ok: true });
    expect("loi" in kiemChuyenNganSach("nhap", "da_gui", o({ ng: NV }))).toBe(true);
    expect(kiemChuyenNganSach("da_gui", "da_duyet", o())).toEqual({ ok: true });
    expect("loi" in kiemChuyenNganSach("da_gui", "da_duyet", o({ ng: NV }))).toBe(true);
    expect("loi" in kiemChuyenNganSach("da_gui", "tu_choi", o())).toBe(true); // thiếu lý do
    expect(kiemChuyenNganSach("da_gui", "tu_choi", o({ lyDo: "Chưa có báo giá" }))).toEqual({ ok: true });
    expect("loi" in kiemChuyenNganSach("da_duyet", "da_cam_ket", o())).toBe(true); // chưa có cam kết
    expect(kiemChuyenNganSach("da_duyet", "da_cam_ket", o({ camKet: 1000 }))).toEqual({ ok: true });
    expect(kiemChuyenNganSach("da_cam_ket", "da_dong", o())).toEqual({ ok: true });
    expect("loi" in kiemChuyenNganSach("nhap", "da_duyet", o())).toBe(true);
    expect("loi" in kiemChuyenNganSach("tu_choi", "nhap", o())).toBe(true);
  });
  it("không tự duyệt khoản mình đề xuất (kể cả quản trị / Sếp)", () => {
    expect(kiemChuyenNganSach("da_gui", "da_duyet", { ng: QT, laNguoiDeXuat: true, camKet: null, lyDo: "" })).toEqual({ loi: "Không tự duyệt khoản ngân sách mình đề xuất." });
    expect("loi" in kiemChuyenNganSach("da_gui", "da_duyet", { ng: CHU, laNguoiDeXuat: true, camKet: null, lyDo: "" })).toBe(true);
    expect(kiemChuyenNganSach("da_gui", "da_duyet", { ng: CHU, laNguoiDeXuat: false, camKet: null, lyDo: "" })).toEqual({ ok: true });
  });
  it("thực chi: Ads từ chi phí QC của chiến dịch trong tháng; Outsource chỉ thanh toán đã trả; khác = ghi − đảo", () => {
    const qc = [{ ngay: "2027-01-05", chien_dich_id: "c1", chi_phi: 300 }, { ngay: "2027-01-20", chien_dich_id: "c1", chi_phi: 200 }, { ngay: "2027-02-01", chien_dich_id: "c1", chi_phi: 999 }, { ngay: "2027-01-05", chien_dich_id: "c2", chi_phi: 50 }];
    const osTt = [{ hop_dong_id: "h1", so_tien: 400, trang_thai: "da_tra" }, { hop_dong_id: "h1", so_tien: 600, trang_thai: "da_duyet" }, { hop_dong_id: "h1", so_tien: 100, trang_thai: "huy" }];
    const chi = [{ khoan_id: "k3", loai: "ghi", so_tien: 700 }, { khoan_id: "k3", loai: "ghi", so_tien: 100 }, { khoan_id: "k3", loai: "dao", so_tien: 100 }];
    const src = { qc, osTt, chi };
    expect(thucChiKhoan({ id: "k1", loai_chi: "ads", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-01-01" }, src)).toBe(500);
    expect(thucChiKhoan({ id: "k2", loai_chi: "outsource", chien_dich_id: null, hop_dong_id: "h1", thang: "2027-01-01" }, src)).toBe(400);
    expect(thucChiKhoan({ id: "k3", loai_chi: "koc", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-01-01" }, src)).toBe(700);
    expect([nguonThucChi("ads"), nguonThucChi("outsource"), nguonThucChi("pr")]).toEqual(["quang_cao", "outsource", "ghi_nhan"]);
  });
  it("không cộng trùng nguồn: một khoản Ads / chiến dịch / tháng, một khoản Outsource / hợp đồng (U11)", () => {
    const ds = [
      { id: "a", loai_chi: "ads", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-01-01", trang_thai: "da_duyet" },
      { id: "b", loai_chi: "outsource", chien_dich_id: null, hop_dong_id: "h1", thang: "2027-01-01", trang_thai: "nhap" },
      { id: "c", loai_chi: "ads", chien_dich_id: "c2", hop_dong_id: null, thang: "2027-01-01", trang_thai: "tu_choi" },
    ];
    expect(trungNguonKhoan({ loai_chi: "ads", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-01-01" }, ds)).toBe(true);
    expect(trungNguonKhoan({ loai_chi: "ads", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-02-01" }, ds)).toBe(false);
    expect(trungNguonKhoan({ id: "a", loai_chi: "ads", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-01-01" }, ds)).toBe(false); // sửa chính nó
    expect(trungNguonKhoan({ loai_chi: "ads", chien_dich_id: "c2", hop_dong_id: null, thang: "2027-01-01" }, ds)).toBe(false); // khoản cũ đã từ chối
    expect(trungNguonKhoan({ loai_chi: "outsource", chien_dich_id: null, hop_dong_id: "h1", thang: "2027-03-01" }, ds)).toBe(true);
    expect(trungNguonKhoan({ loai_chi: "koc", chien_dich_id: "c1", hop_dong_id: null, thang: "2027-01-01" }, ds)).toBe(false);
  });
  it("còn ngân sách / còn khả dụng sau cam kết / vượt / dự toán 0 ⇒ N/A", () => {
    expect(tinhKhoan({ du_toan: 1000, cam_ket: 800, trang_thai: "da_cam_ket" }, 300)).toMatchObject({ duToanDuyet: 1000, conNganSach: 700, camKetChuaTra: 500, conKhaDung: 200, suDung: 30, vuot: false, daTraDu: false });
    expect(tinhKhoan({ du_toan: 1000, cam_ket: 1200, trang_thai: "da_cam_ket" }, 300)).toMatchObject({ conKhaDung: -200, vuot: true });
    expect(tinhKhoan({ du_toan: 1000, cam_ket: 500, trang_thai: "da_dong" }, 600)).toMatchObject({ camKetChuaTra: 0, conKhaDung: 400, daTraDu: true });
    expect(tinhKhoan({ du_toan: 1000, cam_ket: null, trang_thai: "da_gui" }, 100)).toMatchObject({ duToanDuyet: null, conNganSach: null, conKhaDung: null, vuot: false });
    expect(tinhKhoan({ du_toan: 0, cam_ket: null, trang_thai: "da_duyet" }, 100)).toMatchObject({ suDung: null, vuot: true });
    const t = tongNganSach([tinhKhoan({ du_toan: 1000, cam_ket: 800, trang_thai: "da_cam_ket" }, 300), tinhKhoan({ du_toan: 500, cam_ket: null, trang_thai: "nhap" }, 0)]);
    expect(t).toEqual({ duToanDuyet: 1000, thucChi: 300, camKetChuaTra: 500, conNganSach: 700, conKhaDung: 200, vuot: 0 });
  });
  it("đảo đợt chi: chỉ dòng ghi chưa đảo, cần lý do", () => {
    expect(kiemDaoChi({ id: 1, loai: "ghi" }, new Set(), "Ghi nhầm")).toEqual({ ok: true });
    expect("loi" in kiemDaoChi({ id: 1, loai: "ghi" }, new Set([1]), "Ghi nhầm")).toBe(true);
    expect("loi" in kiemDaoChi({ id: 2, loai: "dao" }, new Set(), "x")).toBe(true);
    expect("loi" in kiemDaoChi({ id: 1, loai: "ghi" }, new Set(), " ")).toBe(true);
  });
  it("migration 0487: chỉ bảng mới, có chặn trùng nguồn Ads / Outsource", () => {
    const code = kiemMigration("0487_mkt_ngan_sach.sql");
    expect(code).toMatch(/create unique index if not exists mkt_ns_khoan_ads_mot on public\.mkt_ns_khoan \(chien_dich_id, thang\) where loai_chi = 'ads'/);
    expect(code).toMatch(/create unique index if not exists mkt_ns_khoan_os_mot on public\.mkt_ns_khoan \(hop_dong_id\) where loai_chi = 'outsource'/);
    expect(code).toMatch(/mkt_ns_chi_chi_them before update or delete on public\.mkt_ns_chi/);
  });
});

import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  anChiPhiDeXuat, banMoiNhat, chuBuocSop, duocDuyetDeXuat, duocGanDeXuat, kiemChuyenDeXuat, suaDuocDeXuat, xemDuocDeXuat, docBuocSop, docThe, dungViecTuSop, hanCacBuoc, kiemChuyenSop, duocSuaTaiNguyen, duocTaiTaiNguyen, duocXemTaiNguyen, hetHanQuyenSuDung, khopTimTaiNguyen, kiemChuyenNganSach, kiemDaoChi, kiemTraTepTaiNguyen, nguonThucChi,
  canChuDuyet, capHieuLuc, congNgayLamViec, docNguong, duocTaiLenTaiNguyen, quyenHieuLucTaiNguyen, thucChiKhoan, tinhKhoan, tongNganSach, trungNguonKhoan, type NguoiThaoTac,
} from "@/lib/mkt-quan-tri";
import { NHOM_QUYEN, quyenHieuLuc } from "@/lib/quyen";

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
  expect(/\b(update|delete from|truncate)\s+public\.(?!mkt_(ns|tai_nguyen|sop|de_xuat))/i.test(code)).toBe(false); // chỉ hàm của bảng mới P1 được update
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
    expect("loi" in kiemChuyenNganSach("da_gui", "da_duyet", { ng: CHU, laNguoiDeXuat: true, camKet: null, lyDo: "" })).toBe(true); // không có tiền ⇒ không cần Chủ ⇒ cấm tự duyệt
    expect(kiemChuyenNganSach("da_gui", "da_duyet", { ng: CHU, laNguoiDeXuat: false, camKet: null, lyDo: "" })).toEqual({ ok: true });
  });
  it("ngưỡng Sếp duyệt (mặc định 0 đ): có tiền ⇒ chỉ Chủ; Chủ tự duyệt khoản mình (tuDuyet); người khác vẫn cấm tự duyệt", () => {
    const o = (x: Partial<Parameters<typeof kiemChuyenNganSach>[2]> = {}) => ({ ng: QT, laNguoiDeXuat: false, camKet: null, lyDo: "", duToan: 1000, nguong: 0, ...x });
    expect("loi" in kiemChuyenNganSach("da_gui", "da_duyet", o())).toBe(true); // quản trị không duyệt được khoản có tiền
    expect("loi" in kiemChuyenNganSach("da_gui", "tu_choi", o({ lyDo: "x" }))).toBe(true);
    expect(kiemChuyenNganSach("da_gui", "da_duyet", o({ ng: CHU }))).toEqual({ ok: true });
    expect(kiemChuyenNganSach("da_gui", "da_duyet", o({ ng: CHU, laNguoiDeXuat: true }))).toEqual({ ok: true, tuDuyet: true });
    expect(kiemChuyenNganSach("da_gui", "da_duyet", o({ duToan: 0 }))).toEqual({ ok: true }); // 0 đ không vượt ngưỡng 0
    expect(kiemChuyenNganSach("da_gui", "da_duyet", o({ nguong: 5000 }))).toEqual({ ok: true });
    expect("loi" in kiemChuyenNganSach("da_gui", "da_duyet", o({ nguong: 5000, laNguoiDeXuat: true }))).toBe(true);
    expect("loi" in kiemChuyenNganSach("da_gui", "da_duyet", o({ ng: CHU, laNguoiDeXuat: true, nguong: 5000 }))).toBe(true); // dưới ngưỡng: Chủ cũng không tự duyệt
    expect([docNguong(null), docNguong(""), docNguong("abc"), docNguong("0"), docNguong("2000000")]).toEqual([0, 0, 0, 0, 2000000]);
    expect([canChuDuyet(null, 0), canChuDuyet(0, 0), canChuDuyet(1, 0), canChuDuyet(5000, 5000)]).toEqual([false, false, true, false]);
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
  it("migration 0487: chỉ bảng mới + một dòng cài đặt ngưỡng mặc định 0, có chặn trùng nguồn Ads / Outsource", () => {
    const code = kiemMigration("0487_mkt_ngan_sach.sql");
    expect(code).toMatch(/insert into public\.cau_hinh \(khoa, gia_tri, ghi_chu\) values\s+\('mkt\.nguong_chu_duyet', '0',[^;]*on conflict \(khoa\) do nothing;/);
    expect(code).toMatch(/or duyet_boi <> de_xuat_boi or tu_duyet\)/);
    expect(code).toMatch(/create unique index if not exists mkt_ns_khoan_ads_mot on public\.mkt_ns_khoan \(chien_dich_id, thang\) where loai_chi = 'ads'/);
    expect(code).toMatch(/create unique index if not exists mkt_ns_khoan_os_mot on public\.mkt_ns_khoan \(hop_dong_id\) where loai_chi = 'outsource'/);
    expect(code).toMatch(/mkt_ns_chi_chi_them before update or delete on public\.mkt_ns_chi/);
  });
});

describe("kho tài nguyên (đặc tả 11)", () => {
  const tn = (o: Partial<Parameters<typeof duocTaiTaiNguyen>[0]> = {}) => ({ quyen: "phong", tu_lieu_khach: false, chu_so_huu_id: "nv", tao_boi: "nv", han_quyen_su_dung: null, ...o });
  const NV2: NguoiThaoTac = { ...NV, nhanVienId: "nv2" };
  const CHI_XEM: NguoiThaoTac = { nhanVienId: "x", vaiTro: "chi_xem", quanTri: false, duyet: false, sua: false };
  it("tư liệu khách hàng không bao giờ để cả phòng xem", () => {
    expect(quyenHieuLucTaiNguyen("phong", true)).toBe("quan_tri");
    expect(quyenHieuLucTaiNguyen("rieng", true)).toBe("quan_tri");
    expect(quyenHieuLucTaiNguyen("phong", false)).toBe("phong");
    // Dữ liệu cũ lỡ để 'phong' + tư liệu khách (DB đã chặn) vẫn bị coi là chỉ quản trị.
    expect(duocXemTaiNguyen(tn({ tu_lieu_khach: true }), NV2)).toBe(false);
    expect(duocXemTaiNguyen(tn({ tu_lieu_khach: true }), QT)).toBe(true);
    // Người đưa lên (chủ sở hữu) cũng mất quyền xem / tải / sửa; chỉ trưởng marketing + Chủ.
    expect(duocXemTaiNguyen(tn({ tu_lieu_khach: true, quyen: "rieng" }), NV)).toBe(false);
    expect(duocTaiTaiNguyen(tn({ tu_lieu_khach: true, quyen: "quan_tri" }), NV, "2027-01-02")).toBe(false);
    expect(duocTaiTaiNguyen(tn({ tu_lieu_khach: true, quyen: "quan_tri" }), CHU, "2027-01-02")).toBe(true);
    expect(duocSuaTaiNguyen(tn({ tu_lieu_khach: true }), NV)).toBe(false);
    expect(duocSuaTaiNguyen(tn({ tu_lieu_khach: true }), QT)).toBe(true);
  });
  it("xem theo quyền truy cập; quyền lạ coi như chỉ quản trị", () => {
    expect(duocXemTaiNguyen(tn(), NV2)).toBe(true);
    expect(duocXemTaiNguyen(tn({ quyen: "quan_tri" }), NV2)).toBe(false);
    expect(duocXemTaiNguyen(tn({ quyen: "quan_tri" }), CHU)).toBe(true);
    expect(duocXemTaiNguyen(tn({ quyen: "rieng" }), NV)).toBe(true);
    expect(duocXemTaiNguyen(tn({ quyen: "rieng" }), NV2)).toBe(false);
    expect(duocXemTaiNguyen(tn({ quyen: "rieng", chu_so_huu_id: null, tao_boi: "nv2" }), NV2)).toBe(true);
    expect(duocXemTaiNguyen(tn({ quyen: "khac" }), NV2)).toBe(false);
  });
  it("tải: cần xem được + (chủ sở hữu / quyền sửa / quản trị); hết hạn quyền sử dụng chỉ quản trị", () => {
    expect(duocTaiTaiNguyen(tn(), NV2, "2027-01-02")).toBe(true);
    expect(duocTaiTaiNguyen(tn(), CHI_XEM, "2027-01-02")).toBe(false);
    expect(duocTaiTaiNguyen(tn({ han_quyen_su_dung: "2027-01-01" }), NV, "2027-01-02")).toBe(false);
    expect(duocTaiTaiNguyen(tn({ han_quyen_su_dung: "2027-01-02" }), NV, "2027-01-02")).toBe(true);
    expect(duocTaiTaiNguyen(tn({ han_quyen_su_dung: "2027-01-01" }), QT, "2027-01-02")).toBe(true);
    expect(hetHanQuyenSuDung(null, "2027-01-02")).toBe(false);
    expect([duocSuaTaiNguyen(tn(), NV), duocSuaTaiNguyen(tn(), NV2), duocSuaTaiNguyen(tn(), QT)]).toEqual([true, false, true]);
  });
  it("quyền riêng mkt.tai_tai_nguyen: chỉ khi danh sách riêng ghi rõ; Chủ / quản trị luôn tải lên được; Nhà đầu tư / Chỉ xem không bao giờ", () => {
    expect(quyenHieuLuc("marketing", null)).not.toContain("mkt.tai_tai_nguyen");
    expect(quyenHieuLuc("marketing", ["mkt.xem", "mkt.sua"])).not.toContain("mkt.tai_tai_nguyen");
    expect(quyenHieuLuc("marketing", ["mkt.xem", "mkt.tai_tai_nguyen"])).toContain("mkt.tai_tai_nguyen");
    expect(quyenHieuLuc("chi_xem", ["mkt.xem", "mkt.tai_tai_nguyen"])).not.toContain("mkt.tai_tai_nguyen");
    expect(quyenHieuLuc("nha_dau_tu", ["mkt.xem", "mkt.tai_tai_nguyen"])).not.toContain("mkt.tai_tai_nguyen");
    expect(NHOM_QUYEN.find((g) => g.nhom === "Marketing")!.muc.some((m) => m.ma === "mkt.tai_tai_nguyen")).toBe(true);
    expect([duocTaiLenTaiNguyen(NV), duocTaiLenTaiNguyen({ ...NV, taiLen: true }), duocTaiLenTaiNguyen(QT), duocTaiLenTaiNguyen(CHU)]).toEqual([false, true, true, true]);
  });
  it("tệp: chỉ ảnh / PDF ≤ 10 MB", () => {
    expect(kiemTraTepTaiNguyen("a.png", 1000)).toBeNull();
    expect(kiemTraTepTaiNguyen("a.PDF", 10 * 1024 * 1024)).toBeNull();
    expect(kiemTraTepTaiNguyen("a.mp4", 1000)).toMatch(/link/);
    expect(kiemTraTepTaiNguyen("a.jpg", 10 * 1024 * 1024 + 1)).toMatch(/10 MB/);
    expect(kiemTraTepTaiNguyen("a.jpg", 0)).toMatch(/rỗng/);
  });
  it("phiên bản: lấy bản mới nhất mỗi nhóm, bản cũ giữ lại", () => {
    const r = banMoiNhat([{ id: "a", goc_id: null, phien_ban: 1 }, { id: "b", goc_id: "a", phien_ban: 3 }, { id: "c", goc_id: "a", phien_ban: 2 }, { id: "d", goc_id: null, phien_ban: 1 }]);
    expect(r.map((x) => [x.moi.id, x.cu.map((c) => c.id)])).toEqual([["b", ["c", "a"]], ["d", []]]);
  });
  it("thẻ + tìm không dấu", () => {
    expect(docThe("Trị nám, #Laser, laser, , before-after")).toEqual(["trị nám", "laser", "before-after"]);
    const t = { ten: "Ảnh trước sau trị nám", ma: "TN00001", the: ["laser"], dich_vu: "Điều trị da" };
    expect(khopTimTaiNguyen(t, "tri nam")).toBe(true);
    expect(khopTimTaiNguyen(t, "laser dieu tri")).toBe(true);
    expect(khopTimTaiNguyen(t, "video")).toBe(false);
    expect(khopTimTaiNguyen(t, "  ")).toBe(true);
  });
  it("migration 0488: chỉ bảng mới, kho riêng tư không ghi đè, tư liệu khách không để cả phòng", () => {
    const code = kiemMigration("0488_mkt_tai_nguyen.sql");
    expect(code).toMatch(/check \(not tu_lieu_khach or quyen = 'quan_tri'\)/);
    expect(code).toMatch(/values \('mkt-tai-nguyen', 'mkt-tai-nguyen', false,/);
    expect(code).toMatch(/on conflict \(id\) do nothing/);
    expect(code).toMatch(/mkt_tai_nguyen_tai_chi_them before update or delete/);
  });
});

describe("quy trình & SOP (đặc tả 11)", () => {
  const MAU = "Viết bài | content | 8 | Đúng brief; Có CTA\nThiết kế ảnh | Designer | 12 | Đúng key visual\nDuyệt cuối | quan_ly |  | ";
  it("đọc bước: vai trò theo mã hoặc tên, SLA giờ, checklist; đọc ngược lại được", () => {
    const r = docBuocSop(MAU);
    expect("buoc" in r && r.buoc).toEqual([
      { ten: "Viết bài", vai_tro: "content", sla_gio: 8, checklist: ["Đúng brief", "Có CTA"] },
      { ten: "Thiết kế ảnh", vai_tro: "design", sla_gio: 12, checklist: ["Đúng key visual"] },
      { ten: "Duyệt cuối", vai_tro: "quan_ly", sla_gio: null, checklist: [] },
    ]);
    if ("buoc" in r) expect(docBuocSop(chuBuocSop(r.buoc))).toEqual(r);
    expect("loi" in docBuocSop("")).toBe(true);
    expect(docBuocSop("A | thu_ky | 1")).toMatchObject({ loi: expect.stringMatching(/vai trò/) });
    expect(docBuocSop("A | content | -2")).toMatchObject({ loi: expect.stringMatching(/SLA/) });
  });
  it("ngày làm việc: bỏ T7, CN và ngày lễ", () => {
    const le = new Set(["2027-01-11"]);
    expect(congNgayLamViec("2027-01-08", 1)).toBe("2027-01-11"); // thứ Sáu + 1 ⇒ thứ Hai
    expect(congNgayLamViec("2027-01-08", 1, le)).toBe("2027-01-12"); // thứ Hai nghỉ lễ
    expect(congNgayLamViec("2027-01-09", 0)).toBe("2027-01-11"); // bắt đầu thứ Bảy ⇒ thứ Hai
    expect(hanCacBuoc("2027-01-07", [{ sla_gio: 8 }, { sla_gio: 16 }], le)).toEqual(["2027-01-08", "2027-01-13"]);
  });
  it("hạn từng bước = bắt đầu + SLA cộng dồn (8 giờ = 1 ngày, làm tròn lên)", () => {
    expect(hanCacBuoc("2027-01-04", [{ sla_gio: 8 }, { sla_gio: 12 }, { sla_gio: null }, { sla_gio: 5 }])).toEqual(["2027-01-05", "2027-01-07", "2027-01-07", "2027-01-08"]);
  });
  it("duyệt: quản trị, không tự duyệt bản mình soạn; trả về cần lý do", () => {
    expect(kiemChuyenSop("nhap", "cho_duyet", { ng: NV, laNguoiSoan: true, lyDo: "" })).toEqual({ ok: true });
    expect("loi" in kiemChuyenSop("nhap", "cho_duyet", { ng: NV, laNguoiSoan: false, lyDo: "" })).toBe(true);
    expect(kiemChuyenSop("cho_duyet", "hieu_luc", { ng: QT, laNguoiSoan: false, lyDo: "" })).toEqual({ ok: true });
    expect(kiemChuyenSop("cho_duyet", "hieu_luc", { ng: QT, laNguoiSoan: true, lyDo: "" })).toEqual({ loi: "Không tự duyệt phiên bản SOP mình soạn." });
    expect("loi" in kiemChuyenSop("cho_duyet", "hieu_luc", { ng: NV, laNguoiSoan: false, lyDo: "" })).toBe(true);
    expect("loi" in kiemChuyenSop("cho_duyet", "nhap", { ng: QT, laNguoiSoan: false, lyDo: "" })).toBe(true);
    expect("loi" in kiemChuyenSop("hieu_luc", "nhap", { ng: QT, laNguoiSoan: false, lyDo: "x" })).toBe(true);
  });
  it("tạo việc từ SOP: việc gốc + từng bước, người theo vai trò, ghi phiên bản áp dụng trong brief", () => {
    const r = docBuocSop(MAU);
    if (!("buoc" in r)) throw new Error("mẫu sai");
    const ds = dungViecTuSop({ sop: { ma: "SOP001", ten: "Bài đăng", loai_viec: "content", nguoi_duyet_id: "ql" }, phienBan: 2, buoc: r.buoc, tieuDe: "Bài tháng 1", batDau: "2027-01-04", brief: null, chienDichId: "c1", nguoiTheoVai: { content: "nv", design: "ds" } });
    expect(ds).toHaveLength(4);
    expect(ds[0]).toMatchObject({ tieu_de: "Bài tháng 1", loai: "content", bat_buoc: false, nguoi_lam_id: null, han: "2027-01-07", chien_dich_id: "c1" });
    expect(ds[0].brief).toContain("SOP SOP001 · Bài đăng · phiên bản V2");
    expect(ds.slice(1).map((d) => [d.loai, d.nguoi_lam_id, d.bat_dau, d.han, d.nguoi_duyet_id])).toEqual([
      ["content", "nv", "2027-01-04", "2027-01-05", "ql"], ["design", "ds", "2027-01-05", "2027-01-07", "ql"], ["khac", null, "2027-01-07", "2027-01-07", "ql"],
    ]);
    expect(ds[1].brief).toContain("- [ ] Có CTA");
    expect(ds.every((d) => d.han >= d.bat_dau)).toBe(true);
  });
  it("migration 0489: khoá nội dung phiên bản, một bản hiệu lực, tạo việc không trùng, không thêm cột mkt_viec", () => {
    const code = kiemMigration("0489_mkt_sop.sql");
    expect(code).toMatch(/create unique index if not exists mkt_sop_phien_ban_hieu_luc_mot on public\.mkt_sop_phien_ban \(sop_id\) where trang_thai = 'hieu_luc'/);
    expect(code).toMatch(/select viec_goc_id into v_goc from public\.mkt_sop_ap_dung where id = p_khoa;\s+if found then return v_goc; end if;/);
    expect(code).toMatch(/Không tự duyệt phiên bản SOP mình soạn/);
    expect(code).toMatch(/revoke all on function public\.mkt_tao_viec_tu_sop\(uuid, uuid, jsonb, uuid\) from public, anon, authenticated/);
  });
});

describe("đề xuất & phê duyệt (đặc tả 11, 12)", () => {
  const TP: NguoiThaoTac = { nhanVienId: "tp", vaiTro: "marketing", quanTri: true, duyet: false, sua: true }; // trưởng phòng Tiếp thị
  const QT2: NguoiThaoTac = { ...QT, nhanVienId: "ql2" };
  const o = (ng: NguoiThaoTac, laNguoiGui: boolean, cap = "quan_ly", ghiChu = "") => ({ ng, laNguoiGui, cap, ghiChu });
  it("cấp quản lý: Sếp hoặc quản trị phòng duyệt; cấp Sếp: chỉ Sếp; không ai tự duyệt", () => {
    expect([duocDuyetDeXuat("quan_ly", QT, false), duocDuyetDeXuat("quan_ly", CHU, false), duocDuyetDeXuat("quan_ly", NV, false)]).toEqual([true, true, false]);
    expect([duocDuyetDeXuat("chu", QT, false), duocDuyetDeXuat("chu", CHU, false)]).toEqual([false, true]);
    expect([duocDuyetDeXuat("quan_ly", QT, true), duocDuyetDeXuat("quan_ly", CHU, true)]).toEqual([false, false]);
    expect(duocDuyetDeXuat("chu", CHU, true)).toBe(true); // Chủ tự duyệt đề xuất cấp Sếp của mình
  });
  it("Chủ gửi ở cấp Sếp: được tự duyệt (tuDuyet, ghi nhật ký); chi phí trên ngưỡng tự lên cấp Sếp", () => {
    expect(kiemChuyenDeXuat("da_gui", "da_duyet", o(CHU, true, "chu"))).toEqual({ ok: true, tuDuyet: true });
    expect("loi" in kiemChuyenDeXuat("da_gui", "da_duyet", o(CHU, true, "quan_ly"))).toBe(true);
    expect("loi" in kiemChuyenDeXuat("da_gui", "da_duyet", o(QT, true, "chu"))).toBe(true);
    expect([capHieuLuc("quan_ly", 1, 0), capHieuLuc("quan_ly", 0, 0), capHieuLuc("quan_ly", null, 0), capHieuLuc("quan_ly", 900, 1000), capHieuLuc("chu", null, 1000)]).toEqual(["chu", "quan_ly", "quan_ly", "quan_ly", "chu"]);
  });
  it("trưởng phòng gửi đề xuất: phải người khác (Sếp / quản trị khác) duyệt", () => {
    expect(kiemChuyenDeXuat("da_gui", "da_duyet", o(TP, true))).toEqual({ loi: "Không tự duyệt đề xuất của chính mình." });
    expect(kiemChuyenDeXuat("da_gui", "da_duyet", o(QT2, false))).toEqual({ ok: true });
    expect(kiemChuyenDeXuat("da_gui", "da_duyet", o(CHU, false))).toEqual({ ok: true });
    expect("loi" in kiemChuyenDeXuat("da_gui", "da_duyet", o(QT2, false, "chu"))).toBe(true);
  });
  it("luồng: gửi / bổ sung / gửi lại / huỷ; từ chối + yêu cầu bổ sung cần ghi chú", () => {
    expect(kiemChuyenDeXuat("nhap", "da_gui", o(NV, true))).toEqual({ ok: true });
    expect("loi" in kiemChuyenDeXuat("nhap", "da_gui", o(QT, false))).toBe(true);
    expect("loi" in kiemChuyenDeXuat("da_gui", "tu_choi", o(QT, false))).toBe(true);
    expect(kiemChuyenDeXuat("da_gui", "can_bo_sung", o(QT, false, "quan_ly", "Thiếu báo giá"))).toEqual({ ok: true });
    expect(kiemChuyenDeXuat("can_bo_sung", "da_gui", o(NV, true))).toEqual({ ok: true });
    expect(kiemChuyenDeXuat("can_bo_sung", "huy", o(NV, true))).toEqual({ ok: true });
    expect("loi" in kiemChuyenDeXuat("da_duyet", "huy", o(NV, true))).toBe(true);
    expect("loi" in kiemChuyenDeXuat("tu_choi", "da_gui", o(NV, true))).toBe(true);
    expect([suaDuocDeXuat("nhap"), suaDuocDeXuat("can_bo_sung"), suaDuocDeXuat("da_gui"), suaDuocDeXuat("da_duyet")]).toEqual([true, true, false, false]);
  });
  it("gắn liên kết sau duyệt: người đã duyệt hoặc quản trị; xem / ẩn chi phí", () => {
    expect(duocGanDeXuat({ trang_thai: "da_duyet", duyet_boi: "chu" }, CHU)).toBe(true);
    expect(duocGanDeXuat({ trang_thai: "da_duyet", duyet_boi: "chu" }, QT)).toBe(true);
    expect(duocGanDeXuat({ trang_thai: "da_duyet", duyet_boi: "chu" }, NV)).toBe(false);
    expect(duocGanDeXuat({ trang_thai: "da_gui", duyet_boi: null }, QT)).toBe(false);
    expect([xemDuocDeXuat({ nguoi_gui_id: "nv" }, NV), xemDuocDeXuat({ nguoi_gui_id: "khac" }, NV), xemDuocDeXuat({ nguoi_gui_id: "khac" }, QT)]).toEqual([true, false, true]);
    expect(anChiPhiDeXuat({ chi_phi: 500, nguoi_gui_id: "khac" }, "nv", false).chi_phi).toBeNull();
    expect(anChiPhiDeXuat({ chi_phi: 500, nguoi_gui_id: "nv" }, "nv", false).chi_phi).toBe(500);
    expect(anChiPhiDeXuat({ chi_phi: 500, nguoi_gui_id: "khac" }, "nv", true).chi_phi).toBe(500);
  });
  it("migration 0490: chỉ bảng mới, DB chặn tự duyệt, liên kết chỉ khi đã duyệt", () => {
    const code = kiemMigration("0490_mkt_de_xuat.sql");
    expect(code).toMatch(/check \(duyet_boi is null or duyet_boi <> nguoi_gui_id or \(tu_duyet and cap_duyet = 'chu'\)\)/);
    expect(code).toMatch(/check \(\(ns_khoan_id is null and viec_id is null\) or trang_thai = 'da_duyet'\)/);
    expect(code).toMatch(/mkt_de_xuat_lich_su_chi_them before update or delete/);
  });
});

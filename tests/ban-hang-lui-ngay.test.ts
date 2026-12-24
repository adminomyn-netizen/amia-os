import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { cacChotChan, kiemNgayLui, loiQuyenLuiNgay } from "@/lib/ban-hang";
import { duocLuiNgay, NHOM_QUYEN, quyenHieuLuc, VAI_TRO, type VaiTro } from "@/lib/quyen";
import { canhBaoYKhoa, coDiUng, quyetThaiKy, thaiKyCua } from "@/lib/y-khoa";

describe("lùi ngày hoá đơn ở Thu ngân (chỉ quá khứ, như SalonHero)", () => {
  const bayGio = new Date("2026-11-03T03:00:00Z"); // 10:00 giờ VN
  it("trống = dùng giờ chốt", () => expect(kiemNgayLui("", bayGio)).toEqual({ ok: true, lui: null }));
  it("lùi về quá khứ: ngày theo giờ VN, mốc ISO đúng múi giờ", () => {
    expect(kiemNgayLui("2026-07-20T08:58", bayGio)).toEqual({ ok: true, lui: { ngay: "2026-07-20", iso: "2026-07-20T01:58:00.000Z" } });
    expect(kiemNgayLui("2026-11-01T06:30", bayGio)).toEqual({ ok: true, lui: { ngay: "2026-11-01", iso: "2026-10-31T23:30:00.000Z" } });
  });
  it("không cho tương lai, sai định dạng, ngày không có thật", () => {
    expect(kiemNgayLui("2026-11-03T11:00", bayGio).ok).toBe(false);
    expect(kiemNgayLui("2026-11-04T08:00", bayGio).ok).toBe(false);
    expect(kiemNgayLui("2026-02-30T08:00", bayGio).ok).toBe(false);
    expect(kiemNgayLui("20/07/2026", bayGio).ok).toBe(false);
  });
});

// Rà soát 24/12/2026, việc 5 (AGY 10.1 / B1): lùi ngày chỉ Kế toán / Chủ, không còn bỏ qua chốt chặn; cảnh báo + chặn chống chỉ định thai kỳ.
const nd = (vt: VaiTro, rieng: string[] | null = null) => ({ vaiTro: vt, quyen: quyenHieuLuc(vt, rieng) });
describe("quyền ban.lui_ngay: chỉ Chủ và Kế toán", () => {
  it("mặc định: đúng Chủ và Kế toán; Kỹ thuật, Quản lý, Thu ngân, Lễ tân, Tư vấn không", () => {
    expect(VAI_TRO.filter((v) => duocLuiNgay(nd(v)))).toEqual(["chu", "ke_toan"]);
  });
  it("Kế toán vẫn có ban.tao (vào được Thu ngân để lùi ngày)", () => expect(nd("ke_toan").quyen.includes("ban.tao")).toBe(true));
  it("màn Phân quyền tích được: có trong nhóm Bán hàng; danh sách riêng ghi rõ thì có, không ghi thì không", () => {
    expect(NHOM_QUYEN.find((g) => g.nhom === "Bán hàng")!.muc.some((m) => m.ma === "ban.lui_ngay")).toBe(true);
    expect(duocLuiNgay(nd("ke_toan", ["ban.xem", "ban.tao", "ban.lui_ngay"]))).toBe(true);
    expect(duocLuiNgay(nd("ke_toan", ["ban.xem", "ban.tao"]))).toBe(false);
    expect(duocLuiNgay(nd("thu_ngan", ["ban.xem", "ban.tao", "ban.lui_ngay"]))).toBe(true); // Chủ tích riêng cho từng người
    expect(duocLuiNgay(nd("nha_dau_tu", ["ban.lui_ngay"]))).toBe(false);
    expect(duocLuiNgay(nd("chi_xem", ["ban.lui_ngay"]))).toBe(false);
  });
  it("máy chủ chặn lùi ngày khi thiếu quyền; không lùi thì không hỏi quyền", () => {
    expect(loiQuyenLuiNgay({ ngay: "2026-12-20" }, false)).toMatch(/không có quyền lùi ngày/);
    expect(loiQuyenLuiNgay({ ngay: "2026-12-20" }, true)).toBeNull();
    expect(loiQuyenLuiNgay(null, false)).toBeNull();
  });
});

describe("lùi ngày không còn bỏ qua chốt chặn", () => {
  it("đơn mới (kể cả lùi ngày) của khách: kiểm người phục vụ, cọc có lịch, quy định (giá sàn, trả trước), thai kỳ", () => {
    expect(cacChotChan({ suaCu: false, boQua: false, coKhach: true })).toEqual({ nguoiPhucVu: true, lichCoc: true, quyDinh: true, thaiKy: true });
  });
  it("Quản lý / Chủ (duocBoQuaChan): qua quy định nhưng VẪN phải có người phục vụ và kiểm thai kỳ", () => {
    expect(cacChotChan({ suaCu: false, boQua: true, coKhach: true })).toEqual({ nguoiPhucVu: true, lichCoc: true, quyDinh: false, thaiKy: true });
  });
  it("sửa lại hoá đơn cũ (đơn lịch sử / mở lại): giữ như trước, không kiểm", () => {
    expect(cacChotChan({ suaCu: true, boQua: false, coKhach: true })).toEqual({ nguoiPhucVu: false, lichCoc: false, quyDinh: false, thaiKy: false });
  });
  it("khách lẻ: không đòi người phục vụ (như trước), quy định vẫn chạy", () => {
    expect(cacChotChan({ suaCu: false, boQua: false, coKhach: false })).toMatchObject({ nguoiPhucVu: false, quyDinh: true });
  });
  it("mã chốt đơn: không còn điều kiện !lui.lui trước chốt chặn, có chặn quyền lùi ngày và kiểm thai kỳ ngoài khối bỏ qua", () => {
    const src = readFileSync("src/app/(app)/ban-hang/actions.ts", "utf8");
    expect(src).not.toContain("!lui.lui && !suaCu");
    expect(src).toContain("loiQuyenLuiNgay(lui.lui, duocLuiNgay(nd))");
    expect(src).toContain("cacChotChan({ suaCu: !!suaCu, boQua: duocBoQuaChan(nd), coKhach: !!don.khachId })");
    expect(src).toMatch(/quyetThaiKy\(\{ sk, dvChongChiDinh: tenCc, chan: qd\.chanThaiKy, boQua: duocBoQuaChan\(nd\)/);
    expect(src).toContain('hanh_dong: "bo_qua_chong_chi_dinh_thai"');
    const choLam = readFileSync("src/app/(app)/the/cho-lam/actions.ts", "utf8");
    expect(choLam).toContain("quyetThaiKy({ sk, dvChongChiDinh: tenCc");
    expect(choLam).toContain('hanh_dong: "bo_qua_chong_chi_dinh_thai"');
    // Kiểm ở cả Bắt đầu làm và Kết thúc thẳng từ Chờ làm (không lách bằng cách bấm Kết thúc khi chưa Bắt đầu).
    expect(choLam.match(/kiemThaiKyLuot\(nd, l, chuoi\(fd, "ly_do_bo_qua"\) \|\| chuoi\(fd, "ly_do_y_khoa"\)\)/g)).toHaveLength(2);
    expect(src).toContain("const lichCoc = chan.lichCoc &&");
  });
});

describe("cảnh báo y khoa (thai kỳ, dị ứng) từ hồ sơ sức khoẻ", () => {
  it("thai kỳ: chỉ mang thai / cho con bú; 'khong' hoặc chưa khai = không", () => {
    expect(thaiKyCua({ thai_ky: "mang_thai", di_ung: null })).toBe("mang_thai");
    expect(thaiKyCua({ thai_ky: "cho_con_bu", di_ung: null })).toBe("cho_con_bu");
    expect(thaiKyCua({ thai_ky: "khong", di_ung: null })).toBeNull();
    expect(thaiKyCua(null)).toBeNull();
  });
  it("dị ứng: 'Không', 'Chưa', trống thì không tính", () => {
    for (const v of ["", "Không", "không có", "Chưa", "-", null]) expect(coDiUng({ thai_ky: null, di_ung: v }), String(v)).toBe(false);
    expect(coDiUng({ thai_ky: null, di_ung: "Dị ứng Lidocain" })).toBe(true);
  });
  it("dòng đỏ: nêu dịch vụ chống chỉ định; dị ứng nguyên văn chỉ cho người có hoso.xem", () => {
    const sk = { thai_ky: "mang_thai", di_ung: "Lidocain" };
    expect(canhBaoYKhoa(sk, { xemChiTiet: true, dvChongChiDinh: ["Laser CO2"] }).dong).toEqual(["Khách đang MANG THAI: dịch vụ chống chỉ định Laser CO2. Hỏi bác sĩ / quản lý trước khi làm.", "Dị ứng: Lidocain"]);
    const an = canhBaoYKhoa(sk, { xemChiTiet: false }).dong;
    expect(an[1]).toBe("Khách có ghi chú dị ứng: xem hồ sơ sức khoẻ trước khi làm.");
    expect(an.join(" ")).not.toContain("Lidocain");
    expect(canhBaoYKhoa({ thai_ky: "khong", di_ung: "Không" }, { xemChiTiet: true })).toEqual({ dong: [], co: false });
  });
  it("quyết chặn: công tắc tắt = chỉ cảnh báo; bật = chặn người thường, Quản lý / Chủ cần lý do và ghi nhật ký", () => {
    const sk = { thai_ky: "cho_con_bu", di_ung: null };
    expect(quyetThaiKy({ sk, dvChongChiDinh: ["Peel"], chan: false, boQua: false })).toEqual({ ok: true, ghiNhatKy: false });
    expect(quyetThaiKy({ sk, dvChongChiDinh: [], chan: true, boQua: false })).toEqual({ ok: true, ghiNhatKy: false });
    expect(quyetThaiKy({ sk: { thai_ky: "khong", di_ung: null }, dvChongChiDinh: ["Peel"], chan: true, boQua: false }).ok).toBe(true);
    const chan = quyetThaiKy({ sk, dvChongChiDinh: ["Peel"], chan: true, boQua: false });
    expect(chan).toMatchObject({ ok: false, canLyDo: false });
    expect(quyetThaiKy({ sk, dvChongChiDinh: ["Peel"], chan: true, boQua: true, lyDo: "  " })).toMatchObject({ ok: false, canLyDo: true });
    expect(quyetThaiKy({ sk, dvChongChiDinh: ["Peel"], chan: true, boQua: true, lyDo: "Bác sĩ Hà đã khám, đồng ý" })).toEqual({ ok: true, ghiNhatKy: true });
  });
});

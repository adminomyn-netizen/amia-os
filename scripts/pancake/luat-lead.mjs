// Luật THUẦN của đồng bộ Pancake → Hộp lead (CRM Đợt 2, 24/12/2026). Không đọc mạng, không đọc DB: test được (tests/pancake-luat-lead.test.ts).

/** Chuẩn SĐT về dạng 0xxxxxxxxx (bỏ khoảng trắng, dấu chấm; +84/84 → 0). Không hợp lệ thì null. */
export function chuanSdt(s) {
  let d = String(s ?? "").replace(/\D/g, "");
  if (d.startsWith("84") && d.length >= 11) d = "0" + d.slice(2);
  return /^0[0-9]{9,10}$/.test(d) ? d : null;
}

const boDau = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().trim();

/**
 * 2.3 — Cơ sở cho lead, KHÔNG áp một cơ sở cho cả lượt đồng bộ (07 · S02). Thứ tự:
 *   1. LỰA CHỌN CỦA KHÁCH: thẻ Pancake trùng tên / mã chi nhánh (nhân viên trực page gắn thẻ theo cơ sở khách chọn, vd "Vinh");
 *   2. ÁNH XẠ CHIẾN DỊCH: chi nhánh của chiến dịch khớp thẻ Pancake;
 *   3. chi nhánh hồ sơ cũ của khách (khách cũ);
 *   4. chi nhánh mặc định của lượt (VINH).
 * Chỉ nhận chi nhánh ĐANG HOẠT ĐỘNG (Đà Lạt đã dừng 15/11: không gắn lead mới). Không có gì hợp lệ → null.
 * @param {{ chienDichCn?: string | null, khachCn?: string | null, the?: string[], dsCn: { id: string, ma: string, ten: string, hoat_dong: boolean }[], macDinhMa: string }} p
 * @returns {string | null}
 */
export function chonChiNhanhLead({ chienDichCn = null, khachCn = null, the = [], dsCn, macDinhMa }) {
  const dang = dsCn.filter((c) => c.hoat_dong);
  const coId = (id) => (id && dang.some((c) => c.id === id) ? id : null);
  const theoThe = () => {
    const t = new Set(the.map(boDau).filter(Boolean));
    // Tên đầy đủ "AMIA Vinh" cũng khớp thẻ "Vinh" (từ cuối của tên).
    return dang.find((c) => t.has(boDau(c.ten)) || t.has(boDau(c.ma)) || [...t].some((x) => boDau(c.ten).endsWith(` ${x}`)))?.id ?? null;
  };
  return theoThe() ?? coId(chienDichCn) ?? coId(khachCn) ?? dang.find((c) => c.ma === macDinhMa)?.id ?? null;
}

/** Giờ Pancake (UTC, thường không kèm múi) → Date; rỗng → null. */
export const lucUtc = (s) => (s ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + "Z") : null);

/** Chiến dịch khớp thẻ Pancake theo tên hoặc mã (không phân biệt hoa thường). */
export const chienDichTheoThe = (the, cds) =>
  the.length ? cds.find((x) => the.some((t) => t.toLowerCase() === String(x.ten).toLowerCase() || t.toLowerCase() === String(x.ma).toLowerCase())) ?? null : null;

import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { docKhoang } from "@/lib/api-msc-tinh";
import { PHAM_VI_GIA_VON, ghepGiaVon } from "@/lib/api-msc-lai-lo";
import { chayCongMsc, docDichVu } from "@/lib/api-msc-cong";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho MSC OS (việc 8 rà soát 24/12/2026): GIÁ VỐN — vật tư tiêu hao theo buổi (ngày × chi nhánh × dịch vụ) và giá vốn hàng bán (ngày × chi nhánh).
 * GET /api/msc/gia-von?tu=YYYY-MM-DD&den=YYYY-MM-DD  (mặc định 30 ngày đến hôm nay, tối đa 92 ngày)
 * DỮ LIỆU NHẠY CẢM (bên AMIA chỉ Chủ có gia_von.xem): chỉ khoá máy-máy có phạm vi RIÊNG "msc.gia_von" đọc được — khoá chỉ có msc.tong_hop KHÔNG đọc được.
 * Không có đường nào cho người dùng AMIA đăng nhập đọc cổng này. Nguồn: msc_gia_von_vat_tu + msc_gia_von_hang_ban (0426). Đặc tả docs/api-msc-24-12.md.
 */
export async function GET(req: Request) {
  const hom = homNayHCM();
  let kh: ReturnType<typeof docKhoang> = { ok: false, loi: "" };
  return chayCongMsc(req, {
    phamVi: PHAM_VI_GIA_VON, cong: "gia-von",
    docThamSo: (q) => {
      kh = docKhoang(q.get("tu"), q.get("den"), hom);
      return kh.ok ? { ok: true, nhatKy: { tu: kh.tu, den: kh.den } } : { ok: false, loi: kh.loi, nhatKy: { tu: q.get("tu"), den: q.get("den") } };
    },
    tinh: async () => {
      if (!kh.ok) throw new Error("tham số");
      const db = sb();
      const [cns, vt, hb] = await Promise.all([
        chiNhanhHoatDong(),
        db.rpc("msc_gia_von_vat_tu", { p_tu: kh.tu, p_den: kh.den }),
        db.rpc("msc_gia_von_hang_ban", { p_tu: kh.tu, p_den: kh.den }),
      ]);
      if (vt.error) throw new Error(`msc_gia_von_vat_tu: ${vt.error.message}`);
      if (hb.error) throw new Error(`msc_gia_von_hang_ban: ${hb.error.message}`);
      const vatTu = vt.data ?? [];
      return ghepGiaVon({ tu: kh.tu, den: kh.den, chiNhanh: cns, dichVu: await docDichVu(vatTu.map((d) => d.dich_vu_id)), vatTu, hangBan: hb.data ?? [] });
    },
  });
}

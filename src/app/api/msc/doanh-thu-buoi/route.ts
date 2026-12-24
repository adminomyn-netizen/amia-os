import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { docKhoang } from "@/lib/api-msc-tinh";
import { PHAM_VI_DOANH_THU_BUOI, ghepDoanhThuBuoi } from "@/lib/api-msc-lai-lo";
import { chayCongMsc, docDichVu } from "@/lib/api-msc-cong";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho MSC OS (việc 8 rà soát 24/12/2026): DOANH THU ĐÃ THỰC HIỆN theo buổi, ngày × chi nhánh × dịch vụ, kèm dịch vụ lẻ tách riêng.
 * GET /api/msc/doanh-thu-buoi?tu=YYYY-MM-DD&den=YYYY-MM-DD  (mặc định 30 ngày đến hôm nay, tối đa 92 ngày)
 * Xác thực: Bearer <khoá MSC>, khoá phải có phạm vi "msc.doanh_thu_buoi" (khoa_api_ngoai). Định nghĩa: ghi_chu trong JSON, đặc tả docs/api-msc-24-12.md.
 * Nguồn: hàm msc_doanh_thu_buoi (0426) — cùng luật cột doanh_thu_buoi của bc_doanh_thu_ngay. Không trả khách, không tên nhân viên.
 */
export async function GET(req: Request) {
  const hom = homNayHCM();
  let kh: ReturnType<typeof docKhoang> = { ok: false, loi: "" };
  return chayCongMsc(req, {
    phamVi: PHAM_VI_DOANH_THU_BUOI, cong: "doanh-thu-buoi",
    docThamSo: (q) => {
      kh = docKhoang(q.get("tu"), q.get("den"), hom);
      return kh.ok ? { ok: true, nhatKy: { tu: kh.tu, den: kh.den } } : { ok: false, loi: kh.loi, nhatKy: { tu: q.get("tu"), den: q.get("den") } };
    },
    tinh: async () => {
      if (!kh.ok) throw new Error("tham số");
      const [cns, r] = await Promise.all([chiNhanhHoatDong(), sb().rpc("msc_doanh_thu_buoi", { p_tu: kh.tu, p_den: kh.den })]);
      if (r.error) throw new Error(`msc_doanh_thu_buoi: ${r.error.message}`);
      const dong = r.data ?? [];
      return ghepDoanhThuBuoi({ tu: kh.tu, den: kh.den, chiNhanh: cns, dichVu: await docDichVu(dong.map((d) => d.dich_vu_id)), dong });
    },
  });
}

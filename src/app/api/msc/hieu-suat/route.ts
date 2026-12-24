import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { PHAM_VI_HIEU_SUAT, docThang, ghepHieuSuat, type NhanVienRa } from "@/lib/api-msc-lai-lo";
import { chayCongMsc } from "@/lib/api-msc-cong";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho MSC OS (việc 8 rà soát 24/12/2026): HIỆU SUẤT Sale / KTV theo tháng, chi nhánh × nhân viên.
 * GET /api/msc/hieu-suat?thang=YYYY-MM  (mặc định tháng hiện tại; tháng đang chạy tính đến hôm nay)
 * Xác thực: Bearer <khoá MSC>, phạm vi "msc.hieu_suat". Chỉ trả nhan_vien_id + ma_nv (không tên, không khách). Nguồn: msc_hieu_suat (0426). Đặc tả docs/api-msc-24-12.md.
 */
export async function GET(req: Request) {
  const hom = homNayHCM();
  let th: ReturnType<typeof docThang> = { ok: false, loi: "" };
  return chayCongMsc(req, {
    phamVi: PHAM_VI_HIEU_SUAT, cong: "hieu-suat",
    docThamSo: (q) => {
      th = docThang(q.get("thang"), hom);
      return th.ok ? { ok: true, nhatKy: { thang: th.thang } } : { ok: false, loi: th.loi, nhatKy: { thang: q.get("thang") } };
    },
    tinh: async () => {
      if (!th.ok) throw new Error("tham số");
      const db = sb();
      const [cns, r] = await Promise.all([chiNhanhHoatDong(), db.rpc("msc_hieu_suat", { p_tu: th.tu, p_den: th.den })]);
      if (r.error) throw new Error(`msc_hieu_suat: ${r.error.message}`);
      const dong = r.data ?? [];
      const ids = [...new Set(dong.map((d) => d.nhan_vien_id))];
      const nhanVien: NhanVienRa[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await db.from("nhan_vien").select("id, ma_nv").in("id", ids.slice(i, i + 200));
        if (error) throw new Error(`nhan_vien: ${error.message}`);
        nhanVien.push(...(data ?? []));
      }
      return ghepHieuSuat({ thang: th.thang, tu: th.tu, den: th.den, chiNhanh: cns, nhanVien, dong });
    },
  });
}

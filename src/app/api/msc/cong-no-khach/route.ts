import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { docKhoang } from "@/lib/api-msc-tinh";
import { chayCongMsc } from "@/lib/api-msc-cong";
import { PHAM_VI_CONG_NO_KHACH } from "@/lib/api-msc-cong-no";
import { docCongNoKhach } from "@/lib/api-msc-cong-no-doc";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho MSC OS (noibo.mscvn.com), việc chị Dung Kế toán giao 29/12/2026: CÔNG NỢ KHÁCH theo kỳ.
 * GET /api/msc/cong-no-khach?tu=YYYY-MM-DD&den=YYYY-MM-DD  (mặc định 30 ngày đến hôm nay, tối đa 92 ngày, den không quá hôm nay)
 * Trả tong (đầu kỳ, tăng, giảm, cuối kỳ, số khách nợ), top 10 khách nợ nhiều nhất, dong = mọi khách có số khác 0; định nghĩa ở `dinh_nghia`.
 * Nợ đầu / cuối kỳ: ĐÚNG hàm của màn Tài chính › Công nợ khách › Tổng hợp (docTongHopCongNo → cong_no_tong_hop), toàn bộ chi nhánh.
 * Chỉ mã + tên khách; KHÔNG SĐT, email, ghi chú, bệnh án.
 * Xác thực: Bearer <khoá MSC>, bảng khoa_api_ngoai, phạm vi RIÊNG "msc.cong_no_khach" (khoá chỉ có msc.tong_hop KHÔNG đọc được). Nhật ký nhat_ky_truy_cap như tong-hop.
 * Nhớ đệm 5 phút theo (tu, den, hôm nay). Lỗi đọc ⇒ ném ra để không nhớ đệm kết quả hỏng.
 */

const tinhCongNoKhach = unstable_cache(async (tu: string, den: string, hom: string) => { void hom; return docCongNoKhach(sb(), tu, den); }, ["api-msc-cong-no-khach-v1"], { revalidate: 300 });

export async function GET(req: Request) {
  const hom = homNayHCM();
  let kh: ReturnType<typeof docKhoang> = { ok: false, loi: "" };
  return chayCongMsc(req, {
    phamVi: PHAM_VI_CONG_NO_KHACH, cong: "cong-no-khach",
    docThamSo: (q) => {
      kh = docKhoang(q.get("tu"), q.get("den"), hom);
      return kh.ok ? { ok: true, nhatKy: { tu: kh.tu, den: kh.den } } : { ok: false, loi: kh.loi, nhatKy: { tu: q.get("tu"), den: q.get("den") } };
    },
    tinh: async () => {
      if (!kh.ok) throw new Error("tham số");
      return tinhCongNoKhach(kh.tu, kh.den, hom);
    },
  });
}

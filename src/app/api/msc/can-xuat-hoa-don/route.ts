import { homNayHCM } from "@/lib/dinh-dang";
import { docNgay } from "@/lib/api-msc-tinh";
import { chayCongMsc } from "@/lib/api-msc-cong";
import { layPhieuXuatHd } from "@/lib/phieu-thu-xuat-hd";
import { PHAM_VI_CAN_XUAT_HD, ghepCanXuatHd } from "@/lib/api-msc-can-xuat-hd";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho MSC OS (bot noibo nhắc chị Dung Kế toán 16h và 17h hằng ngày), 29/12/2026: phiếu thu TCB/VCB cần xuất hoá đơn của một ngày.
 * GET /api/msc/can-xuat-hoa-don?ngay=YYYY-MM-DD  (mặc định hôm nay; không cho ngày sau hôm nay)
 * Cùng hàm màn Tài chính › Cần xuất hoá đơn (layPhieuXuatHd), toàn bộ chi nhánh. Không nhớ đệm: trạng thái đã/chưa xuất đổi ngay khi Kế toán đánh dấu.
 * Xác thực: Bearer <khoá MSC>, bảng khoa_api_ngoai, phạm vi RIÊNG "msc.can_xuat_hd". Nhật ký nhat_ky_truy_cap như tong-hop.
 * KHÔNG SĐT, email, địa chỉ, ghi chú.
 */
export async function GET(req: Request) {
  const hom = homNayHCM();
  let ng: ReturnType<typeof docNgay> = { ok: false, loi: "" };
  return chayCongMsc(req, {
    phamVi: PHAM_VI_CAN_XUAT_HD, cong: "can-xuat-hoa-don",
    docThamSo: (q) => {
      ng = docNgay(q.get("ngay"), hom);
      return ng.ok ? { ok: true, nhatKy: { ngay: ng.ngay } } : { ok: false, loi: ng.loi, nhatKy: { ngay: q.get("ngay") } };
    },
    tinh: async () => {
      if (!ng.ok) throw new Error("tham số");
      return ghepCanXuatHd(ng.ngay, new Date().toISOString(), await layPhieuXuatHd({ chiNhanhId: null }, ng.ngay, ng.ngay));
    },
  });
}

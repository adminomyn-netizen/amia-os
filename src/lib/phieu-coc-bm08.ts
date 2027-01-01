import "server-only";
/**
 * Phiếu chốt đơn / đặt cọc BM08 (khung kinh doanh 0050: "Gói, giá, % cọc, hình thức thanh toán", người dùng TV + Kế toán).
 * Chỉ ĐỌC phiếu cọc (0371) + thanh toán của hoá đơn cọc; gói / giá lấy theo thứ tự: đơn đã trừ cọc (nếu đã tất toán) → dòng BM08 mới nhất → để trống viết tay.
 */
import type { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";

type Db = ReturnType<typeof sb>;
type Nd = CoQuyen & { chiNhanhId: string | null; nhanVienId?: string };

/** Ai xem / in / ghi gói được: như màn Phiếu cọc (quản lý, chủ, kỹ thuật thấy cả chi nhánh; tư vấn chỉ phiếu mình) + người lập trả góp (thu ngân, kế toán). */
export function duocXemPhieuCoc(nd: Nd, p: { chi_nhanh_id: string; tu_van_id: string | null }) {
  if (nd.chiNhanhId && p.chi_nhanh_id !== nd.chiNhanhId) return false;
  if (["quan_ly", "chu", "ky_thuat"].includes(nd.vaiTro) || coQuyen(nd, "tragop.lap")) return true;
  return !!nd.nhanVienId && p.tu_van_id === nd.nhanVienId;
}

/** % cọc làm tròn 1 chữ số; null khi chưa biết giá gói. */
export const phanTramCoc = (coc: number, gia: number | null) => (gia && gia > 0 ? Math.round((coc / gia) * 1000) / 10 : null);

export type GoiBm08 = { ten: string; gia: number; nguon: "don_tru_coc" | "bm08"; maDon?: string } | null;

/** Gói / giá cho BM08: đơn đã trừ thẻ cọc (thanh toán "thẻ tiền" bằng đúng thẻ cọc) → dòng BM08 mới nhất. */
export async function docGoiBm08(db: Db, p: { id: string; the_id: string | null }): Promise<GoiBm08> {
  if (p.the_id) {
    const { data: tru } = await db.from("thanh_toan").select("hoa_don_id").eq("the_id", p.the_id).eq("phuong_thuc", "the_tien").eq("loai", "thu").is("dao_cua_id", null).order("tao_luc").limit(1);
    const hdId = tru?.[0]?.hoa_don_id;
    if (hdId) {
      const [{ data: h }, { data: dong }] = await Promise.all([
        db.from("hoa_don").select("ma, tong_phai_thu, trang_thai, huy_luc").eq("id", hdId).maybeSingle(),
        db.from("hoa_don_dong").select("ten, thanh_tien").eq("hoa_don_id", hdId).order("thanh_tien", { ascending: false }).limit(5),
      ]);
      const ten = [...new Set((dong ?? []).map((d) => d.ten).filter(Boolean))].join(", ");
      if (h && h.trang_thai === "hoan_thanh" && !h.huy_luc && Number(h.tong_phai_thu) > 0) return { ten: ten || h.ma, gia: Number(h.tong_phai_thu), nguon: "don_tru_coc", maDon: h.ma };
    }
  }
  const { data: b } = await db.from("phieu_coc_bm08").select("ten_goi, gia_goi").eq("phieu_coc_id", p.id).order("luc", { ascending: false }).limit(1);
  return b?.[0] ? { ten: b[0].ten_goi, gia: Number(b[0].gia_goi), nguon: "bm08" } : null;
}

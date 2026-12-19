import "server-only";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";

/** Phiếu vật tư THEO BUỔI (0310) còn "cho_cap" của NGÀY LÀM đã qua (hôm qua trở về trước): chưa ai bấm "Chốt cuối ngày" nên vật tư chưa xuất kho.
 *  CHỈ ĐẾM để nhắc trong phần mềm (chị Lâm 19/12/2026): không tự chốt / huỷ / sửa phiếu nào. Lọc giống tab "Phiếu theo buổi, chốt cuối ngày"
 *  (buổi đã làm, theo ngày làm buổi) để bấm vào ngày nào là thấy đúng các phiếu đó. */
export type PhieuChuaChot = { tong: number; daXacNhan: number; chuaXacNhan: number; theoNgay: { ngay: string; tong: number; chuaXacNhan: number }[] };

export async function demPhieuChuaChot(chiNhanhId: string | null): Promise<PhieuChuaChot> {
  const db = sb(), homNay = homNayHCM();
  const dong: { xac_nhan_luc: string | null; buoi: { ngay_lam: string } | null }[] = [];
  // phieu_cap.buoi_id có khoá ngoại sang buoi_thuc_hien (kiểu sinh tự động chưa ghi) → ép kiểu kết quả. Đọc theo trang 1000 dòng (giới hạn PostgREST).
  for (let tu = 0; ; tu += 1000) {
    let q = db.from("phieu_cap").select("xac_nhan_luc, buoi:buoi_thuc_hien!phieu_cap_buoi_id_fkey!inner(ngay_lam)")
      .eq("trang_thai", "cho_cap").eq("buoi.trang_thai", "da_lam").lt("buoi.ngay_lam", homNay).order("id").range(tu, tu + 999);
    if (chiNhanhId) q = q.eq("chi_nhanh_id", chiNhanhId);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const trang = (data ?? []) as unknown as typeof dong;
    dong.push(...trang);
    if (trang.length < 1000) break;
  }
  const ngay = new Map<string, { tong: number; chuaXacNhan: number }>();
  for (const d of dong) {
    const k = d.buoi?.ngay_lam ?? "";
    const g = ngay.get(k) ?? { tong: 0, chuaXacNhan: 0 };
    g.tong++; if (!d.xac_nhan_luc) g.chuaXacNhan++;
    ngay.set(k, g);
  }
  const chuaXacNhan = dong.filter((d) => !d.xac_nhan_luc).length;
  return {
    tong: dong.length, chuaXacNhan, daXacNhan: dong.length - chuaXacNhan,
    theoNgay: [...ngay.entries()].filter(([k]) => k).map(([k, g]) => ({ ngay: k, ...g })).sort((a, b) => b.ngay.localeCompare(a.ngay)),
  };
}

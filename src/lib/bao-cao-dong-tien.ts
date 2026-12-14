import "server-only";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { dungBaoCaoDongTien } from "@/lib/danh-muc-chi";

const THANG = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Báo cáo dòng tiền theo tháng (chi thực tế): Hạng mục > Khoản × chi nhánh. Người gắn chi nhánh chỉ thấy cột chi nhánh mình. Dùng chung cho màn và xuất Excel. */
export async function taiBaoCaoDongTien(thangVao: string | undefined | null, chiNhanhNd: string | null) {
  const thang = thangVao && THANG.test(thangVao) ? thangVao : homNayHCM().slice(0, 7);
  const [y, m] = thang.split("-").map(Number);
  const tu = `${thang}-01`, den = congNgay(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`, -1);
  const db = sb();
  let qcn = db.from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu").order("ma");
  if (chiNhanhNd) qcn = qcn.eq("id", chiNhanhNd);
  const [{ data: cn }, { data: loai }, { data: chi, error }] = await Promise.all([
    qcn,
    db.from("loai_thu_chi").select("id, ten, hang_muc, thu_tu, hoat_dong").eq("huong", "chi"),
    db.rpc("chi_thuc_te_theo_khoan", { p_tu: tu, p_den: den, ...(chiNhanhNd ? { p_cn: chiNhanhNd } : {}) }),
  ]);
  const dsCn = cn ?? [];
  const dong = dungBaoCaoDongTien(loai ?? [], loai ?? [], (chi ?? []).map((c) => ({ ...c, tien: Number(c.tien), so_phieu: Number(c.so_phieu) })), dsCn.map((c) => c.id));
  return { thang, y, m, tu, den, dsCn, dong, loi: error?.message ?? null };
}

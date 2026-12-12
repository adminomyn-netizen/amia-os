import { kiemQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN } from "@/lib/dinh-dang";
import { chonThang } from "@/lib/cs-hoa-hong-tai";
import { dungFileThang, layDuLieuThang } from "@/lib/xuat-thang-ke-toan";
import { phanHoiExcel } from "@/lib/xuat-excel";

/** File tháng hoa hồng bán + phí trị liệu cho Kế toán. Cần quyền xem lương và xem số tiền; người gắn chi nhánh chỉ xuất chi nhánh mình. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("luong.xem");
  if (!nd || !coQuyen(nd, "baocao.tien") || !coQuyen(nd, "baocao.tong")) return new Response("Không đủ quyền xuất file hoa hồng tháng", { status: 403 });
  const homNay = homNayHCM(), { nam, thang, khoa } = chonThang(new URL(req.url).searchParams.get("thang") ?? undefined, homNay);
  if (khoa > homNay.slice(0, 7)) return new Response("Tháng này chưa tới", { status: 400 });
  const db = sb();
  const d = await layDuLieuThang(db, { nam, thang, homNay, cn: nd.chiNhanhId ?? undefined, layLuc: `lúc ${ngayGioVN(new Date().toISOString())}` });
  return phanHoiExcel(db, nd, dungFileThang(d), { tenTep: `AMIA-hoa-hong-va-phi-tri-lieu-T${String(thang).padStart(2, "0")}-${nam}`, doiTuong: "hoa_hong_thang", chiTiet: { thang: khoa } });
}

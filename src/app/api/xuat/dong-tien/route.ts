import { kiemQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { phanHoiExcel, type Cot } from "@/lib/xuat-excel";
import { taiBaoCaoDongTien } from "@/lib/bao-cao-dong-tien";

/** Xuất Excel Báo cáo dòng tiền theo tháng (chi thực tế theo Hạng mục › Khoản × chi nhánh). Chặn quyền ở máy chủ như màn báo cáo. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("quy.xem");
  if (!nd) return new Response("Không đủ quyền", { status: 403 });
  const { thang, dsCn, dong, loi } = await taiBaoCaoDongTien(new URL(req.url).searchParams.get("thang"), nd.chiNhanhId);
  if (loi) return new Response("Chưa tính được số liệu, thử lại sau.", { status: 503 });
  const cot: Cot[] = [
    { nhan: "Hạng mục chi", khoa: "hm", rong: 30 }, { nhan: "Khoản chi", khoa: "khoan", rong: 36 },
    ...dsCn.map((c) => ({ nhan: c.ten, khoa: `cn_${c.id}`, tien: true })), { nhan: "Tổng", khoa: "tong", tien: true }, { nhan: "Ghi chú", khoa: "gc", rong: 24 },
  ];
  const ra = dong.map((d) => ({
    hm: d.kieu === "khoan" ? d.hangMuc : d.kieu === "tong" ? "Tổng" : `${d.hangMuc} — Tổng`, khoan: d.khoan,
    ...Object.fromEntries(dsCn.map((c) => [`cn_${c.id}`, d.theoCn[c.id] ?? 0])), tong: d.tong, gc: d.kieu === "khoan" && d.soPhieu ? `${d.soPhieu} phiếu` : "",
  }));
  return phanHoiExcel(sb(), nd, [{ ten: `Dòng tiền ${thang}`, cot, dong: ra }], { tenTep: `bao-cao-dong-tien-${thang}`, doiTuong: "bao_cao_dong_tien", chiTiet: { thang, chi_nhanh_id: nd.chiNhanhId ?? null } });
}

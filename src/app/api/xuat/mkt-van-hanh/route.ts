import { kiemQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { DS_KY_DT, docKyDt, khoangKyDt } from "@/lib/ky-xep-hang";
import { phanHoiExcel } from "@/lib/xuat-excel";
import { taoCsv } from "@/lib/mkt-quan-tri";
import { TAB_BC, dungBaoCao, laTabBc } from "@/lib/mkt-bao-cao";
import { layDuLieuBaoCao } from "@/lib/mkt-bao-cao-db";
import { bayGio, nguoiThaoTac } from "@/lib/mkt-quan-tri-db";

const UUID = /^[0-9a-f-]{36}$/i;
/** Xuất báo cáo vận hành Marketing (CSV / XLSX). Máy chủ kiểm quyền và dùng CHUNG bộ đọc với trang (layDuLieuBaoCao):
 *  người không xem cả phòng chỉ xuất việc / KPI của mình, outsource chỉ hợp đồng mình phụ trách, tiền chỉ khi được xem tiền. Ghi nhật ký truy cập. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return new Response("Không đủ quyền", { status: 403 });
  const u = new URL(req.url).searchParams, ng = await nguoiThaoTac(nd);
  const tab = laTabBc(u.get("tab")) ? (u.get("tab") as keyof typeof TAB_BC) : "ngay";
  const kyQ = u.get("ky") ?? undefined;
  const ky = docKyDt(kyQ && DS_KY_DT.some((x) => x.ma === kyQ) ? kyQ : "tuy-chinh"), k = khoangKyDt(ky, homNayHCM(), u.get("tu") ?? undefined, u.get("den") ?? undefined);
  const id = (x: string | null) => (x && UUID.test(x) ? x : undefined);
  const loc = { tu: k.tu, den: k.den, nguoi: id(u.get("nguoi")), cd: id(u.get("cd")), kenh: (u.get("kenh") ?? "").slice(0, 100) || undefined, loai: (u.get("loai") ?? "").slice(0, 20) || undefined };
  const d = await layDuLieuBaoCao(nd, ng, loc, bayGio());
  const { bang } = dungBaoCao(tab, d);
  const tenTep = `bao-cao-mkt-${tab}-${k.tu}-${k.den}`;
  const db = sb();
  if (u.get("dinh_dang") === "csv") {
    // CSV một tệp: các bảng nối nhau, mỗi bảng có dòng tiêu đề riêng.
    const noi = bang.map((b) => `${b.ten}\r\n${taoCsv(b.cot, b.dong).replace(/^\uFEFF/, "")}`).join("\r\n\r\n");
    await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "xuat_csv", doi_tuong: "bao_cao_mkt_van_hanh", chi_tiet: { tab, ...loc, so_dong: bang.reduce((s, b) => s + b.dong.length, 0) } });
    return new Response(`\uFEFF${noi}`, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${tenTep}.csv"`, "Cache-Control": "no-store" } });
  }
  return phanHoiExcel(db, nd, bang.map((b) => ({ ten: b.ten, cot: b.cot.map((c) => ({ nhan: c.nhan, khoa: c.khoa, rong: c.rong, so: c.so, tien: c.tien })), dong: b.dong })), { tenTep, doiTuong: "bao_cao_mkt_van_hanh", chiTiet: { tab, ...loc } });
}

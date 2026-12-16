import ExcelJS from "exceljs";
import { kiemQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { khoangNgay } from "@/lib/bao-cao";
import { taiSoChiTiet } from "@/lib/so-quy-chi-tiet";

const dmy = (s: string) => s.split("-").reverse().join("/");

/** Xuất Excel Sổ theo dõi quỹ chi tiết (một quỹ / một tài khoản ngân hàng) theo mẫu chị Dung. Chặn quyền ở máy chủ. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("quy.xem");
  if (!nd) return new Response("Không đủ quyền", { status: 403 });
  const u = new URL(req.url);
  const { tu, den } = khoangNgay(u.searchParams.get("tu") ?? undefined, u.searchParams.get("den") ?? undefined);
  const chon = u.searchParams.get("nhom") ?? "";
  let so;
  try { so = await taiSoChiTiet(sb(), chon, tu, den, nd.chiNhanhId); } catch { return new Response("Hệ thống đang chậm, thử lại sau.", { status: 503 }); }
  if (!so) return new Response("Không tìm thấy quỹ.", { status: 404 });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sổ theo dõi quỹ");
  ws.columns = [{ key: "ngay", width: 12 }, { key: "ma", width: 16 }, { key: "nd", width: 50 }, { key: "dt", width: 26 }, { key: "thu", width: 16 }, { key: "chi", width: 16 }, { key: "du", width: 18 }];
  ws.mergeCells("A1:G1"); ws.getCell("A1").value = `SỔ THEO DÕI QUỸ (${so.ten})`;
  ws.mergeCells("A2:G2"); ws.getCell("A2").value = `Thời gian: ${dmy(tu)} – ${dmy(den)}`;
  for (const c of ["A1", "A2"]) ws.getCell(c).alignment = { horizontal: "center" };
  ws.getCell("A1").font = { bold: true, size: 14 };
  ws.addRow(["Ngày", "Số phiếu", "Nội dung", "Khách / người nhận", "Thu", "Chi", "Tồn"]).font = { bold: true };
  ws.addRow([dmy(tu), "", "Đầu kỳ", "", null, null, so.dau]).font = { bold: true };
  for (const d of so.dong) ws.addRow([dmy(d.ngay), d.ma, d.noi_dung, d.doi_tuong, d.thu || null, d.chi || null, d.du]);
  ws.addRow(["", "", "Cộng phát sinh", "", so.thu, so.chi, null]).font = { bold: true };
  ws.addRow([dmy(den), "", "Cuối kỳ", "", null, null, so.cuoi]).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 3 }];
  for (const k of ["E", "F", "G"]) ws.getColumn(k).numFmt = "#,##0";
  await sb().from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "xuat_excel", doi_tuong: "so_quy_chi_tiet", chi_tiet: { tu, den, chon } });
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="so-theo-doi-quy-${tu}-${den}.xlsx"` } });
}

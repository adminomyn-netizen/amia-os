import ExcelJS from "exceljs";
import { kiemQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { gioVN, homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { layPhieuXuatHd } from "@/lib/phieu-thu-xuat-hd";
import { docNgay } from "@/lib/phieu-thu-xuat-hd-tinh";
import { COT_MEINVOICE, dongMeinvoice } from "@/lib/phieu-thu-xuat-hd-excel";

const XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Excel nhập khẩu hoá đơn MISA meInvoice từ phiếu thu TCB/VCB của một ngày (?ngay=YYYY-MM-DD&tt=chua|da|tat_ca, mặc định chua).
 *  Phiếu đã đảo / hoá đơn huỷ không bao giờ vào file. Sheet 1 theo cột mẫu meInvoice; sheet 2 đối chiếu mã phiếu / hoá đơn / tài khoản. Quyền kiểm ở máy chủ, có nhật ký. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("hd.ke_toan");
  if (!nd) return new Response("Không đủ quyền", { status: 403 });
  const tham = new URL(req.url).searchParams;
  const ngay = docNgay(tham.get("ngay") ?? undefined, homNayHCM()), tt = tham.get("tt") === "da" ? "da" : tham.get("tt") === "tat_ca" ? "tat_ca" : "chua";
  const ds = (await layPhieuXuatHd(nd, ngay, ngay)).filter((p) => p.trangThai !== "huy" && (tt === "tat_ca" || p.trangThai === tt));
  if (!ds.length) return new Response("Không có phiếu nào để xuất.", { status: 404 });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Hóa đơn GTGT");
  ws.addRow([...COT_MEINVOICE]);
  ds.forEach((p, i) => ws.addRow(dongMeinvoice(p, i + 1)));
  const rong = [10, 12, 12, 32, 34, 16, 24, 26, 16, 44, 8, 9, 14, 14, 10, 14];
  rong.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  ws.getColumn(6).numFmt = "@";
  for (const c of [13, 14, 16]) ws.getColumn(c).numFmt = "#,##0";
  ws.getRow(1).font = { bold: true }; ws.views = [{ state: "frozen", ySplit: 1 }];

  const ws2 = wb.addWorksheet("Đối chiếu");
  ws2.columns = [
    { header: "Số thứ tự hóa đơn", key: "stt", width: 10 }, { header: "Mã phiếu thu", key: "pt", width: 12 }, { header: "Giờ", key: "gio", width: 8 }, { header: "Mã hoá đơn bán", key: "hd", width: 14 },
    { header: "Mã khách", key: "mk", width: 12 }, { header: "Khách", key: "kh", width: 26 }, { header: "Tài khoản", key: "tk", width: 12 }, { header: "Số tiền phiếu (đã gồm VAT nếu có)", key: "tien", width: 18 },
    { header: "VAT % trên hoá đơn bán", key: "vat", width: 12 }, { header: "Trạng thái", key: "tt", width: 22 },
  ];
  ds.forEach((p, i) => ws2.addRow({ stt: i + 1, pt: p.maPhieu, gio: gioVN(p.taoLuc), hd: p.maHoaDon, mk: p.khachMa, kh: p.khachTen, tk: `${p.nganHang}${p.duoiTaiKhoan ? ` ·${p.duoiTaiKhoan}` : ""}`, tien: p.soTien, vat: p.vatPct || "",
    tt: p.xuat ? `Đã xuất số ${p.xuat.soHoaDon}` : "Chưa xuất" }));
  ws2.getColumn("tien").numFmt = "#,##0";
  ws2.getRow(1).font = { bold: true }; ws2.views = [{ state: "frozen", ySplit: 1 }];

  await sb().from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "xuat_excel", doi_tuong: "can_xuat_hoa_don", chi_tiet: { ngay, tt, so_phieu: ds.length, chi_nhanh_id: nd.chiNhanhId } });
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, { headers: { "Content-Type": XLSX, "Content-Disposition": `attachment; filename="meinvoice-${ngayVN(ngay).replaceAll("/", "-")}.xlsx"` } });
}

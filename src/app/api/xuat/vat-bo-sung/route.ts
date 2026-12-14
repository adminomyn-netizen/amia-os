import { kiemQuyen } from "@/lib/auth";
import { chiHoaDonCuaMinh, coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN } from "@/lib/dinh-dang";
import { laySoVatBoSung } from "@/lib/vat-bo-sung-truy-van";
import { thangVatBoSung } from "@/lib/vat-bo-sung-thang";
import { ngayXuat, phanHoiExcel } from "@/lib/xuat-excel";

/** Xuất Excel sổ VAT bổ sung của một tháng ghi (?thang=YYYY-MM). Cùng quyền và phạm vi chi nhánh với ngăn trên màn Hoá đơn điện tử. */
export async function GET(req: Request) {
  const nd = await kiemQuyen("ban.xem");
  if (!nd || !coQuyen(nd, "hd.vat")) return new Response("Không đủ quyền", { status: 403 });
  const { thang, tu, den } = thangVatBoSung(new URL(req.url).searchParams.get("thang"), homNayHCM());
  const dong = await laySoVatBoSung(tu, den, nd.chiNhanhId, chiHoaDonCuaMinh(nd) ? nd.nhanVienId : null);
  return phanHoiExcel(sb(), nd, [{
    ten: `VAT bổ sung ${thang}`,
    cot: [
      { nhan: "Ngày ghi", khoa: "ngay", rong: 12 }, { nhan: "Mã hoá đơn bán", khoa: "ma", rong: 16 }, { nhan: "Ngày bán", khoa: "ngayHd", rong: 12 }, { nhan: "Khách hàng", khoa: "khach", rong: 26 },
      { nhan: "VAT chênh (+ kê thêm, − kê giảm)", khoa: "chenh", tien: true, rong: 30 }, { nhan: "Số chứng từ", khoa: "soCt", rong: 16 }, { nhan: "Ký hiệu", khoa: "kyHieu", rong: 12 },
      { nhan: "Lý do", khoa: "lyDo", rong: 40 }, { nhan: "Người ghi", khoa: "nguoi", rong: 22 }, { nhan: "Ghi lúc", khoa: "luc", rong: 17 }, { nhan: "Lưu ý", khoa: "luuY", rong: 40 },
    ],
    dong: dong.map((d) => ({
      ngay: ngayXuat(d.ngay), ma: d.maHd, ngayHd: ngayXuat(d.ngayHd), khach: d.khach, chenh: Number(d.chenh), soCt: d.so_chung_tu ?? "", kyHieu: d.ky_hieu ?? "",
      lyDo: d.ly_do, nguoi: d.nguoi, luc: ngayGioVN(d.tao_luc), luuY: d.canRa ? "Đơn đã mở lại kỳ hoặc đổi trạng thái, cần rà" : "",
    })),
  }], { tenTep: `vat-bo-sung-${thang}`, doiTuong: "vat_bo_sung", chiTiet: { thang, chi_nhanh_id: nd.chiNhanhId } });
}

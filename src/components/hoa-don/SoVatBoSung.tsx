import Link from "next/link";
import type { NguoiDung } from "@/lib/auth";
import { chiHoaDonCuaMinh } from "@/lib/quyen";
import { ngayVN, tienVN } from "@/lib/dinh-dang";
import { NUT_PHU, O_NHAP } from "@/components/ui/dinh-dang";
import { Bang } from "@/components/ui/Table";
import { laySoVatBoSung } from "@/lib/vat-bo-sung-truy-van";

export const chenhCoDau = (n: number) => `${n < 0 ? "− " : "+ "}${tienVN(Math.abs(n))}`;

/** Ngăn "VAT bổ sung": các dòng ghi trong một tháng (theo NGÀY GHI) cho hoá đơn thuộc tháng đã khoá sổ. */
export async function SoVatBoSung({ nd, thang, tu, den }: { nd: NguoiDung; thang: string; tu: string; den: string }) {
  const dong = await laySoVatBoSung(tu, den, nd.chiNhanhId, chiHoaDonCuaMinh(nd) ? nd.nhanVienId : null);
  const tong = dong.reduce((s, d) => s + Number(d.chenh), 0);
  return (
    <>
      <form method="get" className="mb-4 flex flex-wrap items-center gap-3">
        <input type="hidden" name="tab" value="vat-bo-sung" />
        <label className="flex items-center gap-2 text-[14px] text-muc-2">Tháng ghi
          <input type="month" name="thang" defaultValue={thang} className={`${O_NHAP} w-44`} />
        </label>
        <button type="submit" className={NUT_PHU}>Xem</button>
        <span className="text-[14px] text-muc-2">{dong.length} dòng · tổng <b className="font-semibold tabular-nums text-muc">{chenhCoDau(tong)}</b></span>
      </form>
      <Bang noi duLieu={dong} khoa={(r) => r.id} trong="Không có VAT bổ sung nào ghi trong tháng này."
        cot={[
          { nhan: "Ngày ghi", hienThi: (r) => ngayVN(r.ngay) },
          { nhan: "Hoá đơn bán", chinh: true, hienThi: (r) => (
            <div><Link href={`/hoa-don/${r.hoa_don_id}`} className="font-medium text-nhan-dam hover:underline">{r.maHd}</Link>
              <div className="text-[12.5px] text-muc-3">bán {ngayVN(r.ngayHd)}</div>
              {r.canRa && <div className="text-[12.5px] text-canh-bao">Đơn đã mở lại kỳ hoặc đổi trạng thái, cần rà</div>}</div>
          ) },
          { nhan: "Khách hàng", hienThi: (r) => r.khach },
          { nhan: "VAT chênh", phai: true, hienThi: (r) => chenhCoDau(Number(r.chenh)) },
          { nhan: "Chứng từ", hienThi: (r) => (r.so_chung_tu ? `${r.so_chung_tu}${r.ky_hieu ? ` / ${r.ky_hieu}` : ""}` : "") },
          { nhan: "Lý do", hienThi: (r) => r.ly_do },
          { nhan: "Người ghi", hienThi: (r) => r.nguoi },
        ]} />
      <p className="mt-3 text-[13px] text-muc-3">Ghi ở trang chi tiết của hoá đơn bán (mục Hoá đơn VAT). Số ở đây không cộng vào tiền hoá đơn, công nợ hay sổ quỹ.</p>
    </>
  );
}

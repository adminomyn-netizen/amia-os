import { ClipboardCheck } from "lucide-react";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { demXacNhan, hanXacNhan, HAN_XAC_NHAN_NGAY, NHAN_XAC_NHAN, quaHanXacNhan } from "@/lib/kpi-xac-nhan-tinh";
import type { DongBangXn } from "@/lib/kpi-xac-nhan";

const dong = (x: number) => `${Math.round(x).toLocaleString("vi-VN")}đ`;
const gio = (iso: string) => new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Ai đã / chưa xác nhận chỉ tiêu tháng (mục III email). Các dòng đã được lọc theo quyền xem từng người ở máy chủ. Hạn mặc định hiển thị: ngày 2 hằng tháng, chỉ để nhắc trong phần mềm. */
export function BangXacNhanChiTieu({ ds, nam, thang, hom }: { ds: DongBangXn[]; nam: number; thang: number; hom: string }) {
  if (!ds.length) return null;
  const c = demXacNhan(ds), han = hanXacNhan(nam, thang).split("-").reverse().join("/");
  return (
    <The icon={ClipboardCheck} mau="xanh" tieuDe={`Xác nhận chỉ tiêu tháng ${thang}/${nam}: ${c.da}/${c.tong} đã xác nhận`}
      moTa={`Mỗi người có chỉ tiêu tháng bấm “Xác nhận đã nhận & cam kết tiến độ” ở Số liệu của tôi hoặc dải đầu trang. Hạn mặc định: ngày ${HAN_XAC_NHAN_NGAY} hằng tháng (${han}). Chỉ tiêu bị sửa sau khi đã xác nhận thì người đó phải xác nhận lại. Chỉ nhắc trong phần mềm, không gửi tin ra ngoài.`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13.5px]">
          <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Người</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu tháng</th><th className="py-2 pr-3 font-medium">Trạng thái</th><th className="py-2 font-medium">Lúc / ghi chú</th></tr></thead>
          <tbody className="divide-y divide-vien">
            {ds.map((x) => {
              const qua = quaHanXacNhan(nam, thang, hom, x.trangThai);
              return (
                <tr key={`${x.cnId}-${x.nvId}`} className="align-top">
                  <td className="py-2 pr-3 text-muc">{x.ten}<span className="block text-[11.5px] text-muc-3">{x.pb}</span></td>
                  <td className="py-2 pr-3 text-right tabular-nums">{dong(x.mucTieu)}</td>
                  <td className="py-2 pr-3"><NhanTrangThai kieu={x.trangThai === "da" ? "tot" : qua ? "loi" : "cho"}>{NHAN_XAC_NHAN[x.trangThai]}</NhanTrangThai>{qua && <span className="block text-[11.5px] text-loi">quá hạn ngày {HAN_XAC_NHAN_NGAY}</span>}</td>
                  <td className="py-2 text-muc-2">{x.luc ? gio(x.luc) : ""}{x.ghiChu && <span className="block text-[11.5px] text-muc-3">{x.ghiChu}</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </The>
  );
}

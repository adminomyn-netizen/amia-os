import { UserPlus } from "lucide-react";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { OKhachMoi } from "@/components/kpi/OKhachMoi";
import { NutSuaXoaKenh, ThanhKenhKhachMoi, type QuanLyKm } from "@/components/kpi/QuanLyKenhKhachMoi";
import { tomTatKenh, type DongKm } from "@/lib/kpi-khach-moi-tinh";

const pc = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100)}%`);
export type DongKmHien = DongKm & { suaChiTieu: boolean; suaThuc: boolean };

/** Khối "Khách hàng mới theo kênh" (chỉ tiêu, đã có, %): các dòng đã được lọc theo quyền xem ở máy chủ. Thực đạt nhập tay vì dữ liệu nguồn khách chưa tách theo kênh và người. */
export function KhoiKhachMoi({ ds, thang, nam, tieuDe = "Khách hàng mới theo kênh", rieng, quanLy }: { ds: DongKmHien[]; thang: number; nam: number; tieuDe?: string; rieng?: boolean; quanLy?: QuanLyKm }) {
  if (!ds.length && !quanLy) return null;
  const { kenh, tong } = tomTatKenh(ds);
  return (
    <The icon={UserPlus} mau="cam" tieuDe={`${tieuDe} · tháng ${thang}/${nam}`}
      moTa="Theo email chỉ tiêu của Phòng HCNS. Chỉ tiêu do cấp trên giao. “Đã có” là số khách MỚI người phụ trách tự nhập (dữ liệu nguồn khách hiện chưa tách theo kênh và người nên chưa tự tính); để trống = chưa nhập, không tính là 0.">
      {quanLy && <ThanhKenhKhachMoi q={quanLy} trong={ds.length === 0} />}
      {!ds.length && <p className="text-[13.5px] text-muc-3">Tháng này chưa có kênh nào. Bấm “Thêm kênh” để lập chỉ tiêu khách mới.</p>}
      {ds.length > 0 && <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13.5px]">
          <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Kênh / Người</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu</th><th className="py-2 pr-3 text-right font-medium">Đã có</th><th className="py-2 pr-3 text-right font-medium">%</th><th className="py-2 font-medium">Sửa</th></tr></thead>
          <tbody className="divide-y divide-vien">
            {kenh.flatMap((k) => [
              !rieng && <tr key={`k${k.kenh}`} className="bg-giay-sang align-top font-semibold"><td className="py-2 pr-3 text-muc">{k.kenh}</td><td className="py-2 pr-3 text-right tabular-nums">{k.chiTieu}</td><td className="py-2 pr-3 text-right tabular-nums">{k.chuaNhap && !k.thucDat ? "—" : k.thucDat}</td><td className="py-2 pr-3 text-right tabular-nums">{pc(k.pct)}</td><td /></tr>,
              ...ds.filter((r) => r.kenh === k.kenh).map((r) => (
                <tr key={r.id} className="align-top">
                  <td className={`py-2 pr-3 text-muc ${rieng ? "" : "pl-4"}`}>{rieng ? <>{r.kenh}<span className="block text-[11.5px] text-muc-3">{r.ten ?? "Cả nhóm"}</span></> : r.ten ?? "Cả nhóm"}{r.ghiChu && <span className="block text-[11.5px] text-muc-3">{r.ghiChu}</span>}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{r.chiTieu}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r.thucDat == null ? <span className="text-muc-3">chưa nhập</span> : r.thucDat}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{r.thucDat != null && r.chiTieu > 0 ? pc(r.thucDat / r.chiTieu) : "—"}</td>
                  <td className="py-2">{(r.suaChiTieu || r.suaThuc) && <OKhachMoi key={`${r.id}-${r.chiTieu}-${r.thucDat}`} id={r.id} chiTieu={r.chiTieu} thucDat={r.thucDat} suaChiTieu={r.suaChiTieu} suaThuc={r.suaThuc} />}{quanLy && r.suaChiTieu && <NutSuaXoaKenh q={quanLy} r={{ id: r.id, kenh: r.kenh, nvId: r.nvId, ten: r.ten, chiTieu: r.chiTieu, thucDat: r.thucDat, ghiChu: r.ghiChu }} />}</td>
                </tr>
              )),
            ])}
            {!rieng && <tr className="border-t-2 border-vien-dam font-bold"><td className="py-2.5 pr-3 text-muc">Tổng các dòng bạn xem được</td><td className="py-2.5 pr-3 text-right tabular-nums">{tong.chiTieu}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tong.chuaNhap === ds.length ? "—" : tong.thucDat}</td><td className="py-2.5 pr-3 text-right tabular-nums">{pc(tong.pct)}</td><td /></tr>}
          </tbody>
        </table>
      </div>}
    </The>
  );
}

import Link from "next/link";
import { Package } from "lucide-react";
import { NutHop } from "@/components/ui/BieuMau";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NUT_PHU, O_NHAP } from "@/components/ui/dinh-dang";
import { phanTram, The, tien } from "@/components/hoa-hong/cs/KhoiCs";
import { luuGiaCaGoi } from "@/app/(app)/hoa-hong/chinh-sach/actions";
import type { DongGoi } from "@/lib/cs-gia-goi";
import { boDau } from "@/lib/dinh-dang";

const DUOI_KM = new Set(["dv_san", "dv_duoi_tt", "goi_duoi_km"]);
const TOI_DA = 400;

/** Tab "Giá cả gói": mức hoa hồng xét theo giá cả gói và số buổi cả gói, tỉ lệ tính trên tiền thu trong kỳ (chị Lâm chốt 3/12/2026). */
export function BangGiaGoi({ dong, khoa, sua, tim, tatCa }: { dong: DongGoi[]; khoa: string; sua: boolean; tim?: string; tatCa: boolean }) {
  const q = boDau(tim?.trim() ?? "").toLowerCase();
  const daNhap = dong.filter((d) => d.nhap).length;
  const loc = q ? dong.filter((d) => boDau(`${d.maHd} ${d.khach} ${d.ten}`).toLowerCase().includes(q)) : tatCa ? dong : dong.filter((d) => d.nhap || DUOI_KM.has(d.khoan));
  const lk = (them: string) => `/hoa-hong/thang?tab=goi&thang=${khoa}${them}`;
  return (
    <The icon={Package} mau="tim" tieuDe={`Giá cả gói (${loc.length})`} moTa="Mức hoa hồng xét theo giá cả gói và số buổi cả gói; tỉ lệ vẫn tính trên tiền thu trong kỳ. Gói có phần đã trả ở hoá đơn khác (trả trước, chuyển đổi gói) thì Kế toán bấm Nhập. Không nhập thì xét theo tiền trên hoá đơn.">
      <form action="/hoa-hong/thang" className="mb-3 flex flex-wrap items-center gap-2 text-[13px]">
        <input type="hidden" name="tab" value="goi" /><input type="hidden" name="thang" value={khoa} />
        <input name="q" defaultValue={tim ?? ""} placeholder="Tìm mã hoá đơn, khách, gói" aria-label="Tìm mã hoá đơn, khách, gói" className={`${O_NHAP} max-w-[280px]`} />
        <button className={`${NUT_PHU} h-10`}>Tìm</button>
        <Link href={lk("")} className={`px-2 py-1 ${!q && !tatCa ? "font-medium text-nhan-dam underline" : "text-muc-3"}`}>Dưới giá khuyến mại và đã nhập</Link>
        <Link href={lk("&loc=tat-ca")} className={`px-2 py-1 ${!q && tatCa ? "font-medium text-nhan-dam underline" : "text-muc-3"}`}>Tất cả ({dong.length})</Link>
        <span className="text-muc-3">Đã nhập: {daNhap}</span>
      </form>
      <div className="overflow-x-auto lg:max-h-[640px] lg:overflow-auto">
        <table className="w-full min-w-[1040px] text-[13px]">
          <thead className="sticky top-0 z-10 bg-giay-sang"><tr className="nhan-muc border-b border-vien text-left">
            <th className="py-2 pr-3 font-medium">Hoá đơn · khách</th><th className="py-2 pr-3 font-medium">Gói / dịch vụ</th><th className="py-2 pr-3 text-right font-medium">Giá cả gói</th><th className="py-2 pr-3 text-right font-medium">Số buổi</th>
            <th className="py-2 pr-3 text-right font-medium">Trả ở hoá đơn khác</th><th className="py-2 pr-3 text-right font-medium">Thu trong kỳ</th><th className="py-2 pr-3 text-right font-medium">Còn nợ</th><th className="py-2 pr-3 font-medium">Mức đang xét</th>{sua && <th className="py-2" />}
          </tr></thead>
          <tbody className="divide-y divide-vien">
            {loc.slice(0, TOI_DA).map((d) => (
              <tr key={d.dongId} className="align-top">
                <td className="py-2 pr-3 text-muc">{d.maHd}<span className="block text-[11.5px] text-muc-3">{d.ngay.slice(8, 10)}/{d.ngay.slice(5, 7)} · {d.khach}</span></td>
                <td className="py-2 pr-3 text-muc">{d.ten}<span className="block text-[11.5px] text-muc-3">{d.nguoi.map((p) => `${p.ten}${p.trongDien ? "" : " (ngoài diện)"}`).join(", ") || "Chưa ghi người bán"}</span></td>
                <td className="py-2 pr-3 text-right font-medium tabular-nums">{tien(d.giaXetCaGoi)}{d.nhap && <span className="block text-[11.5px] font-normal text-muc-3">trên hoá đơn {tien(d.giaHd)}</span>}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{d.soBuoiXet ?? "–"}{d.giaBuoi != null && <span className="block text-[11.5px] text-muc-3">{tien(d.giaBuoi)}/buổi</span>}</td>
                <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{d.traTruoc == null ? "–" : tien(d.traTruoc)}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{tien(d.thu)}</td>
                <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{d.conNo ? tien(d.conNo) : "–"}</td>
                <td className="py-2 pr-3 text-muc-2">{d.muc} · {phanTram(d.tl, 1)}{d.nhap && <span className="mt-1 block"><NhanTrangThai kieu="tot">Kế toán đã nhập</NhanTrangThai>{d.nhap.ghiChu && <span className="ml-1 text-[11.5px] text-muc-3">{d.nhap.ghiChu}</span>}</span>}</td>
                {sua && <td className="whitespace-nowrap py-2 text-right">
                  <NutHop kieu="chu" nhan={d.nhap ? "Sửa" : "Nhập"} tieuDe={`Giá cả gói · ${d.maHd}`} moTa={`${d.ten} · ${d.khach}. Trên hoá đơn này: ${tien(d.giaHd)}${d.soBuoiDong == null ? "" : `, ${d.soBuoiDong} buổi`}. Nhập cả phần khách đã trả ở hoá đơn khác.`}
                    an={{ dong_id: d.dongId }} action={luuGiaCaGoi} giaTri={{ gia_ca_goi: d.giaXetCaGoi, so_buoi: d.soBuoiXet ?? "", ghi_chu: d.nhap?.ghiChu ?? "" }}
                    truong={[{ ten: "gia_ca_goi", nhan: "Giá cả gói", loai: "tien", batBuoc: true }, ...(d.buoiDonVi == null ? [] : [{ ten: "so_buoi", nhan: "Số buổi cả gói", loai: "so" as const, batBuoc: true }]), { ten: "ghi_chu", nhan: "Ghi chú (hoá đơn đã trả trước, gói chuyển đổi)", loai: "chu", rong: true }]} />
                  {d.nhap && <NutHop kieu="chu" nhan="Bỏ" tieuDe="Bỏ giá cả gói đã nhập" moTa={`${d.ten} · ${d.maHd}: quay lại xét theo tiền trên hoá đơn.`} an={{ dong_id: d.dongId, bo: "1" }} action={luuGiaCaGoi} nhanLuu="Bỏ" nguy />}
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {loc.length > TOI_DA && <p className="mt-2 text-[12px] text-muc-3">Hiện {TOI_DA} / {loc.length} dòng. Dùng ô tìm để thu hẹp.</p>}
      {!loc.length && <p className="py-6 text-center text-[13.5px] text-muc-3">Không có dòng nào.</p>}
    </The>
  );
}

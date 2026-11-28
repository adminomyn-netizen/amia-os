import Link from "next/link";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NHAN_MUC, gonTien, type DongGio, type Moc, type Muc } from "@/lib/kpi-chi-tieu-tinh";

/** Khối hiển thị chỉ tiêu dùng chung cho "Số liệu của tôi" và trang theo dõi của quản lý. */
export const KIEU_MUC: Record<Muc, "tot" | "cho" | "loi" | "tram"> = { xanh: "tot", vang: "cho", do: "loi", chua: "tram" };
export const MUC_NHAN = (m: Muc) => NHAN_MUC[m];
export const dong = (x: number) => `${Math.round(x).toLocaleString("vi-VN")}đ`;
export const pct = (x: number | null, so = 0) => (x == null ? "—" : `${(x * 100).toLocaleString("vi-VN", { maximumFractionDigits: so })}%`);

export const KY = [{ ma: "nam", nhan: "Năm" }, { ma: "quy", nhan: "Quý" }, { ma: "thang", nhan: "Tháng" }, { ma: "ngay", nhan: "Ngày" }, { ma: "gio", nhan: "Giờ" }] as const;
export type MaKy = (typeof KY)[number]["ma"];
export const laMaKy = (x: string | undefined): x is MaKy => KY.some((k) => k.ma === x);

export function NhanMuc({ mau }: { mau: Muc }) { return <NhanTrangThai kieu={KIEU_MUC[mau]}>{NHAN_MUC[mau]}</NhanTrangThai>; }

/** Thanh chuyển Năm / Quý / Tháng / Ngày / Giờ (liên kết, không cần script). */
export function ThanhChuyenKy({ dang, href }: { dang: MaKy; href: (ma: MaKy) => string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5" role="tablist" aria-label="Kỳ xem">
      {KY.map((k) => (
        <Link key={k.ma} href={href(k.ma)} scroll={false} role="tab" aria-selected={dang === k.ma} className={`rounded-nho border px-3.5 py-1.5 text-[13.5px] ${dang === k.ma ? "border-nhan bg-nhan-nhat font-semibold text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{k.nhan}</Link>
      ))}
    </div>
  );
}

const O = ({ nhan, so, phu }: { nhan: string; so: string; phu?: string }) => (
  <div className="rounded-the border border-vien bg-giay-sang p-3.5"><p className="text-[12.5px] text-muc-3">{nhan}</p><p className="mt-0.5 text-[19px] font-bold leading-tight tabular-nums text-muc">{so}</p>{phu && <p className="mt-0.5 text-[12px] text-muc-3">{phu}</p>}</div>
);
/** Chỉ tiêu, thực đạt, %, lũy kế tiến độ, chênh lệch, cần mỗi ngày còn lại của MỘT kỳ. */
export function LuoiMoc({ m, ky, ghiChuTienDo }: { m: Moc; ky: Exclude<MaKy, "gio">; ghiChuTienDo: string }) {
  const donVi = ky === "thang" ? "ngày làm việc" : "ngày";
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2"><NhanMuc mau={m.mau} />{m.chiTieu == null && <span className="text-[13px] text-muc-3">Chưa đặt chỉ tiêu cho kỳ này, nhờ quản lý đặt.</span>}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <O nhan="Chỉ tiêu" so={m.chiTieu == null ? "—" : dong(m.chiTieu)} />
        <O nhan="Thực đạt" so={dong(m.thuc)} phu={m.chiTieu == null ? undefined : `đạt ${pct(m.pct, 1)} chỉ tiêu`} />
        <O nhan="Còn thiếu" so={m.chiTieu == null ? "—" : dong(m.conThieu)} />
        <O nhan="Tiến độ lũy kế (đáng ra đã đạt)" so={m.chiTieu == null ? "—" : dong(m.luyKe)} phu={ghiChuTienDo} />
        <O nhan="Chênh lệch so với tiến độ" so={m.chiTieu == null ? "—" : `${m.chenh >= 0 ? "+" : "-"}${dong(Math.abs(m.chenh))}`} phu={m.chiTieu == null ? undefined : m.chenh >= 0 ? "đang vượt tiến độ" : "đang thiếu so với tiến độ"} />
        {ky === "ngay"
          ? <O nhan="Còn cần hôm nay" so={m.chiTieu == null ? "—" : dong(m.conThieu)} phu="để đủ chỉ tiêu ngày" />
          : <O nhan="Cần mỗi ngày còn lại" so={m.canMoiNgay == null ? "—" : dong(m.canMoiNgay)} phu={m.conNgay > 0 ? `còn ${m.conNgay} ${donVi} (không tính hôm nay)` : "kỳ đã hết ngày"} />}
      </div>
    </div>
  );
}

/** Bảng "hôm nay theo giờ". `cach` ghi rõ chỉ tiêu giờ được chia theo lịch sử hay chia đều. */
export function BangGio({ dong: ds, cach, soHd, chiTieuNgay }: { dong: DongGio[]; cach: "lich_su" | "deu"; soHd: number; chiTieuNgay: number | null }) {
  return (
    <div>
      <p className="mb-3 text-[12.5px] leading-relaxed text-muc-3">
        {cach === "lich_su" ? `Chỉ tiêu giờ = chỉ tiêu ngày chia theo tỉ lệ doanh thu từng giờ của khoảng 3 tháng gần nhất (${soHd.toLocaleString("vi-VN")} hoá đơn, tính theo giờ chốt hoá đơn).` : `Chưa đủ hoá đơn 3 tháng gần nhất để chia theo giờ thật (mới có ${soHd.toLocaleString("vi-VN")}), nên chỉ tiêu ngày được chia đều các giờ mở cửa.`}
        {" "}Giờ Việt Nam. Thực thu hôm nay tính theo giờ thanh toán thật. Chỉ tiêu ngày: {chiTieuNgay == null ? "chưa đặt" : dong(chiTieuNgay)}.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[13.5px]">
          <thead><tr className="nhan-muc border-b border-vien text-left">
            <th className="py-2 pr-3 font-medium">Giờ</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu giờ</th><th className="py-2 pr-3 text-right font-medium">Lũy kế chỉ tiêu</th><th className="py-2 pr-3 text-right font-medium">Thực thu giờ</th><th className="py-2 pr-3 text-right font-medium">Lũy kế thực thu</th><th className="py-2 font-medium">Trạng thái</th>
          </tr></thead>
          <tbody className="divide-y divide-vien">
            {ds.map((r) => (
              <tr key={r.gio} className={r.trangThai === "dang" ? "bg-nhan-nhat/40" : ""}>
                <td className="py-1.5 pr-3 text-muc">{String(r.gio).padStart(2, "0")}:00{r.trangThai === "dang" ? " (đang chạy)" : ""}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums text-muc-2">{chiTieuNgay == null ? "—" : dong(r.chiTieuGio)}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums text-muc-2">{chiTieuNgay == null ? "—" : dong(r.luyKeChiTieu)}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums">{r.trangThai === "chua" ? "" : dong(r.thucGio)}</td>
                <td className="py-1.5 pr-3 text-right tabular-nums font-medium">{r.trangThai === "chua" ? "" : dong(r.luyKeThuc)}</td>
                <td className="py-1.5">{r.trangThai === "chua" ? <span className="text-[12.5px] text-muc-3">Chưa đến giờ</span> : <NhanMuc mau={r.mau} />}</td>
              </tr>
            ))}
            {ds.length === 0 && <tr><td colSpan={6} className="py-3 text-muc-3">Chưa có dữ liệu giờ.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export { gonTien };

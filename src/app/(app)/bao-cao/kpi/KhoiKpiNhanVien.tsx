import Link from "next/link";
import { UserRound } from "lucide-react";
import type { BangKpi } from "@/lib/kpi-muc-tieu";
import { gopChiSo, MA_CHI_SO, NHOM_CHI_SO, phanTramDat, type BangChiSo, type ChiSo } from "@/lib/kpi-nhan-vien-tinh";
import { NutHop } from "@/components/ui/BieuMau";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { GHI_CHU_PHONG_KHAC, type KieuXem } from "@/lib/kpi-giao-tinh";
import { luuCanDatNhanVien, saoChepCanDatThangTruoc } from "./actions";

const vn = (x: number, toiDa = 0) => x.toLocaleString("vi-VN", { maximumFractionDigits: toiDa });
/** Hiện một chỉ số theo kiểu của nó: lượt = số, doanh thu / GTTB = đồng, TLCĐ = %. null = "—" (mẫu số 0 hoặc chưa đặt). */
export const hienChiSoTrang = (c: ChiSo, x: number | null | undefined) => (x == null ? "—" : c.kieu === "pct" ? `${vn(x, 1)}%` : c.kieu === "ngay" ? vn(x, 1) : c.kieu === "tien" ? `${vn(x)}đ` : vn(x));
const DON_VI = { so: "lượt", tien: "đồng", pct: "%", ngay: "lượt mỗi ngày làm việc" } as const;

/**
 * Khối "KPI từng nhân viên" (mẫu chị Lâm): chọn một người → bảng 3 cột THỰC ĐẠT | % đạt | CẦN ĐẠT cho 4 nhóm chỉ số;
 * bên dưới là bảng Thực đạt của cả đội theo phòng ban (cuộn ngang, có dòng tổng mỗi phòng). Cần đạt do quản lý nhập, không có số mặc định.
 */
export function KhoiKpiNhanVien({ b, cn, nam, thang, duocLap, nvChon, lienKet, kieu = "tat_ca" }: { b: BangKpi; cn: string; nam: number; thang: number; duocLap: boolean; nvChon: string | null; lienKet: (nv: string) => string; kieu?: KieuXem }) {
  const nguoi = b.phong.flatMap((p) => p.nguoi);
  const chon = nguoi.find((x) => x.id === nvChon) ?? nguoi.filter((x) => x.tong > 0).sort((a, c) => c.tong - a.tong)[0] ?? nguoi[0];
  const thuc = chon ? b.chiSoNv[chon.id] ?? {} : {};
  const can = chon ? b.canDatNv[chon.id] ?? {} : {};
  /** Cần đạt tổng cộng chưa nhập riêng thì lấy mục tiêu doanh số tháng đã lập ở bảng trên (cùng một số, không nhập hai lần). */
  const canDe = (ma: string): number | null => can[ma] ?? (ma === "dt_tong" ? chon?.mucTieu ?? null : null);
  const soNguoiDaDat = Object.keys(b.canDatNv).length;
  const giaTri: Record<string, string | number> = Object.fromEntries(MA_CHI_SO.map((m) => [`cd_${m}`, can[m] ?? ""]));

  return (
    <The icon={UserRound} mau="xanh" tieuDe="KPI từng nhân viên" id="kpi-nhan-vien"
      moTa={`Theo mẫu của chị Lâm: mỗi người một bảng THỰC ĐẠT | % đạt | CẦN ĐẠT cho tháng ${thang}/${nam}. Thực đạt tự chạy từ hoá đơn, lịch hẹn, lead; Cần đạt do quản lý nhập (chưa nhập thì % đạt hiện “—”).`}
      phai={duocLap && soNguoiDaDat === 0 ? <NutHop nhan="Sao chép Cần đạt từ tháng trước" kieu="phu" tieuDe="Sao chép Cần đạt từ tháng trước" moTa="Chép Cần đạt của mọi nhân viên từ tháng liền trước sang tháng này (chỉ khi tháng này chưa có số nào). Mỗi người cần mở và Lưu lại để xác nhận."
        an={{ chi_nhanh_id: cn, nam: String(nam), thang: String(thang) }} action={saoChepCanDatThangTruoc} nhanLuu="Sao chép" /> : undefined}>
      {kieu !== "minh" && <div className="mb-3 flex flex-wrap gap-1.5">
        {b.phong.map((p) => p.nguoi.length === 0 ? null : (
          <div key={p.id ?? "none"} className="flex flex-wrap items-center gap-1.5">
            <span className="text-[12px] font-medium text-muc-3">{p.ten}:</span>
            {p.nguoi.map((x) => (
              <Link key={x.id} href={lienKet(x.id)} scroll={false} className={`rounded-nho border px-2.5 py-1 text-[13px] ${chon?.id === x.id ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{x.ten}</Link>
            ))}
          </div>
        ))}
      </div>}

      {chon ? (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[14.5px] font-semibold text-muc">{chon.ten}<span className="ml-2 text-[12.5px] font-normal text-muc-3">{chon.pb}{chon.chucDanh ? ` · ${chon.chucDanh}` : ""}</span></p>
            {duocLap && (
              <NutHop key={chon.id} nhan="Nhập Cần đạt" kieu="chinh" tieuDe={`Cần đạt tháng ${thang}/${nam}: ${chon.ten}`}
                moTa="Để trống ô nào thì chỉ số đó chưa có Cần đạt. Lượt = số lượt, doanh thu và GTTB = đồng, TLCĐ = % (nhập 25 nghĩa là 25%). Ô Tổng cộng để trống thì lấy mục tiêu doanh số tháng đã lập."
                an={{ chi_nhanh_id: cn, nam: String(nam), thang: String(thang), nhan_vien_id: chon.id }} action={luuCanDatNhanVien} giaTri={giaTri}
                truong={NHOM_CHI_SO.flatMap((g) => g.chiSo.map((c) => ({ ten: `cd_${c.ma}`, nhan: `${g.nhan} · ${c.nhan} (${DON_VI[c.kieu]})`, loai: c.kieu === "tien" ? ("tien" as const) : ("so" as const) })))} />
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left">
                <th className="py-2 pr-3 font-medium">Chỉ số</th><th className="py-2 pr-3 text-right font-medium">Thực đạt</th><th className="py-2 pr-3 text-right font-medium">% đạt</th><th className="py-2 text-right font-medium">Cần đạt</th>
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {NHOM_CHI_SO.map((g) => [
                  <tr key={g.ma} className="bg-giay-sang"><td colSpan={4} className="py-2 pr-3 text-[12.5px] font-semibold uppercase tracking-wide text-muc-2">{g.nhan}</td></tr>,
                  ...g.chiSo.map((c) => {
                    const t = thuc[c.ma] ?? null, cd = canDe(c.ma), p = phanTramDat(t, cd);
                    return (
                      <tr key={c.ma}>
                        <td className="py-1.5 pr-3 pl-3 text-muc">{c.nhan}</td>
                        <td className="py-1.5 pr-3 text-right font-medium tabular-nums">{hienChiSoTrang(c, t)}</td>
                        <td className={`py-1.5 pr-3 text-right tabular-nums ${p == null ? "text-muc-3" : p >= 1 ? "text-nhan-dam" : p < 0.7 ? "text-loi" : "text-muc"}`}>{p == null ? "—" : `${vn(p * 100)}%`}</td>
                        <td className="py-1.5 text-right tabular-nums text-muc-2">{cd == null ? "—" : hienChiSoTrang(c, cd)}</td>
                      </tr>
                    );
                  }),
                ])}
              </tbody>
            </table>
          </div>
        </div>
      ) : <p className="text-[13.5px] text-muc-3">Chưa có nhân viên nào có số liệu trong tháng này.</p>}

      <details className="mt-4 text-[12.5px] leading-relaxed text-muc-3">
        <summary className="cursor-pointer font-medium text-muc-2">Cách tính từng chỉ số</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Doanh thu = tiền thu thật theo ngày thu (trừ thẻ tiền), chia cho người chốt đúng luật hoa hồng. Mỹ phẩm = dòng sản phẩm; Dịch vụ = dịch vụ + thẻ/gói (khớp “Dịch vụ + Thẻ/gói” ở bảng cơ cấu). Hoá đơn khách lẻ (không có hồ sơ) chỉ nằm trong tổng, không thuộc cũ/mới.</li>
          <li>Khách MỚI trong tháng = chưa có khoản thu tiền thật nào trước ngày 1 của tháng (toàn lịch sử, kể cả dữ liệu SalonHero, mọi chi nhánh). Khách CŨ = đã có thu trước đầu tháng.</li>
          <li>Số lượt tiếp = số khách khác nhau người đó tiếp trong tháng: khách mua của họ (người chốt) + khách họ phục vụ trên hoá đơn + khách của lịch hẹn họ tạo đã đến. Luôn không nhỏ hơn số lượt mua.</li>
          <li>Số lượt mua mỹ phẩm / dịch vụ = số khách khác nhau có doanh thu loại đó. Lượt CĐ (chuyển đổi) = số khách khác nhau có mua bất kỳ loại nào. TLCĐ = lượt CĐ / lượt tiếp. GTTB = doanh thu / lượt CĐ.</li>
          <li>Tổng lượt tiếp cận = lead được giao cho người đó, phát sinh trong tháng. Lượt đặt lịch = lịch hẹn người đó tạo trong tháng (trừ lịch huỷ và lịch import SalonHero, nên tháng cũ nhập từ SalonHero có thể bằng 0). TLCĐ 1 = lượt đặt lịch / tiếp cận.</li>
          <li>Gọi data: Thực đạt = tổng từ đầu tháng đến hôm nay chia cho số ngày làm việc đã qua; Cần đạt cũng là số MỖI NGÀY. “Khách liên lạc” đếm khách/lead khác nhau đã ghi kết quả trong Chăm sóc khách và Hộp Lead; “Lịch hẹn mới” là lịch do người đó tạo (không tính huỷ); cộng thêm số NHẬP TAY (cuộc gọi chưa ghi vào phần mềm, nhập ở Checklist hôm nay). Phút đàm thoại phần mềm chưa ghi nhận nên chỉ có số nhập tay. Chưa nhập Cần đạt thì checklist dùng mặc định theo Checklist 2023 (Tư vấn 50 khách + 7 lịch, Trị liệu 30 + 3); Telesales chưa có số.</li>
          <li>Dòng tổng phòng ban cộng theo người (một khách do 2 người cùng tiếp được tính cho cả hai); TLCĐ và GTTB của dòng tổng tính lại từ tổng.</li>
        </ul>
      </details>

      {kieu !== "minh" && <><h3 className="mb-2 mt-5 text-[14px] font-semibold text-muc">Thực đạt cả đội theo phòng ban</h3>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-[12.5px]">
          <thead>
            <tr className="nhan-muc text-left">
              <th rowSpan={2} className="sticky left-0 z-10 min-w-[150px] border-b border-vien bg-giay-sang py-2 pr-3 font-medium">Phòng ban / Người</th>
              {NHOM_CHI_SO.map((g) => <th key={g.ma} colSpan={g.chiSo.length} className="border-b border-l border-vien px-2 py-1.5 text-center font-semibold">{g.nhan}</th>)}
            </tr>
            <tr className="nhan-muc text-right">
              {NHOM_CHI_SO.flatMap((g) => g.chiSo.map((c, i) => <th key={c.ma} className={`min-w-[84px] border-b border-vien px-2 py-1.5 font-medium ${i === 0 ? "border-l" : ""}`}>{c.nhan}</th>))}
            </tr>
          </thead>
          <tbody>
            {b.phong.map((p) => {
              const ds = p.nguoi.filter((x) => b.chiSoNv[x.id]);
              if (!ds.length) return null;
              const dong = (k: string, ten: string, v: BangChiSo, dam: boolean) => (
                <tr key={k} className={dam ? "bg-giay-sang font-semibold" : ""}>
                  <td className={`sticky left-0 z-10 border-t border-vien bg-giay-sang py-1.5 pr-3 text-muc ${dam ? "" : "pl-3 font-normal"}`}>{ten}</td>
                  {NHOM_CHI_SO.flatMap((g) => g.chiSo.map((c) => <td key={c.ma} className="border-t border-vien px-2 py-1.5 text-right tabular-nums">{hienChiSoTrang(c, v[c.ma])}</td>))}
                </tr>
              );
              return [dong(`p${p.id}`, `${p.ten} (tổng)`, gopChiSo(ds.map((x) => b.chiSoNv[x.id])), true), ...ds.map((x) => dong(x.id, x.ten, b.chiSoNv[x.id], false))];
            })}
          </tbody>
        </table>
      </div></>}
      <p className="mt-3 text-[12px] text-muc-3">{GHI_CHU_PHONG_KHAC}</p>
    </The>
  );
}

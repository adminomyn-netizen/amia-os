import { chiTieuTheoTuan, type DongTuanVao } from "@/lib/pheu-lead";

const pt = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
const phutDep = (p: number | null) => (p == null ? "–" : p < 60 ? `${Math.round(p)} phút` : p < 1440 ? `${(p / 60).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ` : `${(p / 1440).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ngày`);
const ngay = (s: string) => s.slice(8, 10) + "/" + s.slice(5, 7);
const cuoiTuan = (s: string) => new Date(Date.parse(`${s}T00:00:00Z`) + 6 * 86400e3).toISOString().slice(0, 10);

/** Bảng 3 chỉ tiêu Đợt 1 CRM theo tuần (Sếp chốt câu 10): phản hồi đầu (trung vị), tỉ lệ ra lịch, tỉ lệ đến. Chỉ số đếm, không có tiền. */
export function ChiTieuDot1({ ds, soTuan = 8 }: { ds: DongTuanVao[]; soTuan?: number }) {
  const tuan = chiTieuTheoTuan(ds).slice(0, soTuan);
  return (
    <section aria-label="Chỉ tiêu Đợt 1 theo tuần" className="the-noi the-noi-thap px-4 pb-3 pt-3.5">
      <h2 className="text-[15px] font-semibold text-muc">Chỉ tiêu Đợt 1 theo tuần</h2>
      <p className="mt-0.5 text-[12.5px] text-muc-3">Tính theo tuần lead phát sinh (thứ Hai → Chủ nhật). Phản hồi đầu: trung vị phút từ lúc lead vào tới lần liên hệ đầu (đồng hồ thường). Ra lịch = lead có lịch / lead đã liên hệ được. Đến = lead đã đến / lead có lịch.</p>
      {tuan.length === 0 ? <p className="mt-2 text-[13px] text-muc-3">Chưa có lead trong kỳ.</p> : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead><tr className="border-b border-vien text-left text-muc-3"><th className="py-1.5 pr-3 font-medium">Tuần</th><th className="py-1.5 pr-3 text-right font-medium">Lead</th><th className="py-1.5 pr-3 text-right font-medium">Phản hồi đầu</th><th className="py-1.5 pr-3 text-right font-medium">Tỉ lệ ra lịch</th><th className="py-1.5 text-right font-medium">Tỉ lệ đến</th></tr></thead>
            <tbody className="divide-y divide-vien tabular-nums">
              {tuan.map((t) => (
                <tr key={t.tuan}>
                  <td className="py-1.5 pr-3">{ngay(t.tuan)} – {ngay(cuoiTuan(t.tuan))}</td>
                  <td className="py-1.5 pr-3 text-right">{t.lead.toLocaleString("vi-VN")}</td>
                  <td className="py-1.5 pr-3 text-right">{phutDep(t.phanHoiTrungVi)}</td>
                  <td className="py-1.5 pr-3 text-right">{pt(t.tiLeRaLich)} <span className="text-muc-3">({t.datLich}/{t.lienHe})</span></td>
                  <td className="py-1.5 text-right">{pt(t.tiLeDen)} <span className="text-muc-3">({t.daDen}/{t.datLich})</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

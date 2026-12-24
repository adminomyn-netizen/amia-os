import Link from "next/link";
import { ChevronLeft, ChevronRight, Info, Layers } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { homNayHCM } from "@/lib/dinh-dang";
import { chonThangKpi } from "@/lib/kpi-muc-tieu-tinh";
import { layCayGiao } from "@/lib/kpi-giao";
import { layNgayThang } from "@/lib/kpi-dai";
import { duocVaoTrangGiao } from "@/lib/kpi-giao-tinh";
import { CN_VINH, layKhuyetSo, layNam5Ways } from "@/lib/kpi-5ways";
import { chotTheoTuVan, dung5Ways, gonSo, type Bo, type Cach } from "@/lib/kpi-5ways-tinh";
import { sb } from "@/lib/db";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { NhanMuc, pct } from "@/components/kpi/KhoiChiTieu";

const BO: { ten: Bo; mo: string }[] = [
  { ten: "Tiếp thị", mo: "Kéo khách mới về" },
  { ten: "Tư vấn bán", mo: "Chốt và nâng giá trị đơn" },
  { ten: "CSKH", mo: "Giữ khách, kéo khách cũ quay lại" },
];
const o = (k: { thuc: number | null; chiTieu: number | null }, donVi: string) => (
  <div className="tabular-nums">
    <div className="text-[15px] font-semibold text-muc">{gonSo(k.thuc, donVi)}</div>
    <div className="text-[12px] text-muc-3">{k.chiTieu != null ? <>mốc tham khảo {gonSo(k.chiTieu, donVi)}{k.thuc != null && k.chiTieu > 0 ? <> · {pct(k.thuc / k.chiTieu)}</> : null}</> : "chưa có mốc"}</div>
  </div>
);

/** Đo lường 5 ways cho chi nhánh: doanh số = khách mới × giá trị đơn + khách cũ quay lại × tần suất, chia theo Tiếp thị → Tư vấn bán → CSKH. Chỉ số có dữ liệu thật; chỗ chưa đo được nói thẳng lý do ở cuối trang. */
export default async function Trang5Ways({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM(), { nam, thang, khoa } = chonThangKpi(sp.thang, hom);
  const { raw, v } = await layCayGiao(nd, nam, thang);
  if (!duocVaoTrangGiao(v)) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem đo lường 5 ways. Số liệu của bạn nằm ở “Số liệu của tôi”.</p>;
  const cn = v.chiNhanhId ?? CN_VINH;
  const tenCn = raw.chiNhanh.find((c) => c.id === cn)?.ten ?? "Chi nhánh";
  const [{ dong, mtDs, chot }, khuyet, ngayThang] = await Promise.all([layNam5Ways(nam, cn), layKhuyetSo(nam, cn), layNgayThang(cn, nam, thang).catch(() => null)]);
  const dsKpi = ngayThang?.thangCoDuLieu ? Object.values(ngayThang.thuTheoNgay).reduce((s, x) => s + x, 0) : null;
  const kq = dung5Ways({ dong, mtDs, nam, thang, hom, frac: raw.frac, coChiTieu: cn === CN_VINH, dsKpi, chot });
  // Tỉ lệ chốt theo tư vấn viên (1.7 CRM Đợt 1): chỉ tên tư vấn viên + số lượt, không có tiền.
  const tvThang = chotTheoTuVan(chot, thang);
  const idsTv = tvThang.map((x) => x.tuVanId).filter(Boolean);
  const { data: nvTv } = idsTv.length ? await sb().from("nhan_vien").select("id, ho_ten").in("id", idsTv) : { data: [] as { id: string; ho_ten: string }[] };
  const tenTv = new Map((nvTv ?? []).map((x) => [x.id, x.ho_ten]));
  const tr = thang === 1 ? `${nam - 1}-12` : `${nam}-${String(thang - 1).padStart(2, "0")}`, sau = thang === 12 ? `${nam + 1}-01` : `${nam}-${String(thang + 1).padStart(2, "0")}`;
  const ds = kq.dsThang;

  return (
    <div>
      <TieuDeNoi tieuDe="Đo lường 5 ways" icon={Layers} quayLai={{ href: "/bao-cao/kpi", nhan: "KPI mục tiêu" }}
        phu={`${tenCn}, tháng ${thang}/${nam}. Doanh số đến từ bốn đòn bẩy: khách mới, giá trị đơn, khách cũ quay lại và tần suất khách đến. Mỗi đòn bẩy có một phòng chịu trách nhiệm.`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`?thang=${tr}`} className="inline-flex h-9 w-9 items-center justify-center rounded-nho border border-vien hover:bg-giay-tram" aria-label="Tháng trước"><ChevronLeft className="h-4 w-4" aria-hidden /></Link>
          <span className="rounded-nho border border-nhan bg-nhan-nhat px-3 py-1.5 text-[14px] font-semibold text-nhan-dam">{String(thang).padStart(2, "0")}/{nam}</span>
          <Link href={`?thang=${sau}`} className="inline-flex h-9 w-9 items-center justify-center rounded-nho border border-vien hover:bg-giay-tram" aria-label="Tháng sau"><ChevronRight className="h-4 w-4" aria-hidden /></Link>
          {khoa !== hom.slice(0, 7) && <Link href="?" className="text-[13px] text-nhan-dam underline">Về tháng này</Link>}
        </div>
      </TieuDeNoi>

      <The icon={Layers} mau="xanh" tieuDe="Doanh số tháng" moTa="Kết quả cuối cùng của bốn đòn bẩy bên dưới. Cùng số với thanh đầu trang và Chỉ tiêu theo cấp; phần khách mới/cũ chia theo tỷ lệ hoá đơn.">
        <div className="grid gap-4 sm:grid-cols-4">
          <div><div className="nhan-muc">Thực đạt</div><div className="text-[20px] font-semibold tabular-nums">{gonSo(ds.thuc, "đ")}</div></div>
          <div><div className="nhan-muc">Chỉ tiêu</div><div className="text-[20px] font-semibold tabular-nums">{ds.chiTieu != null ? gonSo(ds.chiTieu, "đ") : "—"}</div><div className="text-[12px] text-muc-3">{ds.chiTieu ? pct(ds.thuc / ds.chiTieu, 1) : ""}</div></div>
          <div><div className="nhan-muc">Từ khách mới</div><div className="text-[20px] font-semibold tabular-nums">{gonSo(ds.moi, "đ")}</div><div className="text-[12px] text-muc-3">{ds.thuc > 0 ? pct(ds.moi / ds.thuc) : "—"} doanh số</div></div>
          <div><div className="nhan-muc">Từ khách cũ</div><div className="text-[20px] font-semibold tabular-nums">{gonSo(ds.cu, "đ")}</div><div className="text-[12px] text-muc-3">{ds.thuc > 0 ? pct(ds.cu / ds.thuc) : "—"} doanh số</div></div>
        </div>
        <div className="mt-3"><NhanMuc mau={ds.mau} /></div>
      </The>

      <div className="mt-4 grid gap-4">
        {BO.map((b) => {
          const ds_ = kq.cach.filter((c) => c.bo === b.ten);
          return (
            <The key={b.ten} icon={Layers} mau="xanh" tieuDe={b.ten} moTa={b.mo}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[13.5px]">
                  <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Đòn bẩy</th><th className="py-2 pr-3 font-medium">Tháng này</th><th className="py-2 pr-3 font-medium">Từ đầu năm</th><th className="py-2 font-medium">Mức</th></tr></thead>
                  <tbody className="divide-y divide-vien">
                    {ds_.map((c: Cach) => (
                      <tr key={c.ma} className="align-top">
                        <td className="py-2.5 pr-3"><span className="text-muc">{c.ten}</span><span className="ml-2 text-[11.5px] text-muc-3">cách {c.stt}</span><span className="block max-w-[340px] text-[11.5px] text-muc-3">{c.nguon}</span></td>
                        <td className="py-2.5 pr-3">{o(c.thang, c.donVi)}</td>
                        <td className="py-2.5 pr-3">{o(c.nam, c.donVi)}</td>
                        <td className="py-2.5"><NhanMuc mau={c.thang.mau} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {b.ten === "Tư vấn bán" && tvThang.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <div className="nhan-muc mb-1">Tỉ lệ chốt theo tư vấn viên (tháng này)</div>
                  <table className="w-full min-w-[420px] text-[13px]">
                    <thead><tr className="border-b border-vien text-left text-muc-3"><th className="py-1.5 pr-3 font-medium">Tư vấn viên</th><th className="py-1.5 pr-3 text-right font-medium">Lượt đến</th><th className="py-1.5 pr-3 text-right font-medium">Có mua</th><th className="py-1.5 text-right font-medium">Tỉ lệ chốt</th></tr></thead>
                    <tbody className="divide-y divide-vien">
                      {tvThang.map((x) => (
                        <tr key={x.tuVanId || "-"}><td className="py-1.5 pr-3">{x.tuVanId ? tenTv.get(x.tuVanId) ?? "Nhân viên đã nghỉ" : <span className="text-muc-3">Chưa có phiếu tư vấn</span>}</td>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{x.den.toLocaleString("vi-VN")}</td><td className="py-1.5 pr-3 text-right tabular-nums">{x.chot.toLocaleString("vi-VN")}</td>
                          <td className="py-1.5 text-right tabular-nums">{gonSo(x.tiLe, "%")}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </The>
          );
        })}
      </div>

      <div className="mt-4">
        <The icon={Info} mau="cam" tieuDe="Chưa đo được" moTa="Không hiện số 0 cho chỗ chưa có dữ liệu. Đây là những chỗ cần nhập để đo đủ 5 cách.">
          <ul className="space-y-2.5 text-[13.5px]">
            {khuyet.map((k) => (
              <li key={k.ma} className="flex items-start gap-3"><span className="mt-0.5 shrink-0 rounded-nho bg-giay-tram px-2 py-0.5 text-[11.5px] text-muc-2">{k.bo}</span><span className="text-muc-2"><b className="text-muc">{k.ten}</b><span className="text-muc-3"> ({k.soDong.toLocaleString("vi-VN")} dòng trong năm)</span>. {k.canNhap}</span></li>
            ))}
          </ul>
        </The>
      </div>
      <p className="mt-3 text-[12px] text-muc-3">Mốc của bốn đòn bẩy chỉ để tham khảo, lấy từ slide “Định hướng phát triển 2026” (mục tiêu AVI); chỉ tiêu doanh số tháng mới là chỉ tiêu chính thức. Chỉ tiêu cả năm chia theo mùa như chỉ tiêu doanh số tháng (Tết cao, tháng 2 thấp). Chỉ báo trong phần mềm.</p>
    </div>
  );
}

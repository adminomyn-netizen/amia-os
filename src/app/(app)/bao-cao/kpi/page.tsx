import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Download, PieChart, Receipt, Target, Trophy, TrendingUp } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { chonThang } from "@/lib/cs-hoa-hong-tai";
import { layKhachTrongNgay, layKpiThang, tinhTienDo, type TienDo } from "@/lib/kpi-muc-tieu";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NutHop } from "@/components/ui/BieuMau";
import { NUT_PHU } from "@/components/ui/dinh-dang";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { OSo, phanTram, The, tien, tyDong } from "@/components/hoa-hong/cs/KhoiCs";
import { luuMucTieuThang } from "./actions";

const NHAN: Record<TienDo["trangThai"], { kieu: "tot" | "cho" | "loi" | "tram"; chu: string }> = {
  dat: { kieu: "tot", chu: "Đã đạt" }, dung: { kieu: "tot", chu: "Kịp tiến độ" }, sat: { kieu: "cho", chu: "Sát tiến độ" }, cham: { kieu: "loi", chu: "Chậm tiến độ" }, chua: { kieu: "tram", chu: "Chưa đặt mục tiêu" },
};
const gon = (x: number) => (x >= 1e6 ? `${(x / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr` : x >= 1e3 ? `${Math.round(x / 1e3)}k` : x ? String(Math.round(x)) : "");

/** KPI mục tiêu doanh số theo ngày: toàn chi nhánh → phòng ban → từng người, tự chạy từ hoá đơn thật. Giám đốc chi nhánh lập mục tiêu đầu tháng. */
export default async function TrangKpi({ searchParams }: { searchParams: Promise<{ thang?: string; cn?: string; ngay?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  if (!coQuyen(nd, "baocao.xem")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem báo cáo.</p>;
  const db = sb();
  const hom = homNayHCM(), { nam, thang, khoa } = chonThang(sp.thang, hom);
  const { data: dsCn } = await db.from("chi_nhanh").select("id, ten").order("ten");
  const cn = (nd.chiNhanhId && dsCn?.some((c) => c.id === nd.chiNhanhId) ? nd.chiNhanhId : dsCn?.find((c) => c.id === sp.cn)?.id ?? dsCn?.[0]?.id) as string | undefined;
  if (!cn) return <p className="text-[14px] text-muc-3">Chưa có chi nhánh.</p>;
  const [b, { data: me }] = await Promise.all([layKpiThang(nam, thang, hom, cn), db.from("nhan_vien").select("nhom_hh").eq("id", nd.nhanVienId).maybeSingle()]);
  const duocLap = me?.nhom_hh === "gd_chi_nhanh" || coQuyen(nd, "luong.sua");
  const tr = thang === 1 ? `${nam - 1}-12` : `${nam}-${String(thang - 1).padStart(2, "0")}`, sau = thang === 12 ? `${nam + 1}-01` : `${nam}-${String(thang + 1).padStart(2, "0")}`;
  const qs = (o: Record<string, string>) => `?${new URLSearchParams({ thang: khoa, cn, ...o }).toString()}`;
  const ngayXem = sp.ngay && b.ngayThang.includes(sp.ngay) ? sp.ngay : null;
  const khach = ngayXem ? await layKhachTrongNgay(cn, ngayXem) : null;

  const td = tinhTienDo(b.toanCn.mucTieu, b.toanCn.tong, b);
  const iHom = b.ngayThang.indexOf(hom);
  const homNayCn = iHom >= 0 ? b.toanCn.ngay[iHom] : 0;
  const nguoiTatCa = b.phong.flatMap((p) => p.nguoi);
  const nhacLap = b.toanCn.mucTieu == null;
  const top = nguoiTatCa.filter((x) => x.tong > 0).sort((a, b) => b.tong - a.tong).slice(0, 5);
  const tongHd = nguoiTatCa.reduce((a, x) => ({ lich: a.lich + x.lich, den: a.den + x.den, lead: a.lead + x.lead, chot: a.chot + x.chot }), { lich: 0, den: 0, lead: 0, chot: 0 });
  const coHd = tongHd.lich > 0 || tongHd.lead > 0;
  const cc = b.toanCn.coCau, ccTong = cc.my + cc.dv + cc.the;
  const tyLe = (a: number, t: number) => (t > 0 ? phanTram(a / t, 0) : "");
  const tenCn = (dsCn ?? []).find((c) => c.id === cn)?.ten ?? "";

  return (
    <div>
      <TieuDeNoi tieuDe="KPI mục tiêu theo ngày" icon={Target} quayLai={{ href: "/bao-cao", nhan: "Báo cáo" }}
        phu={`${tenCn} · tháng ${thang}/${nam} · ${b.ngayLam} ngày làm việc, đã qua ${b.ngayQua}. Doanh số lấy tự động từ hoá đơn, chia cho người bán đúng như tính hoa hồng.`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={qs({ thang: tr })} className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram" aria-label="Tháng trước"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="min-w-[88px] text-center text-[14px] font-semibold tabular-nums text-muc">{thang}/{nam}</span>
          <Link href={qs({ thang: sau })} className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram" aria-label="Tháng sau"><ChevronRight className="h-4 w-4" /></Link>
          {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && (dsCn ?? []).map((c) => (
            <Link key={c.id} href={`?thang=${khoa}&cn=${c.id}`} className={`rounded-nho border px-2.5 py-1 text-[13px] ${c.id === cn ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>
          ))}
          <a href={`/api/xuat/kpi-muc-tieu?thang=${khoa}&cn=${cn}`} className={`${NUT_PHU} inline-flex h-10 items-center gap-1.5`}><Download className="h-4 w-4" />Tải Excel</a>
          {duocLap && (
            <NutHop nhan="Lập mục tiêu tháng" kieu="chinh" tieuDe={`Mục tiêu doanh số tháng ${thang}/${nam}`} moTa="Để trống ô nào thì người đó không có mục tiêu. Mục tiêu ngày = mục tiêu tháng chia đều số ngày làm việc (trừ ngày lễ)."
              an={{ chi_nhanh_id: cn, nam: String(nam), thang: String(thang) }} action={luuMucTieuThang}
              giaTri={{ chung: b.toanCn.mucTieu != null && b.toanCn.mucTieu !== b.tongMucTieuNguoi ? b.toanCn.mucTieu : "", ...Object.fromEntries(nguoiTatCa.map((x) => [`mt_${x.id}`, x.mucTieu ?? ""])) }}
              truong={[{ ten: "chung", nhan: `Mục tiêu chung cả chi nhánh (để trống = cộng mục tiêu từng người, hiện ${tien(b.tongMucTieuNguoi)})`, loai: "tien" as const },
                ...nguoiTatCa.map((x) => ({ ten: `mt_${x.id}`, nhan: `${x.ten} · ${x.pb}`, loai: "tien" as const }))]} />
          )}
        </div>
      </TieuDeNoi>

      {nhacLap && (
        <p className="mb-4 rounded-the border border-vien bg-giay p-3 text-[13.5px] text-muc-2">
          Tháng này chưa có mục tiêu. {duocLap ? "Bấm “Lập mục tiêu tháng” để nhập cho từng người." : "Giám đốc chi nhánh lập mục tiêu đầu tháng."} Phần doanh số thực vẫn hiện bình thường.
        </p>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OSo nhan="Mục tiêu tháng" so={b.toanCn.mucTieu == null ? "—" : tyDong(b.toanCn.mucTieu)} phu={td.mucTieuNgay ? `${tien(td.mucTieuNgay)} / ngày` : undefined} />
        <OSo nhan="Thực đạt" so={tyDong(b.toanCn.tong)} phu={b.toanCn.mucTieu ? `${phanTram(td.pct, 1)} mục tiêu · cần đạt ${tien(Math.max(0, td.canDat))}` : undefined} toi />
        <OSo nhan="Hôm nay" so={tyDong(homNayCn)} phu={td.mucTieuNgay ? `${phanTram(homNayCn / td.mucTieuNgay, 0)} của mục tiêu ngày` : undefined} />
        <OSo nhan="Dự báo cuối tháng" so={b.ngayQua > 0 ? tyDong(td.duBao) : "—"} phu={b.toanCn.mucTieu ? `Cần ${tien(td.canMoiNgay)} / ngày còn lại · ${NHAN[td.trangThai].chu}` : undefined} />
      </div>
      {b.toanCn.chuaGanNguoi > 0 && <p className="mb-4 text-[12.5px] text-muc-3">Có {tien(b.toanCn.chuaGanNguoi)} doanh số chưa gắn người bán (tính vào cả chi nhánh, không tính cho ai).</p>}

      {top.length > 0 && (
        <div className="mb-5">
          <The icon={Trophy} mau="cam" tieuDe="Top 5 doanh số tháng" moTa="Xếp theo doanh số thực đạt trong tháng, tính cho người chốt như hoa hồng.">
            <ol className="divide-y divide-vien text-[13.5px]">
              {top.map((x, i) => {
                const tx = tinhTienDo(x.mucTieu, x.tong, b);
                return (
                  <li key={x.id} className="flex items-center gap-3 py-2">
                    <span className="w-6 text-center text-[15px] font-bold tabular-nums text-nhan-dam">{i + 1}</span>
                    <span className="min-w-0 flex-1 text-muc">{x.ten}<span className="block text-[11.5px] text-muc-3">{x.pb}{x.chucDanh ? ` · ${x.chucDanh}` : ""}</span></span>
                    <span className="text-right tabular-nums"><span className="font-semibold">{tien(x.tong)}</span>{x.mucTieu ? <span className="block text-[11.5px] text-muc-3">{phanTram(tx.pct, 0)} mục tiêu</span> : null}</span>
                  </li>
                );
              })}
            </ol>
          </The>
        </div>
      )}

      <The icon={TrendingUp} tieuDe="Theo phòng ban và từng người" moTa="Đã đạt so với mục tiêu tháng. Kịp tiến độ = thực đạt ≥ mục tiêu × số ngày đã qua / số ngày làm việc.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead><tr className="nhan-muc border-b border-vien text-left">
              <th className="py-2.5 pr-3 font-medium">Phòng ban / Người</th><th className="py-2.5 pr-3 text-right font-medium">Mục tiêu</th><th className="py-2.5 pr-3 text-right font-medium">Thực đạt</th>
              <th className="py-2.5 pr-3 text-right font-medium">% đạt</th><th className="py-2.5 pr-3 text-right font-medium">Cần đạt</th><th className="py-2.5 pr-3 text-right font-medium">Hôm nay</th><th className="py-2.5 pr-3 text-right font-medium">Dự báo</th><th className="py-2.5 font-medium">Tiến độ</th>
            </tr></thead>
            <tbody className="divide-y divide-vien">
              {b.phong.map((p) => {
                const t = tinhTienDo(p.mucTieu, p.tong, b);
                return [
                  <tr key={`p${p.id}`} className="bg-giay-sang align-top font-semibold">
                    <td className="py-2.5 pr-3 text-muc">{p.ten}</td><td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu == null ? "" : tien(p.mucTieu)}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(p.tong)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu ? phanTram(t.pct, 1) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu ? tien(t.canDat) : ""}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{iHom >= 0 ? tien(p.ngay[iHom]) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu && b.ngayQua ? tien(t.duBao) : ""}</td>
                    <td className="py-2.5"><NhanTrangThai kieu={NHAN[t.trangThai].kieu}>{NHAN[t.trangThai].chu}</NhanTrangThai></td>
                  </tr>,
                  ...p.nguoi.map((x) => {
                    const tx = tinhTienDo(x.mucTieu, x.tong, b);
                    return (
                      <tr key={x.id} className="align-top">
                        <td className="py-2 pr-3 pl-4 text-muc">{x.ten}{x.chucDanh && <span className="block text-[11.5px] text-muc-3">{x.chucDanh}</span>}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{x.mucTieu == null ? "" : tien(x.mucTieu)}</td><td className="py-2 pr-3 text-right tabular-nums">{tien(x.tong)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{x.mucTieu ? phanTram(tx.pct, 1) : ""}</td><td className={`py-2 pr-3 text-right tabular-nums ${tx.canDat < 0 ? "text-nhan-dam" : ""}`}>{x.mucTieu ? tien(tx.canDat) : ""}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{iHom >= 0 ? tien(x.ngay[iHom]) : ""}</td><td className="py-2 pr-3 text-right tabular-nums text-muc-2">{x.mucTieu && b.ngayQua ? tien(tx.duBao) : ""}</td>
                        <td className="py-2"><NhanTrangThai kieu={NHAN[tx.trangThai].kieu}>{NHAN[tx.trangThai].chu}</NhanTrangThai></td>
                      </tr>
                    );
                  }),
                ];
              })}
              <tr className="border-t-2 border-vien-dam font-bold">
                <td className="py-2.5 pr-3 text-muc">Toàn chi nhánh</td><td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu == null ? "" : tien(b.toanCn.mucTieu)}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(b.toanCn.tong)}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu ? phanTram(td.pct, 1) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu ? tien(td.canDat) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{iHom >= 0 ? tien(homNayCn) : ""}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu && b.ngayQua ? tien(td.duBao) : ""}</td><td className="py-2.5"><NhanTrangThai kieu={NHAN[td.trangThai].kieu}>{NHAN[td.trangThai].chu}</NhanTrangThai></td>
              </tr>
            </tbody>
          </table>
        </div>
      </The>

      <div className="mt-5">
        <The icon={PieChart} mau="tim" tieuDe="Cơ cấu doanh thu và hoạt động theo người" moTa="Doanh thu tháng tách theo loại dòng hoá đơn (mỹ phẩm / dịch vụ / thẻ - gói), cùng người chốt như trên. Lịch hẹn tính theo người tạo lịch (trừ lịch đã huỷ và lịch import từ SalonHero); lead tính theo người phụ trách, tháng phát sinh lead.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left">
                <th className="py-2.5 pr-3 font-medium">Phòng ban / Người</th><th className="py-2.5 pr-3 text-right font-medium">Mỹ phẩm</th><th className="py-2.5 pr-3 text-right font-medium">Dịch vụ</th><th className="py-2.5 pr-3 text-right font-medium">Thẻ / gói</th><th className="py-2.5 pr-3 text-right font-medium">Tổng</th>
                <th className="py-2.5 pr-3 text-right font-medium">Lịch hẹn</th><th className="py-2.5 pr-3 text-right font-medium">Đã đến</th><th className="py-2.5 pr-3 text-right font-medium">Lead</th><th className="py-2.5 pr-3 text-right font-medium">Lead thắng</th><th className="py-2.5 text-right font-medium">% chốt</th>
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {b.phong.map((p) => {
                  const ds = p.nguoi.filter((x) => x.tong > 0 || x.lich > 0 || x.lead > 0);
                  if (!ds.length) return null;
                  const s = ds.reduce((a, x) => ({ my: a.my + x.my, dv: a.dv + x.dv, the: a.the + x.the, tong: a.tong + x.tong, lich: a.lich + x.lich, den: a.den + x.den, lead: a.lead + x.lead, chot: a.chot + x.chot }), { my: 0, dv: 0, the: 0, tong: 0, lich: 0, den: 0, lead: 0, chot: 0 });
                  const dong = (k: string, ten: React.ReactNode, v: typeof s, dam: boolean) => (
                    <tr key={k} className={`align-top ${dam ? "bg-giay-sang font-semibold" : ""}`}>
                      <td className={`py-2 pr-3 text-muc ${dam ? "" : "pl-4"}`}>{ten}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{v.my ? tien(v.my) : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.dv ? tien(v.dv) : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.the ? tien(v.the) : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.tong ? tien(v.tong) : ""}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{v.lich || ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.lich ? `${v.den} (${tyLe(v.den, v.lich)})` : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.lead || ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.lead ? v.chot : ""}</td><td className="py-2 text-right tabular-nums">{tyLe(v.chot, v.lead)}</td>
                    </tr>
                  );
                  return [dong(`p${p.id}`, p.ten, s, true), ...ds.map((x) => dong(x.id, x.ten, x, false))];
                })}
                <tr className="border-t-2 border-vien-dam font-bold">
                  <td className="py-2.5 pr-3 text-muc">Toàn chi nhánh</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{tien(cc.my)}<span className="block text-[11.5px] font-normal text-muc-3">{tyLe(cc.my, ccTong)}</span></td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(cc.dv)}<span className="block text-[11.5px] font-normal text-muc-3">{tyLe(cc.dv, ccTong)}</span></td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(cc.the)}<span className="block text-[11.5px] font-normal text-muc-3">{tyLe(cc.the, ccTong)}</span></td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(b.toanCn.tong)}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{coHd ? tongHd.lich : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tongHd.lich ? `${tongHd.den} (${tyLe(tongHd.den, tongHd.lich)})` : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tongHd.lead || ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tongHd.lead ? tongHd.chot : ""}</td><td className="py-2.5 text-right tabular-nums">{tyLe(tongHd.chot, tongHd.lead)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </The>
      </div>

      <div className="mt-5">
        <The icon={CalendarDays} mau="xanh" tieuDe="Doanh số từng ngày" moTa="Xanh = đạt mục tiêu ngày, vàng = có doanh số nhưng thấp hơn mục tiêu ngày, xám = chưa có. Bấm số ngày để xem khách phát sinh doanh thu hôm đó.">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-[11.5px]">
              <thead><tr>
                <th className="sticky left-0 z-10 min-w-[130px] bg-giay-sang py-1.5 pr-2 text-left font-medium">Người</th>
                {b.ngayThang.map((d) => {
                  const le = b.ngayLe.includes(d), tuongLai = d > hom;
                  return <th key={d} className={`min-w-[46px] px-0.5 py-1.5 text-center font-medium ${le ? "text-loi" : tuongLai ? "text-muc-3" : "text-muc"}`}><Link href={qs({ ngay: d })} className={`block rounded-nho py-0.5 hover:bg-giay-tram ${ngayXem === d ? "bg-nhan-nhat text-nhan-dam" : ""}`}>{Number(d.slice(8))}</Link></th>;
                })}
              </tr></thead>
              <tbody>
                {[{ id: "cn", ten: "Toàn chi nhánh", ngay: b.toanCn.ngay, mucTieu: b.toanCn.mucTieu } as { id: string; ten: string; ngay: number[]; mucTieu: number | null }, ...nguoiTatCa.filter((x) => x.tong > 0 || x.mucTieu != null)].map((x: { id: string; ten: string; ngay: number[]; mucTieu: number | null }) => {
                  const mtNgay = (x.mucTieu ?? 0) / Math.max(1, b.ngayLam);
                  return (
                    <tr key={x.id} className={x.id === "cn" ? "font-semibold" : ""}>
                      <td className="sticky left-0 z-10 bg-giay-sang py-1 pr-2 text-left text-muc">{x.ten}</td>
                      {b.ngayThang.map((d, i) => {
                        const v = x.ngay[i], le = b.ngayLe.includes(d), tuongLai = d > hom;
                        const mau = tuongLai || le ? "" : v > 0 && mtNgay > 0 && v >= mtNgay ? "bg-nhan-nhat text-nhan-dam" : v > 0 ? "bg-canh-bao-nen text-canh-bao" : "bg-giay-tram text-muc-3";
                        return <td key={d} className={`border-t border-vien px-0.5 py-1 text-center tabular-nums ${mau}`}>{tuongLai ? "" : gon(v)}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </The>
      </div>

      {ngayXem && khach && (
        <div className="mt-5">
          <The icon={Receipt} mau="cam" tieuDe={`Khách phát sinh doanh thu ngày ${ngayVN(ngayXem)}`} moTa={`${khach.ds.length} hoá đơn · tổng ${tien(khach.tong)} (tiền thu thật trong ngày, không tính thẻ tiền)`}
            phai={<Link href={qs({})} className="text-[13px] text-nhan-dam underline">Đóng</Link>}>
            {khach.ds.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[13px]">
                  <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Khách</th><th className="py-2 pr-3 font-medium">Dịch vụ / thẻ</th><th className="py-2 pr-3 font-medium">Người bán</th><th className="py-2 text-right font-medium">Thu trong ngày</th></tr></thead>
                  <tbody className="divide-y divide-vien">
                    {khach.ds.map((x) => (
                      <tr key={x.hoaDonId} className="align-top">
                        <td className="py-2 pr-3 text-muc">{x.khach}<span className="block text-[11.5px] text-muc-3">{x.ma}</span></td>
                        <td className="py-2 pr-3 text-muc-2">{x.dichVu.slice(0, 3).join(" · ")}{x.dichVu.length > 3 ? ` +${x.dichVu.length - 3}` : ""}</td>
                        <td className="py-2 pr-3 text-muc-2">{x.nguoi.join(", ") || <span className="text-muc-3">Chưa gắn người</span>}</td>
                        <td className="py-2 text-right font-medium tabular-nums">{tien(x.tien)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-[13.5px] text-muc-3">Ngày này chưa có khoản thu nào.</p>}
          </The>
        </div>
      )}
    </div>
  );
}



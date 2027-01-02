import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN, ngayVN } from "@/lib/dinh-dang";
import { DS_KY_DT, docKyDt, khoangKyDt } from "@/lib/ky-xep-hang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Tab } from "@/components/ui/Tab";
import { NutHop } from "@/components/ui/BieuMau";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { LOAI_VIEC, laQuanTriPhong } from "@/lib/mkt-quan-tri";
import { TAB_BC, dungBaoCao, laTabBc, type BangBc, type TabBc } from "@/lib/mkt-bao-cao";
import { layDuLieuBaoCao } from "@/lib/mkt-bao-cao-db";
import { bayGio, nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang } from "@/lib/mkt-quan-tri-db";
import { BoLoc, ChuaBat, Khoi, TheSo } from "../../quan-tri/ui";
import { ghiNhanXet } from "./actions";

export const metadata = { title: "Báo cáo vận hành · Marketing" };
type SP = { tab?: string; ky?: string; tu?: string; den?: string; nguoi?: string; cd?: string; kenh?: string; loai?: string };
/** Kỳ mặc định của từng tab: ngày = hôm nay, tuần = tuần này, tháng / chiến dịch / outsource = tháng này. */
const KY_MAC_DINH: Record<TabBc, string> = { ngay: "hom-nay", tuan: "tuan-nay", thang: "thang-nay", chien_dich: "thang-nay", outsource: "thang-nay" };

/** Báo cáo vận hành Marketing (đặc tả 10): tab ngày / tuần / tháng / chiến dịch / outsource, bộ lọc kỳ, người, chiến dịch, kênh, loại việc;
 *  xuất CSV / XLSX theo đúng phạm vi người xem; ô nhận xét quản lý. Không đổi màn kế toán / tài chính nào. */
export default async function TrangBaoCaoVanHanh({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd), hom = homNayHCM();
  const tab: TabBc = laTabBc(sp.tab) ? sp.tab : "ngay";
  const ky = docKyDt(sp.ky ?? (sp.tu || sp.den ? "tuy-chinh" : KY_MAC_DINH[tab])), k = khoangKyDt(ky, hom, sp.tu, sp.den);
  const loc = { tu: k.tu, den: k.den, nguoi: sp.nguoi || undefined, cd: sp.cd || undefined, kenh: sp.kenh || undefined, loai: sp.loai || undefined };
  const [d, nhanSu, nxKq] = await Promise.all([
    layDuLieuBaoCao(nd, ng, loc, bayGio()), nhanSuMkt(),
    sb().from("mkt_bc_nhan_xet").select("id, tu, den, nhan_xet, kho_khan, nguoi_id, luc").eq("loai", tab).lte("tu", k.den).gte("den", k.tu).order("luc", { ascending: false }).limit(50),
  ]);
  const { tomTat, bang } = dungBaoCao(tab, d);
  const nx = thieuBang(nxKq.error) ? null : nxKq.data ?? [];
  const tenNx = await tenNguoi((nx ?? []).map((x) => x.nguoi_id));
  const kenhs = [...new Set(d.chienDich.map((c) => c.kenh).filter((x): x is string => !!x))].sort();
  const thamXuat = new URLSearchParams(Object.entries({ tab, tu: k.tu, den: k.den, nguoi: loc.nguoi, cd: loc.cd, kenh: loc.kenh, loai: loc.loai }).filter(([, v]) => !!v) as [string, string][]).toString();
  const them = `&${new URLSearchParams(Object.entries({ ky: sp.ky, tu: sp.tu, den: sp.den, nguoi: sp.nguoi, cd: sp.cd, kenh: sp.kenh, loai: sp.loai }).filter(([, v]) => !!v) as [string, string][])}`;
  const nut = "h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram";
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/bao-cao", nhan: "Báo cáo marketing" }} tieuDe="Báo cáo vận hành Marketing" phu={`${TAB_BC[tab]} · ${ngayVN(k.tu)} – ${ngayVN(k.den)}. Số tự tổng hợp từ việc, sổ KPI, kế hoạch, outsource (phân hệ Quản trị) và chi phí quảng cáo, lead có sẵn. Thiếu nguồn ghi N/A.`}>
        <a href={`/api/xuat/mkt-van-hanh?${thamXuat}&dinh_dang=xlsx`} download className={nut} aria-label="Xuất XLSX báo cáo đang xem">Xuất XLSX</a>
        <a href={`/api/xuat/mkt-van-hanh?${thamXuat}&dinh_dang=csv`} download className={nut} aria-label="Xuất CSV báo cáo đang xem">Xuất CSV</a>
      </TieuDeNoi>
      {!d.coBang && <ChuaBat chu="Phần việc / KPI / kế hoạch / outsource chưa có dữ liệu, chờ bật phân hệ (migration 0486). Chi phí quảng cáo, lead, chiến dịch là số thật." />}
      <Tab goc="/marketing/bao-cao/van-hanh" dang={tab} them={them} muc={(Object.keys(TAB_BC) as TabBc[]).map((m) => ({ ma: m, ten: TAB_BC[m] }))} />
      <BoLoc action="/marketing/bao-cao/van-hanh" giu={{ tab }} nutXoa={`/marketing/bao-cao/van-hanh?tab=${tab}`} o={[
        { ten: "ky", nhan: "Kỳ", loai: "chon", gt: ky, lc: DS_KY_DT.map((x) => ({ gia_tri: x.ma, nhan: x.ten })) },
        { ten: "tu", nhan: "Từ (tùy chỉnh)", loai: "ngay", gt: ky === "tuy-chinh" ? k.tu : "" }, { ten: "den", nhan: "Đến (tùy chỉnh)", loai: "ngay", gt: ky === "tuy-chinh" ? k.den : "" },
        { ten: "nguoi", nhan: "Người", loai: "chon", gt: sp.nguoi, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))] },
        { ten: "cd", nhan: "Chiến dịch", loai: "chon", gt: sp.cd, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...d.chienDich.map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
        { ten: "kenh", nhan: "Kênh", loai: "chon", gt: sp.kenh, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...kenhs.map((x) => ({ gia_tri: x, nhan: x }))] },
        { ten: "loai", nhan: "Loại việc", loai: "chon", gt: sp.loai, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...Object.entries(LOAI_VIEC).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))] },
      ]} />
      {tomTat.length > 0 && <div className="mb-5"><TheSo muc={tomTat.map((t) => ({ nhan: t.nhan, so: t.so }))} /></div>}
      {bang.map((b) => <BangBaoCao key={b.ten} b={b} />)}
      <Khoi tieuDe="Nhận xét quản lý và khó khăn" phu="Số liệu tự tổng hợp; ô này chỉ để quản lý ghi nhận xét / khó khăn cho kỳ đang xem.">
        {nx == null ? <p className="text-[13.5px] text-muc-3">Chưa có dữ liệu, chờ bật phân hệ.</p> : !nx.length ? <p className="text-[13.5px] text-muc-3">Chưa có nhận xét cho kỳ này.</p> : (
          <ul className="grid gap-2 text-[13.5px]">{nx.map((x) => <li key={x.id} className="rounded-nho border border-vien p-2.5"><div className="text-[12px] text-muc-3">{x.nguoi_id ? tenNx.get(x.nguoi_id) : ""} · {ngayGioVN(x.luc)} · kỳ {ngayVN(x.tu)} – {ngayVN(x.den)}</div>{x.nhan_xet && <p className="mt-1 whitespace-pre-wrap">{x.nhan_xet}</p>}{x.kho_khan && <p className="mt-1 whitespace-pre-wrap text-canh-bao">Khó khăn: {x.kho_khan}</p>}</li>)}</ul>
        )}
        {nx != null && laQuanTriPhong(ng) && <div className="mt-3"><NutHop kieu="phu" nhan="Ghi nhận xét" tieuDe={`Nhận xét báo cáo ${TAB_BC[tab].toLowerCase()}`} an={{ loai: tab, tu: k.tu, den: k.den, chien_dich_id: loc.cd ?? "" }} action={ghiNhanXet} rong truong={[{ ten: "nhan_xet", nhan: "Nhận xét", loai: "nhieu_dong", rong: true }, { ten: "kho_khan", nhan: "Khó khăn", loai: "nhieu_dong", rong: true }]} /></div>}
      </Khoi>
    </div>
  );
}

function BangBaoCao({ b }: { b: BangBc }) {
  const gt = (c: BangBc["cot"][number], v: string | number | null) => (v == null || v === "" ? "" : c.tien ? `${Number(v).toLocaleString("vi-VN")} đ` : c.so ? Number(v).toLocaleString("vi-VN") : String(v));
  return (
    <Khoi tieuDe={b.ten}>
      {!b.dong.length ? <p className="text-[13.5px] text-muc-3">{b.trong ?? "Không có dữ liệu."}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[13px]">
            <thead><tr className="border-b border-vien text-left text-muc-3">{b.cot.map((c) => <th key={c.khoa} className={`py-1.5 pr-3 font-medium ${c.so || c.tien ? "text-right" : ""}`}>{c.nhan}</th>)}</tr></thead>
            <tbody>{b.dong.slice(0, 500).map((r, i) => <tr key={i} className="border-b border-vien last:border-0">{b.cot.map((c) => <td key={c.khoa} className={`py-1.5 pr-3 ${c.so || c.tien ? "text-right tabular-nums" : ""}`}>{gt(c, r[c.khoa])}</td>)}</tr>)}</tbody>
          </table>
          {b.dong.length > 500 && <p className="mt-2 text-[12.5px] text-muc-3">Đang hiện 500 dòng đầu; tệp xuất có đủ.</p>}
        </div>
      )}
    </Khoi>
  );
}

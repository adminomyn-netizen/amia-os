import Link from "next/link";
import { AlertTriangle, Eye, Gauge } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { coDoanhSoTong, coQuyen, NHAN_VAI_TRO, type VaiTro } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { layChiTieu } from "@/lib/kpi-chi-tieu";
import { bangTheoGio, canhBaoNam, chuoiXacNhan, type Muc, type MucTieuThang } from "@/lib/kpi-chi-tieu-tinh";
import { canhBaoCaNam } from "@/lib/kpi-dai-tinh";
import { layCaNam, layNgayThang } from "@/lib/kpi-dai";
import { layCayGiao, nguoiGiaoMoi } from "@/lib/kpi-giao";
import { GHI_CHU_PHONG_KHAC, duocSuaNut, kieuXemNguoi } from "@/lib/kpi-giao-tinh";
import { hienNguoi, locNguoiTheoDoi } from "@/lib/kpi-xem-nguoi";
import { layBangXacNhan } from "@/lib/kpi-xac-nhan";
import { NHAN_MUC_CANH_BAO } from "@/lib/kpi-muc-tieu-tinh";
import { BangXacNhanChiTieu } from "@/components/kpi/BangXacNhanChiTieu";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NutHop } from "@/components/ui/BieuMau";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { The, OSo } from "@/components/hoa-hong/cs/KhoiCs";
import { BangGio, KY, NhanMuc, ThanhChuyenKy, dong, laMaKy, pct, type MaKy } from "@/components/kpi/KhoiChiTieu";
import { luuChiTieuNam } from "../actions";
import { KhoiCaNam } from "./KhoiCaNam";

const THU_TU: Record<Muc, number> = { do: 0, vang: 1, xanh: 2, chua: 3 };
const gioHM = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

/** Theo dõi chỉ tiêu cho quản lý: cả đội theo Năm / Quý / Tháng / Ngày / Giờ, ai đỏ/vàng, ai chưa xem số liệu hôm nay, lọc theo phòng ban. Phạm vi = chi nhánh của người xem (quyền xem báo cáo như trang KPI). Chỉ báo trong phần mềm. */
export default async function TrangTheoDoi({ searchParams }: { searchParams: Promise<{ ky?: string; pb?: string; cn?: string; nv?: string; nam?: string; thang?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  if (!coQuyen(nd, "baocao.xem")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem báo cáo.</p>;
  if (!coDoanhSoTong(nd)) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem số tổng của chi nhánh. Số liệu của riêng bạn ở mục “Số liệu của tôi”.</p>;
  const db = sb();
  const { data: dsCn } = await db.from("chi_nhanh").select("id, ten, hoat_dong").order("thu_tu").order("ma");
  const cn = (nd.chiNhanhId && dsCn?.some((c) => c.id === nd.chiNhanhId) ? nd.chiNhanhId : dsCn?.find((c) => c.id === sp.cn)?.id ?? dsCn?.find((c) => c.hoat_dong)?.id ?? dsCn?.[0]?.id) as string | undefined;
  if (!cn) return <p className="text-[14px] text-muc-3">Chưa có chi nhánh.</p>;
  const ky: MaKy = laMaKy(sp.ky) ? sp.ky : "ngay";
  const hom = homNayHCM();
  const namHom = Number(hom.slice(0, 4));
  const namXem = /^\d{4}$/.test(sp.nam ?? "") && Number(sp.nam) >= 2024 && Number(sp.nam) <= namHom + 1 ? Number(sp.nam) : namHom;
  const thangChon = /^(1[0-2]|[1-9])$/.test(sp.thang ?? "") ? Number(sp.thang) : null;
  const [dl, v, caNam, ngayThang, cayGiao] = await Promise.all([layChiTieu(cn), nguoiGiaoMoi(nd), layCaNam(cn, namXem), thangChon ? layNgayThang(cn, namXem, thangChon) : Promise.resolve(null), layCayGiao(nd, namHom, Number(hom.slice(5, 7))).catch(() => null)]);
  // Từng người: Chủ/Kỹ thuật, Kế toán, Giám đốc chi nhánh, Quản lý, Chỉ xem = tất cả (trong phạm vi kinh doanh); trưởng phòng = phòng mình; còn lại chỉ phần của mình. Số chung chi nhánh ai có baocao.xem cũng thấy.
  const kieu = kieuXemNguoi(v, cn), tatCa = kieu === "tat_ca";
  const nguoiHien = locNguoiTheoDoi(dl.kq.nguoi, v, cn);
  const idHien = new Set(nguoiHien.map((x) => x.id));
  // Ai đã / chưa xác nhận chỉ tiêu THÁNG NÀY (email chỉ tiêu 11/2026): chỉ người xem được từng người (đã lọc theo phạm vi kinh doanh và quyền xem).
  const bangXn = tatCa || kieu === "phong" ? (await layBangXacNhan(namHom, Number(hom.slice(5, 7)), cn)).filter((x) => hienNguoi(v, cn, { id: x.nvId, pbId: x.pbId, pb: x.pb, coSo: true })) : [];
  const duocLapChung = duocSuaNut(v, "chi_nhanh", { cnId: cn });   // chỉ tiêu chung chi nhánh (tháng/năm): từ trên xuống, chỉ Chủ / Kỹ thuật
  const duocLap = v.nhomHh === "gd_chi_nhanh" || duocLapChung;
  // Người PHẢI xem số liệu mỗi ngày = mọi nhân sự đang làm của chi nhánh (kể cả quản lý, kế toán, admin, chủ), trừ Nhà đầu tư. Gồm người có chi nhánh chính ở đây, người làm được ở nhiều chi nhánh (nhan_vien_chi_nhanh) và người không gắn chi nhánh (chủ/kỹ thuật).
  const [{ data: nvChinh }, { data: nvThem }] = await Promise.all([
    db.from("nhan_vien").select("id, ho_ten, vai_tro").eq("hoat_dong", true).neq("vai_tro", "nha_dau_tu").or(`chi_nhanh_id.eq.${cn},chi_nhanh_id.is.null`).limit(1000),
    db.from("nhan_vien_chi_nhanh").select("nhan_vien_id").eq("chi_nhanh_id", cn).limit(1000),
  ]);
  const daCo = new Set((nvChinh ?? []).map((x) => x.id));
  const them = [...new Set((nvThem ?? []).map((x) => x.nhan_vien_id))].filter((id) => !daCo.has(id));
  const { data: nvKhac } = them.length ? await db.from("nhan_vien").select("id, ho_ten, vai_tro").eq("hoat_dong", true).neq("vai_tro", "nha_dau_tu").in("id", them) : { data: [] as { id: string; ho_ten: string; vai_tro: string }[] };
  const boMsc = (t: string) => t.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
  const nhanSu = [...(nvChinh ?? []), ...(nvKhac ?? [])].filter((x) => !/^\s*\[TH[ỬU]\]/i.test(x.ho_ten)).map((x) => ({ id: x.id, ten: boMsc(x.ho_ten), vai: NHAN_VAI_TRO[x.vai_tro as VaiTro] ?? x.vai_tro }));
  const ids = [...new Set([...dl.kq.nguoi.map((x) => x.id), ...nhanSu.map((x) => x.id)])];
  const { data: xn } = ids.length ? await db.from("kpi_xac_nhan_ngay").select("nhan_vien_id, ngay, luc_xac_nhan").in("nhan_vien_id", ids).gte("ngay", congNgay(hom, -60)).limit(5000) : { data: [] as { nhan_vien_id: string; ngay: string; luc_xac_nhan: string }[] };
  const theoNguoi = new Map<string, string[]>(), homNay = new Map<string, string>();
  for (const x of xn ?? []) { theoNguoi.set(x.nhan_vien_id, [...(theoNguoi.get(x.nhan_vien_id) ?? []), x.ngay]); if (x.ngay === hom) homNay.set(x.nhan_vien_id, x.luc_xac_nhan); }
  const bat = new Set(nhanSu.map((x) => x.id));

  const phong = [...new Map(nguoiHien.map((x) => [x.pbId ?? "none", x.pb])).entries()];
  const loc = nguoiHien.filter((x) => !sp.pb || (x.pbId ?? "none") === sp.pb);
  const href = (o: Record<string, string | undefined>) => `?${new URLSearchParams(Object.entries({ ky, cn: nd.chiNhanhId ? undefined : cn, pb: sp.pb, ...o }).filter(([, v]) => v) as [string, string][]).toString()}`;
  const dem = { do: 0, vang: 0, xanh: 0, chua: 0 } as Record<Muc, number>;
  for (const x of loc) dem[x.mau]++;
  const phaiXem = nhanSu;
  const chuaXem = phaiXem.filter((x) => !homNay.has(x.id));
  const kyBang = ky === "gio" ? "ngay" : ky;
  const dsHien = [...loc].sort((a, b) => THU_TU[a[kyBang].mau] - THU_TU[b[kyBang].mau] || a.ten.localeCompare(b.ten, "vi"));
  const canhBaoCaNamDs = canhBaoCaNam({ nam: dl.nam, mtThang: dl.mtThang, mtNam: dl.mtNam });
  // Cảnh báo chỉ tiêu: chỉ người xem được từng người mới thấy phần nói về người (đã lọc theo phạm vi kinh doanh); người khác chỉ thấy nút chưa giao thuộc trách nhiệm của mình.
  const locNv = (m: MucTieuThang): MucTieuThang => ({ cn: m.cn, nv: Object.fromEntries(Object.entries(m.nv).filter(([id]) => idHien.has(id))) });
  const mtThangLoc = Object.fromEntries(Object.entries(dl.mtThang).map(([k, m]) => [k, locNv(m)])) as Record<number, MucTieuThang>;
  const canhBao = [...(cayGiao && cayGiao.chuaGiaoCuaToi > 0 ? [{ ma: "con-nut-chua-giao", muc: "loi" as const, chu: `Tháng ${Number(hom.slice(5, 7))}/${namHom} còn ${cayGiao.chuaGiaoCuaToi} nút chưa giao chỉ tiêu thuộc trách nhiệm của bạn.`, href: "/bao-cao/kpi/giao-chi-tieu" }] : []),
    ...(tatCa ? [...canhBaoCaNamDs, ...(ky === "nam" || ky === "quy" ? canhBaoNam({ hom, mtThang: mtThangLoc, mtNam: locNv(dl.mtNam), tenNguoi: dl.tenNguoi }).filter((c) => c.ma !== "nam-chua-dat") : [])] : [])];
  const chonNv = sp.nv ? nguoiHien.find((x) => x.id === sp.nv) : undefined;
  const thucGio = chonNv ?? dl.kq.cn;
  const bGio = ky === "gio" ? bangTheoGio({ chiTieuNgay: thucGio.ngay.chiTieu, trongSo: dl.trongSo.trongSo, thucTheoGio: thucGio.thucTheoGio, gioVN: dl.gioVN, phutVN: dl.phutVN }) : [];
  const tenCn = (dsCn ?? []).find((c) => c.id === cn)?.ten ?? "";

  return (
    <div>
      <TieuDeNoi tieuDe="Theo dõi chỉ tiêu: năm, quý, tháng, ngày, giờ" icon={Gauge} quayLai={{ href: "/bao-cao/kpi", nhan: "KPI mục tiêu" }}
        phu={`${tenCn} · hôm nay ${hom.split("-").reverse().join("/")}, ${String(dl.gioVN).padStart(2, "0")}:${String(dl.phutVN).padStart(2, "0")} giờ Việt Nam. Báo động xanh/vàng/đỏ chỉ hiện trong phần mềm (không gửi tin ra ngoài): vàng = dưới 90% tiến độ, đỏ = dưới 70% tiến độ.`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/bao-cao/kpi/giao-chi-tieu" className="rounded-nho border border-nhan px-3 py-1.5 text-[13.5px] font-semibold text-nhan-dam hover:bg-nhan-nhat">Giao chỉ tiêu theo cấp</Link>
          <Link href="/bao-cao/kpi/5-ways" className="rounded-nho border border-nhan px-3 py-1.5 text-[13.5px] font-semibold text-nhan-dam hover:bg-nhan-nhat">Đo lường 5 ways</Link>
          {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && (dsCn ?? []).map((c) => <Link key={c.id} href={`?ky=${ky}&cn=${c.id}`} className={`rounded-nho border px-2.5 py-1 text-[13px] ${c.id === cn ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>)}
          {duocLap && (
            <NutHop nhan={`Đặt chỉ tiêu năm ${dl.nam}`} kieu="chinh" tieuDe={`Chỉ tiêu doanh số năm ${dl.nam}`} moTa="Để trống ô nào thì không có chỉ tiêu năm. Quý không cần nhập: quý = tổng chỉ tiêu 3 tháng đã lập ở trang KPI mục tiêu."
              an={{ chi_nhanh_id: cn, nam: String(dl.nam) }} action={luuChiTieuNam}
              giaTri={{ chung: dl.mtNam.cn ?? "", ...Object.fromEntries(nguoiHien.map((x) => [`nv_${x.id}`, dl.mtNam.nv[x.id] ?? ""])) }}
              truong={[duocLapChung ? { ten: "chung", nhan: "Chỉ tiêu năm cả chi nhánh", loai: "tien" as const } : { ten: "chung", nhan: "Chỉ tiêu năm cả chi nhánh", loai: "tien" as const, voHieu: true, ghiChu: "Chủ giao" }, ...nguoiHien.map((x) => ({ ten: `nv_${x.id}`, nhan: `${x.ten} · ${x.pb}`, loai: "tien" as const }))]} />
          )}
        </div>
      </TieuDeNoi>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <OSo nhan="Báo động đỏ" so={String(dem.do)} phu="đang dưới 70% tiến độ" />
        <OSo nhan="Vàng" so={String(dem.vang)} phu="dưới 90% tiến độ" />
        <OSo nhan="Kịp tiến độ" so={String(dem.xanh)} />
        <OSo nhan="Chưa có chỉ tiêu" so={String(dem.chua)} />
        <OSo nhan="Chưa xem số liệu hôm nay" so={`${chuaXem.length}/${phaiXem.length}`} phu="nhân sự chi nhánh (kể cả quản lý, kế toán, admin, chủ)" />
      </div>

      {tatCa && chuaXem.length > 0 && (
        <div className="mb-4">
          <The icon={AlertTriangle} mau="cam" tieuDe="Cần kiểm soát" moTa="Hệ thống không nhắn tin cho ai; việc nhắc nhân viên do quản lý.">
            <div className="space-y-2 text-[13.5px]">
              <div className="flex items-start gap-2.5"><NhanTrangThai kieu="cho">Chưa xem</NhanTrangThai><span className="text-muc-2">{chuaXem.length}/{phaiXem.length} người chưa bấm “Đã xem” số liệu hôm nay.</span></div>
              <div className="space-y-1.5 pl-1">
                {Object.entries(chuaXem.reduce<Record<string, string[]>>((o, x) => { (o[x.vai] ??= []).push(x.ten); return o; }, {})).sort((a, b) => b[1].length - a[1].length).map(([vai, ds]) => (
                  <p key={vai} className="text-muc-2"><span className="font-medium text-muc">{vai} ({ds.length}):</span> {ds.join(", ")}</p>
                ))}
              </div>
            </div>
          </The>
        </div>
      )}
      {canhBao.length > 0 && (
        <div className="mb-4">
          <The icon={AlertTriangle} mau="cam" tieuDe="Cần kiểm soát chỉ tiêu">
            <ul className="space-y-2 text-[13.5px]">{canhBao.map((c) => <li key={c.ma} className="flex items-start gap-2.5"><NhanTrangThai kieu={c.muc}>{NHAN_MUC_CANH_BAO[c.muc]}</NhanTrangThai><span className="min-w-0 flex-1 text-muc-2">{c.chu}{c.href && <> <Link href={c.href} className="text-nhan-dam underline">Mở</Link></>}</span></li>)}</ul>
          </The>
        </div>
      )}

      <div className="mb-4"><BangXacNhanChiTieu ds={bangXn} nam={namHom} thang={Number(hom.slice(5, 7))} hom={hom} /></div>

      <KhoiCaNam cn={cn} nam={namXem} namHom={namHom} thangChon={thangChon} duocLap={duocLapChung} kq={caNam} mtThang={caNam.mtThang} mtNam={caNam.mtNam} hom={hom} frac={caNam.frac} soNgayLam={caNam.soNgayLam} ngayThang={ngayThang} />

      <The icon={Eye} mau="xanh" tieuDe={`${KY.find((k) => k.ma === ky)!.nhan}${ky === "thang" ? ` ${dl.thang}/${dl.nam}` : ky === "quy" ? ` ${dl.kq.quy}/${dl.nam}` : ky === "nam" ? ` ${dl.nam}` : ""}: cả đội`}
        moTa="Lũy kế tiến độ: ngày = chỉ tiêu ngày theo tỉ trọng giờ tới giờ hiện tại; tháng = theo ngày làm việc đã qua; quý = tổng 3 tháng; năm = theo ngày lịch. Quý = tổng chỉ tiêu 3 tháng, chưa đặt tháng nào thì không có chỉ tiêu quý.">
        <ThanhChuyenKy dang={ky} href={(k) => href({ ky: k })} />
        <div className="mb-3 flex flex-wrap gap-1.5">
          <Link href={href({ pb: undefined })} className={`rounded-nho border px-2.5 py-1 text-[13px] ${!sp.pb ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>Mọi phòng ban</Link>
          {phong.map(([id, ten]) => <Link key={id} href={href({ pb: id })} className={`rounded-nho border px-2.5 py-1 text-[13px] ${sp.pb === id ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{ten}</Link>)}
        </div>
        {ky === "gio" ? (
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[13px] text-muc-3">Xem giờ của:</span>
              <Link href={href({ nv: undefined })} className={`rounded-nho border px-2.5 py-1 text-[13px] ${!chonNv ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>Cả chi nhánh</Link>
              {loc.map((x) => <Link key={x.id} href={href({ nv: x.id })} className={`rounded-nho border px-2.5 py-1 text-[13px] ${chonNv?.id === x.id ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{x.ten}</Link>)}
            </div>
            <BangGio dong={bGio} cach={dl.trongSo.cach} soHd={dl.trongSo.soHd} chiTieuNgay={thucGio.ngay.chiTieu} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left">
                <th className="py-2.5 pr-3 font-medium">Người</th><th className="py-2.5 pr-3 text-right font-medium">Chỉ tiêu</th><th className="py-2.5 pr-3 text-right font-medium">Thực đạt</th><th className="py-2.5 pr-3 text-right font-medium">% đạt</th>
                <th className="py-2.5 pr-3 text-right font-medium">Lũy kế tiến độ</th><th className="py-2.5 pr-3 text-right font-medium">Chênh lệch</th><th className="py-2.5 pr-3 text-right font-medium">Cần / ngày còn lại</th><th className="py-2.5 pr-3 font-medium">Mức</th><th className="py-2.5 pr-3 font-medium">Xem hôm nay</th><th className="py-2.5 text-right font-medium">Chuỗi</th>
              </tr></thead>
              <tbody className="divide-y divide-vien">
                <tr className="bg-giay-sang font-semibold">
                  <td className="py-2.5 pr-3 text-muc">Toàn chi nhánh</td>
                  {(() => { const m = dl.kq.cn[kyBang]; return (<>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{m.chiTieu == null ? "—" : dong(m.chiTieu)}</td><td className="py-2.5 pr-3 text-right tabular-nums">{dong(m.thuc)}</td><td className="py-2.5 pr-3 text-right tabular-nums">{pct(m.pct, 1)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{m.chiTieu == null ? "—" : dong(m.luyKe)}</td><td className={`py-2.5 pr-3 text-right tabular-nums ${m.chenh < 0 && m.chiTieu != null ? "text-loi" : ""}`}>{m.chiTieu == null ? "—" : `${m.chenh >= 0 ? "+" : "-"}${dong(Math.abs(m.chenh))}`}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{m.canMoiNgay == null ? "—" : dong(m.canMoiNgay)}</td><td className="py-2.5 pr-3"><NhanMuc mau={m.mau} /></td><td colSpan={2} />
                  </>); })()}
                </tr>
                {dsHien.map((x) => {
                  const m = x[kyBang];
                  const ngays = theoNguoi.get(x.id) ?? [];
                  return (
                    <tr key={x.id} className="align-top">
                      <td className="py-2 pr-3 pl-3 text-muc">{x.ten}<span className="block text-[11.5px] text-muc-3">{x.pb}</span></td>
                      <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{m.chiTieu == null ? "—" : dong(m.chiTieu)}</td><td className="py-2 pr-3 text-right tabular-nums">{dong(m.thuc)}</td><td className="py-2 pr-3 text-right tabular-nums">{pct(m.pct, 1)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{m.chiTieu == null ? "—" : dong(m.luyKe)}</td><td className={`py-2 pr-3 text-right tabular-nums ${m.chenh < 0 && m.chiTieu != null ? "text-loi" : "text-muc-2"}`}>{m.chiTieu == null ? "—" : `${m.chenh >= 0 ? "+" : "-"}${dong(Math.abs(m.chenh))}`}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{m.canMoiNgay == null ? "—" : dong(m.canMoiNgay)}</td>
                      <td className="py-2 pr-3"><NhanMuc mau={m.mau} /></td>
                      <td className="py-2 pr-3 text-[13px]">{!bat.has(x.id) ? <span className="text-muc-3">Không thuộc chi nhánh</span> : homNay.has(x.id) ? <span className="text-nhan-dam">Đã xem {gioHM(homNay.get(x.id)!)}</span> : <span className="font-medium text-loi">Chưa xem</span>}</td>
                      <td className="py-2 text-right tabular-nums text-muc-2">{bat.has(x.id) ? `${chuoiXacNhan(ngays, hom)} ngày` : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-[12px] text-muc-3">Mức báo động của người = xấu nhất giữa ngày và tháng; từng cột mức ở trên là của kỳ đang xem. Chuỗi = số ngày liên tiếp đã bấm “Đã xem” (tính tới hôm qua nếu hôm nay chưa bấm). {tatCa ? "" : kieu === "phong" ? "Bạn xem phòng mình phụ trách. " : "Bạn xem phần của mình. "}{GHI_CHU_PHONG_KHAC}</p>
      </The>
    </div>
  );
}

import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { DS_KY_DT, docKyDt, khoangKyDt } from "@/lib/ky-xep-hang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { TT_CHIEN_DICH, TT_DUYET_ND } from "@/lib/marketing";
import {
  CHI_TIEU_TRONG, LOAI_VIEC, THE_VIEC, TT_PHU_THUOC_XONG, TT_VIEC, bangNhanSu, choDuyetQuaSla, chuPhanTram, denHan24h, laQuanTriPhong, locThe, phanTramDat, quaHan,
  sanLuongTheoNgay, thangVN, thucTeThang, tienDoChienDich, tongHangMuc, tyLeDungHan, xemCaPhong, type MaThe,
} from "@/lib/mkt-quan-tri";
import { bayGio, layChan, layKpiThang, laySo, layViec, nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang, trongKy } from "@/lib/mkt-quan-tri-db";
import { daChiTheoChienDich, laySoCoSan } from "@/lib/mkt-quan-tri-co-san";
import { luuViec } from "./actions";
import { BieuDoCot, BoLoc, ChuaBat, Khoi, TheSo, ThanhTienDo, truongViec } from "./ui";

export const metadata = { title: "Tổng quan · Quản trị Marketing" };
type SP = { ky?: string; tu?: string; den?: string; nguoi?: string; cd?: string; loai?: string; cn?: string; nguon?: string; xem?: string };
const XEM = { chi_phi: "Chi phí quảng cáo", lead: "Lead mới", hoi_thoai: "Hội thoại mới", noi_dung: "Nội dung đến hạn", chien_dich: "Chiến dịch đang chạy", vuot: "Chiến dịch vượt ngân sách" } as const;
type MaXem = keyof typeof XEM;

/** Tổng quan Quản trị Marketing (đặc tả mục 3). Phần việc / KPI / outsource dựa bảng 0486 (chưa bật ⇒ trạng thái trống);
 *  phần chiến dịch, quảng cáo, lead, hội thoại, nội dung lấy số thật từ bảng có sẵn. Mọi thẻ mở đúng danh sách tạo ra số. */
export default async function TrangTongQuanMkt({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd), hom = homNayHCM(), bay = bayGio();
  const ky = docKyDt(sp.ky), k = khoangKyDt(ky, hom, sp.tu, sp.den), { tu, den } = k;
  const nguon = sp.nguon === "outsource" || sp.nguon === "noi_bo" ? sp.nguon : undefined;
  // Người gắn một cơ sở chỉ xem cơ sở mình (như Báo cáo marketing có sẵn); việc / chiến dịch không gắn cơ sở tính cho mọi cơ sở.
  const cn = nd.chiNhanhId ?? (sp.cn || undefined);
  const [viecKq, coSan, nhanSu, { data: cnDs }, daChi] = await Promise.all([
    layViec(ng, { nguoi: sp.nguoi || undefined, chienDich: sp.cd || undefined, loai: sp.loai || undefined, chiNhanh: cn, nguon }),
    laySoCoSan({ tu, den, chienDich: sp.cd || undefined, chiNhanh: cn }), nhanSuMkt(), sb().from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu"), daChiTheoChienDich(),
  ]);
  const { coBang } = viecKq, ds = viecKq.ds.filter((v) => trongKy(v, tu, den));
  const thang = thangVN(new Date(`${den}T12:00:00+07:00`).toISOString());
  const [chan, { so }, { ds: kpi }, hmKq, osKq] = await Promise.all([
    layChan(ds.map((v) => v.id)), laySo({ tuThang: `${tu.slice(0, 7)}-01`, denThang: thang }), layKpiThang(thang),
    sb().from("mkt_cd_hang_muc").select("id, chien_dich_id, trong_so").limit(2000),
    sb().from("mkt_os_hang_muc").select("id, loai, don_vi, so_luong_cam_ket, han, hop_dong_id").lt("han", hom).limit(500),
  ]);
  const soKy = so.filter((d) => { const n = new Date(Date.parse(d.tao_luc) + 7 * 3_600_000).toISOString().slice(0, 10); return n >= tu && n <= den; });

  // Thẻ việc + drill-down sang Điều phối với cùng bộ lọc.
  const loc = new URLSearchParams(Object.entries({ tu, den, nguoi: sp.nguoi, cd: sp.cd, loai: sp.loai, cn, nguon }).filter(([, v]) => !!v) as [string, string][]).toString();
  const the = (m: MaThe) => ({ nhan: THE_VIEC[m], so: coBang ? locThe(ds, m, bay, chan).length : null, href: coBang ? `/marketing/quan-tri/viec?the=${m}&${loc}` : undefined, nguy: m === "qua_han" || m === "bi_chan" });

  // Cảnh báo (việc): đến hạn 24h, quá hạn, chờ duyệt quá SLA, phụ thuộc chưa xong, đối tác thiếu sản lượng.
  const { data: pt } = coBang && ds.length ? await sb().from("mkt_viec_phu_thuoc").select("viec_id, can_truoc_id").in("viec_id", ds.map((v) => v.id).slice(0, 500)) : { data: [] };
  const ttTheoId = new Map(viecKq.ds.map((v) => [v.id, v.trang_thai]));
  const ptChua = new Set((pt ?? []).filter((p) => !TT_PHU_THUOC_XONG.includes(ttTheoId.get(p.can_truoc_id) ?? "")).map((p) => p.viec_id));
  const osHm = thieuBang(osKq.error) ? [] : osKq.data ?? [];
  const { data: osBg } = osHm.length ? await sb().from("mkt_os_ban_giao").select("hang_muc_id, so_luong, so_luong_nghiem_thu, ket_qua").in("hang_muc_id", osHm.map((h) => h.id)) : { data: [] };
  const osThieu = osHm.map((h) => ({ h, t: tongHangMuc(Number(h.so_luong_cam_ket), (osBg ?? []).filter((b) => b.hang_muc_id === h.id).map((b) => ({ so_luong: Number(b.so_luong), so_luong_nghiem_thu: b.so_luong_nghiem_thu == null ? null : Number(b.so_luong_nghiem_thu), ket_qua: b.ket_qua }))) })).filter((x) => x.t.conThieu > 0);
  const canhBao = [
    { nhan: "Đến hạn trong 24 giờ", ds: ds.filter((v) => denHan24h(v, bay)) }, { nhan: "Quá hạn", ds: ds.filter((v) => quaHan(v, bay)) },
    { nhan: "Chờ duyệt quá 24 giờ", ds: ds.filter((v) => choDuyetQuaSla(v, bay)) }, { nhan: "Phụ thuộc chưa xong", ds: ds.filter((v) => ptChua.has(v.id) && v.trang_thai === "da_giao") },
  ];

  // Số có sẵn (thật): chi phí, lead, hội thoại, nội dung, chiến dịch.
  const tongChi = coSan.chiPhi.reduce((s, r) => s + Number(r.chi_phi), 0);
  const tongHt = coSan.hoiThoai.reduce((s, r) => s + Number(r.tin_nhan_moi), 0);
  const cdChay = coSan.chienDich.filter((c) => c.trang_thai === "dang_chay" && (!sp.cd || c.id === sp.cd) && (!cn || !c.chi_nhanh_id || c.chi_nhanh_id === cn));
  const vuot = coSan.chienDich.filter((c) => c.ngan_sach > 0 && (daChi.get(c.id) ?? 0) > c.ngan_sach && (!cn || !c.chi_nhanh_id || c.chi_nhanh_id === cn));
  const ndQuaHan = coSan.noiDung.filter((n) => n.trang_thai_duyet !== "da_duyet" && n.han < hom);
  const chiTheoNgay = new Map<string, number>();
  for (const r of coSan.chiPhi) chiTheoNgay.set(r.ngay, (chiTheoNgay.get(r.ngay) ?? 0) + Number(r.chi_phi));
  const xem: MaXem | null = sp.xem && sp.xem in XEM ? (sp.xem as MaXem) : null;
  const hrefXem = (x: MaXem) => `/marketing/quan-tri?${new URLSearchParams(Object.entries({ ky, tu: ky === "tuy-chinh" ? tu : "", den: ky === "tuy-chinh" ? den : "", nguoi: sp.nguoi, cd: sp.cd, loai: sp.loai, cn: sp.cn, nguon, xem: x }).filter(([, v]) => !!v) as [string, string][])}#chi-tiet`;

  // Tiến độ chiến dịch (cần hạng mục 0486) + ngân sách đã dùng (thật).
  const hm = thieuBang(hmKq.error) ? null : hmKq.data ?? [];
  const tienDo = cdChay.slice(0, 8).map((c) => ({ c, pt: hm ? tienDoChienDich(hm.filter((h) => h.chien_dich_id === c.id).map((h) => ({ id: h.id, trong_so: h.trong_so == null ? null : Number(h.trong_so) })), viecKq.ds.filter((v) => v.chien_dich_id === c.id)) : null }));
  const nganSach = coSan.chienDich.filter((c) => c.ngan_sach > 0 && (!cn || !c.chi_nhanh_id || c.chi_nhanh_id === cn)).map((c) => ({ c, chi: daChi.get(c.id) ?? 0 })).sort((a, b) => b.chi / b.c.ngan_sach - a.chi / a.c.ngan_sach).slice(0, 8);

  const kpiCua = (id: string) => kpi.find((x) => x.nguoi_id === id) ?? null;
  const bangNs = coBang ? bangNhanSu(ds, bay, kpiCua, (id) => thucTeThang(so, id, thang, kpiCua(id) ?? CHI_TIEU_TRONG).sanLuong) : [];
  const ten = await tenNguoi([...bangNs.map((b) => b.nguoiId), ...canhBao.flatMap((c) => c.ds.map((v) => v.nguoi_lam_id))]);
  const tenCd = new Map(coSan.chienDich.map((c) => [c.id, tenChienDich(c.ten)]));
  const dungHan = tyLeDungHan(soKy);
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing", nhan: "Marketing" }} tieuDe="Tổng quan Quản trị Marketing" phu={`Kỳ ${k.nhan} (${ngayVN(tu)} – ${ngayVN(den)}). Việc, KPI, outsource lấy từ phân hệ Quản trị; chi phí, lead, hội thoại, nội dung, chiến dịch lấy từ dữ liệu có sẵn.`}>
        {coBang && coQuyen(nd, "mkt.sua") && <NutHop nhan="Tạo việc nhanh" tieuDe="Tạo việc Marketing" truong={truongViec({ nhanSu, chienDich: coSan.chienDich.map((c) => ({ id: c.id, ten: tenChienDich(c.ten) })), quanTri: laQuanTriPhong(ng) })} action={luuViec} giaTri={{ loai: "content", uu_tien: "thuong", bat_buoc: "1", cap_nghiem_thu: "quan_ly" }} rong />}
        <Link href={`/marketing/bao-cao/van-hanh?tu=${tu}&den=${den}`} className="h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram">Báo cáo / xuất</Link>
      </TieuDeNoi>
      {!coBang && <ChuaBat />}
      <BoLoc action="/marketing/quan-tri" nutXoa="/marketing/quan-tri" o={[
        { ten: "ky", nhan: "Kỳ", loai: "chon", gt: ky, lc: DS_KY_DT.map((x) => ({ gia_tri: x.ma, nhan: x.ten })) },
        { ten: "tu", nhan: "Từ (tùy chỉnh)", loai: "ngay", gt: ky === "tuy-chinh" ? tu : "" }, { ten: "den", nhan: "Đến (tùy chỉnh)", loai: "ngay", gt: ky === "tuy-chinh" ? den : "" },
        { ten: "nguoi", nhan: "Nhân sự", loai: "chon", gt: sp.nguoi, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))] },
        { ten: "cd", nhan: "Chiến dịch", loai: "chon", gt: sp.cd, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...coSan.chienDich.map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
        { ten: "loai", nhan: "Loại việc", loai: "chon", gt: sp.loai, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...Object.entries(LOAI_VIEC).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))] },
        ...(nd.chiNhanhId ? [] : [{ ten: "cn", nhan: "Cơ sở", loai: "chon" as const, gt: sp.cn, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...(cnDs ?? []).map((c) => ({ gia_tri: c.id, nhan: c.ten }))] }]),
        { ten: "nguon", nhan: "Nội bộ / outsource", loai: "chon", gt: nguon, lc: [{ gia_tri: "", nhan: "Tất cả" }, { gia_tri: "noi_bo", nhan: "Nội bộ" }, { gia_tri: "outsource", nhan: "Outsource" }] },
      ]} />
      {k.catBot && <p className="mb-3 text-[13px] text-canh-bao">Khoảng dài quá 366 ngày, đã cắt lấy đoạn cuối.</p>}

      <h2 className="mb-2 text-[13px] font-medium uppercase tracking-wide text-muc-3">Việc Marketing {!xemCaPhong(ng) && "(của tôi)"}</h2>
      <TheSo muc={(["tong", "chua_bat_dau", "dang_lam", "cho_duyet", "can_sua", "hoan_thanh", "qua_han", "bi_chan"] as MaThe[]).map(the)} />
      <p className="mb-5 mt-1.5 text-[12px] text-muc-3">Hoàn thành = đã Duyệt hoặc đã nghiệm thu. Quá hạn và bị chặn có thể trùng với trạng thái khác.</p>

      <h2 className="mb-2 text-[13px] font-medium uppercase tracking-wide text-muc-3">Số liệu có sẵn trong kỳ</h2>
      <TheSo muc={[
        { nhan: XEM.chi_phi, so: tienVN(tongChi), href: hrefXem("chi_phi"), dang: xem === "chi_phi", ghiChu: `${coSan.chiPhi.length} dòng quảng cáo theo ngày` },
        { nhan: XEM.lead, so: coSan.lead.length, href: hrefXem("lead"), dang: xem === "lead", ghiChu: "theo thời điểm phát sinh" },
        { nhan: XEM.hoi_thoai, so: coSan.coPancake ? tongHt : null, href: coSan.coPancake ? hrefXem("hoi_thoai") : undefined, dang: xem === "hoi_thoai", ghiChu: "tin nhắn mới qua Pancake" },
        { nhan: XEM.noi_dung, so: coSan.noiDung.length, href: hrefXem("noi_dung"), dang: xem === "noi_dung", ghiChu: ndQuaHan.length ? `${ndQuaHan.length} quá hạn` : "module Nội dung" },
        { nhan: XEM.chien_dich, so: cdChay.length, href: hrefXem("chien_dich"), dang: xem === "chien_dich" },
        { nhan: XEM.vuot, so: vuot.length, href: hrefXem("vuot"), dang: xem === "vuot", nguy: true, ghiChu: "đã chi (mọi thời gian) > ngân sách" },
        { nhan: "Tỷ lệ đúng hạn", so: coBang ? (dungHan == null ? null : `${dungHan}%`) : null, ghiChu: "việc nghiệm thu trong kỳ có hạn" },
        { nhan: "Nghiệm thu trong kỳ", so: coBang ? soKy.filter((d) => d.loai === "ghi").length : null, ghiChu: "dòng sổ KPI" },
      ]} />

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Khoi tieuDe="Chi phí quảng cáo theo ngày" phu="Số thật từ Quảng cáo theo ngày (không gồm dòng đếm hội thoại Pancake).">
          <BieuDoCot donVi="đ" dong={[...chiTheoNgay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([n, s]) => ({ nhan: n.slice(8, 10), so: s, phu: ngayVN(n) }))} trong="Không có chi phí quảng cáo trong kỳ." />
        </Khoi>
        <Khoi tieuDe="Sản lượng nghiệm thu theo ngày" phu="Từ sổ KPI (chỉ việc đã nghiệm thu).">
          {coBang ? <BieuDoCot donVi="sản phẩm" dong={sanLuongTheoNgay(soKy, tu, den).map((d) => ({ nhan: d.ngay.slice(8, 10), so: d.so, phu: ngayVN(d.ngay) }))} trong="Chưa có nghiệm thu trong kỳ." /> : <p className="py-6 text-center text-[13.5px] text-muc-3">Chưa có dữ liệu, chờ bật phân hệ.</p>}
        </Khoi>
        <Khoi tieuDe="Tiến độ chiến dịch đang chạy" phu="Σ(trọng số × tỷ lệ hạng mục) / Σ trọng số. Cần hạng mục + việc (phân hệ Quản trị).">
          {!tienDo.length ? <p className="text-[13.5px] text-muc-3">Không có chiến dịch đang chạy.</p> : <div className="grid gap-3">{tienDo.map(({ c, pt }) => <Link key={c.id} href={`/marketing/chien-dich/${c.id}`} className="block hover:opacity-80"><ThanhTienDo nhan={tenChienDich(c.ten)} pt={pt} /></Link>)}</div>}
          {!hm && <p className="mt-2 text-[12px] text-muc-3">N/A: chưa có hạng mục (chờ bật phân hệ).</p>}
        </Khoi>
        <Khoi tieuDe="Ngân sách đã sử dụng" phu="Đã chi quảng cáo (mọi thời gian) / ngân sách chiến dịch. Số thật.">
          {!nganSach.length ? <p className="text-[13.5px] text-muc-3">Chưa có chiến dịch đặt ngân sách.</p> : <div className="grid gap-3">{nganSach.map(({ c, chi }) => <div key={c.id}><ThanhTienDo nhan={`${tenChienDich(c.ten)} · ${tienVN(chi)} / ${tienVN(c.ngan_sach)}`} pt={Math.round((chi / c.ngan_sach) * 1000) / 10} /></div>)}</div>}
        </Khoi>
      </div>

      <Khoi tieuDe="Nhân sự" phu="Việc được giao trong kỳ, hoàn thành, quá hạn, giờ dự kiến còn lại, năng lực còn trống (giờ khả dụng tháng − giờ còn lại), KPI sản lượng tháng.">
        {!coBang ? <p className="text-[13.5px] text-muc-3">Chưa có dữ liệu, chờ bật phân hệ.</p> : (
          <Bang duLieu={bangNs} khoa={(b) => b.nguoiId} trong="Không có việc nào trong kỳ." hrefDong={(b) => `/marketing/quan-tri/viec?nguoi=${b.nguoiId}&tu=${tu}&den=${den}`}
            cot={[
              { nhan: "Nhân sự", chinh: true, hienThi: (b) => ten.get(b.nguoiId) ?? "—" }, { nhan: "Được giao", phai: true, hienThi: (b) => b.duocGiao }, { nhan: "Hoàn thành", phai: true, hienThi: (b) => b.hoanThanh },
              { nhan: "Quá hạn", phai: true, hienThi: (b) => <span className={b.quaHan ? "font-medium text-loi" : ""}>{b.quaHan}</span> }, { nhan: "Giờ còn lại", phai: true, hienThi: (b) => b.gioConLai },
              { nhan: "Còn trống (giờ)", phai: true, hienThi: (b) => (b.conTrong == null ? "N/A" : b.conTrong) },
              { nhan: "KPI thực tế / mục tiêu", phai: true, hienThi: (b) => `${b.kpiThucTe ?? 0} / ${b.kpiMucTieu ?? "—"} (${chuPhanTram(phanTramDat(b.kpiThucTe, b.kpiMucTieu))})` },
            ]} />
        )}
      </Khoi>

      <Khoi tieuDe="Cảnh báo">
        <div className="grid gap-4 lg:grid-cols-2">
          {canhBao.map((c) => (
            <div key={c.nhan}>
              <h3 className="text-[13.5px] font-medium text-muc">{c.nhan} {coBang ? `(${c.ds.length})` : "· N/A"}</h3>
              <ul className="mt-1 grid gap-1 text-[13px]">{c.ds.slice(0, 8).map((v) => <li key={v.id}><Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec/${v.id}`}>{v.ma} · {v.tieu_de}</Link> <span className="text-muc-3">{v.nguoi_lam_id ? ten.get(v.nguoi_lam_id) : "chưa giao"} · {ngayVN(v.han)} · {TT_VIEC[v.trang_thai]?.ten}</span></li>)}</ul>
            </div>
          ))}
          <div>
            <h3 className="text-[13.5px] font-medium text-muc">Đối tác thiếu sản lượng (quá hạn cam kết) {osKq.error && thieuBang(osKq.error) ? "· N/A" : `(${osThieu.length})`}</h3>
            <ul className="mt-1 grid gap-1 text-[13px]">{osThieu.slice(0, 8).map(({ h, t }) => <li key={h.id}><Link className="text-nhan-dam hover:underline" href="/marketing/quan-tri/outsource">{h.loai}</Link> <span className="text-muc-3">hạn {ngayVN(h.han)} · thiếu {t.conThieu} {h.don_vi}</span></li>)}</ul>
          </div>
          <div>
            <h3 className="text-[13.5px] font-medium text-muc">Nội dung quá hạn chưa duyệt ({ndQuaHan.length})</h3>
            <ul className="mt-1 grid gap-1 text-[13px]">{ndQuaHan.slice(0, 8).map((n) => <li key={n.id}><Link className="text-nhan-dam hover:underline" href="/marketing/noi-dung">{n.ma} · {n.tieu_de}</Link> <span className="text-muc-3">hạn {ngayVN(n.han)}</span></li>)}</ul>
          </div>
        </div>
      </Khoi>

      {xem && (
        <div id="chi-tiet">
          <Khoi tieuDe={`Chi tiết: ${XEM[xem]}`} phu={<>Đúng danh sách tạo ra số ở thẻ. <Link className="text-nhan-dam hover:underline" href={hrefXem(xem).replace(/&?xem=[a-z_]+/, "").replace("#chi-tiet", "")}>Đóng</Link></>}>
            {xem === "chi_phi" && <Bang duLieu={coSan.chiPhi} khoa={(r) => `${r.ngay}-${r.chien_dich_id}`} trong="Không có dòng nào." cot={[
              { nhan: "Ngày", hienThi: (r) => ngayVN(r.ngay) }, { nhan: "Chiến dịch", chinh: true, hienThi: (r) => tenCd.get(r.chien_dich_id) ?? "—" },
              { nhan: "Chi phí", phai: true, hienThi: (r) => tienVN(r.chi_phi) }, { nhan: "Hiển thị", phai: true, hienThi: (r) => Number(r.hien_thi).toLocaleString("vi-VN") }, { nhan: "Click", phai: true, hienThi: (r) => r.click }, { nhan: "Lead (nhập)", phai: true, hienThi: (r) => r.lead_so },
            ]} />}
            {xem === "lead" && <Bang duLieu={coSan.lead} khoa={(r) => r.id} hrefDong={(r) => `/marketing/lead/${r.id}`} trong="Không có lead trong kỳ." cot={[
              { nhan: "Mã", chinh: true, hienThi: (r) => r.ma }, { nhan: "Ngày", hienThi: (r) => ngayVN(new Date(Date.parse(r.thoi_diem_phat_sinh) + 7 * 3_600_000).toISOString()) },
              { nhan: "Nguồn", hienThi: (r) => (r.nguon_id ? coSan.tenNguon.get(r.nguon_id) ?? "" : "") }, { nhan: "Chiến dịch", hienThi: (r) => (r.chien_dich_id ? tenCd.get(r.chien_dich_id) ?? "" : "") }, { nhan: "Kết quả", hienThi: (r) => r.ket_qua ?? "" },
            ]} />}
            {xem === "hoi_thoai" && <Bang duLieu={coSan.hoiThoai} khoa={(r) => r.ngay} trong="Không có hội thoại trong kỳ." cot={[{ nhan: "Ngày", chinh: true, hienThi: (r) => ngayVN(r.ngay) }, { nhan: "Hội thoại mới", phai: true, hienThi: (r) => r.tin_nhan_moi }, { nhan: "Có SĐT", phai: true, hienThi: (r) => r.lead_so }]} />}
            {xem === "noi_dung" && <Bang duLieu={coSan.noiDung} khoa={(r) => r.id} trong="Không có nội dung có hạn trong kỳ (module Nội dung đang trống)." cot={[
              { nhan: "Nội dung", chinh: true, hienThi: (r) => `${r.ma} · ${r.tieu_de}` }, { nhan: "Hạn", hienThi: (r) => ngayVN(r.han) },
              { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={TT_DUYET_ND[r.trang_thai_duyet]?.kieu}>{TT_DUYET_ND[r.trang_thai_duyet]?.ten ?? r.trang_thai_duyet}</NhanTrangThai> }, { nhan: "Ngày đăng", hienThi: (r) => ngayVN(r.ngay_dang) },
            ]} />}
            {(xem === "chien_dich" || xem === "vuot") && <Bang duLieu={xem === "vuot" ? vuot : cdChay} khoa={(r) => r.id} hrefDong={(r) => `/marketing/chien-dich/${r.id}`} trong="Không có chiến dịch." cot={[
              { nhan: "Chiến dịch", chinh: true, hienThi: (r) => tenChienDich(r.ten) }, { nhan: "Thời gian", hienThi: (r) => `${ngayVN(r.bat_dau)} – ${ngayVN(r.ket_thuc)}` },
              { nhan: "Ngân sách", phai: true, hienThi: (r) => (r.ngan_sach > 0 ? tienVN(r.ngan_sach) : "Chưa đặt") }, { nhan: "Đã chi", phai: true, hienThi: (r) => tienVN(daChi.get(r.id) ?? 0) },
              { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={TT_CHIEN_DICH[r.trang_thai]?.kieu}>{TT_CHIEN_DICH[r.trang_thai]?.ten ?? r.trang_thai}</NhanTrangThai> },
            ]} />}
          </Khoi>
        </div>
      )}
    </div>
  );
}

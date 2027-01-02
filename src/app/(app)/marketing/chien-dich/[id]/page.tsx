import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayVN, tienVN } from "@/lib/dinh-dang";
import { MUC_TIEU, TT_CHIEN_DICH, TT_DUYET_ND } from "@/lib/marketing";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { LOAI_HANG_MUC, TT_VIEC, canhBaoChienDich, cong, laQuanTriPhong, tienDoChienDich, tyLeHangMuc } from "@/lib/mkt-quan-tri";
import { COT_VIEC, coCotChienDichMoi, nguoiThaoTac, nhanSuMkt, tenNguoi, thieuBang, type Viec } from "@/lib/mkt-quan-tri-db";
import { docHet } from "@/lib/xuat-excel";
import { luuHangMuc, xoaHangMuc } from "../actions";
import { luuViec } from "../../quan-tri/actions";
import { BieuDoCot, ChuaBat, Khoi, TheSo, ThanhTienDo, truongViec } from "../../quan-tri/ui";

export const metadata = { title: "Chi tiết chiến dịch · Marketing" };
type HangMuc = { id: string; loai: string; ten: string; owner_id: string | null; bat_dau: string | null; han: string | null; trong_so: number | null; chi_tieu: string | null; chi_phi: number | null; rui_ro: string | null };
type CdMoi = { insight?: string | null; doi_tuong?: string | null; thong_diep?: string | null; key_visual?: string | null; kpi_mo_ta?: string | null; kpi_muc_tieu?: number | null; kpi_don_vi?: string | null };

/** Chi tiết chiến dịch (đặc tả 6): thông tin + trường mới, hạng mục (owner, hạn, trọng số, chỉ tiêu, chi phí, rủi ro), timeline, tiến độ theo trọng số,
 *  cảnh báo chưa có việc / KPI, chi phí quảng cáo + lead + nội dung thật của chiến dịch. */
export default async function TrangChiTietChienDich({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const { id } = await params, db = sb(), ng = await nguoiThaoTac(nd), sua = coQuyen(nd, "mkt.sua");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: cd } = await db.from("chien_dich").select("*").eq("id", id).maybeSingle();
  if (!cd) notFound();
  const m = cd as typeof cd & CdMoi;
  const [hmKq, vKq, chiPhi, { count: soLead }, { data: noiDung }, nhanSu, coCot, { data: nguon }] = await Promise.all([
    db.from("mkt_cd_hang_muc").select("id, loai, ten, owner_id, bat_dau, han, trong_so, chi_tieu, chi_phi, rui_ro").eq("chien_dich_id", id).order("han", { ascending: true, nullsFirst: false }),
    db.from("mkt_viec").select(COT_VIEC).eq("chien_dich_id", id).eq("luu_tru", false).limit(2000),
    docHet<{ ngay: string; chi_phi: number; lead_so: number; click: number }>((a, b) => db.from("chi_phi_qc_ngay").select("ngay, chi_phi, lead_so, click").eq("chien_dich_id", id).order("ngay").range(a, b)),
    db.from("lead").select("id", { count: "exact", head: true }).eq("chien_dich_id", id),
    db.from("noi_dung_mkt").select("id, ma, tieu_de, han, trang_thai_duyet, ngay_dang").eq("chien_dich_id", id).order("han").limit(200),
    nhanSuMkt(), coCotChienDichMoi(), cd.nguon_id ? db.from("nguon_lead").select("ten").eq("id", cd.nguon_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const coBang = !thieuBang(hmKq.error) && !thieuBang(vKq.error);
  const hm = ((hmKq.data ?? []) as HangMuc[]).map((h) => ({ ...h, trong_so: h.trong_so == null ? null : Number(h.trong_so) }));
  const viec = (vKq.data ?? []) as unknown as Viec[];
  const daChi = chiPhi.reduce((s, r) => s + Number(r.chi_phi), 0);
  const tienDo = coBang ? tienDoChienDich(hm, viec) : null;
  const coKpi = !!(m.kpi_mo_ta || m.kpi_muc_tieu != null);
  const canhBao = canhBaoChienDich({ soViec: viec.length, coKpi: !coCot || coKpi, hangMucTrong: hm.filter((h) => !viec.some((v) => v.hang_muc_id === h.id)).length, nganSach: cd.ngan_sach, daChi, coBang });
  const ten = await tenNguoi([cd.owner_id, cd.nguoi_duyet_id, ...hm.map((h) => h.owner_id), ...viec.map((v) => v.nguoi_lam_id)]);
  const lcNs = [{ gia_tri: "", nhan: "—" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))];
  const truongHm: Truong[] = [
    { ten: "ten", nhan: "Tên hạng mục", loai: "chu", batBuoc: true, rong: true }, { ten: "loai", nhan: "Loại", loai: "chon", batBuoc: true, luaChon: Object.entries(LOAI_HANG_MUC).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "owner_id", nhan: "Owner", loai: "chon", luaChon: lcNs }, { ten: "bat_dau", nhan: "Bắt đầu", loai: "ngay" }, { ten: "han", nhan: "Deadline", loai: "ngay" },
    { ten: "trong_so", nhan: "Trọng số", loai: "chu", goiY: "Trống = 1" }, { ten: "chi_tieu", nhan: "Chỉ tiêu", loai: "chu" }, { ten: "chi_phi", nhan: "Chi phí dự kiến", loai: "tien" },
    { ten: "rui_ro", nhan: "Rủi ro", loai: "nhieu_dong", rong: true },
  ];
  // Timeline: từ đầu chiến dịch (hoặc mốc sớm nhất) tới cuối (hoặc mốc muộn nhất).
  const moc = [cd.bat_dau, cd.ket_thuc, ...hm.flatMap((h) => [h.bat_dau, h.han]), ...viec.flatMap((v) => [v.bat_dau ?? null, v.han])].filter((x): x is string => !!x).map((x) => x.slice(0, 10)).sort();
  const tlTu = cd.bat_dau ?? moc[0], tlDen = cd.ket_thuc ?? moc[moc.length - 1];
  const chiTheoNgay = chiPhi.filter((r) => Number(r.chi_phi) > 0);
  const moi: [string, string | null | undefined][] = [["Insight", m.insight], ["Đối tượng", m.doi_tuong], ["Thông điệp", m.thong_diep], ["Key visual", m.key_visual], ["KPI", m.kpi_mo_ta ? `${m.kpi_mo_ta}${m.kpi_muc_tieu != null ? `: ${Number(m.kpi_muc_tieu).toLocaleString("vi-VN")} ${m.kpi_don_vi ?? ""}` : ""}` : null]];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/chien-dich", nhan: "Chiến dịch" }} tieuDe={tenChienDich(cd.ten)}
        phu={<span className="flex flex-wrap items-center gap-2">{cd.ma} · {MUC_TIEU[cd.muc_tieu]}{cd.kenh && ` · ${cd.kenh}`}<NhanTrangThai kieu={TT_CHIEN_DICH[cd.trang_thai]?.kieu}>{TT_CHIEN_DICH[cd.trang_thai]?.ten ?? cd.trang_thai}</NhanTrangThai></span>}>
        {coBang && sua && <NutHop nhan="Thêm hạng mục" tieuDe="Thêm hạng mục chiến dịch" an={{ chien_dich_id: id }} action={luuHangMuc} truong={truongHm} rong giaTri={{ loai: "content", owner_id: "" }} />}
        {coBang && sua && <NutHop kieu="phu" nhan="Thêm việc" tieuDe="Thêm việc cho chiến dịch" action={luuViec} rong truong={truongViec({ nhanSu, chienDich: [{ id, ten: tenChienDich(cd.ten) }], hangMuc: hm.map((h) => ({ id: h.id, ten: h.ten })), quanTri: laQuanTriPhong(ng) })} giaTri={{ chien_dich_id: id, loai: "content", uu_tien: "thuong", bat_buoc: "1", cap_nghiem_thu: "quan_ly" }} />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Hạng mục, việc và tiến độ chưa có dữ liệu, chờ bật phân hệ (migration 0486). Chi phí quảng cáo, lead, nội dung bên dưới là số thật." />}
      {canhBao.length > 0 && <p role="alert" className="mb-4 rounded-nho bg-canh-bao-nen px-3 py-2.5 text-[14px] text-canh-bao">Cảnh báo: {canhBao.join(" · ")}</p>}
      <TheSo muc={[
        { nhan: "Tiến độ", so: tienDo == null ? null : `${tienDo}%`, ghiChu: coBang ? (hm.length ? "theo trọng số hạng mục" : "chưa có hạng mục") : "chờ bật phân hệ" },
        { nhan: "Ngân sách", so: cd.ngan_sach > 0 ? tienVN(cd.ngan_sach) : "Chưa đặt" }, { nhan: "Đã chi quảng cáo", so: tienVN(daChi), nguy: cd.ngan_sach > 0 && daChi > cd.ngan_sach, ghiChu: `${chiPhi.length} ngày có số liệu` },
        { nhan: "Lead gắn chiến dịch", so: soLead ?? 0, href: "/marketing/lead" }, { nhan: "Nội dung", so: noiDung?.length ?? 0, href: "/marketing/noi-dung" },
        { nhan: "Việc", so: coBang ? viec.length : null, href: coBang ? `/marketing/quan-tri/viec?cd=${id}&tab=tat_ca` : undefined },
        { nhan: "Hạng mục", so: coBang ? hm.length : null }, { nhan: "Chi phí dự kiến hạng mục", so: coBang ? tienVN(hm.reduce((s, h) => s + Number(h.chi_phi ?? 0), 0)) : null },
      ]} />
      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_340px]">
        <div>
          <Khoi tieuDe="Hạng mục" phu="Tỷ lệ hạng mục = việc bắt buộc đã nghiệm thu / tổng việc bắt buộc (việc cha có việc con thì chỉ đếm việc con). Trọng số trống = 1.">
            {!coBang ? <p className="text-[13.5px] text-muc-3">Chưa có dữ liệu, chờ bật phân hệ.</p> : (
              <Bang duLieu={hm} khoa={(h) => h.id} trong="Chưa có hạng mục."
                cot={[
                  { nhan: "Hạng mục", chinh: true, hienThi: (h) => <div className="font-medium">{h.ten}<div className="text-[12.5px] font-normal text-muc-3">{LOAI_HANG_MUC[h.loai as keyof typeof LOAI_HANG_MUC] ?? h.loai}{h.chi_tieu && ` · ${h.chi_tieu}`}</div>{h.rui_ro && <div className="text-[12px] font-normal text-canh-bao">Rủi ro: {h.rui_ro}</div>}</div> },
                  { nhan: "Owner", hienThi: (h) => (h.owner_id ? ten.get(h.owner_id) ?? "" : "—") }, { nhan: "Deadline", hienThi: (h) => ngayVN(h.han) },
                  { nhan: "Trọng số", phai: true, hienThi: (h) => h.trong_so ?? 1 }, { nhan: "Chi phí", phai: true, hienThi: (h) => (h.chi_phi == null ? "—" : tienVN(h.chi_phi)) },
                  { nhan: "Tiến độ", hienThi: (h) => { const vs = viec.filter((v) => v.hang_muc_id === h.id), t = tyLeHangMuc(vs); return <div><ThanhTienDo pt={t == null ? null : Math.round(t * 1000) / 10} />{!vs.length && <span className="text-[12px] text-canh-bao">chưa có việc</span>}</div>; } },
                  { nhan: "", hienThi: (h) => sua ? <div className="flex justify-end gap-2"><NutHop kieu="chu" nhan="Sửa" tieuDe="Sửa hạng mục" an={{ chien_dich_id: id }} action={luuHangMuc} truong={truongHm} rong giaTri={{ id: h.id, ten: h.ten, loai: h.loai, owner_id: h.owner_id ?? "", bat_dau: h.bat_dau ?? "", han: h.han ?? "", trong_so: h.trong_so == null ? "" : String(h.trong_so), chi_tieu: h.chi_tieu ?? "", chi_phi: h.chi_phi ?? 0, rui_ro: h.rui_ro ?? "" }} />
                    {!viec.some((v) => v.hang_muc_id === h.id) && <NutHop kieu="chu" nguy nhan="Xoá" tieuDe="Xoá hạng mục?" an={{ id: h.id, chien_dich_id: id }} action={xoaHangMuc} xacNhan={`Xoá hạng mục ${h.ten}?`} nhanLuu="Xoá" />}</div> : null },
                ]} />
            )}
          </Khoi>
          <Khoi tieuDe="Timeline" phu={tlTu && tlDen ? `${ngayVN(tlTu)} – ${ngayVN(tlDen)}` : "Chưa có mốc thời gian"}>
            {tlTu && tlDen ? <Gantt tu={tlTu} den={tlDen} dong={[{ nhan: "Chiến dịch", tu: cd.bat_dau, den: cd.ket_thuc, dam: true }, ...hm.map((h) => ({ nhan: h.ten, tu: h.bat_dau, den: h.han })), ...viec.slice(0, 30).map((v) => ({ nhan: `${v.ma} · ${v.tieu_de}`, tu: v.bat_dau ?? null, den: v.han, xong: v.trang_thai === "hoan_thanh" }))]} /> : <p className="text-[13.5px] text-muc-3">Đặt ngày bắt đầu / kết thúc chiến dịch để xem timeline.</p>}
          </Khoi>
          <Khoi tieuDe="Việc của chiến dịch">
            {!coBang ? <p className="text-[13.5px] text-muc-3">Chưa có dữ liệu, chờ bật phân hệ.</p> : (
              <Bang duLieu={viec} khoa={(v) => v.id} hrefDong={(v) => `/marketing/quan-tri/viec/${v.id}`} trong="Chưa có việc."
                cot={[{ nhan: "Việc", chinh: true, hienThi: (v) => `${v.ma} · ${v.tieu_de}` }, { nhan: "Hạng mục", hienThi: (v) => hm.find((h) => h.id === v.hang_muc_id)?.ten ?? "—" }, { nhan: "Phụ trách", hienThi: (v) => (v.nguoi_lam_id ? ten.get(v.nguoi_lam_id) ?? "" : "Chưa giao") }, { nhan: "Hạn", hienThi: (v) => ngayVN(v.han) }, { nhan: "Trạng thái", hienThi: (v) => <NhanTrangThai kieu={TT_VIEC[v.trang_thai]?.kieu}>{TT_VIEC[v.trang_thai]?.ten}</NhanTrangThai> }]} />
            )}
          </Khoi>
        </div>
        <div>
          <Khoi tieuDe="Thông tin chiến dịch">
            <dl className="grid gap-1.5 text-[13.5px]">
              {([["Thời gian", `${ngayVN(cd.bat_dau)} – ${ngayVN(cd.ket_thuc)}`], ["Owner", cd.owner_id ? ten.get(cd.owner_id) : "—"], ["Người duyệt", cd.nguoi_duyet_id ? ten.get(cd.nguoi_duyet_id) : "—"], ["Nguồn lead", nguon?.ten ?? "—"]] as [string, string | undefined][]).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muc-3">{k}</dt><dd className="text-right">{v}</dd></div>)}
              {coCot ? moi.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muc-3">{k}</dt><dd className="break-words text-right">{v || <span className="text-muc-3">Chưa nhập</span>}</dd></div>) : <p className="text-[12.5px] text-muc-3">Insight, đối tượng, thông điệp, key visual, KPI: chờ bật phân hệ (migration 0486).</p>}
            </dl>
            {cd.ghi_chu && <p className="mt-2 whitespace-pre-wrap text-[13.5px]">{cd.ghi_chu}</p>}
            <p className="mt-2 text-[12.5px] text-muc-3">Sửa thông tin ở màn <Link href="/marketing/chien-dich" className="text-nhan-dam hover:underline">Chiến dịch</Link> (khi còn Nháp).</p>
          </Khoi>
          <Khoi tieuDe="Chi phí quảng cáo theo ngày" phu="Số thật từ Quảng cáo theo ngày.">
            <BieuDoCot donVi="đ" dong={chiTheoNgay.slice(-31).map((r) => ({ nhan: r.ngay.slice(8, 10), so: Number(r.chi_phi), phu: ngayVN(r.ngay) }))} trong="Chưa có chi phí quảng cáo." />
          </Khoi>
          <Khoi tieuDe={`Nội dung (${noiDung?.length ?? 0})`}>
            {!noiDung?.length ? <p className="text-[13.5px] text-muc-3">Chưa có nội dung gắn chiến dịch.</p> : <ul className="grid gap-1 text-[13px]">{noiDung.map((n) => <li key={n.id}>{n.ma} · {n.tieu_de} <span className="text-muc-3">{ngayVN(n.han)} · {TT_DUYET_ND[n.trang_thai_duyet]?.ten}</span></li>)}</ul>}
          </Khoi>
        </div>
      </div>
    </div>
  );
}

function Gantt({ tu, den, dong }: { tu: string; den: string; dong: { nhan: string; tu: string | null; den: string | null; dam?: boolean; xong?: boolean }[] }) {
  const ngay = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
  const tong = Math.max(1, ngay(tu, den) + 1);
  const vi = (d: string) => Math.min(100, Math.max(0, (ngay(tu, d) / tong) * 100));
  return (
    <div className="grid gap-1.5">
      {dong.filter((d) => d.tu || d.den).map((d, i) => {
        const a = (d.tu ?? d.den)!.slice(0, 10), b = (d.den ?? d.tu)!.slice(0, 10);
        const trai = vi(a), rong = Math.max(1.5, vi(cong(b, 1)) - trai);
        return (
          <div key={`${d.nhan}-${i}`} className="grid grid-cols-[180px_1fr] items-center gap-2 text-[12.5px]">
            <span className={`truncate ${d.dam ? "font-medium text-muc" : "text-muc-2"}`} title={d.nhan}>{d.nhan}</span>
            <div className="relative h-3 rounded bg-giay-tram"><div className={`absolute h-3 rounded ${d.xong ? "bg-dat" : ""}`} style={{ left: `${trai}%`, width: `${rong}%`, background: d.xong ? undefined : d.dam ? "var(--gradient-vang)" : "var(--color-nhan-nhat)", border: d.dam ? undefined : "1px solid var(--color-nhan)" }} title={`${ngayVN(a)} – ${ngayVN(b)}`} /></div>
          </div>
        );
      })}
    </div>
  );
}

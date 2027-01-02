import Link from "next/link";
import { randomUUID } from "node:crypto";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { docHet } from "@/lib/xuat-excel";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { CanhBaoMetaAds } from "@/components/marketing/CanhBaoMetaAds";
import {
  LOAI_CHI, TEN_NGUON_THUC_CHI, TT_NGAN_SACH, canChuDuyet, cuoiThang, docThang, laQuanTriPhong, nguonThucChi, suaDuocCamKet, suaDuocKhoan, thucChiKhoan, tinhKhoan, tongNganSach,
  type NguonChiMkt, type NguonOsTt, type NguonQc, type SoNganSach,
} from "@/lib/mkt-quan-tri";
import { layNguongChuDuyet, nguoiThaoTac, tenNguoi, thieuBang, xemTienMkt } from "@/lib/mkt-quan-tri-db";
import { chuyenKhoan, daoDotChi, ghiDotChi, luuKhoan, suaCamKet } from "./actions";
import { BoLoc, ChuaBat, Khoi, TheSo } from "../ui";

export const metadata = { title: "Ngân sách · Marketing" };
type Khoan = {
  id: string; ma: string; ten: string; thang: string; loai_chi: string; chien_dich_id: string | null; doi_tac_id: string | null; hop_dong_id: string | null; du_toan: number; cam_ket: number | null;
  ngay: string | null; chung_tu: string | null; ghi_chu: string | null; trang_thai: string; de_xuat_boi: string | null; duyet_boi: string | null; duyet_luc: string | null; ly_do_cuoi: string | null;
};
const NHOM = { chien_dich: "Chiến dịch", loai: "Nhóm chi phí", doi_tac: "Đối tác" } as const;
type Nhom = keyof typeof NHOM;

/** Ngân sách MKT (đặc tả 9): theo tháng, chiến dịch, nhóm chi phí, đối tác. Dự toán / cam kết / thực chi tách riêng; thực chi Ads và Outsource lấy tự động (chỉ đọc).
 *  Chỉ là số kế hoạch của phòng: không tạo phiếu chi, không ghi sổ quỹ / kế toán. Tiền chỉ người xem được chi phí thấy. */
export default async function TrangNganSach({ searchParams }: { searchParams: Promise<{ thang?: string; nhom?: string; cd?: string; loai?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd), qt = laQuanTriPhong(ng), xemTien = xemTienMkt(nd, ng), db = sb();
  const thang = docThang(sp.thang) ?? `${homNayHCM().slice(0, 7)}-01`, den = cuoiThang(thang);
  const nhom: Nhom = sp.nhom && sp.nhom in NHOM ? (sp.nhom as Nhom) : "chien_dich";
  const thangChu = `${thang.slice(5, 7)}/${thang.slice(0, 4)}`;
  const tieuDe = (
    <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe={`Ngân sách ${thangChu}`} phu="Dự toán, cam kết, thực chi tách riêng. Thực chi Ads lấy từ chi phí quảng cáo theo ngày, Outsource từ thanh toán outsource đã trả. Đây là số kế hoạch của phòng, không tạo phiếu chi, không ghi sổ quỹ." />
  );
  if (!xemTien) return <div>{tieuDe}<ChuaBat chu="Bạn chưa có quyền xem chi phí Marketing (cần Sếp, quản trị phòng Marketing hoặc quyền xem tiền báo cáo)." /></div>;

  let qKhoan = db.from("mkt_ns_khoan").select("id, ma, ten, thang, loai_chi, chien_dich_id, doi_tac_id, hop_dong_id, du_toan, cam_ket, ngay, chung_tu, ghi_chu, trang_thai, de_xuat_boi, duyet_boi, duyet_luc, ly_do_cuoi").eq("thang", thang).order("tao_luc").limit(2000);
  if (sp.cd) qKhoan = qKhoan.eq("chien_dich_id", sp.cd);
  if (sp.loai && sp.loai in LOAI_CHI) qKhoan = qKhoan.eq("loai_chi", sp.loai);
  const [{ data: kd, error }, { data: cd }, { data: dt }, { data: hd }, { nguong }] = await Promise.all([
    qKhoan, db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(500),
    db.from("mkt_os_doi_tac").select("id, ten").order("ten").limit(500), db.from("mkt_os_hop_dong").select("id, ma, ten, doi_tac_id").order("tao_luc", { ascending: false }).limit(500),
    layNguongChuDuyet(),
  ]);
  /** Nút Duyệt / Từ chối / Trả về: trên ngưỡng ⇒ chỉ Chủ (Chủ được tự duyệt khoản mình, có ghi lịch sử); dưới ngưỡng ⇒ quản trị, không tự duyệt. */
  const duocQuyetDinh = (k: { du_toan: number; de_xuat_boi: string | null }) => (canChuDuyet(k.du_toan, nguong) ? nd.vaiTro === "chu" : qt);
  const duocDuyet = (k: { du_toan: number; de_xuat_boi: string | null }) => duocQuyetDinh(k) && (k.de_xuat_boi !== nd.nhanVienId || (canChuDuyet(k.du_toan, nguong) && nd.vaiTro === "chu"));
  const coBang = !thieuBang(error);
  const khoan = ((kd ?? []) as Khoan[]).map((k) => ({ ...k, du_toan: Number(k.du_toan), cam_ket: k.cam_ket == null ? null : Number(k.cam_ket) }));
  const cdIds = [...new Set(khoan.filter((k) => k.loai_chi === "ads" && k.chien_dich_id).map((k) => k.chien_dich_id!))];
  const hdIds = [...new Set(khoan.filter((k) => k.hop_dong_id).map((k) => k.hop_dong_id!))];
  const [qc, osTt, chi] = await Promise.all([
    cdIds.length ? docHet<NguonQc>((a, b) => db.from("chi_phi_qc_ngay").select("ngay, chien_dich_id, chi_phi").in("chien_dich_id", cdIds).gte("ngay", thang).lte("ngay", den).order("ngay").order("id").range(a, b)) : Promise.resolve([] as NguonQc[]),
    hdIds.length ? db.from("mkt_os_thanh_toan").select("hop_dong_id, so_tien, trang_thai").in("hop_dong_id", hdIds).limit(5000).then((r) => (r.data ?? []) as NguonOsTt[]) : Promise.resolve([] as NguonOsTt[]),
    khoan.length ? db.from("mkt_ns_chi").select("id, khoan_id, loai, dao_cua_id, so_tien, ngay, chung_tu, ghi_chu, luc").in("khoan_id", khoan.map((k) => k.id)).order("id").limit(5000).then((r) => (r.data ?? []) as (NguonChiMkt & { id: number; dao_cua_id: number | null; ngay: string; chung_tu: string | null; ghi_chu: string | null; luc: string })[]) : Promise.resolve([]),
  ]);
  const so = new Map<string, SoNganSach>(khoan.map((k) => [k.id, tinhKhoan(k, thucChiKhoan(k, { qc, osTt, chi }))]));
  const daDao = new Set(chi.filter((c) => c.loai === "dao").map((c) => Number(c.dao_cua_id)));
  const tong = tongNganSach([...so.values()]);
  const tenCd = new Map((cd ?? []).map((c) => [c.id, tenChienDich(c.ten)])), tenDt = new Map((dt ?? []).map((d) => [d.id, d.ten]));
  const ten = await tenNguoi(khoan.flatMap((k) => [k.de_xuat_boi, k.duyet_boi]));
  const khoaNhom = (k: Khoan) => (nhom === "chien_dich" ? k.chien_dich_id ?? "" : nhom === "loai" ? k.loai_chi : k.doi_tac_id ?? "");
  const tenNhom = (g: string) => (nhom === "chien_dich" ? tenCd.get(g) ?? "Không gắn chiến dịch" : nhom === "loai" ? LOAI_CHI[g as keyof typeof LOAI_CHI] ?? g : tenDt.get(g) ?? "Không gắn đối tác");
  const nhomDs = [...new Set(khoan.map(khoaNhom))].map((g) => ({ g, t: tongNganSach(khoan.filter((k) => khoaNhom(k) === g).map((k) => so.get(k.id)!)), n: khoan.filter((k) => khoaNhom(k) === g).length }));
  const lcCd = [{ gia_tri: "", nhan: "—" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))];
  const truongKhoan: Truong[] = [
    { ten: "ten", nhan: "Tên khoản", loai: "chu", batBuoc: true, rong: true }, { ten: "loai_chi", nhan: "Loại chi", loai: "chon", batBuoc: true, luaChon: Object.entries(LOAI_CHI).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "thang", nhan: "Tháng (YYYY-MM)", loai: "chu", batBuoc: true }, { ten: "du_toan", nhan: "Dự toán", loai: "tien", batBuoc: true },
    { ten: "chien_dich_id", nhan: "Chiến dịch (bắt buộc với Ads)", loai: "chon", luaChon: lcCd },
    { ten: "hop_dong_id", nhan: "Hợp đồng outsource (bắt buộc với Outsource)", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(hd ?? []).map((h) => ({ gia_tri: h.id, nhan: `${h.ma} · ${h.ten}` }))] },
    { ten: "doi_tac_id", nhan: "Đối tác", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(dt ?? []).map((d) => ({ gia_tri: d.id, nhan: d.ten }))], ghiChu: "Khoản Outsource tự lấy đối tác của hợp đồng." },
    { ten: "ngay", nhan: "Ngày dự kiến", loai: "ngay" }, { ten: "chung_tu", nhan: "Chứng từ / báo giá (link hoặc số)", loai: "chu", rong: true }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true },
  ];
  const coTao = coBang && (qt || ng.sua);
  const thangLc = Array.from({ length: 13 }, (_, i) => { const d = new Date(Date.UTC(Number(thang.slice(0, 4)), Number(thang.slice(5, 7)) - 1 - 6 + i, 1)); const m = d.toISOString().slice(0, 7); return { gia_tri: m, nhan: `${m.slice(5)}/${m.slice(0, 4)}` }; });
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe={`Ngân sách ${thangChu}`} phu="Dự toán, cam kết, thực chi tách riêng. Thực chi Ads lấy từ chi phí quảng cáo theo ngày, Outsource từ thanh toán outsource đã trả. Đây là số kế hoạch của phòng, không tạo phiếu chi, không ghi sổ quỹ.">
        {coTao && <NutHop nhan="Thêm khoản" tieuDe="Thêm khoản ngân sách" action={luuKhoan} truong={truongKhoan} rong giaTri={{ thang: thang.slice(0, 7), loai_chi: "ads", du_toan: "" }} />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng Ngân sách Marketing chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0487)." />}
      <CanhBaoMetaAds />
      <p className="mb-4 rounded-nho bg-giay-tram px-3 py-2 text-[13px] text-muc-2">
        Dự toán trên <b>{tienVN(nguong)}</b> thì chỉ Sếp duyệt (mặc định 0 đ, chỉnh được trong <Link className="text-nhan-dam hover:underline" href="/marketing/quan-tri/cai-dat">Cài đặt</Link>).
        Thực chi Ads lấy từ chi phí quảng cáo kéo về hằng ngày: khi kéo số Meta ngừng (đang thiếu từ 17/11/2026) thì thực chi Ads thấp hơn thật.
      </p>
      <BoLoc action="/marketing/quan-tri/ngan-sach" nutXoa="/marketing/quan-tri/ngan-sach" o={[
        { ten: "thang", nhan: "Tháng", loai: "chon", gt: thang.slice(0, 7), lc: thangLc },
        { ten: "nhom", nhan: "Gộp theo", loai: "chon", gt: nhom, lc: Object.entries(NHOM).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
        { ten: "cd", nhan: "Chiến dịch", loai: "chon", gt: sp.cd, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...lcCd.slice(1)] },
        { ten: "loai", nhan: "Loại chi", loai: "chon", gt: sp.loai, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...Object.entries(LOAI_CHI).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))] },
      ]} />
      <div className="mb-5">
        <TheSo muc={[
          { nhan: "Dự toán đã duyệt", so: coBang ? tienVN(tong.duToanDuyet) : null }, { nhan: "Thực chi", so: coBang ? tienVN(tong.thucChi) : null },
          { nhan: "Cam kết chưa trả", so: coBang ? tienVN(tong.camKetChuaTra) : null }, { nhan: "Còn ngân sách", so: coBang ? tienVN(tong.conNganSach) : null, ghiChu: "dự toán duyệt − thực chi" },
          { nhan: "Còn khả dụng", so: coBang ? tienVN(tong.conKhaDung) : null, ghiChu: "trừ cả cam kết chưa trả" }, { nhan: "Khoản vượt", so: coBang ? tong.vuot : null, nguy: true },
          { nhan: "Chờ duyệt", so: coBang ? khoan.filter((k) => k.trang_thai === "da_gui").length : null }, { nhan: "Số khoản", so: coBang ? khoan.length : null },
        ]} />
      </div>
      {coBang && (
        <Khoi tieuDe={`Theo ${NHOM[nhom].toLowerCase()}`}>
          <Bang noi duLieu={nhomDs} khoa={(d) => d.g || "_"} trong="Chưa có khoản nào trong tháng."
            cot={[
              { nhan: NHOM[nhom], chinh: true, hienThi: (d) => (nhom === "chien_dich" && d.g ? <Link className="text-nhan-dam hover:underline" href={`/marketing/chien-dich/${d.g}`}>{tenNhom(d.g)}</Link> : tenNhom(d.g)) },
              { nhan: "Khoản", phai: true, hienThi: (d) => d.n }, { nhan: "Dự toán duyệt", phai: true, hienThi: (d) => tienVN(d.t.duToanDuyet) }, { nhan: "Thực chi", phai: true, hienThi: (d) => tienVN(d.t.thucChi) },
              { nhan: "Cam kết chưa trả", phai: true, hienThi: (d) => tienVN(d.t.camKetChuaTra) }, { nhan: "Còn khả dụng", phai: true, hienThi: (d) => <span className={d.t.conKhaDung < 0 ? "text-loi" : ""}>{tienVN(d.t.conKhaDung)}</span> },
            ]} />
        </Khoi>
      )}
      {coBang && (
        <Khoi tieuDe="Khoản ngân sách" phu="Còn ngân sách = dự toán duyệt − thực chi. Còn khả dụng = dự toán − thực chi − cam kết chưa thanh toán. Khoản chưa duyệt không tính vào số còn.">
          <Bang noi duLieu={khoan} khoa={(k) => k.id} trong="Chưa có khoản nào."
            cot={[
              { nhan: "Khoản", chinh: true, hienThi: (k) => <span>{k.ma} · {k.ten}<span className="block text-[12px] text-muc-3">{LOAI_CHI[k.loai_chi as keyof typeof LOAI_CHI]}{k.chien_dich_id && ` · ${tenCd.get(k.chien_dich_id) ?? ""}`}{k.doi_tac_id && ` · ${tenDt.get(k.doi_tac_id) ?? ""}`}{k.ngay && ` · ${ngayVN(k.ngay)}`}</span><span className="block text-[12px] text-muc-3">{TEN_NGUON_THUC_CHI[nguonThucChi(k.loai_chi)]}</span></span> },
              { nhan: "Dự toán", phai: true, hienThi: (k) => tienVN(k.du_toan) },
              { nhan: "Cam kết", phai: true, hienThi: (k) => (k.cam_ket == null ? "—" : tienVN(k.cam_ket)) },
              { nhan: "Thực chi", phai: true, hienThi: (k) => { const s = so.get(k.id)!; return <span>{tienVN(s.thucChi)}<span className="block text-[12px] text-muc-3">{s.suDung == null ? "N/A" : `${s.suDung.toLocaleString("vi-VN")}%`}{s.daTraDu && " · đã trả đủ cam kết"}</span></span>; } },
              { nhan: "Còn khả dụng", phai: true, hienThi: (k) => { const s = so.get(k.id)!; return s.conKhaDung == null ? <span className="text-muc-3">chưa duyệt</span> : <span className={s.vuot ? "text-loi" : ""}>{tienVN(s.conKhaDung)}{s.vuot && <span className="block text-[12px]">Vượt ngân sách</span>}</span>; } },
              { nhan: "Trạng thái", hienThi: (k) => <span><NhanTrangThai kieu={TT_NGAN_SACH[k.trang_thai]?.kieu}>{TT_NGAN_SACH[k.trang_thai]?.ten ?? k.trang_thai}</NhanTrangThai><span className="block text-[12px] text-muc-3">{k.de_xuat_boi && `ĐX: ${ten.get(k.de_xuat_boi) ?? ""}`}{k.duyet_boi && ` · duyệt: ${ten.get(k.duyet_boi) ?? ""} ${ngayGioVN(k.duyet_luc)}`}</span>{k.ly_do_cuoi && <span className="block text-[12px] text-muc-3">Lý do: {k.ly_do_cuoi}</span>}</span> },
              { nhan: "", hienThi: (k) => {
                const minh = k.de_xuat_boi === nd.nhanVienId, dots = chi.filter((c) => c.khoan_id === k.id);
                return (
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {suaDuocKhoan(k.trang_thai) && (qt || minh) && <NutHop kieu="chu" nhan="Sửa" tieuDe={`Sửa ${k.ma}`} an={{ id: k.id }} action={luuKhoan} truong={truongKhoan} rong giaTri={{ ten: k.ten, loai_chi: k.loai_chi, thang: k.thang.slice(0, 7), du_toan: String(k.du_toan), chien_dich_id: k.chien_dich_id ?? "", hop_dong_id: k.hop_dong_id ?? "", doi_tac_id: k.doi_tac_id ?? "", ngay: k.ngay ?? "", chung_tu: k.chung_tu ?? "", ghi_chu: k.ghi_chu ?? "" }} />}
                    {k.trang_thai === "nhap" && (qt || minh) && <NutHop kieu="chu" nhan="Gửi duyệt" tieuDe={`Gửi duyệt ${k.ma}?`} an={{ id: k.id, den: "da_gui" }} action={chuyenKhoan} xacNhan={`Dự toán ${tienVN(k.du_toan)}.`} />}
                    {k.trang_thai === "da_gui" && duocDuyet(k) && <NutHop kieu="chu" nhan={minh ? "Tự duyệt" : "Duyệt"} tieuDe={`Duyệt ${k.ma}?`} an={{ id: k.id, den: "da_duyet" }} action={chuyenKhoan} xacNhan={`Duyệt dự toán ${tienVN(k.du_toan)}? Chỉ là số kế hoạch, không tạo phiếu chi.`} />}
                    {k.trang_thai === "da_gui" && duocQuyetDinh(k) && <NutHop kieu="chu" nhan="Trả về" tieuDe={`Trả ${k.ma} về Nháp`} an={{ id: k.id, den: "nhap" }} action={chuyenKhoan} truong={[{ ten: "ly_do", nhan: "Cần bổ sung gì", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                    {k.trang_thai === "da_gui" && duocQuyetDinh(k) && <NutHop kieu="chu" nguy nhan="Từ chối" tieuDe={`Từ chối ${k.ma}`} an={{ id: k.id, den: "tu_choi" }} action={chuyenKhoan} truong={[{ ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                    {k.trang_thai === "da_duyet" && qt && <NutHop kieu="chu" nhan="Cam kết" tieuDe={`Ghi cam kết ${k.ma}`} an={{ id: k.id, den: "da_cam_ket" }} action={chuyenKhoan} truong={[{ ten: "cam_ket", nhan: "Số cam kết (booking / hợp đồng)", loai: "tien", batBuoc: true }]} giaTri={{ cam_ket: k.cam_ket == null ? "" : String(k.cam_ket) }} />}
                    {suaDuocCamKet(k.trang_thai) && qt && <NutHop kieu="chu" nhan="Sửa cam kết" tieuDe={`Sửa cam kết ${k.ma}`} an={{ id: k.id }} action={suaCamKet} truong={[{ ten: "cam_ket", nhan: "Cam kết", loai: "tien" }, { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true, rong: true }]} giaTri={{ cam_ket: k.cam_ket == null ? "" : String(k.cam_ket) }} />}
                    {["da_duyet", "da_cam_ket"].includes(k.trang_thai) && qt && nguonThucChi(k.loai_chi) === "ghi_nhan" && <NutHop kieu="chu" nhan="Ghi đợt chi" tieuDe={`Ghi đợt đã chi · ${k.ma}`} an={{ khoan_id: k.id, ma: `NSC-${randomUUID()}` }} action={ghiDotChi} giaTri={{ ngay: homNayHCM() }} xacNhan="Chỉ là số theo dõi của phòng MKT, không ghi sổ quỹ / phiếu chi." truong={[{ ten: "so_tien", nhan: "Số tiền", loai: "tien", batBuoc: true }, { ten: "ngay", nhan: "Ngày", loai: "ngay", batBuoc: true }, { ten: "chung_tu", nhan: "Chứng từ (link / số)", loai: "chu", rong: true }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }]} />}
                    {["da_duyet", "da_cam_ket"].includes(k.trang_thai) && qt && <NutHop kieu="chu" nhan="Đóng" tieuDe={`Đóng ${k.ma}?`} an={{ id: k.id, den: "da_dong" }} action={chuyenKhoan} xacNhan="Đóng khoản: không ghi thêm đợt chi / cam kết." />}
                    {k.trang_thai === "nhap" && (qt || minh) && <NutHop kieu="chu" nguy nhan="Huỷ" tieuDe={`Huỷ ${k.ma}?`} an={{ id: k.id, den: "huy" }} action={chuyenKhoan} xacNhan="Huỷ khoản nháp này?" />}
                    {k.trang_thai === "da_duyet" && qt && <NutHop kieu="chu" nguy nhan="Huỷ" tieuDe={`Huỷ ${k.ma}`} an={{ id: k.id, den: "huy" }} action={chuyenKhoan} truong={[{ ten: "ly_do", nhan: "Lý do huỷ khoản đã duyệt", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                    {!!dots.length && (
                      <ul className="mt-1 w-full text-right text-[12px] text-muc-2">{dots.map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center justify-end gap-1.5">{c.loai === "dao" ? "Đảo" : "Đã chi"} {tienVN(c.so_tien)} · {ngayVN(c.ngay)}{c.chung_tu && ` · ${c.chung_tu}`}{c.loai === "dao" && c.ghi_chu && ` · ${c.ghi_chu}`}
                          {qt && c.loai === "ghi" && !daDao.has(c.id) && <NutHop kieu="chu" nguy nhan="Đảo" tieuDe="Đảo đợt chi ghi nhầm" an={{ id: String(c.id) }} action={daoDotChi} truong={[{ ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                        </li>
                      ))}</ul>
                    )}
                  </div>
                );
              } },
            ]} />
        </Khoi>
      )}
    </div>
  );
}

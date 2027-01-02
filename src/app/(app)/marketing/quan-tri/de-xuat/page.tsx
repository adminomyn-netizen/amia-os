import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayGioVN, tienVN } from "@/lib/dinh-dang";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import {
  CAP_DUYET_DE_XUAT, LOAI_DE_XUAT, TT_DE_XUAT, anChiPhiDeXuat, capHieuLuc, duocDuyetDeXuat, duocGanDeXuat, suaDuocDeXuat, xemCaPhong, xemDuocDeXuat,
} from "@/lib/mkt-quan-tri";
import { layNguongChuDuyet, nguoiThaoTac, tenNguoi, thieuBang, xemTienMkt } from "@/lib/mkt-quan-tri-db";
import { chuyenDeXuat, ganDeXuat, luuDeXuat } from "./actions";
import { BoLoc, ChuaBat, Khoi, TheSo } from "../ui";

export const metadata = { title: "Đề xuất & phê duyệt · Marketing" };
type DeXuat = {
  id: string; ma: string; loai: string; tieu_de: string; noi_dung: string | null; chi_phi: number | null; ly_do: string | null; chung_tu: string | null; cap_duyet: string; trang_thai: string;
  quyet_dinh: string | null; chien_dich_id: string | null; ke_hoach_id: string | null; ns_khoan_id: string | null; viec_id: string | null; nguoi_gui_id: string; gui_luc: string | null;
  duyet_boi: string | null; duyet_luc: string | null; tao_luc: string;
};
const TAB = { cho_toi: "Chờ tôi duyệt", cua_toi: "Của tôi", tat_ca: "Tất cả" } as const;

/** Đề xuất & phê duyệt (đặc tả 11): chi phí, booking, thay đổi kế hoạch. Duyệt / từ chối / yêu cầu bổ sung theo luật quyền 0486, không tự duyệt;
 *  sau duyệt gắn khoản ngân sách hoặc việc có sẵn (chỉ liên kết, không tạo phiếu chi). */
export default async function TrangDeXuat({ searchParams }: { searchParams: Promise<{ tab?: string; tt?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd), xemTien = xemTienMkt(nd, ng), caPhong = xemCaPhong(ng), db = sb();
  const tab: keyof typeof TAB = sp.tab && sp.tab in TAB ? (sp.tab as keyof typeof TAB) : caPhong ? "cho_toi" : "cua_toi";
  let q = db.from("mkt_de_xuat").select("id, ma, loai, tieu_de, noi_dung, chi_phi, ly_do, chung_tu, cap_duyet, trang_thai, quyet_dinh, chien_dich_id, ke_hoach_id, ns_khoan_id, viec_id, nguoi_gui_id, gui_luc, duyet_boi, duyet_luc, tao_luc").order("tao_luc", { ascending: false }).limit(1000);
  if (!caPhong) q = q.eq("nguoi_gui_id", nd.nhanVienId);
  if (sp.tt && sp.tt in TT_DE_XUAT) q = q.eq("trang_thai", sp.tt);
  const [{ data, error }, { data: cd }, { data: kh }, { data: ns }, { data: vs }, { nguong }] = await Promise.all([
    q, db.from("chien_dich").select("id, ten").order("tao_luc", { ascending: false }).limit(300),
    db.from("mkt_ke_hoach").select("id, ma, ten").order("tu", { ascending: false }).limit(300),
    xemTien ? db.from("mkt_ns_khoan").select("id, ma, ten, thang").order("tao_luc", { ascending: false }).limit(500) : Promise.resolve({ data: [] as { id: string; ma: string; ten: string; thang: string }[] }),
    caPhong ? db.from("mkt_viec").select("id, ma, tieu_de").eq("luu_tru", false).order("tao_luc", { ascending: false }).limit(500) : Promise.resolve({ data: [] as { id: string; ma: string; tieu_de: string }[] }),
    layNguongChuDuyet(),
  ]);
  const coBang = !thieuBang(error);
  // Lọc quyền + ẩn chi phí ở máy chủ trước khi dựng trang.
  const tatCa = ((data ?? []) as DeXuat[]).filter((d) => xemDuocDeXuat(d, ng)).map((d) => { const cp = d.chi_phi == null ? null : Number(d.chi_phi); return anChiPhiDeXuat({ ...d, chi_phi: cp, cap_duyet: d.trang_thai === "da_gui" ? capHieuLuc(d.cap_duyet, cp, nguong) : d.cap_duyet }, nd.nhanVienId, xemTien); });
  const choToi = tatCa.filter((d) => d.trang_thai === "da_gui" && duocDuyetDeXuat(d.cap_duyet, ng, d.nguoi_gui_id === nd.nhanVienId));
  const ds = tab === "cho_toi" ? choToi : tab === "cua_toi" ? tatCa.filter((d) => d.nguoi_gui_id === nd.nhanVienId) : tatCa;
  const ten = await tenNguoi(tatCa.flatMap((d) => [d.nguoi_gui_id, d.duyet_boi]));
  const { data: ls } = ds.length ? await db.from("mkt_de_xuat_lich_su").select("de_xuat_id, tu_trang_thai, den_trang_thai, ghi_chu, nguoi_id, luc").in("de_xuat_id", ds.slice(0, 200).map((d) => d.id)).order("luc").limit(3000) : { data: [] };
  const tenLs = await tenNguoi((ls ?? []).map((l) => l.nguoi_id));
  const tenCd = new Map((cd ?? []).map((c) => [c.id, tenChienDich(c.ten)])), tenKh = new Map((kh ?? []).map((k) => [k.id, `${k.ma} · ${k.ten}`]));
  const tenNs = new Map((ns ?? []).map((k) => [k.id, `${k.ma} · ${k.ten}`])), tenViec = new Map((vs ?? []).map((v) => [v.id, `${v.ma} · ${v.tieu_de}`]));
  const truong: Truong[] = [
    { ten: "loai", nhan: "Loại", loai: "chon", batBuoc: true, luaChon: Object.entries(LOAI_DE_XUAT).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "tieu_de", nhan: "Tiêu đề", loai: "chu", batBuoc: true, rong: true }, { ten: "noi_dung", nhan: "Nội dung", loai: "nhieu_dong", rong: true },
    { ten: "chi_phi", nhan: "Chi phí dự kiến", loai: "tien", ghiChu: "Bắt buộc với Chi phí / Booking. Chỉ là số đề xuất, không tạo phiếu chi." }, { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", rong: true },
    { ten: "chung_tu", nhan: "Chứng từ / báo giá (link hoặc số)", loai: "chu", rong: true },
    { ten: "cap_duyet", nhan: "Cấp duyệt", loai: "chon", luaChon: Object.entries(CAP_DUYET_DE_XUAT).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "chien_dich_id", nhan: "Chiến dịch liên quan", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
    { ten: "ke_hoach_id", nhan: "Kế hoạch liên quan", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(kh ?? []).map((k) => ({ gia_tri: k.id, nhan: `${k.ma} · ${k.ten}` }))] },
    { ten: "gui", nhan: "Sau khi lưu", loai: "chon", luaChon: [{ gia_tri: "1", nhan: "Gửi duyệt luôn" }, { gia_tri: "0", nhan: "Lưu nháp" }] },
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe="Đề xuất & phê duyệt" phu={<>Cấp quản lý: Sếp hoặc quản trị phòng Marketing duyệt; cấp Sếp: chỉ Sếp. Chi phí trên <b>{tienVN(nguong)}</b> tự lên cấp Sếp (mặc định 0 đ, chỉnh được trong <Link className="text-nhan-dam hover:underline" href="/marketing/quan-tri/cai-dat">Cài đặt</Link>). Không tự duyệt đề xuất của mình, trừ Sếp với đề xuất cấp Sếp (lịch sử ghi “tự duyệt”). Duyệt xong gắn khoản ngân sách / việc có sẵn, không tạo phiếu chi.</>}>
        {coBang && ng.sua && <NutHop nhan="Tạo đề xuất" tieuDe="Tạo đề xuất" action={luuDeXuat} truong={truong} rong giaTri={{ loai: "chi_phi", cap_duyet: "quan_ly", gui: "1" }} />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng Đề xuất chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0490, sau 0487)." />}
      {coBang && (
        <div className="mb-4">
          <TheSo muc={[
            ...(caPhong ? [{ nhan: "Chờ tôi duyệt", so: choToi.length, href: "/marketing/quan-tri/de-xuat?tab=cho_toi", dang: tab === "cho_toi", nguy: true }] : []),
            { nhan: "Của tôi", so: tatCa.filter((d) => d.nguoi_gui_id === nd.nhanVienId).length, href: "/marketing/quan-tri/de-xuat?tab=cua_toi", dang: tab === "cua_toi" },
            ...(caPhong ? [{ nhan: "Tất cả", so: tatCa.length, href: "/marketing/quan-tri/de-xuat?tab=tat_ca", dang: tab === "tat_ca" }] : []),
            { nhan: "Cần bổ sung", so: tatCa.filter((d) => d.trang_thai === "can_bo_sung" && d.nguoi_gui_id === nd.nhanVienId).length, ghiChu: "của tôi" },
          ]} />
        </div>
      )}
      {coBang && <BoLoc action="/marketing/quan-tri/de-xuat" giu={{ tab }} o={[{ ten: "tt", nhan: "Trạng thái", loai: "chon", gt: sp.tt, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...Object.entries(TT_DE_XUAT).map(([gia_tri, t]) => ({ gia_tri, nhan: t.ten }))] }]} nutXoa={`/marketing/quan-tri/de-xuat?tab=${tab}`} />}
      {coBang && (
        <Khoi tieuDe={`${TAB[tab]} (${ds.length})`}>
          {!ds.length ? <p className="text-[13.5px] text-muc-3">Không có đề xuất.</p> : (
            <ul className="grid gap-3">
              {ds.map((d) => {
                const minh = d.nguoi_gui_id === nd.nhanVienId, duyet = d.trang_thai === "da_gui" && duocDuyetDeXuat(d.cap_duyet, ng, minh);
                const lichSu = (ls ?? []).filter((l) => l.de_xuat_id === d.id);
                return (
                  <li key={d.id} className="rounded-nho border border-vien p-3 text-[13px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <b className="text-[14px]">{d.ma} · {d.tieu_de}</b><NhanTrangThai kieu={TT_DE_XUAT[d.trang_thai]?.kieu}>{TT_DE_XUAT[d.trang_thai]?.ten ?? d.trang_thai}</NhanTrangThai>
                      <span className="text-muc-3">{LOAI_DE_XUAT[d.loai as keyof typeof LOAI_DE_XUAT] ?? d.loai} · {CAP_DUYET_DE_XUAT[d.cap_duyet as keyof typeof CAP_DUYET_DE_XUAT] ?? d.cap_duyet}</span>
                      {d.chi_phi != null && <span className="tabular-nums">· {tienVN(d.chi_phi)}</span>}
                    </div>
                    <p className="mt-1 text-muc-3">Gửi: {ten.get(d.nguoi_gui_id) ?? "—"}{d.gui_luc && ` · ${ngayGioVN(d.gui_luc)}`}{d.duyet_boi && ` · quyết định: ${ten.get(d.duyet_boi) ?? ""} ${ngayGioVN(d.duyet_luc)}`}
                      {d.chien_dich_id && ` · chiến dịch ${tenCd.get(d.chien_dich_id) ?? ""}`}{d.ke_hoach_id && ` · kế hoạch ${tenKh.get(d.ke_hoach_id) ?? ""}`}</p>
                    {d.noi_dung && <p className="mt-1 whitespace-pre-line text-muc-2">{d.noi_dung}</p>}
                    {d.ly_do && <p className="mt-1 whitespace-pre-line text-muc-2"><span className="text-muc-3">Lý do: </span>{d.ly_do}</p>}
                    {d.chung_tu && <p className="mt-1">{/^https?:/i.test(d.chung_tu) ? <a href={d.chung_tu} target="_blank" rel="noopener noreferrer" className="text-nhan-dam hover:underline">Chứng từ</a> : <span className="text-muc-2">Chứng từ: {d.chung_tu}</span>}</p>}
                    {d.quyet_dinh && <p className="mt-1 rounded-nho bg-giay-tram px-2 py-1 text-muc-2"><span className="text-muc-3">Quyết định / yêu cầu: </span>{d.quyet_dinh}</p>}
                    {d.trang_thai === "da_duyet" && (d.ns_khoan_id || d.viec_id) && (
                      <p className="mt-1 text-muc-2">Đã gắn: {d.ns_khoan_id && (xemTien ? <Link className="text-nhan-dam hover:underline" href="/marketing/quan-tri/ngan-sach">{tenNs.get(d.ns_khoan_id) ?? "khoản ngân sách"}</Link> : "khoản ngân sách")}
                        {d.ns_khoan_id && d.viec_id && " · "}{d.viec_id && <Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec/${d.viec_id}`}>{tenViec.get(d.viec_id) ?? "việc"}</Link>}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {minh && suaDuocDeXuat(d.trang_thai) && ng.sua && <NutHop kieu="chu" nhan={d.trang_thai === "can_bo_sung" ? "Bổ sung & gửi lại" : "Sửa"} tieuDe={`Sửa ${d.ma}`} an={{ id: d.id }} action={luuDeXuat} truong={truong} rong
                        giaTri={{ loai: d.loai, tieu_de: d.tieu_de, noi_dung: d.noi_dung ?? "", chi_phi: d.chi_phi == null ? "" : String(d.chi_phi), ly_do: d.ly_do ?? "", chung_tu: d.chung_tu ?? "", cap_duyet: d.cap_duyet, chien_dich_id: d.chien_dich_id ?? "", ke_hoach_id: d.ke_hoach_id ?? "", gui: "1" }} />}
                      {minh && d.trang_thai === "nhap" && <NutHop kieu="chu" nhan="Gửi duyệt" tieuDe={`Gửi duyệt ${d.ma}?`} an={{ id: d.id, den: "da_gui" }} action={chuyenDeXuat} xacNhan="Gửi tới người duyệt theo cấp đã chọn." />}
                      {minh && suaDuocDeXuat(d.trang_thai) && <NutHop kieu="chu" nguy nhan="Huỷ" tieuDe={`Huỷ ${d.ma}?`} an={{ id: d.id, den: "huy" }} action={chuyenDeXuat} xacNhan="Huỷ đề xuất này?" />}
                      {duyet && <NutHop kieu="chu" nhan={minh ? "Tự duyệt" : "Duyệt"} tieuDe={`Duyệt ${d.ma}`} an={{ id: d.id, den: "da_duyet" }} action={chuyenDeXuat} truong={[{ ten: "ghi_chu", nhan: "Ghi chú quyết định (không bắt buộc)", loai: "nhieu_dong", rong: true }]} />}
                      {duyet && <NutHop kieu="chu" nhan="Yêu cầu bổ sung" tieuDe={`Yêu cầu bổ sung ${d.ma}`} an={{ id: d.id, den: "can_bo_sung" }} action={chuyenDeXuat} truong={[{ ten: "ghi_chu", nhan: "Cần bổ sung gì", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                      {duyet && <NutHop kieu="chu" nguy nhan="Từ chối" tieuDe={`Từ chối ${d.ma}`} an={{ id: d.id, den: "tu_choi" }} action={chuyenDeXuat} truong={[{ ten: "ghi_chu", nhan: "Lý do từ chối", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                      {d.trang_thai === "da_gui" && minh && <span className="text-[12.5px] text-muc-3">Đang chờ {d.cap_duyet === "chu" ? "Sếp" : "quản lý Marketing"} duyệt.</span>}
                      {duocGanDeXuat(d, ng) && <NutHop kieu="chu" nhan="Gắn khoản / việc" tieuDe={`Gắn liên kết cho ${d.ma}`} an={{ id: d.id }} action={ganDeXuat} xacNhan="Chỉ lưu liên kết: không đổi số ngân sách, không tạo phiếu chi."
                        giaTri={{ ns_khoan_id: d.ns_khoan_id ?? "", viec_id: d.viec_id ?? "" }}
                        truong={[
                          ...(xemTien ? [{ ten: "ns_khoan_id", nhan: "Khoản ngân sách", loai: "chon" as const, luaChon: [{ gia_tri: "", nhan: "—" }, ...(ns ?? []).map((k) => ({ gia_tri: k.id, nhan: `${k.ma} · ${k.ten} (${k.thang.slice(5, 7)}/${k.thang.slice(0, 4)})` }))] }] : []),
                          { ten: "viec_id", nhan: "Việc", loai: "chon", luaChon: [{ gia_tri: "", nhan: "—" }, ...(vs ?? []).map((v) => ({ gia_tri: v.id, nhan: `${v.ma} · ${v.tieu_de}` }))] },
                        ]} />}
                    </div>
                    {!!lichSu.length && (
                      <details className="mt-2 text-[12.5px] text-muc-2"><summary className="cursor-pointer text-muc-3">Lịch sử ({lichSu.length})</summary>
                        <ul className="mt-1 grid gap-0.5">{lichSu.map((l, i) => <li key={i}>{ngayGioVN(l.luc)} · {tenLs.get(l.nguoi_id ?? "") ?? "—"} · {l.tu_trang_thai ? `${TT_DE_XUAT[l.tu_trang_thai]?.ten ?? l.tu_trang_thai} → ` : ""}{TT_DE_XUAT[l.den_trang_thai ?? ""]?.ten ?? l.den_trang_thai}{l.ghi_chu && ` · ${l.ghi_chu}`}</li>)}</ul>
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Khoi>
      )}
    </div>
  );
}

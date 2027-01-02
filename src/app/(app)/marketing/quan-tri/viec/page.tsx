import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { Tab } from "@/components/ui/Tab";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { tenChienDich } from "@/lib/ten-chien-dich";
import { LOAI_VIEC, THE_VIEC, TT_VIEC, UU_TIEN, laMaThe, laQuanTriPhong, locThe, quaHan, xemCaPhong } from "@/lib/mkt-quan-tri";
import { bayGio, layChan, layViec, nguoiThaoTac, nhanSuMkt, tenNguoi, trongKy, type Viec } from "@/lib/mkt-quan-tri-db";
import { luuViec } from "../actions";
import { BoLoc, ChuaBat, truongViec } from "../ui";

export const metadata = { title: "Điều phối việc · Marketing" };
type SP = { tab?: string; the?: string; nguoi?: string; cd?: string; loai?: string; tu?: string; den?: string; nguon?: string; cn?: string };
const TAB = { dang_mo: "Đang mở", cho_nt: "Đã duyệt, chờ nghiệm thu", da_nt: "Đã nghiệm thu", tat_ca: "Tất cả" } as const;
type MaTab = keyof typeof TAB;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;

/** Điều phối việc (đặc tả 4.1): quản trị / người duyệt thấy cả phòng; nhân sự thấy việc mình làm, giao, duyệt. `?the=` mở đúng danh sách của thẻ ở Tổng quan. */
export default async function TrangDieuPhoi({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, ng = await nguoiThaoTac(nd), bay = bayGio(), hom = homNayHCM();
  const tu = sp.tu && NGAY.test(sp.tu) ? sp.tu : "", den = sp.den && NGAY.test(sp.den) ? sp.den : "";
  const [{ coBang, ds: tatCa }, nhanSu, { data: cd }] = await Promise.all([
    layViec(ng, { nguoi: sp.nguoi || undefined, chienDich: sp.cd || undefined, loai: sp.loai || undefined, chiNhanh: nd.chiNhanhId ?? (sp.cn || undefined), nguon: sp.nguon === "outsource" || sp.nguon === "noi_bo" ? sp.nguon : undefined }),
    nhanSuMkt(), sb().from("chien_dich").select("id, ten, ma").order("tao_luc", { ascending: false }).limit(300),
  ]);
  const ds = tu && den ? tatCa.filter((v) => trongKy(v, tu, den)) : tatCa;
  const chan = await layChan(ds.map((v) => v.id));
  const the = laMaThe(sp.the) ? sp.the : null;
  const tabDs: Record<MaTab, Viec[]> = {
    dang_mo: ds.filter((v) => !["da_duyet", "hoan_thanh", "huy"].includes(v.trang_thai)), cho_nt: ds.filter((v) => v.trang_thai === "da_duyet"),
    da_nt: ds.filter((v) => v.trang_thai === "hoan_thanh"), tat_ca: ds,
  };
  const tab: MaTab = sp.tab && sp.tab in TAB ? (sp.tab as MaTab) : "dang_mo";
  const hien = the ? locThe(ds, the, bay, chan) : tabDs[tab];
  const ten = await tenNguoi(hien.map((v) => v.nguoi_lam_id));
  const tenCd = new Map((cd ?? []).map((c) => [c.id, tenChienDich(c.ten)]));
  const loc = { nguoi: sp.nguoi, cd: sp.cd, loai: sp.loai, tu, den, nguon: sp.nguon, cn: sp.cn };
  const them = Object.entries(loc).filter(([, v]) => v).map(([k, v]) => `&${k}=${encodeURIComponent(v!)}`).join("");
  const truong = truongViec({ nhanSu, chienDich: (cd ?? []).map((c) => ({ id: c.id, ten: tenChienDich(c.ten) })), viecCha: tatCa.filter((v) => !v.viec_cha_id && v.trang_thai !== "huy").slice(0, 300), quanTri: laQuanTriPhong(ng) });
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe={xemCaPhong(ng) ? "Điều phối việc" : "Việc của tôi"}
        phu="Duyệt là bản bàn giao đạt để qua bước sau; Nghiệm thu là thành phẩm cuối đúng brief, lúc đó mới ghi KPI. Quá hạn và bị chặn tự tính, không chỉnh tay.">
        {coBang && coQuyen(nd, "mkt.sua") && <NutHop nhan="Tạo việc" tieuDe="Tạo việc Marketing" truong={truong} action={luuViec} giaTri={{ loai: "content", uu_tien: "thuong", bat_buoc: "1", cap_nghiem_thu: "quan_ly" }} rong />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng việc Marketing (mkt_viec) chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0486)." />}
      <BoLoc action="/marketing/quan-tri/viec" giu={{ tab: the ? undefined : tab, the: the ?? undefined, cn: sp.cn }} nutXoa="/marketing/quan-tri/viec" o={[
        { ten: "tu", nhan: "Từ ngày", loai: "ngay", gt: tu }, { ten: "den", nhan: "Đến ngày", loai: "ngay", gt: den },
        { ten: "nguoi", nhan: "Nhân sự", loai: "chon", gt: sp.nguoi, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))] },
        { ten: "cd", nhan: "Chiến dịch", loai: "chon", gt: sp.cd, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...(cd ?? []).map((c) => ({ gia_tri: c.id, nhan: tenChienDich(c.ten) }))] },
        { ten: "loai", nhan: "Loại việc", loai: "chon", gt: sp.loai, lc: [{ gia_tri: "", nhan: "Tất cả" }, ...Object.entries(LOAI_VIEC).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))] },
        { ten: "nguon", nhan: "Nội bộ / outsource", loai: "chon", gt: sp.nguon, lc: [{ gia_tri: "", nhan: "Tất cả" }, { gia_tri: "noi_bo", nhan: "Nội bộ" }, { gia_tri: "outsource", nhan: "Outsource" }] },
      ]} />
      {the ? (
        <p className="mb-3 text-[13.5px] text-muc-2">Đang xem thẻ <b>{THE_VIEC[the]}</b> ({hien.length} việc). <Link className="text-nhan-dam hover:underline" href={`/marketing/quan-tri/viec?tab=dang_mo${them}`}>Về danh sách theo tab</Link></p>
      ) : (
        <Tab goc="/marketing/quan-tri/viec" dang={tab} them={them} muc={(Object.keys(TAB) as MaTab[]).map((m) => ({ ma: m, ten: `${TAB[m]} (${tabDs[m].length})` }))} />
      )}
      <Bang noi duLieu={hien.slice(0, 500)} khoa={(v) => v.id} hrefDong={(v) => `/marketing/quan-tri/viec/${v.id}`} trong={coBang ? "Không có việc nào ở mục này." : "Chưa có dữ liệu, chờ bật phân hệ."}
        cot={[
          { nhan: "Việc", chinh: true, hienThi: (v) => <div className="font-medium">{v.tieu_de}<div className="text-[12.5px] font-normal text-muc-3">{v.ma} · {LOAI_VIEC[v.loai as keyof typeof LOAI_VIEC] ?? v.loai}{v.chien_dich_id && ` · ${tenCd.get(v.chien_dich_id) ?? ""}`}{v.doi_tac_id && " · Outsource"}</div></div> },
          { nhan: "Phụ trách", hienThi: (v) => (v.nguoi_lam_id ? ten.get(v.nguoi_lam_id) ?? "" : <span className="text-muc-3">Chưa giao</span>) },
          { nhan: "Hạn", hienThi: (v) => <span className={quaHan(v, bay) ? "font-medium text-loi" : ""}>{v.han ? ngayVN(v.han) : "—"}{quaHan(v, bay) && " · quá hạn"}{v.han && v.han_goc && v.han !== v.han_goc && <span className="block text-[12px] text-muc-3">hạn gốc {ngayVN(v.han_goc)}</span>}</span> },
          { nhan: "Ưu tiên", hienThi: (v) => UU_TIEN[v.uu_tien as keyof typeof UU_TIEN] ?? v.uu_tien },
          { nhan: "Trạng thái", hienThi: (v) => <div className="flex flex-wrap gap-1"><NhanTrangThai kieu={TT_VIEC[v.trang_thai]?.kieu}>{TT_VIEC[v.trang_thai]?.ten ?? v.trang_thai}</NhanTrangThai>{chan.has(v.id) && <NhanTrangThai kieu="loi">Bị chặn</NhanTrangThai>}{v.cap_nghiem_thu === "chu" && <NhanTrangThai kieu="cho">Cấp cuối</NhanTrangThai>}</div> },
        ]} />
      {hien.length > 500 && <p className="mt-3 text-[13px] text-muc-3">Đang hiện 500 việc đầu.</p>}
      <p className="mt-3 text-[12.5px] text-muc-3">Hôm nay {ngayVN(hom)}. Việc tính theo kỳ: hạn trong kỳ, việc chưa có hạn tạo trong kỳ, và việc còn mở đã quá hạn từ trước.</p>
    </div>
  );
}

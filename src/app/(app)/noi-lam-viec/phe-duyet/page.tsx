import Link from "next/link";
import { yeuCauNoiBo } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayCuaIso, ngayVN, tienVN } from "@/lib/dinh-dang";
import { LOAI_DX, TT_DX } from "@/lib/de-xuat";
import { LOAI_PHIEU, LOAI_NGHI, TT_PHIEU } from "@/lib/nhan-su";
import { TT_DON } from "@/app/(app)/kho-mua-sam/mua-hang/page";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import type { Database } from "@/lib/supabase/database.types";
import { Tab } from "@/components/ui/Tab";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { buocHienTai, kiemTraDuyet, moTaNguoiDuyet, soTienBangChu, type BuocDuyet } from "@/lib/quy-trinh-duyet";
import { coNguoiGiuChucDanhFn, taiBuocDeXuat } from "@/lib/quy-trinh-duyet-server";
import { luaChonKhoan, nhanKhoan } from "@/lib/danh-muc-chi";
import { duyetDeXuat, tuChoiDeXuat, traVeBoSungDeXuat, chiTheoDeXuat, lapDonMuaTuDeXuat, luuButToanDeXuat, dongHoSoDeXuat } from "../actions";
import { duyetDonMua, tuChoiDonMua } from "@/app/(app)/kho-mua-sam/actions";
import { duyetPhieuHr, tuChoiPhieuHr } from "@/app/(app)/nhan-su/actions";
import { duyetYeuCauThe, huyYeuCauThe, tuChoiYeuCauThe } from "@/app/(app)/the/xin-dieu-chinh-actions";
import { NHAN_LOAI_XIN_THE, TT_XIN_THE, type LoaiXinThe } from "@/lib/xin-dieu-chinh-the";

type But = { no?: string; co?: string; so_tien?: number; doi_tuong?: string | null };
type Dong = {
  khoa: string; nguon: "dx" | "dm" | "hr" | "the"; soNgay?: number; id: string; ma: string; loai: string; tieuDe: string; nguoiGui: string | null; chiNhanh: string; tien: number | null;
  tt: string; ttTen: string; kieu: "tot" | "cho" | "loi" | "tram"; luc: string; han: string | null; ly: string | null; loaiDx?: string; quy?: string | null; buoc?: BuocDuyet[]; goc?: Database["public"]["Tables"]["de_xuat"]["Row"]; theId?: string;
};

const TAB = [
  { ma: "tat-ca", ten: "Tất cả" }, { ma: "hr", ten: "Nghỉ phép · OT · HR" }, { ma: "cho-duyet", ten: "Chờ tôi duyệt" }, { ma: "cho-thuc-hien", ten: "Chờ thực hiện" }, { ma: "cho-dong", ten: "Chờ đóng hồ sơ" },
  { ma: "toi-gui", ten: "Tôi đã gửi" }, { ma: "da-xu-ly", ten: "Đã xử lý" }, { ma: "tu-choi", ten: "Bị từ chối" },
];

/** Tiến trình các bước duyệt: ✓ đã duyệt (ai), ● đang chờ, ○ chưa tới lượt, ✕ từ chối. */
function ChuoiBuoc({ buoc, ten }: { buoc: BuocDuyet[]; ten: Map<string, string> }) {
  const hom = homNayHCM();
  return (
    <ol className="mt-1.5 space-y-0.5 text-[12.5px] leading-snug text-muc-3">
      {buoc.map((b) => {
        const hien = b.trang_thai === "cho" && buocHienTai(buoc)?.id === b.id;
        const dau = b.trang_thai === "da_duyet" ? "✓" : b.trang_thai === "tu_choi" ? "✕" : hien ? "●" : "○";
        return (
          <li key={b.id} className={b.trang_thai === "tu_choi" ? "text-loi" : hien ? "font-medium text-muc" : ""}>
            {dau} {b.ten}
            {b.nguoi_id ? ` · ${ten.get(b.nguoi_id) ?? ""}${b.duyet_thay ? " (duyệt thay)" : ""}` : hien ? ` · ${moTaNguoiDuyet(b)}` : ""}
            {hien && b.han_xu_ly && b.han_xu_ly < hom ? <span className="text-loi"> · quá hạn</span> : null}
          </li>
        );
      })}
    </ol>
  );
}

export default async function TrangPheDuyet({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const nd = await yeuCauNoiBo();
  const duyetDx = coQuyen(nd, "dexuat.duyet"), duyetDm = coQuyen(nd, "mua.duyet"), chi = coQuyen(nd, "quy.ghi"), lapDon = coQuyen(nd, "mua.tao");
  const duyetHr = coQuyen(nd, "nghi.duyet"), xemHr = duyetHr || coQuyen(nd, "cong.xem");
  const xemHet = duyetDx || chi || lapDon || duyetDm;
  // Yêu cầu điều chỉnh thẻ (0443): người có the.dieuchinh (kế toán hoặc quản lý) thấy và duyệt cả chi nhánh; người khác chỉ thấy yêu cầu mình gửi.
  const duyetThe = coQuyen(nd, "the.dieuchinh");
  const { tab: t } = await searchParams;
  const tab = TAB.some((x) => x.ma === t) ? t! : "tat-ca";
  const db = sb();
  let qx = db.from("de_xuat").select("*").order("tao_luc", { ascending: false }).limit(300);
  if (!xemHet) qx = qx.eq("nguoi_gui_id", nd.nhanVienId);
  else if (nd.chiNhanhId) qx = qx.eq("chi_nhanh_id", nd.chiNhanhId);
  let qm = db.from("don_mua").select("*").in("trang_thai", ["cho_duyet", "da_duyet", "dang_nhan", "da_nhan"]).order("tao_luc", { ascending: false }).limit(200);
  if (nd.chiNhanhId) qm = qm.eq("chi_nhanh_id", nd.chiNhanhId);
  const coDm = coQuyen(nd, "mua.xem");
  const [{ data: dx }, { data: dm }, { data: hr }, { data: nv }, { data: cn }, { data: quy }, { data: ncc }, { data: ltc }] = await Promise.all([
    qx, coDm ? qm : Promise.resolve({ data: [] as never[] }),
    (xemHr ? db.from("phieu_hr").select("*").order("tao_luc", { ascending: false }).limit(300) : db.from("phieu_hr").select("*").or(`nhan_vien_id.eq.${nd.nhanVienId},nguoi_gui_id.eq.${nd.nhanVienId}`).order("tao_luc", { ascending: false }).limit(100)),
    db.from("nhan_vien").select("id, ho_ten, chi_nhanh_id, chuc_danh_tai_chinh"), db.from("chi_nhanh").select("id, ten"),
    chi ? db.from("quy").select("id, ten, chi_nhanh_id").eq("hoat_dong", true).order("ten") : Promise.resolve({ data: [] }),
    lapDon ? db.from("nha_cung_cap").select("id, ten").eq("hoat_dong", true).order("ten") : Promise.resolve({ data: [] }),
    chi ? db.from("loai_thu_chi").select("id, ten, hang_muc, thu_tu, hoat_dong").eq("huong", "chi").eq("he_thong", false) : Promise.resolve({ data: [] }),
  ]);
  const { data: tkKt } = chi ? await db.from("tai_khoan_ke_toan").select("so_hieu, ten").eq("hoat_dong", true).order("so_hieu") : { data: [] as { so_hieu: string; ten: string }[] };
  const buocTheoDx = await taiBuocDeXuat((dx ?? []).map((r) => r.id));
  const coGiu = await coNguoiGiuChucDanhFn();
  const chucDanhToi = (nv ?? []).find((n) => n.id === nd.nhanVienId)?.chuc_danh_tai_chinh ?? null;
  let qt = db.from("the_yeu_cau_dieu_chinh").select("*").order("xin_luc", { ascending: false }).limit(200);
  if (!duyetThe) qt = qt.eq("nguoi_xin_id", nd.nhanVienId);
  else if (nd.chiNhanhId) qt = qt.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data: ycThe } = await qt;
  const idsThe = [...new Set((ycThe ?? []).map((y) => y.the_id))];
  const { data: theYc } = idsThe.length ? await db.from("the_khach").select("id, ma, khach_id").in("id", idsThe) : { data: [] as { id: string; ma: string; khach_id: string }[] };
  const idsKhYc = [...new Set((theYc ?? []).map((x) => x.khach_id))];
  const { data: khYc } = idsKhYc.length ? await db.from("khach_hang").select("id, ho_ten, ma").in("id", idsKhYc) : { data: [] as { id: string; ho_ten: string; ma: string }[] };
  const theCua = new Map((theYc ?? []).map((x) => [x.id, x])), khCua = new Map((khYc ?? []).map((k) => [k.id, k]));
  const ids = (dm ?? []).map((d) => d.id);
  const { data: dong } = ids.length ? await db.from("don_mua_dong").select("don_mua_id, so_luong, don_gia").in("don_mua_id", ids) : { data: [] };
  const tongDm = new Map<string, number>();
  for (const d of dong ?? []) tongDm.set(d.don_mua_id, (tongDm.get(d.don_mua_id) ?? 0) + Math.round(Number(d.so_luong) * Number(d.don_gia)));
  const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten])), tenCn = new Map((cn ?? []).map((c) => [c.id, c.ten]));

  const cnCua = new Map((nv ?? []).map((n) => [n.id, n.chi_nhanh_id]));
  const hrDong: Dong[] = (hr ?? []).filter((r) => !nd.chiNhanhId || !xemHr || cnCua.get(r.nhan_vien_id) === nd.chiNhanhId).map((r): Dong => ({
    khoa: `hr${r.id}`, nguon: "hr", id: r.id, ma: r.ma, loai: `Phiếu ${LOAI_PHIEU[r.loai].toLowerCase()}`, soNgay: Number(r.so_ngay),
    tieuDe: `${r.loai_nghi ? `${LOAI_NGHI[r.loai_nghi]} · ` : ""}${ngayVN(r.tu_ngay)}${r.den_ngay !== r.tu_ngay ? ` – ${ngayVN(r.den_ngay)}` : ""} · ${r.so_gio ? `${r.so_gio} giờ` : `${r.so_ngay} ngày`} — ${r.ly_do}${r.qua_han_bao_truoc ? " (báo trễ)" : ""}${r.vuot_han_muc ? " (quên chấm công quá 3 lần/tháng)" : ""}`,
    nguoiGui: r.nhan_vien_id, chiNhanh: tenCn.get(cnCua.get(r.nhan_vien_id) ?? "") ?? "", tien: null, tt: r.trang_thai, ttTen: TT_PHIEU[r.trang_thai].ten, kieu: TT_PHIEU[r.trang_thai].kieu, luc: r.tao_luc, han: null, ly: r.ly_do_duyet && r.trang_thai === "tu_choi" ? r.ly_do_duyet : null,
  }));
  const tatCa: Dong[] = [
    ...(dx ?? []).map((r): Dong => ({ khoa: `dx${r.id}`, nguon: "dx", id: r.id, ma: r.ma, loai: `Đề xuất ${LOAI_DX[r.loai as keyof typeof LOAI_DX].toLowerCase()}`, tieuDe: r.tieu_de, nguoiGui: r.nguoi_gui_id, chiNhanh: tenCn.get(r.chi_nhanh_id) ?? "", tien: r.so_tien, tt: r.trang_thai, ttTen: TT_DX[r.trang_thai].ten, kieu: TT_DX[r.trang_thai].kieu, luc: r.tao_luc, han: buocHienTai(buocTheoDx.get(r.id) ?? [])?.han_xu_ly ?? r.han_duyet, ly: r.ly_do, loaiDx: r.loai, buoc: buocTheoDx.get(r.id), goc: r })),
    ...(dm ?? []).map((r): Dong => ({ khoa: `dm${r.id}`, nguon: "dm", id: r.id, ma: r.ma, loai: "Đơn mua hàng", tieuDe: r.ghi_chu || "Đơn mua hàng", nguoiGui: r.nguoi_tao_id, chiNhanh: tenCn.get(r.chi_nhanh_id) ?? "", tien: tongDm.get(r.id) ?? 0, tt: r.trang_thai, ttTen: TT_DON[r.trang_thai].ten, kieu: TT_DON[r.trang_thai].kieu, luc: r.tao_luc, han: null, ly: r.ly_do })),
    ...hrDong,
    ...(ycThe ?? []).map((r): Dong => {
      const th = theCua.get(r.the_id), kh = th ? khCua.get(th.khach_id) : undefined;
      return { khoa: `the${r.id}`, nguon: "the", id: r.id, ma: r.ma, loai: `Điều chỉnh thẻ · ${NHAN_LOAI_XIN_THE[r.loai as LoaiXinThe] ?? r.loai}`, theId: r.the_id,
        tieuDe: `${th?.ma ?? "Thẻ"}${kh ? ` · ${kh.ho_ten} (${kh.ma})` : ""}${r.loai === "gia_han" ? ` · hạn ${ngayVN(r.han_cu) || "không hạn"} → ${ngayVN(r.han_moi)}` : ""} — ${r.ly_do}`,
        nguoiGui: r.nguoi_xin_id, chiNhanh: tenCn.get(r.chi_nhanh_id) ?? "", tien: null, tt: r.trang_thai, ttTen: TT_XIN_THE[r.trang_thai]?.ten ?? r.trang_thai, kieu: TT_XIN_THE[r.trang_thai]?.kieu ?? "tram", luc: r.xin_luc, han: null, ly: r.trang_thai === "tu_choi" ? r.ly_do_tu_choi : null };
    }),
  ].sort((a, b) => b.luc.localeCompare(a.luc));

  const toiDuyetDuocBuoc = (r: Dong) => {
    const hien = buocHienTai(r.buoc ?? []);
    if (!hien) return false;
    return kiemTraDuyet({ nguoi: { nhanVienId: nd.nhanVienId, vaiTro: nd.vaiTro, chucDanhTaiChinh: chucDanhToi }, nguoiGuiId: r.nguoiGui ?? "", buoc: hien, daDuyetBoi: new Set((r.buoc ?? []).filter((b) => b.trang_thai === "da_duyet" && b.nguoi_id).map((b) => b.nguoi_id as string)), coNguoiGiuChucDanh: coGiu }).loi === null;
  };
  const choToiDuyet = (r: Dong) => r.tt === "cho_duyet" && (r.nguon === "dx" && r.buoc?.length ? toiDuyetDuocBuoc(r) : (r.nguon === "dx" ? duyetDx : r.nguon === "hr" ? duyetHr : r.nguon === "the" ? duyetThe : duyetDm) && (r.nguoiGui !== nd.nhanVienId || nd.vaiTro === "ky_thuat")) && (r.nguon !== "hr" || (r.soNgay ?? 0) < 4 || r.loai !== "Phiếu nghỉ" || coQuyen(nd, "nghi.duyet_bgd"));
  const choThucHien = (r: Dong) => r.nguon === "dx" && r.tt === "da_duyet" && (r.loaiDx === "mua_sam" ? lapDon : chi);
  const choDong = (r: Dong) => r.nguon === "dx" && r.tt === "da_thuc_hien" && !r.goc?.dong_ho_so_luc && ["thanh_toan", "tam_ung", "hoan_ung"].includes(r.loaiDx ?? "");
  const daXuLy = (r: Dong) => ["da_duyet", "da_thuc_hien", "tu_choi", "huy", "dang_nhan", "da_nhan"].includes(r.tt) && !choThucHien(r) && !choDong(r);
  const loc: Record<string, (r: Dong) => boolean> = {
    "tat-ca": () => true, hr: (r) => r.nguon === "hr", "cho-duyet": choToiDuyet, "cho-thuc-hien": choThucHien, "cho-dong": choDong, "toi-gui": (r) => r.nguoiGui === nd.nhanVienId, "da-xu-ly": daXuLy, "tu-choi": (r) => r.tt === "tu_choi",
  };
  const dem = (ma: string) => tatCa.filter(loc[ma]).length;
  const hienThi = tatCa.filter(loc[tab]);
  const hom = homNayHCM();
  const lyDo = (nhan: string): Truong[] => [{ ten: "ly_do", nhan, loai: "nhieu_dong", batBuoc: true, rong: true }];

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/noi-lam-viec", nhan: "Nơi làm việc" }} tieuDe="Trung tâm phê duyệt" phu="Một nơi duy nhất duyệt đề xuất mua sắm, thanh toán, tạm ứng, đơn mua hàng và yêu cầu điều chỉnh thẻ. Duyệt xong thì thực hiện ngay tại đây: chi từ sổ quỹ hoặc lập đơn mua." />
      <HangChiSo muc={[{ nhan: "Chờ tôi duyệt", so: String(dem("cho-duyet")) }, { nhan: "Chờ thực hiện", so: String(dem("cho-thuc-hien")) }, { nhan: "Tôi đã gửi", so: String(dem("toi-gui")) }, { nhan: "Bị từ chối", so: String(dem("tu-choi")) }]} />
      <div className="mt-6" />
      <Tab muc={TAB.map((x) => ({ ma: x.ma, ten: `${x.ten} (${dem(x.ma)})` }))} dang={tab} goc="/noi-lam-viec/phe-duyet" />
      <Bang noi duLieu={hienThi} khoa={(r) => r.khoa} trong="Không có mục nào."
        cot={[
          { nhan: "Loại", chinh: true, hienThi: (r) => <div><div className="text-muc">{r.loai}</div><div className="text-[12.5px] text-muc-3">{r.ma}</div></div> },
          { nhan: "Nội dung", hienThi: (r) => <div><span className="text-muc">{r.tieuDe}</span>{r.ly && <div className="mt-0.5 text-[13px] text-loi">{r.ly}</div>}</div> },
          { nhan: "Người gửi", hienThi: (r) => <div>{ten.get(r.nguoiGui ?? "") ?? ""}<div className="text-[12.5px] text-muc-3">{r.chiNhanh} · {ngayVN(ngayCuaIso(r.luc))}</div></div> },
          { nhan: "Số tiền", phai: true, hienThi: (r) => (r.tien ? <div>{tienVN(r.tien)}<div className="max-w-[220px] text-[12px] leading-snug text-muc-3">{soTienBangChu(r.tien)}</div></div> : "") },
          { nhan: "Hạn", hienThi: (r) => (r.han && r.tt === "cho_duyet" ? <span className={r.han < hom ? "text-loi" : ""}>{ngayVN(r.han)}{r.han < hom ? " · quá hạn" : ""}</span> : r.tt === "da_duyet" && r.goc?.ngay_du_kien_chi ? <span className={r.goc.ngay_du_kien_chi < hom ? "text-loi" : ""}>Chi dự kiến {ngayVN(r.goc.ngay_du_kien_chi)}</span> : r.goc?.dong_ho_so_luc ? <span className="text-muc-3">Đã đóng hồ sơ</span> : "") },
          { nhan: "Trạng thái", hienThi: (r) => {
            const hien = buocHienTai(r.buoc ?? []);
            return <div><NhanTrangThai kieu={r.kieu}>{r.tt === "cho_duyet" && hien ? `Chờ: ${hien.ten}` : r.ttTen}</NhanTrangThai>{r.buoc?.length ? <ChuoiBuoc buoc={r.buoc} ten={ten} /> : null}</div>;
          } },
          { nhan: "", hienThi: (r) => {
            const nut = [];
            if (choToiDuyet(r)) {
              nut.push(<NutHop key="d" kieu="chu" nhan="Duyệt" tieuDe="Duyệt" xacNhan={`Duyệt ${r.ma}${r.tien ? ` · ${tienVN(r.tien)}` : ""}?`} moTa={r.nguon === "the" ? "Duyệt xong hệ thống làm ngay việc đã xin trên thẻ và ghi vào lịch sử thẻ." : undefined} action={r.nguon === "dx" ? duyetDeXuat : r.nguon === "hr" ? duyetPhieuHr : r.nguon === "the" ? duyetYeuCauThe : duyetDonMua} an={r.nguon === "dm" ? { don_id: r.id } : { id: r.id }} nhanLuu="Duyệt" />);
              if (r.nguon === "dx" && r.buoc?.length) nut.push(<NutHop key="b" kieu="chu" nhan="Trả về bổ sung" tieuDe="Trả về — cần bổ sung chứng từ" moTa="Phiếu quay về người lập kèm lý do. Người lập bổ sung rồi gửi lại, chuỗi duyệt chạy lại từ bước đầu." truong={lyDo("Cần bổ sung gì")} action={traVeBoSungDeXuat} an={{ id: r.id }} nhanLuu="Trả về" />);
              nut.push(<NutHop key="t" kieu="chu" nguy nhan="Từ chối" tieuDe="Từ chối" truong={lyDo("Lý do từ chối")} action={r.nguon === "dx" ? tuChoiDeXuat : r.nguon === "hr" ? tuChoiPhieuHr : r.nguon === "the" ? tuChoiYeuCauThe : tuChoiDonMua} an={r.nguon === "dm" ? { don_id: r.id } : { id: r.id }} nhanLuu="Từ chối" />);
            }
            if (choThucHien(r) && r.loaiDx !== "mua_sam") {
              const goc = (dx ?? []).find((x) => x.id === r.id), cnId = goc?.chi_nhanh_id;
              const khoanDx = goc?.loai_thu_chi_id ? (ltc ?? []).find((l) => l.id === goc.loai_thu_chi_id) ?? null : null;
              nut.push(<NutHop key="c" kieu="chu" nhan={r.loaiDx === "hoan_ung" ? "Thực hiện" : "Chi tiền"} tieuDe={`${r.loaiDx === "hoan_ung" ? "Thực hiện hoàn ứng" : "Chi tiền"} · ${r.ma}`} moTa={r.loaiDx === "hoan_ung" ? `${r.tieuDe} — chi thực tế ${tienVN(r.tien)}. Hệ thống so với khoản tạm ứng gốc: thiếu thì chi thêm, thừa thì thu lại vào quỹ, bằng nhau thì chỉ đóng.` : `${r.tieuDe} — ${tienVN(r.tien)}.${goc?.loai_thu_chi_id ? ` Khoản chi: ${khoanDx ? nhanKhoan(khoanDx) : goc.khoan_chi ?? ""} (lấy theo đề xuất).` : ""} Ghi một dòng chi vào sổ quỹ. Người duyệt không tự chi cùng đề xuất (trừ Kỹ thuật).`} action={chiTheoDeXuat} an={{ id: r.id }} giaTri={{ ngay: hom }} nhanLuu={r.loaiDx === "hoan_ung" ? "Thực hiện" : "Chi tiền"}
                truong={[{ ten: "quy_id", nhan: "Chi từ quỹ", loai: "chon", batBuoc: true, luaChon: (quy ?? []).filter((q) => q.chi_nhanh_id === cnId).map((q) => ({ gia_tri: q.id, nhan: q.ten })) },
                  ...(r.loaiDx === "hoan_ung" || r.loaiDx === "hoan_khach" || goc?.loai_thu_chi_id ? [] : [{ ten: "loai_thu_chi_id", nhan: "Khoản chi", loai: "chon" as const, batBuoc: true, luaChon: luaChonKhoan(ltc ?? []) }]), { ten: "ngay", nhan: "Ngày chi", loai: "ngay" },
                  ...(r.loaiDx !== "hoan_ung" && r.loaiDx !== "hoan_khach" && (nd.vaiTro === "ky_thuat" || coQuyen(nd, "ky.khoa")) ? [{ ten: "chap_nhan_vuot", nhan: "Chấp nhận nếu khoản chi vượt ngân sách tháng", loai: "gat" as const }] : [])]} />);
            }
            if (choThucHien(r) && r.loaiDx === "mua_sam") {
              nut.push(<NutHop key="l" kieu="chu" nhan="Lập đơn mua" tieuDe={`Lập đơn mua · ${r.ma}`} moTa="Tạo đơn mua nháp từ đề xuất này; thêm hàng và gửi duyệt ở màn Mua hàng." action={lapDonMuaTuDeXuat} an={{ id: r.id }} nhanLuu="Lập đơn"
                truong={[{ ten: "ncc_id", nhan: "Nhà cung cấp", loai: "chon", batBuoc: true, luaChon: (ncc ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ten })) }]} />);
            }
            if (r.nguon === "dx" && chi && r.goc && !r.goc.dong_ho_so_luc && ["da_duyet", "da_thuc_hien"].includes(r.tt) && ["thanh_toan", "tam_ung", "hoan_ung"].includes(r.loaiDx ?? "")) {
              const bt = (r.goc.but_toan ?? {}) as { ghi_nhan?: But; thanh_toan?: But };
              const tkLua = (tkKt ?? []).map((t) => ({ gia_tri: t.so_hieu, nhan: `${t.so_hieu} · ${t.ten}` }));
              const t = (ten: string, nhan: string): Truong => ({ ten, nhan, loai: "chon", batBuoc: true, luaChon: tkLua });
              nut.push(<NutHop key="bt" kieu="chu" nhan={r.goc.but_toan ? "Sửa bút toán" : "Bút toán"} tieuDe={`Bút toán Nợ/Có · ${r.ma}`} moTa="Kế toán điền như phiếu 'có bút toán' bên Lark: ghi nhận chi phí/tạm ứng, rồi ghi nhận thanh toán. Cần có đủ hai bút toán mới đóng được hồ sơ." action={luuButToanDeXuat} an={{ id: r.id }} nhanLuu="Lưu bút toán"
                giaTri={{ ghi_nhan_no: bt.ghi_nhan?.no ?? "", ghi_nhan_co: bt.ghi_nhan?.co ?? "", ghi_nhan_so_tien: bt.ghi_nhan?.so_tien ?? r.tien ?? "", ghi_nhan_doi_tuong: bt.ghi_nhan?.doi_tuong ?? ten.get(r.nguoiGui ?? "") ?? "", thanh_toan_no: bt.thanh_toan?.no ?? "", thanh_toan_co: bt.thanh_toan?.co ?? "", thanh_toan_so_tien: bt.thanh_toan?.so_tien ?? r.tien ?? "", thanh_toan_doi_tuong: bt.thanh_toan?.doi_tuong ?? ten.get(r.nguoiGui ?? "") ?? "" }}
                truong={[t("ghi_nhan_no", "Ghi nhận chi phí · Nợ TK"), t("ghi_nhan_co", "Ghi nhận chi phí · Có TK"), { ten: "ghi_nhan_so_tien", nhan: "Số tiền (đ)", loai: "tien", batBuoc: true }, { ten: "ghi_nhan_doi_tuong", nhan: "Đối tượng", loai: "chu" },
                  t("thanh_toan_no", "Ghi nhận thanh toán · Nợ TK"), t("thanh_toan_co", "Ghi nhận thanh toán · Có TK"), { ten: "thanh_toan_so_tien", nhan: "Số tiền (đ)", loai: "tien", batBuoc: true }, { ten: "thanh_toan_doi_tuong", nhan: "Đối tượng", loai: "chu" }]} />);
              if (r.tt === "da_thuc_hien" && r.goc.but_toan) nut.push(<NutHop key="dh" kieu="chu" nhan="Đóng hồ sơ" tieuDe="Đóng hồ sơ" xacNhan={`Đóng hồ sơ ${r.ma}? Sau khi đóng không sửa được bút toán.`} action={dongHoSoDeXuat} an={{ id: r.id }} nhanLuu="Đóng hồ sơ" />);
            }
            if (r.nguon === "the" && r.tt === "cho_duyet" && r.nguoiGui === nd.nhanVienId) nut.push(<NutHop key="hy" kieu="chu" nguy nhan="Huỷ yêu cầu" tieuDe="Huỷ yêu cầu" xacNhan={`Huỷ yêu cầu ${r.ma}?`} action={huyYeuCauThe} an={{ id: r.id }} nhanLuu="Huỷ yêu cầu" />);
            if (r.nguon === "the" && r.theId) nut.push(<Link key="mt" href={`/the/${r.theId}`} className="text-[14px] text-nhan-dam hover:underline">Mở thẻ</Link>);
            if (r.nguon === "dm") nut.push(<Link key="m" href={`/kho-mua-sam/mua-hang/${r.id}`} className="text-[14px] text-nhan-dam hover:underline">Mở đơn</Link>);
            return nut.length ? <div className="flex flex-wrap items-center justify-end gap-1.5">{nut}</div> : null;
          } },
        ]} />
    </div>
  );
}

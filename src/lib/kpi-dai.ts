import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { chiNhanhHoatDong, tatCaChiNhanh } from "@/lib/chi-nhanh";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { dsDenHomQuaNho, layChiTieuNho, type DuLieuChiTieu } from "@/lib/kpi-chi-tieu";
import { BAT_XAC_NHAN_NGAY, NGUONG_DAU_THANG, mucXauNhat, tinhMoc, type Muc, type MucTieuThang } from "@/lib/kpi-chi-tieu-tinh";
import { layCayGiao } from "@/lib/kpi-giao";
import { xacNhanCuaToi, type XacNhanCuaToi } from "@/lib/kpi-xac-nhan";
import { NHAN_CAP, lamPhang, tienDoThang, tomTatPhong, type Cap, type Nut } from "@/lib/kpi-giao-tinh";
import { gonMoc, gopMoc, thangChuaDat, tinhCaNam, type MocGon } from "@/lib/kpi-dai-tinh";
import type { NguoiDung } from "@/lib/auth";
import { coDoanhSoTong, coQuyen } from "@/lib/quyen";
import { layChipChecklist, type ChipChecklist } from "@/lib/checklist";
import { phutHienTaiVN } from "@/lib/jd-checklist-tinh";

/**
 * Dữ liệu cho dải KPI đầu trang (mọi vai), khối KPI lớn ở trang chủ và timeline cả năm.
 * RẺ: toàn bộ phần của CHI NHÁNH nằm trong MỘT bản nhớ đệm 60 giây theo (chi nhánh, ngày), tag "kpi-muc-tieu" (mọi thao tác lưu chỉ tiêu đều xoá tag này nên không bao giờ cũ sau khi sửa).
 * Nhớ đệm nóng thì mỗi lượt gọi chỉ còn MỘT truy vấn nhỏ theo khoá chính (người này đã bấm "Đã xem" hôm nay chưa).
 * Chỉ ĐỌC, không gửi tin ra ngoài.
 */

export type DaiKpi = { bat: false } | {
  bat: true; daXem: boolean; mau: Muc; coTien: boolean; coXemBaoCao: boolean;
  /** Của riêng người này (null = không có chỉ tiêu tháng cá nhân). */
  toi: null | { ngay: MocGon; thang: MocGon; quy: MocGon; nam: MocGon};
  /** Nút phạm vi của người này: Công ty (Chủ/Kỹ thuật/Kế toán), Chi nhánh (Giám đốc và mọi người còn lại), Phòng (trưởng phòng). Tên trường giữ là `cn` cho gọn. */
  cn: { ten: string; ghiChu: string | null; nhieuCn: boolean; ngay: MocGon; thang: MocGon; nam: MocGon };
  cap: Cap; capNhan: string;
  /** % phòng của chính người này (chỉ phần trăm), khi họ thuộc một phòng và dải chưa ở cấp phòng/công ty. */
  phongToi: { ten: string; pct: number | null; mau: Muc } | null;
  /** Chip bấm xuống cấp dưới (công ty → chi nhánh → phòng → người). */
  con: { ten: string; pct: number | null; mau: Muc; href: string }[];
  /** Chỉ tiêu tháng này của người này + đã xác nhận chưa (null = không có chỉ tiêu cá nhân). Một chạm "Xác nhận đã nhận & cam kết" ở dải. */
  xacNhan: XacNhanCuaToi | null;
  /** Số nút chưa giao chỉ tiêu tháng này thuộc trách nhiệm của người này (null = không phải người giao). */
  chuaGiao: number | null; hrefGiao: string;
  namInfo: { nam: number; thangHienTai: number; soThangChuaDat: number; chuaCoChiTieuNam: boolean };
  href: string; hrefNam: string;
  /** Checklist công việc HÔM NAY của riêng người này (null = không có checklist theo vai hoặc lỗi đọc). Tính riêng từng người, ngoài bản nhớ đệm chi nhánh. */
  checklist: ChipChecklist | null;
};

const tenCnDe = (ds: { id: string; ten: string }[], id: string) => ds.find((c) => c.id === id)?.ten ?? "Chi nhánh";

/** Dải đầu trang cho MỌI người đăng nhập (trừ Nhà đầu tư). Số tiền tuyệt đối của chi nhánh chỉ có khi người xem có quyền baocao.xem VÀ baocao.tong (che ở đây, không phải ở giao diện). */
export async function layDaiKpi(nd: NguoiDung): Promise<DaiKpi> {
  const tat: DaiKpi = { bat: false };
  if (!BAT_XAC_NHAN_NGAY || nd.phaiDoiMatKhau || nd.vaiTro === "nha_dau_tu") return tat;
  const hom = homNayHCM();
  const [hoatDong, moi] = await Promise.all([chiNhanhHoatDong(), tatCaChiNhanh()]);
  const namHom = Number(hom.slice(0, 4)), thangHom = Number(hom.slice(5, 7));
  const { raw, v, goc, chuaGiaoCuaToi } = await layCayGiao(nd, namHom, thangHom).catch(() => ({ raw: null, v: null, goc: [] as Nut[], chuaGiaoCuaToi: 0 }));
  const laCtY = !!v && (v.quyen.includes("hethong.phanquyen") || v.vaiTro === "ke_toan");
  const laGd = !!v && v.nhomHh === "gd_chi_nhanh";
  const pbTruong = v && !laCtY && !laGd ? v.truongPhongIds[0] ?? null : null;
  const cnRieng = raw?.nv.find((x) => x.id === nd.nhanVienId)?.cnId ?? null;
  const cap: Cap = laCtY ? "cong_ty" : pbTruong ? "phong" : "chi_nhanh";
  const phamVi = laCtY ? hoatDong.map((c) => c.id) : nd.chiNhanhId ? [nd.chiNhanhId] : (laGd || pbTruong) && cnRieng ? [cnRieng] : hoatDong.map((c) => c.id);
  if (!phamVi.length) return tat;
  const ungVien = [...new Set([...phamVi, ...nd.dsCoSo.map((c) => c.chiNhanhId)])];
  const [dls, xn] = await Promise.all([
    Promise.all(ungVien.map((c) => layChiTieuNho(c, hom).catch(() => null))),
    sb().from("kpi_xac_nhan_ngay").select("ngay").eq("nhan_vien_id", nd.nhanVienId).eq("ngay", hom).maybeSingle(),
  ]);
  const co = new Map<string, DuLieuChiTieu>();
  ungVien.forEach((c, i) => { const d = dls[i]; if (d) co.set(c, d); });
  const dsPv = phamVi.map((c) => co.get(c)).filter((d): d is DuLieuChiTieu => !!d);
  if (!dsPv.length) return tat;

  const coTien = coQuyen(nd, "baocao.xem") && coDoanhSoTong(nd);  // số tiền tuyệt đối của cả chi nhánh = doanh số tổng (Tư vấn có "baocao.ds_tong" từ 18/12/2026)
  let toi: Extract<DaiKpi, { bat: true }>["toi"] = null;
  for (const d of co.values()) {
    if (!d.coChiTieuThang.includes(nd.nhanVienId)) continue;
    const x = d.kq.nguoi.find((n) => n.id === nd.nhanVienId);
    if (x) { toi = { ngay: gonMoc(x.ngay, true), thang: gonMoc(x.thang, true), quy: gonMoc(x.quy, true), nam: gonMoc(x.nam, true) }; break; }
  }
  // Chỉ tiêu tháng của chính mình (lấy từ bản nhớ đệm đã có) + dấu xác nhận (một truy vấn nhỏ theo khoá chính).
  const mtToi: { cnId: string; mucTieu: number }[] = [];
  for (const d of co.values()) { const m = d.mtThang[thangHom]?.nv[nd.nhanVienId] ?? 0; if (m > 0) mtToi.push({ cnId: d.cn, mucTieu: m }); }
  const xacNhan = (await xacNhanCuaToi(nd.nhanVienId, namHom, thangHom, mtToi).catch(() => []))[0] ?? null;
  const checklist = await layChipChecklist(nd.nhanVienId, nd.chiNhanhId, hom, phutHienTaiVN()).catch(() => null);
  const nhieu = dsPv.length > 1;
  let ngay = nhieu ? gopMoc(dsPv.map((d) => d.kq.cn.ngay)) : dsPv[0].kq.cn.ngay;
  let thang = nhieu ? gopMoc(dsPv.map((d) => d.kq.cn.thang)) : dsPv[0].kq.cn.thang;
  const nam = nhieu ? gopMoc(dsPv.map((d) => d.kq.cn.nam)) : dsPv[0].kq.cn.nam;
  const nutPhang = lamPhang(goc);
  let tenPv = nhieu ? "Tất cả chi nhánh" : tenCnDe(moi, dsPv[0].cn);
  let capGhi: string | null = null, nutGoc: Nut | undefined;
  if (cap === "cong_ty") {
    tenPv = "Toàn công ty"; nutGoc = nutPhang.find((x) => x.cap === "cong_ty");
    if (raw?.mtCongTy != null && raw.mtCongTy > 0) {
      // Chỉ tiêu công ty đã giao: thực đạt = cộng MỌI chi nhánh đang hoạt động; tiến độ theo thời gian của tháng.
      thang = tinhMoc({ chiTieu: raw.mtCongTy, thuc: dsPv.reduce((s, d) => s + d.kq.cn.thang.thuc, 0), luyKe: raw.mtCongTy * tienDoThang(namHom, thangHom, hom, dsPv[0].kq.frac), conNgay: Math.max(...dsPv.map((d) => d.kq.cn.thang.conNgay)) });
      capGhi = "Chỉ tiêu tháng của công ty đã giao";
    }
  } else if (cap === "phong") {
    const dl = dsPv[0], pbId = pbTruong as string, hl = nutPhang.find((x) => x.cap === "phong" && x.pbId === pbId && x.cnId === dl.cn);
    nutGoc = hl; tenPv = hl ? `Phòng ${hl.ten}` : "Phòng của tôi";
    const nguoiPb = dl.kq.nguoi.filter((x) => x.pbId === pbId);
    const ct = hl?.hieuLuc ?? null, ctNgay = ct != null ? ct / dl.kq.ngayLam : null;
    ngay = tinhMoc({ chiTieu: ctNgay, thuc: nguoiPb.reduce((s, x) => s + x.ngay.thuc, 0), luyKe: (ctNgay ?? 0) * dl.kq.frac, conNgay: 0, nguongBatDau: 0.1 });
    const thucTh = nguoiPb.reduce((s, x) => s + x.thang.thuc, 0);
    thang = tinhMoc({ chiTieu: ct, thuc: thucTh, luyKe: (ct ?? 0) * tienDoThang(namHom, thangHom, hom, dl.kq.frac), conNgay: dl.thang === thangHom ? Math.max(0, dl.kq.ngayLam - dl.kq.ngayQua) : 0, nguongBatDau: NGUONG_DAU_THANG });
    capGhi = "Cả năm: số của chi nhánh";
  } else {
    nutGoc = nutPhang.find((x) => x.cap === "chi_nhanh" && x.cnId === dsPv[0].cn && !nhieu);
  }
  const con = (nutGoc?.con ?? []).map((c) => ({ ten: c.cap === "nhan_vien" || c.cap === "phong" ? c.ten : c.ten, pct: c.pct, mau: c.mau, href: `/bao-cao/kpi/giao-chi-tieu#nut-${c.khoa.replace(/:/g, "-")}` })).slice(0, 12);
  const tenCn = (id: string) => tenCnDe(moi, id);
  const coChiTieu = dsPv.filter((d) => d.kq.cn.thang.chiTieu != null);
  const ghiChu = capGhi ? capGhi : nhieu ? (coChiTieu.length ? `Cộng ${coChiTieu.length} chi nhánh có chỉ tiêu tháng này (${coChiTieu.map((d) => tenCn(d.cn)).join(", ")}); chi nhánh chưa đặt chỉ tiêu không tính` : "Chưa chi nhánh nào đặt chỉ tiêu tháng này") : null;
  const mtThangs: Record<number, MucTieuThang>[] = dsPv.map((d) => d.mtThang);
  return {
    bat: true, checklist, daXem: !!xn.data, coTien, coXemBaoCao: coTien,
    mau: toi ? mucXauNhat(toi.ngay.mau, toi.thang.mau) : mucXauNhat(ngay.mau, thang.mau),
    toi,
    cn: { ten: tenPv, ghiChu, nhieuCn: nhieu, ngay: gonMoc(ngay, coTien), thang: gonMoc(thang, coTien), nam: gonMoc(nam, coTien) },
    namInfo: { nam: dsPv[0].nam, thangHienTai: dsPv[0].thang, soThangChuaDat: thangChuaDat(mtThangs).length, chuaCoChiTieuNam: dsPv.every((d) => d.mtNam.cn == null) },
    xacNhan, cap, capNhan: NHAN_CAP[cap], con, phongToi: raw && cap === "chi_nhanh" ? ((p) => (p ? tomTatPhong(raw, dsPv[0].cn, p) : null))(raw.nv.find((x) => x.id === nd.nhanVienId)?.pbId ?? null) : null, chuaGiao: v && chuaGiaoCuaToi > 0 ? chuaGiaoCuaToi : null, hrefGiao: "/bao-cao/kpi/giao-chi-tieu",
    href: !toi && coTien ? "/bao-cao/kpi/theo-doi" : !toi && v && cap !== "chi_nhanh" ? "/bao-cao/kpi/giao-chi-tieu" : "/so-lieu-cua-toi",
    hrefNam: coTien ? `/bao-cao/kpi/theo-doi?nam=${dsPv[0].nam}#ca-nam` : "/so-lieu-cua-toi?ky=nam",
  };
}

const n = (x: unknown) => Number(x ?? 0) || 0;
const dsNgayNho = unstable_cache(async (cn: string, tu: string, den: string): Promise<Record<string, number>> => {
  const { data, error } = await sb().rpc("kpi_ds_theo_ngay", { p_cn: cn, p_tu: tu, p_den: den });
  if (error) throw new Error(error.message);
  const ra: Record<string, number> = {};
  for (const r of data ?? []) ra[r.ngay] = Math.round(n(r.doanh_so));
  return ra;
}, ["kpi-ngay-v1"], { revalidate: 300, tags: ["kpi-muc-tieu"] });

/** Dữ liệu timeline cả năm của một chi nhánh (năm hiện tại hoặc năm khác). Một lượt: chỉ tiêu 12 tháng + chỉ tiêu năm + doanh số 12 tháng (đã nhớ đệm) + thực thu hôm nay (nhớ đệm 60 giây). */
export async function layCaNam(cn: string, nam: number) {
  const db = sb();
  const hom = homNayHCM(), namHom = Number(hom.slice(0, 4)), thangHom = Number(hom.slice(5, 7));
  const den = nam < namHom ? `${nam}-12-31` : nam === namHom ? congNgay(hom, -1) : null;
  const [mtKq, mnKq, dsCn, dl] = await Promise.all([
    db.from("muc_tieu_doanh_so").select("thang, nhan_vien_id, muc_tieu, so_ngay_lam, ghi_chu").eq("chi_nhanh_id", cn).eq("nam", nam),
    db.from("muc_tieu_nam").select("nhan_vien_id, muc_tieu").eq("chi_nhanh_id", cn).eq("nam", nam),
    den ? dsDenHomQuaNho(nam, cn, den) : Promise.resolve({} as Record<number, Record<string, number>>),
    nam === namHom ? layChiTieuNho(cn, hom) : Promise.resolve(null),
  ]);
  for (const k of [mtKq, mnKq]) if (k.error) throw new Error(k.error.message);
  const mtThang: Record<number, MucTieuThang> = {};
  const soNgayLam: Record<number, number | null> = {}, cho: number[] = [];
  for (const x of mtKq.data ?? []) {
    const m = (mtThang[x.thang] ??= { cn: null, nv: {} });
    if (x.nhan_vien_id) m.nv[x.nhan_vien_id] = n(x.muc_tieu);
    else { m.cn = n(x.muc_tieu); soNgayLam[x.thang] = x.so_ngay_lam; if (/chờ/i.test(x.ghi_chu ?? "")) cho.push(x.thang); }
  }
  const mtNam: MucTieuThang = { cn: null, nv: {} };
  for (const x of mnKq.data ?? []) { if (x.nhan_vien_id) mtNam.nv[x.nhan_vien_id] = n(x.muc_tieu); else mtNam.cn = n(x.muc_tieu); }
  const dsThang: Record<number, number | undefined> = {};
  for (let m = 1; m <= 12; m++) dsThang[m] = dsCn[m]?.cn;
  const frac = dl?.kq.frac ?? 0;
  const kq = tinhCaNam({ nam, hom, frac, mtThang, mtNam, dsCn: dsThang, thucHomNay: dl?.kq.cn.ngay.thuc ?? 0, soNgayLam: soNgayLam[thangHom] ?? null, choXacNhan: cho });
  return { nam, hom, frac, mtThang, mtNam, soNgayLam, dlNay: dl, ...kq };
}

/** Doanh số từng ngày của một tháng (cả chi nhánh). Ngày hôm nay lấy từ bản nhớ đệm 60 giây của chi nhánh; ngày tương lai không có. */
export async function layNgayThang(cn: string, nam: number, thang: number): Promise<{ thuTheoNgay: Record<string, number>; thangCoDuLieu: boolean }> {
  const hom = homNayHCM();
  const tu = `${nam}-${String(thang).padStart(2, "0")}-01`;
  const cuoi = congNgay(thang === 12 ? `${nam + 1}-01-01` : `${nam}-${String(thang + 1).padStart(2, "0")}-01`, -1);
  if (tu > hom) return { thuTheoNgay: {}, thangCoDuLieu: false };
  const den = cuoi < hom ? cuoi : congNgay(hom, -1);
  const [theoNgay, dl] = await Promise.all([
    den >= tu ? dsNgayNho(cn, tu, den) : Promise.resolve({} as Record<string, number>),
    tu <= hom && hom <= cuoi ? layChiTieuNho(cn, hom) : Promise.resolve(null),
  ]);
  const ra = { ...theoNgay };
  if (dl) ra[hom] = dl.kq.cn.ngay.thuc;
  return { thuTheoNgay: ra, thangCoDuLieu: Object.keys(theoNgay).length > 0 || !!dl };
}

import "server-only";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM } from "@/lib/dinh-dang";
import { maPhieuThu } from "@/lib/phieu-thu";
import { layHet } from "@/lib/hoa-don-dien-tu-truy-van";
import { khoangNhac, NGAN_HANG_XUAT_HD, TEN_NGAN_HANG_XUAT_HD, trangThaiPhieu, type TrangThaiXuat } from "@/lib/phieu-thu-xuat-hd-tinh";

/** Một phiếu thu vào TCB/VCB, đủ thông tin cho màn "Cần xuất hoá đơn" và file Excel. Không có giá vốn / lãi. */
export type PhieuXuatHd = {
  id: string; ngay: string; taoLuc: string; maPhieu: string; soTien: number; phuongThuc: string;
  nganHang: "TCB" | "VCB"; duoiTaiKhoan: string;
  hoaDonId: string; maHoaDon: string; vatPct: number; tongPhaiThu: number; vatHdSoCu: string | null;
  khachId: string | null; khachMa: string; khachTen: string; nguoiMua: string; mst: string; diaChi: string; email: string;
  dichVu: string[];
  trangThai: TrangThaiXuat; biDao: boolean; hoaDonHuy: boolean;
  xuat: { soHoaDon: string; kyHieu: string | null; ngayXuat: string; nguoi: string; luc: string } | null;
};

const theoLo = async <T,>(ids: string[], doc: (lo: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => {
  const ra: T[] = [];
  for (let i = 0; i < ids.length; i += 100) { const { data, error } = await doc(ids.slice(i, i + 100)); if (error) throw new Error(error.message); ra.push(...(data ?? [])); }
  return ra;
};

/** Tài khoản quỹ TCB/VCB lấy từ danh mục (cả tài khoản đã ngưng: phiếu cũ vẫn trỏ về). */
export async function layTaiKhoanXuatHd() {
  const { data, error } = await sb().from("tai_khoan_ngan_hang").select("id, ngan_hang, so_tai_khoan").in("ngan_hang", TEN_NGAN_HANG_XUAT_HD);
  if (error) throw new Error(error.message);
  return new Map((data ?? []).map((t) => [t.id as string, { nhan: NGAN_HANG_XUAT_HD[t.ngan_hang as string], duoi: String(t.so_tai_khoan ?? "").slice(-4) }]));
}

type Tt = { id: string; hoa_don_id: string; so_tien: number; ngay: string; tao_luc: string; phuong_thuc: string; tai_khoan_id: string | null; so_phieu: number | null };

/** Phiếu thu (loai = 'thu', tiền vào) vào TCB/VCB trong khoảng ngày, trong phạm vi chi nhánh của người xem.
 *  Bỏ dòng thu là dòng ĐẢO của một lệnh hoàn (dao_cua_id có giá trị). Phiếu bị đảo hoặc hoá đơn đã huỷ vẫn trả về với trạng thái "huy". */
export async function layPhieuXuatHd(nd: { chiNhanhId: string | null }, tu: string, den: string, chiDem = false): Promise<PhieuXuatHd[]> {
  const db = sb(), tk = await layTaiKhoanXuatHd();
  if (!tk.size) return [];
  const tt = await layHet<Tt>((a, b) => db.from("thanh_toan").select("id, hoa_don_id, so_tien, ngay, tao_luc, phuong_thuc, tai_khoan_id, so_phieu")
    .eq("loai", "thu").is("dao_cua_id", null).in("tai_khoan_id", [...tk.keys()]).gte("ngay", tu).lte("ngay", den).order("tao_luc").order("id").range(a, b));
  if (!tt.length) return [];
  const ids = tt.map((t) => t.id), idsHd = [...new Set(tt.map((t) => t.hoa_don_id))];
  const [dao, hd, xuat] = await Promise.all([
    theoLo<{ dao_cua_id: string | null }>(ids, (lo) => db.from("thanh_toan").select("dao_cua_id").in("dao_cua_id", lo)),
    theoLo<{ id: string; ma: string; khach_id: string | null; trang_thai: string; chi_nhanh_id: string | null; vat_pct: number | null; tong_phai_thu: number; vat_hd_so: string | null }>(idsHd,
      (lo) => db.from("hoa_don").select("id, ma, khach_id, trang_thai, chi_nhanh_id, vat_pct, tong_phai_thu, vat_hd_so").in("id", lo)),
    theoLo<{ thanh_toan_id: string; so_hoa_don: string; ky_hieu: string | null; ngay_xuat: string; nguoi_id: string | null; luc: string }>(ids,
      (lo) => db.from("phieu_thu_xuat_hoa_don").select("thanh_toan_id, so_hoa_don, ky_hieu, ngay_xuat, nguoi_id, luc").in("thanh_toan_id", lo)),
  ]);
  const biDao = new Set(dao.map((d) => d.dao_cua_id)), hdMap = new Map(hd.map((h) => [h.id, h])), xuatMap = new Map(xuat.map((x) => [x.thanh_toan_id, x]));
  const trongPhamVi = tt.filter((t) => { const h = hdMap.get(t.hoa_don_id); return !!h && (!nd.chiNhanhId || h.chi_nhanh_id === nd.chiNhanhId); });
  const coBan = (t: Tt) => { const h = hdMap.get(t.hoa_don_id)!; return { biDao: biDao.has(t.id), hoaDonHuy: h.trang_thai === "huy", daXuat: xuatMap.has(t.id) }; };
  if (chiDem) return trongPhamVi.map((t) => ({ id: t.id, ngay: t.ngay, trangThai: trangThaiPhieu(coBan(t)) }) as PhieuXuatHd);

  const idsK = [...new Set(trongPhamVi.map((t) => hdMap.get(t.hoa_don_id)!.khach_id).filter(Boolean))] as string[];
  const idsHdPv = [...new Set(trongPhamVi.map((t) => t.hoa_don_id))];
  const idsNv = [...new Set(xuat.map((x) => x.nguoi_id).filter(Boolean))] as string[];
  const [kh, tc, dong, nv] = await Promise.all([
    theoLo<{ id: string; ma: string | null; ho_ten: string; ma_so_thue: string | null; cong_ty: string | null; dia_chi: string | null; email: string | null }>(idsK,
      (lo) => db.from("khach_hang").select("id, ma, ho_ten, ma_so_thue, cong_ty, dia_chi, email").in("id", lo)),
    theoLo<{ hoa_don_id: string; ten_nguoi_mua: string | null; ma_so_thue: string | null; dia_chi: string | null }>(idsHdPv,
      (lo) => db.from("hoa_don_xuat_tuy_chinh").select("hoa_don_id, ten_nguoi_mua, ma_so_thue, dia_chi").in("hoa_don_id", lo)),
    theoLo<{ id: string; hoa_don_id: string; ten: string }>(idsHdPv, (lo) => db.from("hoa_don_dong").select("id, hoa_don_id, ten").in("hoa_don_id", lo).order("tao_luc").order("id")),
    theoLo<{ id: string; ho_ten: string }>(idsNv, (lo) => db.from("nhan_vien").select("id, ho_ten").in("id", lo)),
  ]);
  const tenSua = new Map((await theoLo<{ hoa_don_dong_id: string; ten_xuat: string }>(dong.map((d) => d.id),
    (lo) => db.from("hoa_don_xuat_dong").select("hoa_don_dong_id, ten_xuat").in("hoa_don_dong_id", lo))).map((x) => [x.hoa_don_dong_id, x.ten_xuat]));
  const khMap = new Map(kh.map((k) => [k.id, k])), tcMap = new Map(tc.map((x) => [x.hoa_don_id, x])), nvMap = new Map(nv.map((x) => [x.id, x.ho_ten]));
  const dvTheoHd = new Map<string, string[]>();
  for (const d of dong) (dvTheoHd.get(d.hoa_don_id) ?? dvTheoHd.set(d.hoa_don_id, []).get(d.hoa_don_id)!).push(tenSua.get(d.id) ?? d.ten);

  return trongPhamVi.map((t) => {
    const h = hdMap.get(t.hoa_don_id)!, k = h.khach_id ? khMap.get(h.khach_id) : undefined, c = tcMap.get(h.id), x = xuatMap.get(t.id), cb = coBan(t), taiKhoan = tk.get(t.tai_khoan_id ?? "")!;
    return {
      id: t.id, ngay: t.ngay, taoLuc: t.tao_luc, maPhieu: maPhieuThu(t.so_phieu), soTien: Number(t.so_tien), phuongThuc: t.phuong_thuc,
      nganHang: taiKhoan.nhan, duoiTaiKhoan: taiKhoan.duoi,
      hoaDonId: h.id, maHoaDon: h.ma, vatPct: Number(h.vat_pct ?? 0), tongPhaiThu: Number(h.tong_phai_thu), vatHdSoCu: h.vat_hd_so,
      khachId: h.khach_id, khachMa: k?.ma ?? "", khachTen: h.khach_id ? k?.ho_ten ?? "" : "Khách lẻ",
      nguoiMua: c?.ten_nguoi_mua || k?.cong_ty || (h.khach_id ? k?.ho_ten ?? "" : "Khách lẻ"), mst: c?.ma_so_thue || k?.ma_so_thue || "", diaChi: c?.dia_chi || k?.dia_chi || "", email: k?.email ?? "",
      dichVu: dvTheoHd.get(h.id) ?? [],
      trangThai: trangThaiPhieu(cb), biDao: cb.biDao, hoaDonHuy: cb.hoaDonHuy,
      xuat: x ? { soHoaDon: x.so_hoa_don, kyHieu: x.ky_hieu, ngayXuat: x.ngay_xuat, nguoi: x.nguoi_id ? nvMap.get(x.nguoi_id) ?? "" : "", luc: x.luc } : null,
    };
  });
}

/** Một phiếu (để đánh dấu): kiểm lại ở máy chủ phiếu còn đủ điều kiện (thu, TCB/VCB, không đảo, hoá đơn chưa huỷ, trong phạm vi chi nhánh). */
export async function kiemPhieuXuatDuoc(nd: { chiNhanhId: string | null }, id: string): Promise<{ loi: string } | { ok: { ngay: string } }> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { loi: "Phiếu không hợp lệ." };
  const db = sb();
  const { data: t } = await db.from("thanh_toan").select("id, hoa_don_id, loai, ngay, tai_khoan_id, dao_cua_id").eq("id", id).maybeSingle();
  if (!t || t.loai !== "thu" || t.dao_cua_id) return { loi: "Không tìm thấy phiếu thu này." };
  const tk = await layTaiKhoanXuatHd();
  if (!t.tai_khoan_id || !tk.has(t.tai_khoan_id)) return { loi: "Phiếu này không vào tài khoản Techcombank / Vietcombank." };
  const [{ data: h }, { count }] = await Promise.all([
    db.from("hoa_don").select("trang_thai, chi_nhanh_id").eq("id", t.hoa_don_id).maybeSingle(),
    db.from("thanh_toan").select("id", { count: "exact", head: true }).eq("dao_cua_id", id),
  ]);
  if (!h || (nd.chiNhanhId && h.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Phiếu ngoài phạm vi chi nhánh của bạn." };
  if (h.trang_thai === "huy" || (count ?? 0) > 0) return { loi: "Phiếu đã bị đảo hoặc hoá đơn đã huỷ, không đánh dấu được." };
  return { ok: { ngay: t.ngay } };
}

/** Chuông: số phiếu TCB/VCB chưa xuất hoá đơn của các ngày đã qua (và hôm nay nếu đã qua 17h). Chỉ đếm. */
export async function demPhieuChuaXuatHd(nd: { chiNhanhId: string | null }) {
  const homNay = homNayHCM(), gio = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false }));
  const k = khoangNhac(homNay, gio, congNgay(homNay, -1));
  if (!k) return null;
  const ds = await layPhieuXuatHd(nd, k.tu, k.den, true);
  const chua = ds.filter((p) => p.trangThai === "chua");
  // Màn xem từng ngày: link mở ngày SỚM NHẤT còn phiếu chưa xuất.
  return chua.length > 0 ? { n: chua.length, ngay: chua.map((p) => String(p.ngay).slice(0, 10)).sort()[0] } : null;
}

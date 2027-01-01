import { docTrangAnh } from "@/lib/anh-khach-doc";
import { SO_ANH_TRANG_DAU } from "@/lib/anh-khach";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen, duocThemGhiChu, duocTruBuoiTrucTiep } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN, ngayVN, soVN, tienVN, buoiConLai, giaTriThe } from "@/lib/dinh-dang";
import { ngaySinhVN } from "@/lib/ngay-sinh";
import { NHAN_NGUON, TRANG_THAI_KHACH, truongKhach } from "@/lib/khach";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NhanTinhTrangThe } from "@/components/the/NhanTinhTrangThe";
import { KhoiThe, LuoiThe } from "@/components/the/KhoiThe";
import { layGhiChuCoc, laTheCoc } from "@/lib/the-ghi-chu-coc";
import { NutBuoi, NutNhieuThe } from "@/components/the/NutBuoi";
import { layBoSungThe } from "@/lib/the-bo-sung";
import { NutSuaThe } from "@/components/the/NutSuaThe";
import { giaHanNhieuThe, thucHienBuoi } from "../../the/actions";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { TaiAnh } from "@/components/khach/TaiAnh";
import { AnhCuLuuTru } from "@/components/khach/AnhCuLuuTru";
import { LuoiAnh } from "@/components/khach/LuoiAnh";
import { NhanNhom } from "@/components/khach/DanhSachKhach";
import { AnhDaiDien } from "@/components/khach/AnhDaiDien";
import { srcAnhKhach } from "@/lib/anh-dai-dien-src";
import { LichSuGiaoDich, type ThamSoLichSu } from "@/components/khach/LichSuGiaoDich";
import { ThanhToanKhach } from "@/components/khach/ThanhToanKhach";
import { LichSuLamDichVu } from "@/components/khach/LichSuLamDichVu";
import { LichHenKhach } from "@/components/khach/LichHenKhach";
import { BangNoKhach } from "@/components/bao-cao/BangNoKhach";
import { luaChonTaiKhoanForm } from "@/lib/ban-hang";
import { thamSoBaoHanh, thangTron, tinhBaoHanh, LOAI_KN, TT_BC, TT_KN } from "@/lib/khieu-nai";
import { truongBaoBatThuong, truongKhieuNai } from "@/lib/khieu-nai-form";
import { baoBienChung, ghiBaoHanh, ghiKhieuNai } from "../../khieu-nai/actions";
import { ganNhomChoKhach } from "../nhom/actions";
import { doiTrangThaiLich } from "../../lich-hen/actions";
import { docTaiKham, docTheSapHet } from "@/lib/cham-soc-khach";
import { DanhSachPhieuTuVan, gomNhuCau } from "@/components/khach/PhieuTuVan";
import { truongPhieuTuVan } from "@/lib/tu-van";
import { luuPhieuTuVan } from "../tu-van/actions";
import { luuDanhGiaSauDieuTri } from "../../hoa-don/sau-dieu-tri-actions";
import { KET_QUA_DG, LY_DO_KHONG_HAI_LONG, truongSauDieuTri } from "@/lib/sau-dieu-tri";
import { nhanHang, nhanTrangThaiGoi } from "@/lib/cham-soc-hang-doi";
import { danhDauMat, luuGhiChu, suaGhiChu, luuGhiChuCskh, suaGhiChuCskh, suaGhiChuChung, luuSucKhoeKhach, xuLyPhieuCoc, luuKhach, luuNguoiThan, suaDiemKhach, xoaKhach, xoaNguoiThan } from "../actions";
import { luaChonNhanVien, tenGonNv } from "@/lib/lua-chon-nhan-vien";
import { moTaLapNhac } from "@/lib/nhac-cham-soc";
import { docQuyDinh } from "@/lib/quy-dinh";
import { nhomNoKhach, TEN_TT_COC, VIEC_NHOM_NO } from "@/lib/quy-dinh-tinh";
import { layPhieuCocKhach } from "@/lib/phieu-coc";
import { KhoiTraGopKhach } from "@/components/cong-no/KhoiTraGopKhach";
import { dichVuChoNhac } from "@/lib/nhac-cham-soc-may-chu";
import { HopTaoNhac } from "@/components/khach/HopTaoNhac";
import { NutTrangThaiNhac } from "@/components/khach/NutTrangThaiNhac";
import { taoNhacTay } from "../nhac-nho/actions";
import { moTaDoi } from "@/lib/lich-su-sua-khach";
import { docDongThoiGian } from "@/lib/dong-thoi-gian-may-chu";
import { DongThoiGianChung } from "@/components/khach/DongThoiGianChung";

/** Nhãn trạng thái của lịch hẹn sắp tới (chỉ 3 trạng thái chưa diễn ra). */
const NHAN_TT_LICH: Record<string, string> = { chua_xac_nhan: "Chưa xác nhận", da_xac_nhan: "Đã xác nhận", cho_phuc_vu: "Chờ phục vụ" };

/** Sự kiện vừa xảy ra trong vòng `ms` mili giây qua? */
const moiXayRa = (iso: string, ms: number) => Date.now() - new Date(iso).getTime() < ms;
const TAB = [{ ma: "thong-tin", ten: "Thông tin" }, { ma: "thanh-toan", ten: "Thanh toán" }, { ma: "ghi-chu", ten: "Ghi chú" }, { ma: "ghi-chu-cskh", ten: "Ghi chú CSKH" }, { ma: "dong-thoi-gian", ten: "Dòng thời gian" }, { ma: "nguoi-than", ten: "Người thân" }, { ma: "lich-su", ten: "Lịch sử giao dịch" }, { ma: "lich-hen", ten: "Lịch hẹn" }, { ma: "lich-su-lam", ten: "Lịch sử làm dịch vụ" }, { ma: "the", ten: "Thẻ dịch vụ" }, { ma: "diem-thuong", ten: "Điểm thưởng" }, { ma: "nhac-nho", ten: "Nhắc nhở" }, { ma: "anh", ten: "Ảnh khách hàng" }, { ma: "tu-van", ten: "Tư vấn" }, { ma: "sau-dieu-tri", ten: "Hài lòng sau điều trị" }, { ma: "khieu-nai", ten: "Khiếu nại & bảo hành" }];

/** Mỗi trang lịch sử điểm thưởng. */
const DIEM_MOI_TRANG = 50;
const LOAI_DIEM: Record<string, string> = { cong_hoa_don: "Cộng theo hoá đơn", hoan_hoa_don: "Trừ do huỷ/hoàn hoá đơn", sua_tay: "Sửa tay", dieu_chinh_dau: "Điều chỉnh đầu kỳ", dieu_chinh: "Điều chỉnh", doi_diem: "Đổi điểm" };

export default async function HoSoKhach({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; trang?: string; loai_diem?: string; loc?: string } & ThamSoLichSu> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const { id } = await params;
  const sp = await searchParams;
  const { tab: t, trang: trangDiem } = sp;
  const loaiDiemLoc = sp.loai_diem && sp.loai_diem in LOAI_DIEM ? sp.loai_diem : "";
  const xemSucKhoe = coQuyen(nd, "hoso.xem");
  // Tư vấn được xem ghi chú điều trị và thêm ghi chú tình trạng khách (sửa ghi chú của chính mình) (nhóm AVI 23/12).
  const xemGhiChuDt = xemSucKhoe || nd.vaiTro === "tu_van";
  const kn4 = (["kn.ghi", "kn.duyet", "bc.bao", "bc.xu_ly"] as const).some((q) => coQuyen(nd, q));
  const tabHopLe0 = TAB.filter((x) => (x.ma !== "ghi-chu" || xemGhiChuDt) && (x.ma !== "anh" || coQuyen(nd, "anh.xem")) && (x.ma !== "lich-su" || coQuyen(nd, "ban.xem")) && (x.ma !== "thanh-toan" || coQuyen(nd, "ban.xem")) && (x.ma !== "khieu-nai" || kn4));
  const tab = tabHopLe0.some((x) => x.ma === t) ? t! : "thong-tin";
  const db = sb();
  const { data: k, error: loiDoc } = await db.from("v_khach_hang").select("*").eq("id", id).maybeSingle();
  // Lỗi đọc (mạng, CSDL quá tải) ≠ không có khách: báo lỗi để thử lại, không hiện "không tìm thấy".
  if (loiDoc) { console.error("[ho-so-khach]", loiDoc.code, loiDoc.message); throw new Error("Không đọc được hồ sơ khách, thử lại."); }
  if (!k || (nd.chiNhanhId && k.chi_nhanh_id !== nd.chiNhanhId)) notFound();  // luật 29/10: chỉ khách của chi nhánh được gán
  const xemAnh = coQuyen(nd, "anh.xem");
  const sua0 = coQuyen(nd, "khach.sua");
  const [{ data: nv }, { data: sk }, { data: cn }, { data: dv }, { data: qt }, { data: no }, { data: the }, { data: nguoiGt }, soAnhTab, { data: kx }, { data: nhomKh }, taiKham, theSapHet, { data: moiNhom }] = await Promise.all([
    db.from("nhan_vien").select("id, ho_ten, vai_tro").eq("hoat_dong", true).order("ho_ten"),
    db.from("khach_suc_khoe").select("di_ung, thuoc_dang_dung, thai_ky, tung_dieu_tri").eq("khach_id", id).maybeSingle(),
    dsChiNhanhRutGon(),
    db.from("dich_vu").select("id, ma, ten").eq("hoat_dong", true).order("ma"),
    db.from("khach_quan_tam").select("dich_vu_id").eq("khach_id", id),
    db.from("hoa_don").select("id, ma, sh_ma, ngay_hd, tong_phai_thu, da_thu, con_no, chi_nhanh_id, la_lich_su").eq("khach_id", id).eq("trang_thai", "hoan_thanh").gt("con_no", 0).order("ngay_hd"),
    db.from("v_the_khach").select("*").eq("khach_id", id).order("ngay_cap", { ascending: false }),
    k.nguoi_gioi_thieu_id ? db.from("khach_hang").select("ma, ho_ten").eq("id", k.nguoi_gioi_thieu_id).maybeSingle() : Promise.resolve({ data: null }),
    xemAnh ? demAnhKhach(id) : Promise.resolve(0),
    // Trường chuyển từ SalonHero (0055/0065) chưa có trong v_khach_hang: đọc thẳng bảng khách.
    db.from("khach_hang").select("anh_dai_dien_url, nghe_nghiep, cong_ty, facebook, website, chieu_cao_cm, can_nang_kg, ma_so_thue, tinh_thanh, quan_huyen, quoc_gia, sdt_phu, ma_the_giay, co_so_goc, diem_so_du, tong_dat_lich_goc, tong_checkin_goc, tong_huy_lich_goc, lan_den_cuoi, an_sh_xoa").eq("id", id).maybeSingle(),
    db.from("khach_nhom").select("nhom_khach!inner(id, ten, mau)").eq("khach_id", id).eq("nhom_khach.hoat_dong", true),
    coQuyen(nd, "the.xem") ? docTaiKham(null, undefined, undefined, id, 1).catch(() => []) : Promise.resolve([]),
    coQuyen(nd, "the.xem") ? docTheSapHet(null, undefined, undefined, id, 5).catch(() => []) : Promise.resolve([]),
    sua0 ? db.from("nhom_khach").select("id, ten").eq("hoat_dong", true).order("ten") : Promise.resolve({ data: [] }),
  ]);
  // Tên gói của mọi thẻ khách (chị Diệu Thuý 10/11 mục 7: thông tin chung phải thấy tên thẻ / dịch vụ, không chỉ mã thẻ).
  const idsGoi = [...new Set((the ?? []).map((x) => x.goi_id).filter(Boolean))] as string[];
  const { data: goiTen } = idsGoi.length ? await db.from("goi_the").select("id, ten").in("id", idsGoi) : { data: [] };
  const tenGoi = new Map((goiTen ?? []).map((g) => [g.id as string, g.ten as string]));
  const tenThe = (x: { goi_id: string | null; loai: string | null }) => tenGoi.get(x.goi_id ?? "") ?? (x.loai === "tien" ? "Thẻ tiền" : "Thẻ liệu trình");
  const theDangDung = (the ?? []).filter((x) => x.tinh_trang === "hoat_dong" || x.tinh_trang === "sap_het");
  const nhom = (nhomKh ?? []).map((x) => x.nhom_khach as unknown as { id: string; ten: string; mau: string | null } | null).filter((x): x is { id: string; ten: string; mau: string | null } => !!x).sort((a, b) => a.ten.localeCompare(b.ten, "vi"));
  const coSo = (kx?.co_so_goc ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  // Số ảnh trên nhãn tab: ảnh đã có trong kho + ảnh cũ còn ở kho lưu trữ (con số không đổi khi nhân viên bấm lấy ảnh cũ về xem).
  const tabHopLe = tabHopLe0.map((x) => (x.ma === "anh" ? { ...x, ten: `Ảnh khách hàng (${soAnhTab.toLocaleString("vi-VN")})` } : x));
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  // Ô chọn chỉ có nhân viên đang làm; người phụ trách cũ đã nghỉ vẫn giữ trong ô (ghi "đã nghỉ") để bấm Lưu không xoá mất.
  const ptCu = k.nguoi_phu_trach_id && !(nv ?? []).some((n) => n.id === k.nguoi_phu_trach_id) ? (await db.from("nhan_vien").select("id, ho_ten").eq("id", k.nguoi_phu_trach_id).maybeSingle()).data : null;
  if (ptCu) tenNv.set(ptCu.id, ptCu.ho_ten);
  const nvLC = [...luaChonNhanVien(nv ?? []), ...(ptCu ? [{ gia_tri: ptCu.id, nhan: `${tenGonNv(ptCu.ho_ten)} (đã nghỉ)`, nhom: "Đã nghỉ" }] : [])];
  const truong = truongKhach({ dichVu: (dv ?? []).map((d) => ({ gia_tri: d.id, nhan: `${d.ma} · ${d.ten}` })), nhanVien: nvLC, chiNhanh: (cn ?? []).map((c) => ({ gia_tri: c.id, nhan: c.ten })) });
  const truongSua = truong.map((t) => (t.loai === "anh" ? { ...t, anhHienTai: srcAnhKhach(id, kx?.anh_dai_dien_url) } : t));
  const tongNo = (no ?? []).reduce((s, r) => s + Number(r.con_no), 0);
  // Nhóm nợ 1–4 (BẢN CHỐT 02/12/2026): nhóm 2 trở lên hiện đỏ trên đầu hồ sơ; nhóm 3+ khoá đặt lịch mới khi công tắc bật.
  const qdNo = await docQuyDinh();
  const phieuCoc = await layPhieuCocKhach(id, homNayHCM());
  const noNhom = nhomNoKhach((no ?? []).map((r) => ({ ngayHd: r.ngay_hd as string, conNo: Number(r.con_no) })), qdNo.hanNoNgay, homNayHCM(), qdNo.mocNo);
  const tt = TRANG_THAI_KHACH[k.trang_thai ?? "lead"];
  const sua = coQuyen(nd, "khach.sua");
  const giaTriSua = { tinh_thanh: kx?.tinh_thanh ?? "", quan_huyen: kx?.quan_huyen ?? "", quoc_gia: kx?.quoc_gia ?? "", sdt_phu: kx?.sdt_phu ?? "", facebook: kx?.facebook ?? "", website: kx?.website ?? "",
    nghe_nghiep: kx?.nghe_nghiep ?? "", cong_ty: kx?.cong_ty ?? "", ma_so_thue: kx?.ma_so_thue ?? "", ma_the_giay: kx?.ma_the_giay ?? "", id: k.id, ho_ten: k.ho_ten, dien_thoai: k.dien_thoai, zalo: k.zalo ?? "", email: k.email ?? "", gioi_tinh: k.gioi_tinh ?? "", ngay_sinh: k.ngay_sinh ?? "", dia_chi: k.dia_chi ?? "", chi_nhanh_id: k.chi_nhanh_id, nguon: k.nguon, nguon_chi_tiet: k.nguon_chi_tiet ?? "", nguoi_gioi_thieu: nguoiGt?.ma ?? "", nguoi_phu_trach_id: k.nguoi_phu_trach_id, ghi_chu: k.ghi_chu ?? "", dong_y_dung_hinh: k.dong_y_dung_hinh, quan_tam: (qt ?? []).map((x) => x.dich_vu_id) };

  // Đầu hồ sơ như SalonHero: tổng đơn, tần suất đến trung bình, lịch hẹn sắp tới; tab Thông tin thêm dịch vụ & sản phẩm hay dùng.
  const [{ data: hdKh }, { data: lichSap }] = await Promise.all([
    db.from("hoa_don").select("id, ma, sh_ma, ngay_hd, tong_hang, giam_gia_don").eq("khach_id", id).eq("trang_thai", "hoan_thanh").eq("la_so_du_dau", false).limit(5000),
    db.from("lich_hen").select("id, bat_dau, trang_thai, nhan_vien_id, chi_nhanh_id, dich_vu_ten").eq("khach_id", id).gte("bat_dau", new Date().toISOString()).in("trang_thai", ["chua_xac_nhan", "da_xac_nhan", "cho_phuc_vu"]).order("bat_dau").limit(5),
  ]);
  // Dịch vụ / sản phẩm yêu thích: lấy dòng theo mã các hoá đơn của khách (lọc qua bảng cha bằng !inner làm CSDL quét cả bảng dòng và hết giờ → trước đây luôn "Chưa có dữ liệu").
  const idHdKh = (hdKh ?? []).map((h) => h.id).slice(0, 1000);
  const { data: dongYt, error: loiYt } = tab === "thong-tin" && idHdKh.length
    ? await db.from("hoa_don_dong").select("loai, ten, so_luong").in("hoa_don_id", idHdKh).in("loai", ["dich_vu", "san_pham"]).limit(5000)
    : { data: [] as { loai: string; ten: string; so_luong: number }[], error: null };
  if (loiYt) console.error("[ho-so-khach] yeu thich", loiYt.code, loiYt.message);
  // Lịch sử mua (Bích 8/12/2026: "thêm lịch sử mua của khách đã mua dịch vụ gì số tiền mua"): từng dòng hoá đơn đã chốt,
  // bỏ dòng trừ buổi trên thẻ (the_khach_sh_id). Dòng 0đ là quà tặng hoặc buổi kèm gói.
  type DongMua = { id: string; hoa_don_id: string; loai: string; ten: string; so_luong: number; thanh_tien: number | null };
  const { data: dongMua0, error: loiMua } = tab === "thong-tin" && idHdKh.length
    ? await db.from("hoa_don_dong").select("id, hoa_don_id, loai, ten, so_luong, thanh_tien").in("hoa_don_id", idHdKh).is("the_khach_sh_id", null).limit(5000)
    : { data: [] as DongMua[], error: null };
  if (loiMua) console.error("[ho-so-khach] lich su mua", loiMua.code, loiMua.message);
  const hdTheoId = new Map((hdKh ?? []).map((h) => [h.id, h]));
  const dongMua = ((dongMua0 ?? []) as DongMua[]).map((d) => ({ ...d, hd: hdTheoId.get(d.hoa_don_id) })).filter((d) => d.hd)
    .sort((a, b) => String(b.hd!.ngay_hd).localeCompare(String(a.hd!.ngay_hd)) || a.id.localeCompare(b.id));
  const xemTienMua = coQuyen(nd, "ban.xem");
  const LOAI_MUA: Record<string, string> = { dich_vu: "Dịch vụ lẻ", goi_the: "Gói / thẻ", san_pham: "Sản phẩm" };
  const { data: lichDv } = (lichSap ?? []).length ? await db.from("lich_hen_dich_vu").select("lich_id, dich_vu_id").in("lich_id", (lichSap ?? []).map((l) => l.id)) : { data: [] as { lich_id: string; dich_vu_id: string }[] };
  const tenDvLich = new Map((dv ?? []).map((d) => [d.id, d.ten]));
  const tongDon = (hdKh ?? []).length;
  // Tổng chi như "Tổng số đơn hàng" của SalonHero (chị Diệu Thuý 15/11/2026: khách Đoàn Thị Thu bên này 2,45 tỷ, SalonHero 1,44 tỷ):
  // giá trị đơn TRỪ phần trả bằng thẻ tiền / tiền cọc — tiền đó đã tính một lần ở đơn nạp thẻ / đặt cọc, cộng lại là đếm hai lần.
  // "Chi 12 tháng" ở hồ sơ cùng công thức để hai số khớp nhau (cột chi_12_thang của danh sách khách giữ nguyên vì hạng khách dựa vào nó).
  const idHdTatCa = (hdKh ?? []).map((h) => h.id);
  const traThe = new Map<string, number>();
  for (let i = 0; i < idHdTatCa.length; i += 200) {
    const { data } = await db.from("thanh_toan").select("hoa_don_id, so_tien").eq("phuong_thuc", "the_tien").in("hoa_don_id", idHdTatCa.slice(i, i + 200));
    for (const r of data ?? []) traThe.set(r.hoa_don_id, (traThe.get(r.hoa_don_id) ?? 0) + Number(r.so_tien ?? 0));
  }
  const chiDon = (h: { id: string; tong_hang: number | null; giam_gia_don: number | null }) => Math.max(Number(h.tong_hang ?? 0) - Number(h.giam_gia_don ?? 0) - (traThe.get(h.id) ?? 0), 0);
  const tongChi = (hdKh ?? []).reduce((a, h) => a + chiDon(h), 0);
  const moc12 = new Date(Date.now() + 7 * 3600e3 - 365 * 86_400_000).toISOString().slice(0, 10);
  const chi12 = (hdKh ?? []).filter((h) => String(h.ngay_hd) >= moc12).reduce((a, h) => a + chiDon(h), 0);
  const ngayDen = [...new Set((hdKh ?? []).map((h) => h.ngay_hd))].sort();
  // Tần suất đến trung bình = số ngày giữa lần đến đầu và lần đến cuối chia cho số khoảng giữa các ngày có hoá đơn; cần ít nhất 2 ngày khác nhau.
  const tanSuat = ngayDen.length >= 2 ? Math.round((Date.parse(ngayDen[ngayDen.length - 1]) - Date.parse(ngayDen[0])) / 86_400_000 / (ngayDen.length - 1)) : null;
  const hayDung = (loai: string) => {
    const m = new Map<string, number>();
    for (const r of (dongYt ?? []) as { loai: string; ten: string; so_luong: number }[]) if (r.loai === loai && r.ten) m.set(r.ten, (m.get(r.ten) ?? 0) + Math.max(1, r.so_luong ?? 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "vi")).slice(0, 5);
  };

  // Dữ liệu sức khoẻ: ghi vết mỗi lần mở tab ghi chú hoặc ảnh.
  if (tab === "ghi-chu" || tab === "anh") await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: `xem_${tab}`, doi_tuong: "khach_hang", doi_tuong_id: id });

  let noiDung: React.ReactNode = null;
  if (tab === "thong-tin") {
    const hang: [string, React.ReactNode][] = [
      ...(coQuyen(nd, "khach.sdt") ? [["Điện thoại", k.dien_thoai], ["Số điện thoại phụ", kx?.sdt_phu ?? ""], ["Zalo", k.zalo ?? ""]] as [string, string][] : []), ...(coQuyen(nd, "khach.email") ? [["Email", k.email ?? ""]] as [string, string][] : []), ["Giới tính", k.gioi_tinh ? k.gioi_tinh.charAt(0).toUpperCase() + k.gioi_tinh.slice(1) : ""], ["Ngày sinh", ngaySinhVN(k.ngay_sinh) || "Chưa có"],
      ["Địa chỉ", k.dia_chi ?? ""], ["Tỉnh/thành → Quận/huyện", [kx?.tinh_thanh, kx?.quan_huyen].filter(Boolean).join(" → ")],
      ["Facebook", kx?.facebook ? (/^https?:\/\//i.test(kx.facebook) ? <a href={kx.facebook} target="_blank" rel="noopener noreferrer" className="break-all font-medium text-nhan-dam underline underline-offset-2">{kx.facebook.replace(/^https?:\/\/(www\.)?/i, "")}</a> : kx.facebook) : ""],
      ["Website", kx?.website ?? ""], ["Nghề nghiệp", kx?.nghe_nghiep ?? ""], ["Công ty", kx?.cong_ty ?? ""], ["Mã số thuế", kx?.ma_so_thue ?? ""],
      ["Chiều cao / cân nặng", [kx?.chieu_cao_cm != null ? `${soVN(Number(kx.chieu_cao_cm))} cm` : "", kx?.can_nang_kg != null ? `${soVN(Number(kx.can_nang_kg))} kg` : ""].filter(Boolean).join(" · ")],
      ["Chi nhánh khách đã đến", coSo.length > 1 ? <span>{coSo.join(", ")} <span className="nhan-nho ml-1">Nhiều chi nhánh</span></span> : coSo.join("")],
      ["Mã thẻ giấy", kx?.ma_the_giay ?? ""],
      ["Nguồn khách", NHAN_NGUON[k.nguon ?? ""] ?? k.nguon], ["Chi tiết nguồn", k.nguon_chi_tiet ?? ""], ["Người giới thiệu", nguoiGt ? `${nguoiGt.ho_ten} (${nguoiGt.ma})` : k.nguon === "khach_cu_gioi_thieu" ? "Chưa nối người giới thiệu (dữ liệu SalonHero)" : ""], ["Người phụ trách", tenNv.get(k.nguoi_phu_trach_id ?? "") ?? ""],
      ["Đồng ý dùng hình ảnh", k.dong_y_dung_hinh ? `Có${k.dong_y_dung_hinh_luc ? ` (${ngayVN(k.dong_y_dung_hinh_luc)})` : ""}` : "Chưa"], ["Ghi chú chung", k.ghi_chu ?? ""],
    ];
    // Lịch sử sửa hồ sơ của nhân viên (mục 3): 20 lần gần nhất, từ nhật ký "sua_khach".
    const { data: nkSua } = await db.from("nhat_ky_truy_cap").select("id, nguoi_id, luc, chi_tiet").eq("doi_tuong", "khach_hang").eq("doi_tuong_id", id).eq("hanh_dong", "sua_khach").order("luc", { ascending: false }).limit(20);
    const idThieu = [...new Set((nkSua ?? []).flatMap((r) => [r.nguoi_id, ...Object.entries(((r.chi_tiet as { doi?: Record<string, [unknown, unknown]> } | null)?.doi) ?? {}).filter(([c]) => c === "nguoi_phu_trach_id").flatMap(([, v]) => v)]).filter((x): x is string => typeof x === "string" && !tenNv.has(x)))];
    if (idThieu.length) for (const n of (await db.from("nhan_vien").select("id, ho_ten").in("id", idThieu)).data ?? []) tenNv.set(n.id, n.ho_ten);
    const tenCnSua = new Map((cn ?? []).map((c) => [c.id, c.ten]));
    const dongSua = (nkSua ?? []).map((r) => ({ id: String(r.id), luc: r.luc, nguoi: tenNv.get(r.nguoi_id ?? "") ?? "—",
      doi: moTaDoi(((r.chi_tiet as { doi?: Record<string, [string | number | boolean | null, string | number | boolean | null]> } | null)?.doi) ?? {}, { xemSdt: coQuyen(nd, "khach.sdt"), ten: (cot, v) => (cot === "chi_nhanh_id" ? tenCnSua.get(v) : cot === "nguoi_phu_trach_id" ? tenNv.get(v) : undefined) }) }));
    noiDung = (
      <>
        <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
          {hang.map(([a, b]) => (<div key={a} className="border-b border-vien pb-3"><dt className="nhan-muc">{a}</dt><dd className="mt-1 text-[13px] text-muc">{b || "—"}</dd></div>))}
        </dl>
        <div className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2" aria-label="Dịch vụ và sản phẩm khách hay dùng">
          {([["Dịch vụ yêu thích", hayDung("dich_vu")], ["Sản phẩm yêu thích", hayDung("san_pham")]] as const).map(([tieuDe, dsYt]) => (
            <div key={tieuDe}>
              <h3 className="mb-2 text-[14px] font-medium text-muc">{tieuDe} <span className="text-[12px] font-normal text-muc-3">· theo số lần mua / làm</span></h3>
              {dsYt.length === 0 ? <p className="text-[13px] text-muc-3">Chưa có dữ liệu.</p> : (
                <ol className="space-y-1.5 text-[13px]">{dsYt.map(([ten, sl], i) => <li key={ten} className="flex items-baseline justify-between gap-3 border-b border-vien pb-1.5"><span className="min-w-0 [overflow-wrap:anywhere]"><span className="mr-2 tabular-nums text-muc-3">{i + 1}.</span>{ten}</span><span className="shrink-0 tabular-nums text-muc-2">{soVN(sl)} lần</span></li>)}</ol>
              )}
            </div>
          ))}
        </div>
        <div className="mb-2 mt-8 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-[14px] font-medium text-muc">Lịch sử mua <span className="text-[12px] font-normal text-muc-3">· {dongMua.length} dòng, mới nhất ở trên</span></h3>
          {coQuyen(nd, "ban.xem") && <Link href={`/khach-hang/${id}?tab=lich-su`} className="text-[13px] font-medium text-nhan-dam hover:underline">Xem hoá đơn, các lần trả tiền</Link>}
        </div>
        <Bang noi duLieu={dongMua.slice(0, 50)} khoa={(r) => r.id} trong={loiMua ? "Chưa tải được lịch sử mua, tải lại trang." : "Khách chưa mua gì."}
          cot={[
            { nhan: "Ngày", chinh: true, hienThi: (r) => <span className="tabular-nums">{ngayVN(r.hd!.ngay_hd)}</span> },
            { nhan: "Dịch vụ / gói / sản phẩm", hienThi: (r) => <span className="[overflow-wrap:anywhere]">{r.ten}{r.so_luong > 1 ? ` ×${soVN(r.so_luong)}` : ""}</span> },
            { nhan: "Loại", hienThi: (r) => LOAI_MUA[r.loai] ?? r.loai },
            // Chị Lâm 8/12/2026: ẩn số tiền với KTV, chỉ người có quyền xem hoá đơn (ban.xem) mới thấy tiền.
            ...(xemTienMua ? [{ nhan: "Số tiền", hienThi: (r: (typeof dongMua)[number]) => (Number(r.thanh_tien ?? 0) > 0 ? tienVN(r.thanh_tien) : <span className="text-muc-3">0đ (tặng / kèm gói)</span>), phai: true }] : []),
            { nhan: "Hoá đơn", hienThi: (r) => <span className="tabular-nums text-[13px]">{r.hd!.sh_ma ?? r.hd!.ma}{xemTienMua && Number(r.hd!.giam_gia_don ?? 0) > 0 ? <span className="block text-[12px] text-muc-3">Giảm cả đơn {tienVN(r.hd!.giam_gia_don)}</span> : null}</span> },
          ]} />
        {dongMua.length > 50 && <p className="mt-2 text-[12px] text-muc-3">Đang hiện 50 dòng gần nhất.</p>}
        <h3 className="mb-3 mt-8 text-[14px] font-medium text-muc">Thẻ của khách</h3>
        <Bang noi duLieu={the ?? []} khoa={(r) => r.id ?? ""} trong="Khách chưa có thẻ nào."
          cot={[
            { nhan: "Thẻ / dịch vụ", chinh: true, hienThi: (r) => <Link className="font-medium text-nhan-dam underline underline-offset-2 [overflow-wrap:anywhere]" href={`/the/${r.id}`}>{tenThe(r)}</Link> },
            { nhan: "Mã thẻ", hienThi: (r) => <span className="tabular-nums">{r.ma}</span> }, { nhan: "Loại", hienThi: (r) => (r.loai === "lan" ? "Liệu trình" : "Thẻ tiền") },
            { nhan: "Còn lại", hienThi: (r) => (r.loai === "lan" ? buoiConLai(r.so_buoi_con, r.so_buoi_tong) : tienVN(r.so_du_tien)), phai: true },
            { nhan: "Hạn", hienThi: (r) => ngayVN(r.han_dung) || "Không hạn" },
            { nhan: "Tình trạng", hienThi: (r) => <NhanTinhTrangThe tt={r.tinh_trang} /> },
          ]} />
        <h3 className="mb-2 mt-8 text-[14px] font-medium text-muc">Lịch sử sửa thông tin</h3>
        {dongSua.length === 0 ? <p className="text-[13px] text-muc-3">Chưa có lần sửa nào được ghi (ghi từ 10/11/2026).</p> : (
          <ol className="space-y-2.5 text-[13px]">
            {dongSua.map((r) => (
              <li key={r.id} className="border-l-2 border-vien-dam pl-3">
                <p className="text-[12px] text-muc-3">{ngayGioVN(r.luc)} · {r.nguoi}</p>
                <ul className="mt-0.5 text-muc-2">{r.doi.map((x, i) => <li key={i} className="whitespace-pre-line [overflow-wrap:anywhere]">{x}</li>)}</ul>
              </li>
            ))}
          </ol>
        )}
      </>
    );
  } else if (tab === "the") {
    // Như tab "Thẻ dịch vụ" của SalonHero: lọc theo tình trạng, đếm số thẻ, mỗi thẻ hiện mã, tên gói, hạn và "Sử dụng đã dùng / tổng".
    const LOC_THE = [["tat-ca", "Tất cả"], ["hoat_dong", "Sử dụng"], ["khoa", "Đã khoá"], ["thu_hoi", "Thu hồi"], ["het_han", "Hết hạn"], ["hoan_thanh", "Hoàn thành"]] as const;
    const loc = LOC_THE.some(([m]) => m === sp.loc) ? sp.loc! : "tat-ca";
    const dsThe = the ?? [];
    const khopLoc = (tt: string | null, l: string) => l === "tat-ca" || tt === l || (l === "hoat_dong" && tt === "sap_het");
    const hien = dsThe.filter((x) => khopLoc(x.tinh_trang, loc));
    // Mỗi thẻ hiện ra ngoài luôn (chị Lâm 10/11): tiến độ buổi, ngày mua, hạn, lần làm gần nhất, lịch kế tiếp, phụ trách + nút Dùng buổi ngay trên thẻ.
    const dungBuoi = coQuyen(nd, "the.thuchien"), suaThe = coQuyen(nd, "the.dieuchinh");
    const [bsThe, cocThe, { data: lkGoi }, { data: dvBuoi0 }] = await Promise.all([
      layBoSungThe(hien.map((x) => ({ id: x.id ?? "", khach_id: x.khach_id, loai: x.loai })), nd.chiNhanhId),
      layGhiChuCoc(hien.filter((x) => x.loai === "tien" && laTheCoc(tenThe(x))).map((x) => ({ id: x.id ?? "", khach_id: x.khach_id, hoa_don_dong_id: x.hoa_don_dong_id, tong_tien: x.tong_tien, ngay_cap: x.ngay_cap, ghi_chu: x.ghi_chu }))),
      dungBuoi && idsGoi.length ? db.from("goi_the_dich_vu").select("goi_id, dich_vu_id").in("goi_id", idsGoi) : Promise.resolve({ data: [] as { goi_id: string; dich_vu_id: string }[] }),
      dungBuoi ? db.from("dich_vu").select("id, ten").eq("hoat_dong", true).order("ten") : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
    ]);
    const dvDu = (dvBuoi0 ?? []).map((d) => ({ gia_tri: d.id, nhan: d.ten }));
    const dvCuaGoi = (goiId: string | null) => { const ds = (lkGoi ?? []).filter((l) => l.goi_id === goiId).map((l) => dvDu.find((d) => d.gia_tri === l.dich_vu_id)).filter((d): d is { gia_tri: string; nhan: string } => !!d); return ds.length || goiId ? ds : dvDu; }; // thẻ có gói: chỉ dịch vụ của gói (rỗng = gửi chính thẻ, chị Lâm 11/11/2026)
    const nvBuoi = luaChonNhanVien((nv ?? []).filter((n) => n.vai_tro !== "nha_dau_tu"));
    const bsBuoi = [{ gia_tri: "", nhan: "Không có" }, ...(nv ?? []).filter((n) => n.vai_tro === "bac_si").map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))];
    noiDung = (
      <>
        <div className="mb-3 flex flex-wrap gap-2" aria-label="Lọc thẻ theo tình trạng">
          {LOC_THE.map(([m, ten]) => {
            const n = dsThe.filter((x) => khopLoc(x.tinh_trang, m)).length;
            return <Link key={m} href={`/khach-hang/${id}?tab=the&loc=${m}`} scroll={false} aria-current={loc === m ? "true" : undefined}
              className={`rounded-tag border px-3 py-1 text-[13px] ${loc === m ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{ten} <span className="tabular-nums text-muc-3">{n}</span></Link>;
          })}
        </div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[13px] text-muc-3">Tổng số thẻ: <span className="font-medium tabular-nums text-muc">{hien.length}</span></p>
          {dungBuoi && <NutNhieuThe nhanVien={nvBuoi} bacSi={bsBuoi} the={dsThe.filter((x) => x.loai === "lan" && (x.tinh_trang === "hoat_dong" || x.tinh_trang === "sap_het")).map((x) => ({ id: x.id ?? "", ten: tenThe(x), ma: x.ma ?? "", buoiCon: Number(x.so_buoi_con ?? 0), buoiTong: x.so_buoi_tong == null ? null : Number(x.so_buoi_tong), dichVu: dvCuaGoi(x.goi_id), goiId: x.goi_id }))} />}
        </div>
        {hien.length === 0 ? <p className="py-10 text-center text-[14px] text-muc-3">Không có thẻ nào.</p> : (
          <LuoiThe>
            {hien.map((x) => (
              <KhoiThe key={x.id} an={{ khach: true }} t={{ id: x.id ?? "", ma: x.ma ?? "", ten: tenThe(x), loai: x.loai ?? "lan", tinhTrang: x.tinh_trang,
                buoiCon: Number(x.so_buoi_con ?? 0), buoiTong: x.so_buoi_tong == null ? null : Number(x.so_buoi_tong), soDu: Number(x.so_du_tien ?? 0), tongTien: x.tong_tien == null ? null : Number(x.tong_tien), giaTri: giaTriThe(x),
                ngayCap: x.ngay_cap, han: x.han_dung, lanGan: bsThe.lanGan(x.id ?? ""), lichToi: bsThe.lichToi(x.khach_id), phuTrach: bsThe.phuTrach(x.khach_id), coc: cocThe.has(x.id ?? "") ? cocThe.get(x.id ?? "") : undefined }}
                nut={<>{dungBuoi && x.loai === "lan" && (x.tinh_trang === "hoat_dong" || x.tinh_trang === "sap_het") ? <NutBuoi theId={x.id ?? ""} nhanVien={nvBuoi} bacSi={bsBuoi} dichVu={dvCuaGoi(x.goi_id)} goiId={x.goi_id} tenThe={tenThe(x)} buoiCon={Number(x.so_buoi_con ?? 0)} buoiTong={x.so_buoi_tong == null ? null : Number(x.so_buoi_tong)} action={thucHienBuoi} truTrucTiep={duocTruBuoiTrucTiep(nd)} /> : null}
                {suaThe && x.trang_thai !== "thu_hoi" && <NutHop kieu="chu" nhan="Gia hạn" tieuDe={`Gia hạn thẻ ${x.ma ?? ""}`} moTa="Đặt ngày hết hạn mới cho thẻ. Không đổi số buổi / số dư / tiền. Ghi vào Lịch sử thẻ." an={{ ids: x.id ?? "" }} giaTri={{ han_moi: x.han_dung ?? "" }} truong={[{ ten: "han_moi", nhan: "Ngày hết hạn mới", loai: "ngay", batBuoc: true }, { ten: "ly_do", nhan: "Lý do (không bắt buộc)", loai: "chu", rong: true }]} nhanLuu="Gia hạn thẻ" action={giaHanNhieuThe} />}
                {suaThe && x.trang_thai !== "thu_hoi" && <NutSuaThe t={{ id: x.id ?? "", ma: x.ma ?? "", loai: x.loai ?? "lan", han_dung: x.han_dung, gia_tri_buoi: x.gia_tri_buoi, ghi_chu: x.ghi_chu }} maKhach={k.ma ?? ""} nhan="Sửa" />}</>} />
            ))}
          </LuoiThe>
        )}
      </>
    );
  } else if (tab === "ghi-chu") {
    const { data: gc } = await db.from("khach_ghi_chu").select("*").eq("khach_id", id).order("tao_luc", { ascending: false });
    const tr: Truong[] = [
      { ten: "tinh_trang", nhan: "Tình trạng", loai: "nhieu_dong" }, { ten: "yeu_cau", nhan: "Yêu cầu của khách", loai: "nhieu_dong" },
      { ten: "phuong_an", nhan: "Phương án điều trị", loai: "nhieu_dong" }, { ten: "ket_qua", nhan: "Kết quả", loai: "nhieu_dong" },
    ];
    noiDung = (
      <>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-[14px] font-medium text-muc">Ghi chú điều trị</h3>{(gc ?? []).length > 0 && xemSucKhoe && <Link href={`/in/ghi-chu-khach/${id}`} target="_blank" className="flex h-9 items-center rounded-nho border border-vien-dam px-3.5 text-[13px] font-medium text-muc-2 hover:bg-giay-tram">In ghi chú</Link>}</div>
        {duocThemGhiChu(nd) && <div className="mb-5"><NutHop nhan="+ Thêm ghi chú" tieuDe="Thêm ghi chú điều trị" moTa="Ghi chú điều trị, chăm sóc của khách. Ghi sai thì bấm Sửa ở ghi chú đó." rong truong={tr} an={{ khach_id: id }} action={luuGhiChu} /></div>}
        {(gc ?? []).length === 0 && <p className="chu-tieu-de py-10 text-center text-[22px] text-muc-3">Chưa có ghi chú điều trị.</p>}
        <ol className="space-y-5">
          {(gc ?? []).map((g) => (
            <li key={g.id} className="border-l-2 border-dat pl-4">
              <div className="flex flex-wrap items-center gap-x-3 text-[12px] text-muc-3"><span>{ngayGioVN(g.tao_luc)} · {tenNv.get(g.tao_boi ?? "") ?? (g.sh_id ? "SalonHero" : "—")}{g.nhap_dot === "APP-SUA" ? " · đã sửa" : ""}</span>
                {(coQuyen(nd, "hoso.sua") || (duocThemGhiChu(nd) && !!g.tao_boi && g.tao_boi === nd.nhanVienId)) && <NutHop kieu="chu" nhan="Sửa" tieuDe="Sửa ghi chú" rong truong={tr} an={{ id: g.id, khach_id: id }}
                  giaTri={{ tinh_trang: g.tinh_trang ?? "", yeu_cau: g.yeu_cau ?? "", phuong_an: g.phuong_an ?? "", ket_qua: g.ket_qua ?? "" }} action={suaGhiChu} />}</div>
              <dl className="mt-1.5 space-y-2 text-[14px]">
                {([[g.sh_id && !g.yeu_cau && !g.phuong_an && !g.ket_qua ? "Ghi chú" : "Tình trạng", g.tinh_trang], ["Yêu cầu", g.yeu_cau], ["Phương án", g.phuong_an], ["Kết quả", g.ket_qua]] as const).map(([a, b]) => b && (<div key={a}><dt className="nhan-muc">{a}</dt><dd className="mt-0.5 whitespace-pre-line text-muc">{b}</dd></div>))}
              </dl>
            </li>
          ))}
        </ol>
      </>
    );
  } else if (tab === "ghi-chu-cskh") {
    const { data: gc } = await db.from("khach_ghi_chu").select("id, tinh_trang, yeu_cau, tao_boi, tao_luc, sh_id, nhap_dot").eq("khach_id", id).eq("loai", "cskh").order("tao_luc", { ascending: false }).limit(300);
    const idNv = [...new Set((gc ?? []).map((g) => g.tao_boi).filter((x): x is string => !!x))];
    const { data: nvGc } = idNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idNv) : { data: [] as { id: string; ho_ten: string }[] };
    const tenGc = new Map((nvGc ?? []).map((n) => [n.id, n.ho_ten]));
    const tr: Truong[] = [
      { ten: "yeu_cau", nhan: "Mục", loai: "chon", luaChon: ["Đặt lịch", "Chăm sóc sau", "Khác"].map((x) => ({ gia_tri: x, nhan: x })) },
      { ten: "tinh_trang", nhan: "Nội dung", loai: "nhieu_dong", batBuoc: true, goiY: "Khách hẹn qua thứ 6, nhắc trước 1 ngày; sau buổi khách hơi đỏ, gọi hỏi lại..." },
    ];
    noiDung = (
      <>
        <h3 className="mb-3 text-[14px] font-medium text-muc">Ghi chú chăm sóc khách (đặt lịch, chăm sóc sau)</h3>
        {sua && <div className="mb-5"><NutHop nhan="+ Thêm ghi chú" tieuDe="Thêm ghi chú CSKH" moTa="Ghi thông tin đặt lịch, chăm sóc sau cho khách. Ghi sai thì bấm Sửa ở ghi chú đó." rong truong={tr} an={{ khach_id: id }} giaTri={{ yeu_cau: "Đặt lịch" }} action={luuGhiChuCskh} /></div>}
        {(gc ?? []).length === 0 && <p className="chu-tieu-de py-10 text-center text-[22px] text-muc-3">Chưa có ghi chú CSKH.</p>}
        <ol className="space-y-4">
          {(gc ?? []).map((g) => (
            <li key={g.id} className="border-l-2 border-dat pl-4">
              <div className="flex flex-wrap items-center gap-x-3 text-[12px] text-muc-3"><span>{ngayGioVN(g.tao_luc)} · {tenGc.get(g.tao_boi ?? "") ?? (g.sh_id ? "SalonHero" : "—")}{g.yeu_cau ? ` · ${g.yeu_cau}` : ""}{g.nhap_dot === "APP-SUA" ? " · đã sửa" : ""}</span>
                {sua && (coQuyen(nd, "hoso.sua") || (!!g.tao_boi && g.tao_boi === nd.nhanVienId)) && <NutHop kieu="chu" nhan="Sửa" tieuDe="Sửa ghi chú CSKH" rong truong={tr} an={{ id: g.id, khach_id: id }}
                  giaTri={{ yeu_cau: g.yeu_cau ?? "", tinh_trang: g.tinh_trang ?? "" }} action={suaGhiChuCskh} />}</div>
              <p className="mt-1 whitespace-pre-line text-[14px] text-muc [overflow-wrap:anywhere]">{g.tinh_trang}</p>
            </li>
          ))}
        </ol>
        {(gc ?? []).length === 300 && <p className="mt-4 text-[12px] text-muc-3">Đang hiện 300 ghi chú mới nhất.</p>}
      </>
    );
  } else if (tab === "dong-thoi-gian") {
    // 2.2 CRM Đợt 2: một dòng thời gian — liên hệ lead (mọi lead của khách), gọi chăm sóc, phiếu tư vấn. Không có tiền.
    const { ds, ten } = await docDongThoiGian({ khachId: id, sdt: k.dien_thoai, phan: ["lead", "cham_soc", "tu_van"], toiDa: 150 });
    noiDung = (
      <>
        <p className="mb-4 text-[13px] text-muc-3">Ai đã nói gì, hứa gì với khách: liên hệ lead (Hộp Lead), cuộc gọi chăm sóc (Chăm sóc khách / Việc gọi hôm nay), phiếu tư vấn. Mới nhất trên cùng, tối đa 150 dòng.</p>
        <DongThoiGianChung ds={ds} ten={ten} trong="Khách chưa có lần liên hệ, cuộc gọi hay phiếu tư vấn nào." />
      </>
    );
  } else if (tab === "nguoi-than") {
    const { data: nt } = await db.from("khach_nguoi_than").select("*").eq("khach_id", id).order("ho_ten");
    const tr: Truong[] = [{ ten: "ho_ten", nhan: "Họ tên", loai: "chu", batBuoc: true }, { ten: "quan_he", nhan: "Quan hệ", loai: "chu", goiY: "Mẹ, chồng, bạn..." }, { ten: "dien_thoai", nhan: "Điện thoại", loai: "chu" }];
    noiDung = (
      <>
        {sua && <div className="mb-5"><NutHop nhan="Thêm người thân" tieuDe="Thêm người thân" truong={tr} an={{ khach_id: id }} action={luuNguoiThan} /></div>}
        <Bang noi duLieu={nt ?? []} khoa={(r) => r.id} trong="Chưa có người thân nào." cot={[
          { nhan: "Họ tên", hienThi: (r) => <span className="text-muc">{r.ho_ten}</span> }, { nhan: "Quan hệ", hienThi: (r) => r.quan_he ?? "" }, { nhan: "Điện thoại", hienThi: (r) => r.dien_thoai ?? "" },
          ...(sua ? [{ nhan: "", hienThi: (r: NonNullable<typeof nt>[number]) => (
            <span className="flex gap-4">
              <NutHop kieu="chu" nhan="Sửa" tieuDe={`Sửa: ${r.ho_ten}`} truong={tr} an={{ khach_id: id }} giaTri={{ ...r, quan_he: r.quan_he ?? "", dien_thoai: r.dien_thoai ?? "" }} action={luuNguoiThan} />
              <NutHop kieu="chu" nguy nhan="Xoá" tieuDe="Xoá người thân" xacNhan={`Xoá ${r.ho_ten} khỏi danh sách người thân?`} an={{ id: r.id, khach_id: id }} nhanLuu="Xoá" action={xoaNguoiThan} />
            </span>) }] : []),
        ]} />
      </>
    );
  } else if (tab === "thanh-toan") {
    noiDung = <ThanhToanKhach khachId={id} t={sp} />;
  } else if (tab === "lich-su") {
    noiDung = <LichSuGiaoDich khachId={id} t={sp} />;
  } else if (tab === "lich-hen") {
    noiDung = <LichHenKhach khachId={id} tatCa={(sp as { lh?: string }).lh === "tat-ca"} />;
  } else if (tab === "lich-su-lam") {
    noiDung = <LichSuLamDichVu khachId={id} tatCa={(sp as { ls?: string }).ls === "tat-ca"} />;
  } else if (tab === "tu-van") {
    const [{ data: pv }, { data: dvTv }] = await Promise.all([
      db.from("phieu_tu_van").select("*").eq("khach_id", id).order("ngay_tu_van", { ascending: false }).order("tao_luc", { ascending: false }).limit(50),
      db.from("dich_vu").select("id, ma, ten").order("ma"),
    ]);
    const idP = (pv ?? []).map((p) => p.id);
    const { data: ncTv } = idP.length ? await db.from("phieu_tu_van_nhu_cau").select("phieu_id, noi_dung").in("phieu_id", idP).order("tao_luc") : { data: [] as { phieu_id: string; noi_dung: string }[] };
    const dvLcTv = (dvTv ?? []).map((d) => ({ gia_tri: d.id, nhan: `${d.ma} · ${d.ten}` }));
    const trTv = truongPhieuTuVan(nvLC, dvLcTv, false);
    noiDung = (
      <>
        <h3 className="mb-3 text-[14px] font-medium text-muc">Phiếu tư vấn</h3>
        {sua0 && <div className="mb-5"><NutHop nhan="Ghi phiếu tư vấn" tieuDe={`Phiếu tư vấn: ${k.ho_ten}`} moTa="Thông tin → phân tích → giải pháp → kết quả. Phiếu sửa được (có nhật ký), không xoá." rong truong={trTv} an={{ khach_id: id }}
          giaTri={{ tu_van_vien_id: nd.nhanVienId, ngay_tu_van: homNayHCM(), ket_qua: "cho_chot" }} action={luuPhieuTuVan} /></div>}
        <DanhSachPhieuTuVan phieu={pv ?? []} nhuCau={gomNhuCau(ncTv ?? [])} tenNv={tenNv} tenDv={new Map((dvTv ?? []).map((d) => [d.id, d.ten]))} truong={trTv} duocSua={sua0} luu={luuPhieuTuVan} />
      </>
    );
  } else if (tab === "sau-dieu-tri") {
    // Mỗi lần điều trị = một hoá đơn hoàn thành có dịch vụ; lịch hoàn thành chưa có hoá đơn hoàn thành thì đánh giá theo lịch.
    const [{ data: hds }, { data: lichs }, { data: hdLich }] = await Promise.all([
      db.from("hoa_don").select("id, ma, ngay_hd").eq("khach_id", id).eq("trang_thai", "hoan_thanh").eq("la_so_du_dau", false).order("ngay_hd", { ascending: false }).limit(30),
      db.from("lich_hen").select("id, bat_dau").eq("khach_id", id).eq("trang_thai", "hoan_thanh").order("bat_dau", { ascending: false }).limit(30),
      db.from("hoa_don").select("lich_hen_id").eq("khach_id", id).eq("trang_thai", "hoan_thanh").not("lich_hen_id", "is", null),
    ]);
    const idHd = (hds ?? []).map((h) => h.id);
    const coHd = new Set((hdLich ?? []).map((x) => x.lich_hen_id));
    const lichRieng = (lichs ?? []).filter((l) => !coHd.has(l.id));
    const idLich = lichRieng.map((l) => l.id);
    const [{ data: dongDv }, { data: dvLich }, { data: dgH }, { data: dgL }] = await Promise.all([
      idHd.length ? db.from("hoa_don_dong").select("hoa_don_id, ten").eq("loai", "dich_vu").in("hoa_don_id", idHd) : Promise.resolve({ data: [] as { hoa_don_id: string; ten: string }[] }),
      idLich.length ? db.from("lich_hen_dich_vu").select("lich_id, dich_vu(ten)").in("lich_id", idLich) : Promise.resolve({ data: [] as { lich_id: string; dich_vu: { ten: string } | null }[] }),
      idHd.length ? db.from("danh_gia_sau_dieu_tri").select("*").in("hoa_don_id", idHd) : Promise.resolve({ data: [] }),
      idLich.length ? db.from("danh_gia_sau_dieu_tri").select("*").in("lich_hen_id", idLich) : Promise.resolve({ data: [] }),
    ]);
    const dvCua = (ma: string) => (dongDv ?? []).filter((d) => d.hoa_don_id === ma).map((d) => d.ten).join(", ");
    const dgCua = new Map([...(dgH ?? []).map((d) => [d.hoa_don_id!, d] as const), ...(dgL ?? []).map((d) => [d.lich_hen_id!, d] as const)]);
    type DongSdt = { khoa: string; ngay: string; nhan: React.ReactNode; dv: string; an: Record<string, string> };
    const dong: DongSdt[] = [
      ...(hds ?? []).filter((h) => dvCua(h.id)).map((h) => ({ khoa: h.id, ngay: h.ngay_hd, nhan: <Link href={`/hoa-don/${h.id}`} className="font-medium text-nhan-dam hover:underline">{h.ma}</Link>, dv: dvCua(h.id), an: { hoa_don_id: h.id } })),
      ...lichRieng.map((l) => ({ khoa: l.id, ngay: l.bat_dau.slice(0, 10), nhan: <span className="text-muc-2">Lịch hẹn (chưa có hoá đơn)</span>, dv: (dvLich ?? []).map((d) => (d.dich_vu as unknown as { ten: string } | null)?.ten).filter(Boolean).join(", "), an: { lich_hen_id: l.id } })),
    ].sort((a, b) => (a.ngay < b.ngay ? 1 : -1)).slice(0, 30);
    const duocGhi = coQuyen(nd, "ban.tao") || coQuyen(nd, "lich.sua");
    // 2.7 CRM Đợt 2: điểm hài lòng ghi khi CSKH gọi "Sau điều trị" (sổ gọi chỉ thêm dòng).
    const { data: diemGoi } = await db.from("cham_soc_cuoc_goi").select("id, ngay_goc, diem, y_kien, nguoi_id, tao_luc").eq("khach_id", id).eq("loai", "sau_dieu_tri").not("diem", "is", null).order("tao_luc", { ascending: false }).limit(30);
    const idNgDiem = [...new Set((diemGoi ?? []).map((g) => g.nguoi_id).filter((x): x is string => !!x))];
    const { data: ngDiem } = idNgDiem.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idNgDiem) : { data: [] as { id: string; ho_ten: string }[] };
    const tenNgDiem = new Map((ngDiem ?? []).map((n) => [n.id, n.ho_ten]));
    noiDung = (
      <>
        <h3 className="mb-1 text-[14px] font-medium text-muc">Khách hài lòng sau điều trị</h3>
        <p className="mb-4 text-[13px] text-muc-3">Cảm nhận của khách về cả lần điều trị (khác với đánh giá sao từng nhân viên ở hoá đơn). Không hài lòng sẽ tự tạo khiếu nại. Mỗi lần điều trị một đánh giá.</p>
        <Bang noi duLieu={dong} khoa={(r) => r.khoa} trong="Khách chưa có lần điều trị nào hoàn thành." cot={[
          { nhan: "Ngày", hienThi: (r) => ngayVN(r.ngay) }, { nhan: "Hoá đơn / lịch", chinh: true, hienThi: (r) => r.nhan }, { nhan: "Dịch vụ", hienThi: (r) => <span className="text-[13px]">{r.dv}</span> },
          { nhan: "Khách cảm thấy", hienThi: (r) => { const d = dgCua.get(r.khoa); return d ? <div><NhanTrangThai kieu={KET_QUA_DG[d.ket_qua].kieu}>{KET_QUA_DG[d.ket_qua].ten}</NhanTrangThai>{d.ly_do && <div className="mt-0.5 text-[12px] text-muc-3">{LY_DO_KHONG_HAI_LONG[d.ly_do]}</div>}{d.khieu_nai_id && <Link href={`/khieu-nai/${d.khieu_nai_id}`} className="text-[12px] font-medium text-nhan-dam hover:underline">Xem khiếu nại</Link>}</div> : <span className="text-muc-3">Chưa ghi</span>; } },
          ...(duocGhi ? [{ nhan: "", hienThi: (r: DongSdt) => { const d = dgCua.get(r.khoa); return <NutHop kieu="chu" nhan={d ? "Sửa" : "Ghi đánh giá"} tieuDe="Khách hài lòng sau điều trị" moTa="Sửa được (có nhật ký). Không hài lòng sẽ tự tạo khiếu nại." an={r.an} giaTri={{ ket_qua: d?.ket_qua ?? "hai_long", ly_do: d?.ly_do ?? "", ghi_chu: d?.ghi_chu ?? "" }} truong={truongSauDieuTri()} action={luuDanhGiaSauDieuTri} />; } }] : []),
        ]} />
        <h3 className="mb-1 mt-6 text-[14px] font-medium text-muc">Điểm hài lòng qua cuộc gọi Sau điều trị</h3>
        <p className="mb-3 text-[13px] text-muc-3">CSKH hỏi điểm 1–5 và ghi ý kiến khi gọi hỏi thăm (màn Việc gọi hôm nay / Chăm sóc khách). 1–2 điểm: báo quản lý, ghi khiếu nại nếu khách phản ánh.</p>
        <Bang noi duLieu={diemGoi ?? []} khoa={(r) => r.id} trong="Chưa có điểm nào từ cuộc gọi Sau điều trị." cot={[
          { nhan: "Lúc gọi", chinh: true, hienThi: (r) => ngayGioVN(r.tao_luc) },
          { nhan: "Điều trị ngày", hienThi: (r) => ngayVN(r.ngay_goc) },
          { nhan: "Điểm", hienThi: (r) => <NhanTrangThai kieu={(r.diem ?? 0) >= 4 ? "tot" : (r.diem ?? 0) <= 2 ? "loi" : "cho"}>{r.diem}/5</NhanTrangThai> },
          { nhan: "Ý kiến của khách", hienThi: (r) => <span className="line-clamp-3 whitespace-pre-line text-[13px]">{r.y_kien ?? ""}</span> },
          { nhan: "Người gọi", hienThi: (r) => tenNgDiem.get(r.nguoi_id ?? "") ?? "" },
        ]} />
      </>
    );
  } else if (tab === "khieu-nai") {
    const xemKn = coQuyen(nd, "kn.ghi") || coQuyen(nd, "kn.duyet");
    const [{ data: kns }, { data: bcs }, { data: bhs }, { data: buoiDa }, { data: dvAll }, { data: chBh }] = await Promise.all([
      xemKn ? db.from("khieu_nai").select("id, ma, loai, noi_dung, trang_thai, tiep_nhan_luc").eq("khach_id", id).order("tiep_nhan_luc", { ascending: false }).limit(30) : Promise.resolve({ data: [] }),
      db.from("bien_chung").select("id, ma, dau_hieu, trang_thai, bao_luc").eq("khach_id", id).order("bao_luc", { ascending: false }).limit(30),
      xemKn ? db.from("bao_hanh_lan").select("id, dich_vu_id, ngay_lam_lai, moc, ty_le_giam").eq("khach_id", id).order("ngay_lam_lai", { ascending: false }).limit(30) : Promise.resolve({ data: [] }),
      db.from("buoi_thuc_hien").select("dich_vu_id, ngay_lam").eq("khach_id", id).eq("trang_thai", "da_lam").order("ngay_lam", { ascending: false }).limit(500),
      db.from("dich_vu").select("id, ma, ten, dich_vu_nhom(kieu_bao_hanh)"),
      db.from("cau_hinh").select("khoa, gia_tri").like("khoa", "bh_%"),
    ]);
    const dvMap = new Map((dvAll ?? []).map((d) => [d.id, d as unknown as { id: string; ma: string; ten: string; dich_vu_nhom: { kieu_bao_hanh: string } | null }]));
    const cuoi = new Map<string, string>();
    for (const b of buoiDa ?? []) if (!cuoi.has(b.dich_vu_id)) cuoi.set(b.dich_vu_id, b.ngay_lam);
    const ts = thamSoBaoHanh(chBh ?? []), homNay = homNayHCM();
    const dongBh = [...cuoi.entries()].map(([dvId, ngay]) => ({ dvId, ngay, kq: tinhBaoHanh(ngay, homNay, dvMap.get(dvId)?.dich_vu_nhom?.kieu_bao_hanh ?? "chuan", ts), thang: thangTron(ngay, homNay) })).sort((a, b) => (a.ngay < b.ngay ? 1 : -1));
    const dvLc = (dvAll ?? []).map((d) => ({ gia_tri: d.id, nhan: `${d.ma} · ${d.ten}` }));
    const MOC: Record<string, string> = { duoi_moc_1: "Dưới mốc đầu", moc_1: "Mốc 3–6 tháng", moc_2: "Mốc 6–12 tháng", tren_moc_3: "Trên 12 tháng", nam_mot_lan: "Triệt lông 1 năm/lần" };
    noiDung = (
      <div className="space-y-8">
        <div className="flex flex-wrap gap-2.5">
          {coQuyen(nd, "kn.ghi") && <NutHop nhan="Ghi khiếu nại" tieuDe={`Ghi nhận khiếu nại: ${k.ho_ten}`} action={ghiKhieuNai} an={{ khach_id: id }} giaTri={{ kenh: "truc_tiep", loai: "dich_vu" }} rong truong={truongKhieuNai(dvLc, false)} nhanLuu="Ghi nhận" />}
          {(coQuyen(nd, "bc.bao") || coQuyen(nd, "kn.ghi")) && <NutHop kieu="phu" nhan="Báo dấu hiệu bất thường" tieuDe={`Báo bất thường: ${k.ho_ten}`} moTa="Ngừng thao tác gây rủi ro, đưa khách đến bác sĩ rồi mới ghi. Bác sĩ và lãnh đạo nhận thông báo ngay." action={baoBienChung} an={{ khach_id: id }} rong truong={truongBaoBatThuong(dvLc, false)} nhanLuu="Báo ngay" />}
        </div>
        <section><h3 className="mb-1 text-[15px] font-semibold text-muc">Bảo hành theo dịch vụ</h3>
          <p className="mb-3 text-[13px] text-muc-3">Tính từ buổi cuối của từng dịch vụ (Khung nghiệp vụ 4.4.2). Chỉ bấm “Ghi làm lại” khi khách thật sự được làm lại theo bảo hành.</p>
          <Bang noi duLieu={dongBh} khoa={(r) => r.dvId} trong="Khách chưa có buổi nào đã làm nên chưa có mốc bảo hành." cot={[
            { nhan: "Dịch vụ", chinh: true, hienThi: (r) => dvMap.get(r.dvId)?.ten ?? "" },
            { nhan: "Buổi cuối", hienThi: (r) => <div className="text-[13px]">{ngayVN(r.ngay)}<div className="text-muc-3">cách {r.thang} tháng</div></div> },
            { nhan: "Mốc hiện tại", hienThi: (r) => <div className="text-[13px]"><span className="font-medium text-muc">{r.kq.nhan}</span><div className="text-muc-3">{r.kq.chiTiet}</div></div> },
            ...(coQuyen(nd, "kn.ghi") ? [{ nhan: "", hienThi: (r: (typeof dongBh)[number]) => <NutHop kieu="chu" nhan="Ghi làm lại" tieuDe={`Làm lại theo bảo hành: ${dvMap.get(r.dvId)?.ten ?? ""}`} moTa={`${r.kq.nhan}: ${r.kq.chiTiet} Mốc và % ưu đãi do hệ thống tính, lưu lại như lúc này.`} action={ghiBaoHanh} an={{ khach_id: id, dich_vu_id: r.dvId }} truong={[{ ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }]} nhanLuu="Ghi nhận" /> }] : []),
          ]} /></section>
        {xemKn && <section><h3 className="mb-2 text-[15px] font-semibold text-muc">Khiếu nại</h3>
          <Bang noi duLieu={kns ?? []} khoa={(r) => r.id} trong="Khách chưa có khiếu nại nào." cot={[
            { nhan: "Mã", chinh: true, hienThi: (r) => <Link className="font-medium text-nhan-dam hover:underline" href={`/khieu-nai/${r.id}`}>{r.ma}</Link> },
            { nhan: "Loại", hienThi: (r) => LOAI_KN[r.loai]?.replace(" (chuyển biến chứng)", "") }, { nhan: "Nội dung", hienThi: (r) => <span className="line-clamp-2 text-[13px]">{r.noi_dung}</span> },
            { nhan: "Ngày", hienThi: (r) => ngayGioVN(r.tiep_nhan_luc) }, { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={TT_KN[r.trang_thai].kieu}>{TT_KN[r.trang_thai].ten}</NhanTrangThai> },
          ]} /></section>}
        <section><h3 className="mb-2 text-[15px] font-semibold text-muc">Biến chứng</h3>
          <Bang noi duLieu={bcs ?? []} khoa={(r) => r.id} trong="Khách chưa có ca biến chứng nào." cot={[
            { nhan: "Mã", chinh: true, hienThi: (r) => <Link className="font-medium text-nhan-dam hover:underline" href={`/khieu-nai/bien-chung/${r.id}`}>{r.ma}</Link> },
            { nhan: "Dấu hiệu", hienThi: (r) => <span className="line-clamp-2 text-[13px]">{r.dau_hieu}</span> }, { nhan: "Báo lúc", hienThi: (r) => ngayGioVN(r.bao_luc) },
            { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={TT_BC[r.trang_thai].kieu}>{TT_BC[r.trang_thai].ten}</NhanTrangThai> },
          ]} /></section>
        {xemKn && (bhs ?? []).length > 0 && <section><h3 className="mb-2 text-[15px] font-semibold text-muc">Đã làm lại theo bảo hành</h3>
          <Bang noi duLieu={bhs ?? []} khoa={(r) => r.id} trong="" cot={[
            { nhan: "Dịch vụ", chinh: true, hienThi: (r) => dvMap.get(r.dich_vu_id)?.ten ?? "" }, { nhan: "Ngày làm lại", hienThi: (r) => ngayVN(r.ngay_lam_lai) },
            { nhan: "Mốc", hienThi: (r) => `${MOC[r.moc]}${r.ty_le_giam != null ? ` · ưu đãi ${Number(r.ty_le_giam)}%` : ""}` },
          ]} /></section>}
      </div>
    );
  } else if (tab === "nhac-nho") {
    // Nhắc nhở chuyển từ SalonHero (60 nghìn dòng): đang nhắc lên trước, rồi theo ngày nhắc mới nhất.
    const trang = Math.max(1, Math.min(10_000, Number(trangDiem) || 1));
    const { data: ds, count } = await db.from("khach_nhac").select("id, ngay_nhac, noi_dung, ghi_chu, trang_thai, dich_vu_ten, kieu_lap, lap_khoang, so_lan_lap, cac_ngay_nhac, hoan_thanh_luc, nguoi_tao_ten, nguoi_phu_trach_ten", { count: "exact" })
      .eq("khach_id", id).order("trang_thai", { ascending: true }).order("ngay_nhac", { ascending: false, nullsFirst: false }).range((trang - 1) * DIEM_MOI_TRANG, trang * DIEM_MOI_TRANG - 1);
    const soTrang = Math.max(1, Math.ceil((count ?? 0) / DIEM_MOI_TRANG));
    const lk = (n: number) => `/khach-hang/${id}?tab=nhac-nho&trang=${n}`;
    const NHAN_NHAC: Record<string, { nhan: string; kieu: "tot" | "cho" | "loi" | "tram" }> = { dang_nhac: { nhan: "Chưa thực hiện", kieu: "cho" }, da_xong: { nhan: "Đã xong", kieu: "tot" }, huy: { nhan: "Đã huỷ", kieu: "tram" } };
    const dvNhac = sua0 ? await dichVuChoNhac() : [];
    // Lịch sử gọi chăm sóc (ghi từ trang Chăm sóc khách): 20 lần gần nhất.
    const { data: goiRaw } = await db.from("cham_soc_cuoc_goi").select("id, loai, ngay_goc, trang_thai, chi_tiet, noi_dung, ngay_goi_lai, khong_can_goi_lai, nguoi_id, tao_luc").eq("khach_id", id).order("tao_luc", { ascending: false }).limit(20);
    const nguoiGoi = new Map<string, string>();
    const idNguoi = [...new Set((goiRaw ?? []).map((g) => g.nguoi_id).filter((x): x is string => !!x))];
    if (idNguoi.length) for (const n of (await db.from("nhan_vien").select("id, ho_ten").in("id", idNguoi)).data ?? []) nguoiGoi.set(n.id, n.ho_ten);
    noiDung = (
      <>
        {(goiRaw ?? []).length > 0 && (
          <section className="mb-6">
            <h3 className="mb-2 text-[15px] font-semibold text-muc">Lịch sử chăm sóc (gọi điện)</h3>
            <Bang noi duLieu={goiRaw ?? []} khoa={(r) => r.id} trong="" cot={[
              { nhan: "Lúc gọi", chinh: true, hienThi: (r) => ngayGioVN(r.tao_luc) },
              { nhan: "Lý do gọi", hienThi: (r) => <span className="text-[13px]">{nhanHang(r.loai)} · {ngayVN(r.ngay_goc)}</span> },
              { nhan: "Kết quả", hienThi: (r) => { const t = nhanTrangThaiGoi(r.trang_thai); return <div className="text-[13px]">{t && <NhanTrangThai kieu={t.kieu}>{t.nhan}</NhanTrangThai>}{r.ngay_goi_lai && <div className="text-muc-3">Gọi lại {ngayVN(r.ngay_goi_lai)}</div>}{r.khong_can_goi_lai && <div className="text-muc-3">Không cần gọi lại</div>}</div>; } },
              { nhan: "Nội dung", hienThi: (r) => <span className="line-clamp-3 whitespace-pre-line text-[13px]">{[r.chi_tiet, r.noi_dung].filter(Boolean).join(" — ")}</span> },
              { nhan: "Người gọi", hienThi: (r) => nguoiGoi.get(r.nguoi_id ?? "") ?? "" },
            ]} />
          </section>
        )}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><p className="text-[13px] text-muc-3">{soVN(count ?? 0)} nhắc nhở (chưa thực hiện xếp trước). <Link href="/khach-hang/nhac-nho" className="underline underline-offset-2">Lịch nhắc chăm sóc</Link></p>
          {sua0 && <HopTaoNhac kieu="phu" khach={{ id, ten: k.ho_ten ?? "" }} dichVu={dvNhac} nhanVien={luaChonNhanVien((nv ?? []).filter((n) => n.vai_tro !== "nha_dau_tu"))} phuTrachMacDinh={k.nguoi_phu_trach_id ?? nd.nhanVienId} homNay={homNayHCM()} action={taoNhacTay} />}</div>
        <Bang noi duLieu={ds ?? []} khoa={(r) => r.id} trong="Khách chưa có nhắc nhở nào." cot={[
          { nhan: "Ngày nhắc", chinh: true, hienThi: (r) => (r.ngay_nhac ? ngayGioVN(r.ngay_nhac) : "") },
          { nhan: "Trạng thái", hienThi: (r) => { const n = NHAN_NHAC[r.trang_thai] ?? NHAN_NHAC.dang_nhac; return <NhanTrangThai kieu={n.kieu}>{n.nhan}</NhanTrangThai>; } },
          { nhan: "Nội dung", hienThi: (r) => <span className="line-clamp-3 whitespace-pre-line text-[13px]">{r.noi_dung ?? ""}{r.ghi_chu ? ` — ${r.ghi_chu}` : ""}</span> },
          { nhan: "Dịch vụ", hienThi: (r) => r.dich_vu_ten ?? "" },
          { nhan: "Lặp", hienThi: (r) => moTaLapNhac(r) },
          { nhan: "Người tạo", hienThi: (r) => r.nguoi_tao_ten ?? "" },
          { nhan: "Phụ trách", hienThi: (r) => r.nguoi_phu_trach_ten ?? "" },
          ...(sua0 ? [{ nhan: "", hienThi: (r: { id: string; trang_thai: string }) => <NutTrangThaiNhac id={r.id} tt={r.trang_thai} /> }] : []),
        ]} />
        {soTrang > 1 && (
          <nav aria-label="Trang nhắc nhở" className="mt-4 flex items-center justify-between gap-3 text-[13px]">
            {trang > 1 ? <Link scroll={false} href={lk(trang - 1)} className="font-medium text-nhan-dam hover:underline">← Trang trước</Link> : <span />}
            <span className="tabular-nums">Trang {trang}/{soTrang}</span>
            {trang < soTrang ? <Link scroll={false} href={lk(trang + 1)} className="font-medium text-nhan-dam hover:underline">Trang sau →</Link> : <span />}
          </nav>
        )}
      </>
    );
  } else if (tab === "diem-thuong") {
    const trang = Math.max(1, Math.min(10_000, Number(trangDiem) || 1));
    let qDiem = db.from("khach_diem_so").select("id, tao_luc, loai, so_diem, so_du_sau_sh, ly_do, ma_hoa_don_sh, hoa_don_sh_id, nguoi_tao_ten, chi_nhanh_id", { count: "exact" }).eq("khach_id", id);
    if (loaiDiemLoc) qDiem = qDiem.eq("loai", loaiDiemLoc);
    const { data: ds, count } = await qDiem.order("tao_luc", { ascending: false }).order("id", { ascending: false }).range((trang - 1) * DIEM_MOI_TRANG, trang * DIEM_MOI_TRANG - 1);
    const shIds = [...new Set((ds ?? []).map((r) => r.hoa_don_sh_id).filter((x): x is number => x != null))];
    const { data: hdLk } = shIds.length ? await db.from("hoa_don").select("id, sh_id").in("sh_id", shIds) : { data: [] };
    const hdTheoSh = new Map((hdLk ?? []).map((h) => [h.sh_id, h.id]));
    const tenCn = new Map((cn ?? []).map((c) => [c.id, c.ten]));
    const soTrang = Math.max(1, Math.ceil((count ?? 0) / DIEM_MOI_TRANG));
    const lk = (n: number) => `/khach-hang/${id}?tab=diem-thuong${loaiDiemLoc ? `&loai_diem=${loaiDiemLoc}` : ""}&trang=${n}`;
    noiDung = (
      <>
        <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <p><span className="text-[13px] text-muc-3">Số dư điểm hiện tại </span><span className="text-[20px] font-medium tabular-nums text-muc">{soVN(kx?.diem_so_du ?? 0)}</span></p>
          <p className="text-[13px] text-muc-3">{soVN(count ?? 0)} lần cộng/trừ điểm{loaiDiemLoc ? ` thuộc loại “${LOAI_DIEM[loaiDiemLoc]}”` : ""}</p>
        </div>
        <nav aria-label="Lọc điểm theo loại" className="mb-4 flex flex-wrap gap-1.5 text-[12px]">
          {[["", "Tất cả loại"], ...Object.entries(LOAI_DIEM)].map(([ma, nhan]) => (
            <Link key={ma} scroll={false} href={`/khach-hang/${id}?tab=diem-thuong${ma ? `&loai_diem=${ma}` : ""}`} aria-current={loaiDiemLoc === ma ? "true" : undefined}
              className={`rounded-md border px-3 py-1 font-medium ${loaiDiemLoc === ma ? "border-nhan bg-nhan-nhat text-nhan-dam" : "border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>{nhan}</Link>
          ))}
        </nav>
        <Bang noi duLieu={ds ?? []} khoa={(r) => String(r.id)} trong={loaiDiemLoc ? "Không có dòng điểm nào thuộc loại này." : "Khách chưa có lịch sử điểm thưởng."} cot={[
          { nhan: "Thời gian", chinh: true, hienThi: (r) => ngayGioVN(r.tao_luc) },
          { nhan: "Loại", hienThi: (r) => LOAI_DIEM[r.loai] ?? r.loai },
          { nhan: "Điểm", phai: true, hienThi: (r) => <span className={`tabular-nums font-medium ${r.so_diem < 0 ? "text-loi" : "text-muc"}`}>{r.so_diem > 0 ? "+" : ""}{soVN(r.so_diem)}</span> },
          { nhan: "Số dư sau", phai: true, hienThi: (r) => (r.so_du_sau_sh != null ? soVN(r.so_du_sau_sh) : "") },
          { nhan: "Hoá đơn", hienThi: (r) => { const hd = r.hoa_don_sh_id != null ? hdTheoSh.get(r.hoa_don_sh_id) : undefined; return hd ? <Link className="font-medium text-nhan-dam hover:underline" href={`/hoa-don/${hd}`}>{r.ma_hoa_don_sh}</Link> : (r.ma_hoa_don_sh ?? ""); } },
          { nhan: "Chi nhánh", hienThi: (r) => tenCn.get(r.chi_nhanh_id ?? "") ?? "" },
          { nhan: "Người tạo", hienThi: (r) => r.nguoi_tao_ten ?? "" },
          { nhan: "Lý do", hienThi: (r) => <span className="line-clamp-2 text-[13px]">{r.ly_do ?? ""}</span> },
        ]} />
        {soTrang > 1 && (
          <nav aria-label="Trang lịch sử điểm" className="mt-4 flex items-center justify-between gap-3 text-[13px]">
            {trang > 1 ? <Link scroll={false} href={lk(trang - 1)} className="font-medium text-nhan-dam hover:underline">← Trang trước</Link> : <span />}
            <span className="tabular-nums">Trang {trang}/{soTrang}</span>
            {trang < soTrang ? <Link scroll={false} href={lk(trang + 1)} className="font-medium text-nhan-dam hover:underline">Trang sau →</Link> : <span />}
          </nav>
        )}
      </>
    );
  } else {
    // Chỉ lấy + ký link cho trang đầu; phần còn lại LuoiAnh xin thêm khi cuộn tới (khách có thể có hàng nghìn ảnh).
    const [trangDau, { count: tongAnh }, { count: soTam }] = await Promise.all([
      docTrangAnh(id, 0, SO_ANH_TRANG_DAU),
      db.from("khach_anh").select("id", { count: "exact", head: true }).eq("khach_id", id),
      db.from("khach_anh").select("id", { count: "exact", head: true }).eq("khach_id", id).not("het_han", "is", null),
    ]);
    // Ảnh cũ ở kho lưu trữ (Lark): số ảnh, ảnh đang mở xem tạm, và yêu cầu lấy ảnh gần nhất.
    const [{ data: lt }, { data: yc }] = await Promise.all([
      db.from("khach_anh_luu_tru").select("so_anh").eq("khach_id", id).maybeSingle(),
      db.from("yeu_cau_lay_anh").select("trang_thai, tao_luc, so_anh_lay").eq("khach_id", id).order("tao_luc", { ascending: false }).limit(1).maybeSingle(),
    ]);
    // Còn ảnh cũ chưa về → tự xếp yêu cầu lấy (mỗi lần tối đa 300 ảnh, xong lượt này tới lượt sau). Lần trước lỗi trong 10 phút qua thì chưa thử lại.
    const conLaiCu = Math.max(0, (lt?.so_anh ?? 0) - (soTam ?? 0));
    const dangLayCu = yc?.trang_thai === "cho" || yc?.trang_thai === "dang_lay";
    const loiGanDay = (yc?.trang_thai === "loi" && moiXayRa(yc.tao_luc, 10 * 60_000)) || (yc?.trang_thai === "xong" && yc.so_anh_lay === 0); // lượt trước không lấy thêm được ảnh nào: không lặp mãi
    noiDung = (
      <>
        {coQuyen(nd, "anh.them") && <TaiAnh khachId={id} />}
        {lt && lt.so_anh > 0 && coQuyen(nd, "anh.xem") && <AnhCuLuuTru khachId={id} canLay={conLaiCu > 0 && !dangLayCu && !loiGanDay} dangLay={dangLayCu} />}
        {!k.dong_y_dung_hinh && <p className="mb-4 rounded-nho bg-canh-bao-nen px-3 py-2 text-[13px] text-canh-bao">Khách chưa đồng ý bằng văn bản cho dùng hình ảnh: ảnh chỉ lưu hồ sơ điều trị, không dùng cho quảng cáo.</p>}
        {(tongAnh ?? 0) === 0 && !dangLayCu && <p className="chu-tieu-de py-10 text-center text-[22px] text-muc-3">Chưa có ảnh nào.</p>}
        <LuoiAnh khachId={id} banDau={trangDau} tong={tongAnh ?? 0} quyenXoa={coQuyen(nd, "anh.them") ? { tatCa: coQuyen(nd, "hoso.sua"), nhanVienId: nd.nhanVienId } : null} />
      </>
    );
  }

  const NUT_LIEN_KET = "flex h-9 items-center rounded-nho border border-vien-dam px-3.5 text-[13px] font-medium text-muc-2 hover:bg-giay-tram";
  // Thu nợ ngay trên hồ sơ (Vân Anh 18/11/2026: thấy "Còn nợ" mà không có chỗ bấm trả nợ). Dùng đúng bảng + hàm thu nợ của báo cáo Khách hàng nợ.
  const thuNoDuoc = coQuyen(nd, "no.thu") && tongNo > 0;
  const { data: dsTkNo } = thuNoDuoc ? await db.from("tai_khoan_ngan_hang").select("id, ngan_hang, chu_tai_khoan, so_tai_khoan, chi_nhanh_id, dung_chuyen_khoan, dung_quet_the, mac_dinh").eq("hoat_dong", true).order("tao_luc") : { data: [] };
  const tenCnNo = new Map(((cn ?? []) as { id: string; ten: string }[]).map((c) => [c.id, c.ten]));
  // Thẻ tiền / tiền cọc còn dùng được: cho Trả nợ trừ thẳng vào thẻ (CN Vinh 20/11/2026). Đơn lịch sử SalonHero không trừ thẻ được nên bỏ qua.
  const { data: theTienNo } = thuNoDuoc && (no ?? []).some((h) => !h.la_lich_su) ? await db.from("v_the_khach").select("id, ma, so_du_tien, goi_id").eq("khach_id", id).eq("loai", "tien").in("tinh_trang", ["hoat_dong", "sap_het"]).gt("so_du_tien", 0) : { data: [] };
  const { data: goiTienNo } = (theTienNo ?? []).length ? await db.from("goi_the").select("id, ten").in("id", [...new Set((theTienNo ?? []).map((t) => t.goi_id as string))]) : { data: [] };
  const tenGoiTienNo = new Map((goiTienNo ?? []).map((g) => [g.id as string, g.ten as string]));
  const luaChonTheNo = (theTienNo ?? []).map((t) => ({ gia_tri: t.id as string, nhan: `${tenGoiTienNo.get(t.goi_id as string) ?? "Thẻ tiền"} · ${t.ma}`, soDu: Number(t.so_du_tien) }));
  const dongNo = (no ?? []).map((h) => ({ id: h.id, ma: h.ma, maSh: h.sh_ma, khachId: id, khach: k.ho_ten ?? "", dienThoai: "", chiNhanh: tenCnNo.get(h.chi_nhanh_id) ?? "", ngay: h.ngay_hd,
    tong: Number(h.tong_phai_thu), daThu: Number(h.da_thu), conNo: Number(h.con_no), soLan: 1, ngayCuoi: h.ngay_hd }));
  // Doanh thu cơ hội = "Báo giá dự kiến" của phiếu tư vấn "Chờ chốt" MỚI NHẤT của khách, không cộng dồn (chị Thuý/Hero 21/11/2026: 2 phiếu cùng 1 lần tư vấn bị cộng đôi). Chốt hoặc không chốt thì hết là cơ hội.
  const { data: tvCho } = await db.from("phieu_tu_van").select("bao_gia").eq("khach_id", id).eq("ket_qua", "cho_chot").order("ngay_tu_van", { ascending: false }).order("tao_luc", { ascending: false }).limit(1);
  const doanhThuCoHoi = Number(tvCho?.[0]?.bao_gia ?? 0);
  const chiSo: [string, string][] = [
    ["Tổng chi", tienVN(tongChi)], ["Chi 12 tháng gần nhất", tienVN(chi12)], ["Doanh thu cơ hội", tienVN(doanhThuCoHoi)], ["Thẻ đang dùng", soVN(k.so_the_dang_dung)], ["Còn nợ", tienVN(tongNo)], ["Điểm thưởng", soVN(kx?.diem_so_du ?? 0)], ["Tạo hồ sơ", ngayVN(k.tao_luc)],
  ];
  // Như đầu hồ sơ SalonHero: ghé thăm lần cuối + 3 số đếm đặt / đến / huỷ (chỉ khách có số từ SalonHero; "đặt từ app" SalonHero không xuất nên không có).
  const soDem: [string, string][] = [
    ["Tổng đơn", soVN(tongDon)], ["Tần suất đến trung bình", tanSuat != null ? `${soVN(tanSuat)} ngày / lần` : "Chưa đủ dữ liệu"],
    ...(kx?.lan_den_cuoi ? [["Ghé thăm lần cuối", ngayVN(kx.lan_den_cuoi)] as [string, string]] : []),
    ...(kx?.tong_dat_lich_goc != null ? [["Tổng số lần đặt trước", `${soVN(kx.tong_dat_lich_goc)} lần`], ["Tổng số lần đến trực tiếp", `${soVN(kx.tong_checkin_goc ?? 0)} lần`], ["Tổng số lần hủy đặt / không đến", `${soVN(kx.tong_huy_lich_goc ?? 0)} lần`]] as [string, string][] : []),
  ];
  return (
    <>
      <Link href="/khach-hang" className="mb-3 inline-block py-1 text-[13px] text-muc-3 hover:text-muc lg:hidden">← Danh sách khách</Link>
      <div className="the-noi p-4 pt-5 sm:p-5 sm:pt-6">
        {kx?.an_sh_xoa && (
          <p role="note" className="mb-4 rounded-nho bg-canh-bao-nen px-3 py-2 text-[13px] text-canh-bao">
            Hồ sơ này được dựng lại cho một khách <b>đã bị xoá bên SalonHero</b> (tên lưu trên hồ sơ: “{k.ho_ten}”) để giữ thẻ và hoá đơn cũ. Hồ sơ đang ẩn khỏi danh sách khách, ô tìm khách, số liệu và danh sách chăm sóc;
            thẻ, hoá đơn và doanh thu vẫn giữ nguyên. Muốn xem lại các hồ sơ này: ở Khách hàng, mở bộ lọc, bật “Hiện khách đã xoá bên SalonHero”.
          </p>
        )}
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="flex min-w-0 items-start gap-4">
          <AnhDaiDien id={id} anh={kx?.anh_dai_dien_url} ten={k.ho_ten ?? ""} co={72} />
          <div className="min-w-0">
            <h1 className="chu-tieu-de text-[20px] font-bold uppercase leading-tight text-muc [overflow-wrap:anywhere]">{kx?.an_sh_xoa ? "Khách đã xoá bên SalonHero" : k.ho_ten}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-muc-3"><span className="tabular-nums">{k.ma}</span><NhanTrangThai kieu={tt.kieu}>{tt.nhan}</NhanTrangThai><NhanTrangThai kieu="tram">Hạng {k.hang}</NhanTrangThai>
              {theSapHet.length > 0 && <Link href="/khach-hang/the-sap-het" title={theSapHet.map((t) => t.ten_goi).join(", ")}><NhanTrangThai kieu="cho">Thẻ sắp hết{theSapHet.length > 1 ? ` (${theSapHet.length})` : ""}</NhanTrangThai></Link>}
              {noNhom && noNhom.nhom >= 2 && <Link href="#con-no" title={VIEC_NHOM_NO[noNhom.nhom]}><NhanTrangThai kieu="loi">Nợ nhóm {noNhom.nhom} · quá hạn {noNhom.quaHanMax} ngày{noNhom.nhom >= 3 && qdNo.khoaLichNhom3 ? " · khoá đặt lịch" : ""}</NhanTrangThai></Link>}
              {sk?.thai_ky && sk.thai_ky !== "khong" && <NhanTrangThai kieu="loi">{sk.thai_ky === "mang_thai" ? "Đang mang thai" : "Đang cho con bú"}</NhanTrangThai>}
              {sk?.di_ung && !/^(không|ko|k|chưa|no)\b/i.test(sk.di_ung.trim()) && <NhanTrangThai kieu="loi">Dị ứng</NhanTrangThai>}
              {!sk && (xemSucKhoe || sua) && <NhanTrangThai kieu="cho">Chưa khai sức khỏe</NhanTrangThai>}
              {taiKham.length > 0 && <Link href="/khach-hang/tai-kham" title={`Hẹn tái khám ${ngayVN(taiKham[0].den_han)}`}><NhanTrangThai kieu="cho">{taiKham[0].so_ngay_tre > 0 ? `Quá hẹn tái khám ${taiKham[0].so_ngay_tre} ngày` : "Đến hẹn tái khám"}</NhanTrangThai></Link>}</div>
            {(nhom.length > 0 || sua) && (
              <div className="mt-1.5 flex flex-wrap items-center gap-1" aria-label="Nhóm khách">
                {nhom.map((n) => <NhanNhom key={n.id} ten={n.ten} mau={n.mau} />)}
                {sua && <NutHop kieu="chu" nhan={nhom.length ? "Đổi nhóm" : "Gán nhóm"} tieuDe={`Nhóm của ${k.ho_ten}`} moTa="Một khách có thể thuộc nhiều nhóm." truong={[{ ten: "nhom", nhan: "Nhóm khách", loai: "nhieu", luaChon: (moiNhom ?? []).map((n) => ({ gia_tri: n.id, nhan: n.ten })) }]} an={{ khach_id: id }} giaTri={{ nhom: nhom.map((n) => n.id) }} action={ganNhomChoKhach} />}
              </div>
            )}
          </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {sua && <NutHop kieu="phu" nhan="Sửa" tieuDe="Sửa hồ sơ khách" rong truong={truongSua} giaTri={giaTriSua} action={luuKhach} />}
            {coQuyen(nd, "lich.sua") && <Link href={`/lich-hen?khach=${id}`} className={NUT_LIEN_KET}>Đặt lịch</Link>}
            {coQuyen(nd, "ban.tao") && <Link href={`/ban-hang?khach=${id}`} className="nut-vang flex h-9 items-center rounded-nho px-3.5 text-[13px]">Tạo đơn</Link>}
            <Link href={`/in-ma-khach/${id}`} target="_blank" className={NUT_LIEN_KET}>In mã</Link>
            <Link href={`/in-ma-khach/${id}?kieu=phieu`} target="_blank" className={NUT_LIEN_KET}>In phiếu</Link>
            {coQuyen(nd, "khach.sdt") && /^0\d{8,10}$/.test((k.zalo || k.dien_thoai) ?? "") && <a href={`https://zalo.me/${(k.zalo || k.dien_thoai) ?? ""}`} target="_blank" rel="noopener noreferrer" className={NUT_LIEN_KET}>Nhắn Zalo</a>}
            {sua && <NutHop kieu="phu" nhan={k.danh_dau_mat ? "Bỏ đánh dấu mất" : "Đánh dấu đã mất"} tieuDe="Đánh dấu khách" xacNhan={k.danh_dau_mat ? "Đưa khách trở lại luồng chăm sóc?" : "Khách không còn quay lại? Trạng thái sẽ là 'Đã mất' cho tới khi bỏ đánh dấu."} an={{ id, mat: k.danh_dau_mat ? "0" : "1" }} nhanLuu="Xác nhận" action={danhDauMat} />}
            {coQuyen(nd, "khach.nhap") && <NutHop kieu="phu" nhan="Điểm" tieuDe={`Chỉnh điểm thưởng: ${k.ho_ten}`} moTa={`Số dư hiện tại ${soVN(kx?.diem_so_du ?? 0)} điểm. Sổ điểm chỉ thêm dòng: nhập số dương để cộng, số âm để trừ.`} truong={[{ ten: "so_diem", nhan: "Số điểm (+ cộng, − trừ)", loai: "chu", batBuoc: true, goiY: "vd 50 hoặc -50" }, { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true }]} an={{ khach_id: id }} nhanLuu="Ghi điểm" action={suaDiemKhach} />}
            {coQuyen(nd, "khach.nhap") && <NutHop kieu="phu" nguy nhan="Xoá" tieuDe={`Xoá khách ${k.ho_ten}`} xacNhan="Chỉ xoá được khách nhập nhầm (chưa có hoá đơn, lịch, thẻ, ảnh, ghi chú điều trị). Xoá rồi không khôi phục được. Tiếp tục?" an={{ id }} nhanLuu="Xoá khách" action={xoaKhach} />}
          </div>
        </div>
        <div className="mt-3 rounded-nho bg-giay-tram px-3 py-2 text-[13px]" aria-label="Ghi chú khách">
          <div className="flex items-center justify-between gap-3">
            <span className="font-medium text-muc">Ghi chú</span>
            {sua && <NutHop kieu="chu" nhan={k.ghi_chu ? "Sửa ghi chú" : "Thêm ghi chú"} tieuDe={`Ghi chú: ${k.ho_ten}`} moTa="Ghi nhanh thông tin khách (sở thích, lưu ý khi phục vụ, giờ tiện gọi...). Ghi chú điều trị ghi ở tab Ghi chú."
              truong={[{ ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }]} an={{ id }} giaTri={{ ghi_chu: k.ghi_chu ?? "" }} nhanLuu="Lưu ghi chú" action={suaGhiChuChung} />}
          </div>
          <p className="mt-0.5 whitespace-pre-line text-muc-2 [overflow-wrap:anywhere]">{k.ghi_chu || <span className="text-muc-3">Chưa có ghi chú.</span>}</p>
        </div>
        {phieuCoc.length > 0 && (
          <div className="mt-3 rounded-nho border border-vien px-3 py-2 text-[13px]" aria-label="Phiếu cọc">
            <span className="font-medium text-muc">Phiếu cọc <span className="font-normal text-muc-3">· tất toán tối đa {qdNo.cocTatToanNgay} ngày kể từ ngày cọc</span></span>
            <ul className="mt-1 space-y-1">
              {phieuCoc.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-muc-2">{tienVN(c.soTien)} · cọc {ngayVN(c.ngayCoc)} · hạn {ngayVN(c.hanTatToan)}{c.tt === "dang_giu" ? ` (còn ${Math.max(0, c.conNgay)} ngày)` : ""} · {c.lichBatDau ? `lịch ${ngayVN(c.lichBatDau.slice(0, 10))}` : "chưa có lịch hẹn"}</span>
                  <span className="flex items-center gap-2"><NhanTrangThai kieu={c.tt === "da_tat_toan" ? "tot" : c.tt === "cho_xu_ly" ? "loi" : c.tt === "dang_giu" ? "cho" : "tram"}>{TEN_TT_COC[c.tt]}</NhanTrangThai>
                    <a href={`/in/phieu-coc/${c.id}`} target="_blank" rel="noopener" className="font-medium text-nhan-dam hover:underline">In BM08</a>
                    {sua && (c.tt === "dang_giu" || c.tt === "cho_xu_ly") && <NutHop kieu="chu" nhan="Bảo lưu" tieuDe="Bảo lưu cọc" moTa={`Khách chưa dùng nhưng muốn đổi lịch (có xác nhận): bảo lưu tối đa ${qdNo.cocBaoLuuNgay} ngày, quá hạn thì cọc mất hiệu lực.`} truong={[{ ten: "ly_do", nhan: "Lý do / xác nhận của khách", loai: "nhieu_dong", rong: true, batBuoc: true }]} an={{ id: c.id, viec: "bao_luu" }} nhanLuu="Bảo lưu" action={xuLyPhieuCoc} />}
                    {sua && c.tt !== "da_tat_toan" && c.tt !== "het_hieu_luc" && <NutHop kieu="chu" nhan="Huỷ cọc" tieuDe="Huỷ phiếu cọc" moTa="Chỉ ghi nhận phiếu theo dõi. Hoàn hay giữ tiền cọc làm theo quy định PL11 (trừ ở thẻ tiền)." truong={[{ ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", rong: true, batBuoc: true }]} an={{ id: c.id, viec: "huy" }} nhanLuu="Huỷ phiếu" action={xuLyPhieuCoc} />}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <KhoiTraGopKhach nd={nd} khachId={id} hoaDonNo={(no ?? []).map((r) => ({ id: r.id as string, ma: r.ma as string }))} />
        {(xemSucKhoe || sua) && (
          <div className="mt-3 rounded-nho border border-vien px-3 py-2 text-[13px]" aria-label="Hồ sơ sức khỏe">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-muc">Sức khỏe <span className="font-normal text-muc-3">· bốn mục hỏi khi lập hồ sơ</span></span>
              {sua && <NutHop kieu="chu" nhan={sk ? "Sửa" : "Khai sức khỏe"} tieuDe={`Sức khỏe: ${k.ho_ten}`} moTa="Hỏi khách bốn mục này trước khi tư vấn. Khách không có thì ghi “Không”, đừng để trống. Mục để trống giữ nguyên giá trị cũ."
                truong={[
                  { ten: "di_ung", nhan: "Tiền sử dị ứng", loai: "nhieu_dong", rong: true, goiY: "Thuốc, mỹ phẩm, thực phẩm... hoặc “Không”" },
                  { ten: "thuoc_dang_dung", nhan: "Thuốc đang dùng", loai: "nhieu_dong", rong: true, goiY: "Tên thuốc hoặc “Không”" },
                  { ten: "thai_ky", nhan: "Mang thai / cho con bú", loai: "chon", luaChon: [{ gia_tri: "", nhan: "— giữ nguyên —" }, { gia_tri: "khong", nhan: "Không" }, { gia_tri: "mang_thai", nhan: "Đang mang thai" }, { gia_tri: "cho_con_bu", nhan: "Đang cho con bú" }] },
                  { ten: "tung_dieu_tri", nhan: "Từng điều trị da ở nơi khác", loai: "nhieu_dong", rong: true, goiY: "Nơi nào, khi nào, hoặc “Chưa”" },
                ]}
                an={{ id }} giaTri={{ di_ung: "", thuoc_dang_dung: "", thai_ky: "", tung_dieu_tri: "" }} nhanLuu="Lưu" action={luuSucKhoeKhach} />}
            </div>
            {!sk ? <p className="mt-0.5 text-muc-3">Chưa khai. Hỏi khách và ghi trước khi tư vấn.</p> : xemSucKhoe ? (
              <dl className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                {([["Tiền sử dị ứng", sk.di_ung], ["Thuốc đang dùng", sk.thuoc_dang_dung], ["Mang thai / cho con bú", sk.thai_ky === "mang_thai" ? "Đang mang thai" : sk.thai_ky === "cho_con_bu" ? "Đang cho con bú" : sk.thai_ky === "khong" ? "Không" : null], ["Từng điều trị da nơi khác", sk.tung_dieu_tri]] as const).map(([n, v]) => (
                  <div key={n}><dt className="text-muc-3">{n}</dt><dd className={`whitespace-pre-line [overflow-wrap:anywhere] ${v ? "text-muc-2" : "text-canh-bao"}`}>{v || "Chưa hỏi"}</dd></div>
                ))}
              </dl>
            ) : <p className="mt-0.5 text-muc-3">Đã khai. Chi tiết chỉ bác sĩ và người có quyền hồ sơ xem được.</p>}
          </div>
        )}
        {theDangDung.length > 0 && (
          <div className="mt-3 text-[13px]" aria-label="Thẻ, dịch vụ khách đang dùng">
            <p className="font-medium text-muc">Thẻ đang dùng ({soVN(theDangDung.length)})</p>
            <ul className="mt-1 divide-y divide-vien rounded-nho border border-vien">
              {theDangDung.map((x) => {
                const gt = giaTriThe(x);
                return (
                  <li key={x.id} className="px-3 py-2">
                    <p><Link href={`/the/${x.id}`} className="font-medium text-nhan-dam hover:underline [overflow-wrap:anywhere]">{tenThe(x)}</Link> <span className="text-[12px] text-muc-3">{x.ma}</span></p>
                    <p className="mt-0.5 flex flex-wrap gap-x-4 tabular-nums text-muc-3">
                      <span>{x.loai === "lan" ? "Còn" : "Số dư"} <span className="font-medium text-muc">{x.loai === "lan" ? buoiConLai(x.so_buoi_con, x.so_buoi_tong) : tienVN(x.so_du_tien)}</span></span>
                      <span>Giá trị thẻ <span className="font-medium text-muc">{gt == null ? "chưa ghi" : gt === 0 ? "0 đ (không ghi giá bán)" : tienVN(gt)}</span></span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-vien pt-3 sm:grid-cols-5 lg:grid-cols-3 xl:grid-cols-5">
          {chiSo.map(([a, b]) => (<div key={a}><dt className="text-[12px] text-muc-3">{a}</dt><dd className={`mt-0.5 text-[16px] font-medium tabular-nums ${a === "Doanh thu cơ hội" ? "font-semibold text-loi" : "text-muc"}`}>{a === "Tổng chi" && coQuyen(nd, "ban.xem") ? <Link href={`/khach-hang/${id}?tab=thanh-toan`} scroll={false} title="Xem các lần khách trả tiền" className="text-nhan-dam underline-offset-2 hover:underline">{b}</Link> : a === "Còn nợ" && tongNo > 0 ? <a href="#con-no" className="text-canh-bao underline-offset-2 hover:underline">{b}{thuNoDuoc ? " · Thu nợ" : ""}</a> : b}</dd></div>))}
        </dl>
        {soDem.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-vien pt-3 sm:grid-cols-4">
            {soDem.map(([a, b]) => (<div key={a}><dt className="text-[12px] text-muc-3">{a}</dt><dd className="mt-0.5 text-[14px] font-medium tabular-nums text-muc">{b}</dd></div>))}
          </dl>
        )}
      </div>
      {tongNo > 0 && (
        <section id="con-no" aria-label="Hoá đơn còn nợ" className="the-noi the-noi-thap mt-4 scroll-mt-20 px-4 pb-3 pt-4">
          <h2 className="text-[14px] font-semibold text-muc">Hoá đơn còn nợ · <span className="tabular-nums text-canh-bao">{tienVN(tongNo)}</span></h2>
          <p className="mb-2 mt-1 text-[12.5px] text-muc-3">{thuNoDuoc ? "Tích hoá đơn rồi bấm Trả nợ: chọn ngày thu và hình thức (tiền mặt, chuyển khoản...), thu hết số còn nợ của hoá đơn đã chọn. Thu một phần: bấm mã hoá đơn, dùng nút Thu nợ trong hoá đơn." : "Bạn chưa có quyền thu nợ."}</p>
          <BangNoKhach choPhepThu={thuNoDuoc} homNay={homNayHCM()} gom={false} dong={dongNo} taiKhoan={luaChonTaiKhoanForm(dsTkNo ?? [], nd.chiNhanhId ?? k.chi_nhanh_id ?? null)} theTien={luaChonTheNo} />
        </section>
      )}
      <section aria-label="Lịch hẹn sắp tới" className="the-noi the-noi-thap mt-4 px-4 pb-3 pt-4">
        <h2 className="text-[14px] font-semibold text-muc">Lịch hẹn sắp tới</h2>
        {(lichSap ?? []).length === 0 ? <p className="mt-1 text-[13px] text-muc-3">Khách chưa có lịch hẹn sắp tới.</p> : (
          <ul className="mt-2 divide-y divide-vien">
            {(lichSap ?? []).map((l) => {
              const dichVu = l.dich_vu_ten || (lichDv ?? []).filter((x) => x.lich_id === l.id).map((x) => tenDvLich.get(x.dich_vu_id)).filter(Boolean).join(", ");
              return (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2 text-[13px]">
                  <div className="min-w-0">
                    <div className="font-medium tabular-nums text-muc">{ngayGioVN(l.bat_dau)} <NhanTrangThai kieu={l.trang_thai === "chua_xac_nhan" ? "cho" : "tot"}>{NHAN_TT_LICH[l.trang_thai] ?? l.trang_thai}</NhanTrangThai></div>
                    <div className="text-muc-3 [overflow-wrap:anywhere]">{[dichVu, tenNv.get(l.nhan_vien_id ?? "") ? `NV: ${tenNv.get(l.nhan_vien_id ?? "")}` : ""].filter(Boolean).join(" · ") || "Chưa ghi dịch vụ"}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {coQuyen(nd, "khach.sdt") && k.dien_thoai && <a href={`tel:${k.dien_thoai}`} className="flex h-9 items-center rounded-nho border border-vien-dam px-3 font-medium text-muc-2 hover:bg-giay-tram">Gọi {k.dien_thoai}</a>}
                    {coQuyen(nd, "lich.sua") && <NutHop kieu="phu" nguy nhan="Huỷ lịch" tieuDe="Huỷ lịch hẹn" moTa={`Lịch ${ngayGioVN(l.bat_dau)}. Huỷ lịch phải ghi lý do; lịch đã huỷ không đặt lại được từ đây.`} nhanLuu="Huỷ lịch" an={{ id: l.id, trang_thai: "huy" }} truong={[{ ten: "ly_do", nhan: "Lý do huỷ", loai: "nhieu_dong", batBuoc: true, rong: true }]} action={doiTrangThaiLich} />}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      <div role="tablist" className="tab-khach mt-4 mb-4">
        {tabHopLe.map((m) => (
          <Link key={m.ma} href={`/khach-hang/${id}?tab=${m.ma}`} role="tab" aria-selected={tab === m.ma} scroll={false}>{m.ten}</Link>
        ))}
      </div>
      {noiDung}
    </>
  );
}

/** Số ảnh của khách cho nhãn tab: ảnh đã có trong kho riêng + ảnh cũ còn ở kho lưu trữ chưa lấy về. */
async function demAnhKhach(id: string) {
  const db = sb();
  const [{ count: coSan }, { count: tam }, { data: luuTru }] = await Promise.all([
    db.from("khach_anh").select("id", { count: "exact", head: true }).eq("khach_id", id),
    db.from("khach_anh").select("id", { count: "exact", head: true }).eq("khach_id", id).not("het_han", "is", null),
    db.from("khach_anh_luu_tru").select("so_anh").eq("khach_id", id).maybeSingle(),
  ]);
  return (coSan ?? 0) + Math.max(0, (luuTru?.so_anh ?? 0) - (tam ?? 0));
}

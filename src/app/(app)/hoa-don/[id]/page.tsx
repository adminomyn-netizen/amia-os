import type { Tables } from "@/lib/supabase/database.types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { chiHoaDonCuaMinh, coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { gioVN, homNayHCM, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { NUT_CHINH } from "@/components/ui/dinh-dang";
import { LOAI_VI, luaChonTaiKhoanForm, nhanKhoanThu, PHUONG_THUC_TIEN, VAI } from "@/lib/ban-hang";
import { chuanTenNganHang } from "@/lib/ngan-hang-ten";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { MucTrang } from "@/components/ui/MucTrang";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { dieuChinhNo, ghiNhanVat, ghiVatBoSung, huyHoaDon, huyLanTraNo, luuDanhGia, moLaiHoaDon, boSuaHoaDonForm, thuNo, xacNhanKeToan, boXacNhanKeToan } from "../actions";
import { maPhieuThu } from "@/lib/phieu-thu";
import { luuDanhGiaSauDieuTri } from "../sau-dieu-tri-actions";
import { KET_QUA_DG, LY_DO_KHONG_HAI_LONG, truongSauDieuTri } from "@/lib/sau-dieu-tri";
import { DanhGiaNhanVien } from "@/components/hoa-don/DanhGiaNhanVien";
import { TRANG_THAI_HD } from "@/lib/loc-hoa-don";
import { duocGhiVatBoSung, thangKhoaSo } from "@/lib/vat-bo-sung";
import { kyDaKhoa, layVatBoSungCuaDon } from "@/lib/vat-bo-sung-truy-van";
import { KhungCanhBaoThuThem } from "@/components/cong-no/KhungCanhBaoThuThem";
import { canhBaoChoNguoiDung } from "@/lib/cong-no-canh-bao-nd";

export default async function ChiTietHoaDon({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const nd = await yeuCauQuyen("ban.xem");
  const { id } = await params;
  const { moi } = await searchParams;
  const db = sb();
  const { data: h } = await db.from("hoa_don").select("*").eq("id", id).maybeSingle();
  if (!h || (nd.chiNhanhId && h.chi_nhanh_id !== nd.chiNhanhId)) notFound();
  if (chiHoaDonCuaMinh(nd) && h.nguoi_lap_id !== nd.nhanVienId) return <p className="text-[14px] text-muc-3">Bạn chỉ xem được hoá đơn do mình lập.</p>;
  const [{ data: dong }, { data: tt }, { data: nv }, { data: k }, { data: diem }, { data: lich }, { data: nguoiGt }, { data: cn }] = await Promise.all([
    db.from("hoa_don_dong").select("*").eq("hoa_don_id", id).order("tao_luc"),
    db.from("thanh_toan").select("*").eq("hoa_don_id", id).order("tao_luc"),
    db.from("nhan_vien").select("id, ho_ten"),
    h.khach_id ? db.from("khach_hang").select("id, ma, ho_ten, dien_thoai").eq("id", h.khach_id).maybeSingle() : Promise.resolve({ data: null }),
    // Điểm thưởng ghi cho hoá đơn này (đơn nhập từ SalonHero: sổ điểm tra theo mã đơn SalonHero).
    h.sh_id ? db.from("khach_diem_so").select("loai, so_diem").eq("hoa_don_sh_id", h.sh_id) : Promise.resolve({ data: [] }),
    h.lich_hen_id ? db.from("lich_hen").select("phong, ma_dat_lich").eq("id", h.lich_hen_id).maybeSingle() : Promise.resolve({ data: null }),
    h.nguoi_gioi_thieu_id ? db.from("khach_hang").select("id, ma, ho_ten").eq("id", h.nguoi_gioi_thieu_id).maybeSingle() : Promise.resolve({ data: null }),
    db.from("chi_nhanh").select("ten").eq("id", h.chi_nhanh_id).maybeSingle(),
  ]);
  // Tài khoản nhận tiền (0323): bảng nhỏ (vài chục dòng), đọc hết để hiện cả tài khoản đã ẩn của khoản thu cũ; ô chọn Thu nợ chỉ lấy tài khoản đang dùng.
  const { data: dsTk } = await db.from("tai_khoan_ngan_hang").select("id, ngan_hang, chu_tai_khoan, so_tai_khoan, chi_nhanh_id, dung_chuyen_khoan, dung_quet_the, mac_dinh, hoat_dong").order("tao_luc");
  const tkTheoId = new Map((dsTk ?? []).map((x) => [x.id, x]));
  // Thẻ tiền / thẻ cọc còn dùng được của khách: cho Thu nợ trừ thẳng vào thẻ (chi nhánh Vinh 20/11/2026). Đơn lịch sử SalonHero thì không.
  const { data: theTienKhach } = h.trang_thai === "hoan_thanh" && Number(h.con_no) > 0 && h.khach_id && !h.la_lich_su
    ? await db.from("v_the_khach").select("id, ma, so_du_tien, goi_id").eq("khach_id", h.khach_id).eq("loai", "tien").in("tinh_trang", ["hoat_dong", "sap_het"]).gt("so_du_tien", 0)
    : { data: [] };
  const { data: goiTheTien } = (theTienKhach ?? []).length ? await db.from("goi_the").select("id, ten").in("id", [...new Set((theTienKhach ?? []).map((t) => t.goi_id as string))]) : { data: [] };
  const tenGoiTien = new Map((goiTheTien ?? []).map((g) => [g.id as string, g.ten as string]));
  const luaChonTheTien = (theTienKhach ?? []).map((t) => ({ gia_tri: t.id as string, nhan: `${tenGoiTien.get(t.goi_id as string) ?? "Thẻ tiền"} · ${t.ma} · còn ${tienVN(Number(t.so_du_tien))}` }));
  const tkCuaTt = new Map((tt ?? []).map((x) => [x.id, x.tai_khoan_id]));
  /** "Vietcombank · Chủ TK · số TK" của một khoản thu; khoản cũ chưa rõ tài khoản thì tên ngân hàng như trước. */
  const taiKhoanNhan = (tkId: string | null | undefined, nganHang: string | null | undefined) => {
    const x = tkId ? tkTheoId.get(tkId) : undefined;
    return x ? [chuanTenNganHang(x.ngan_hang) ?? x.ngan_hang, x.chu_tai_khoan, x.so_tai_khoan].filter(Boolean).join(" · ") : nganHang ?? "";
  };
  // "Chỉnh sửa lần cuối" như SalonHero: thao tác ghi gần nhất trên hoá đơn (nhật ký; bỏ lượt xuất Excel vì không sửa gì), so với lúc chốt / huỷ, lấy mốc muộn nhất.
  const { data: nkCuoi } = await db.from("nhat_ky_truy_cap").select("nguoi_id, hanh_dong, luc").eq("doi_tuong", "hoa_don").eq("doi_tuong_id", id).neq("hanh_dong", "xuat_excel").order("luc", { ascending: false }).limit(1).maybeSingle();
  // Lịch sử nợ (như hộp "Nợ của khách" SalonHero): các lần trả nợ sau khi chốt đơn và các lần xoá nợ; chỉ dòng cuối còn hiệu lực được huỷ.
  const { data: lsNo } = h.trang_thai === "hoan_thanh" ? await db.rpc("lich_su_no_hoa_don", { p_id: id }) : { data: [] };
  const idsDong = (dong ?? []).map((d) => d.id);
  const idsOf = (k: "dich_vu_id" | "san_pham_id" | "goi_id") => [...new Set((dong ?? []).map((d) => d[k]).filter((x): x is string => !!x))];
  const [{ data: chia }, { data: maDv }, { data: maSp }, { data: maGoi }] = await Promise.all([
    idsDong.length ? db.from("dong_nhan_vien").select("*").in("dong_id", idsDong) : Promise.resolve({ data: [] as Tables<"dong_nhan_vien">[] }),
    idsOf("dich_vu_id").length ? db.from("dich_vu").select("id, ma").in("id", idsOf("dich_vu_id")) : Promise.resolve({ data: [] as { id: string; ma: string | null }[] }),
    idsOf("san_pham_id").length ? db.from("san_pham").select("id, ma, ma_vach").in("id", idsOf("san_pham_id")) : Promise.resolve({ data: [] as { id: string; ma: string | null; ma_vach: string | null }[] }),
    idsOf("goi_id").length ? db.from("goi_the").select("id, ma, loai, so_buoi").in("id", idsOf("goi_id")) : Promise.resolve({ data: [] as { id: string; ma: string | null; loai: string; so_buoi: number | null }[] }),
  ]);
  // Dòng dưới tên mục như SalonHero: mã dịch vụ / mã vạch sản phẩm / mã gói, thẻ lần thêm "Tổng số lần: N".
  const mDv = new Map((maDv ?? []).map((x) => [x.id, x.ma])), mSp = new Map((maSp ?? []).map((x) => [x.id, x.ma_vach || x.ma])), mGoi = new Map((maGoi ?? []).map((x) => [x.id, x]));
  const phuDong = (r: { dich_vu_id: string | null; san_pham_id: string | null; goi_id: string | null }) => {
    if (r.goi_id) { const g = mGoi.get(r.goi_id); return [g?.ma, g && g.loai !== "tien" ? (g.so_buoi ? `Tổng số lần: ${g.so_buoi}` : "Không giới hạn lần") : ""].filter(Boolean).join(" · "); }
    return (r.dich_vu_id ? mDv.get(r.dich_vu_id) : r.san_pham_id ? mSp.get(r.san_pham_id) : "") ?? "";
  };
  const tenNv = new Map((nv ?? []).map((x) => [x.id, x.ho_ten]));
  // Khoản thu chuyển từ SalonHero ghi người làm là tài khoản hệ thống, tên thu ngân thật nằm sau dấu "·" của ghi chú ("SalonHero PAYMENT · Trần Thị Thùy Dương"): in tên thật như SalonHero.
  const nguoiThu = (id: string | null | undefined, ghiChu: string | null | undefined) => { const ten = tenNv.get(id ?? "") ?? ""; const m = ten.normalize("NFC").includes("SalonHero") ? /[·•]\s*([^·•]+)$/.exec(ghiChu ?? "") : null; return m ? m[1].trim() : ten; };
  // Đánh giá nhân viên: người đứng vai Phục vụ ở bất kỳ dòng nào của hoá đơn đã hoàn thành.
  const idPhucVu = [...new Set((chia ?? []).filter((c) => c.vai === "phuc_vu").map((c) => c.nhan_vien_id))];
  const { data: dgia } = h.trang_thai === "hoan_thanh" && idPhucVu.length ? await db.from("danh_gia_nhan_vien").select("nhan_vien_id, diem, y_kien").eq("hoa_don_id", id) : { data: [] };
  const dongDg = idPhucVu.map((nvId) => { const d = (dgia ?? []).find((x) => x.nhan_vien_id === nvId); return { nhanVienId: nvId, ten: tenNv.get(nvId) ?? "", diem: d?.diem ?? 0, yKien: d?.y_kien ?? "" }; }).sort((a, b) => a.ten.localeCompare(b.ten, "vi"));
  const duocGhiDg = coQuyen(nd, "ban.tao") || coQuyen(nd, "lich.sua");
  // Khách hài lòng sau điều trị (khác đánh giá sao từng nhân viên): chỉ cho đơn hoàn thành của một khách, có ít nhất một dịch vụ.
  const coDichVu = (dong ?? []).some((d) => d.loai === "dich_vu");
  const { data: dgSdt } = h.trang_thai === "hoan_thanh" && h.khach_id && coDichVu && !h.la_so_du_dau ? await db.from("danh_gia_sau_dieu_tri").select("*").eq("hoa_don_id", id).maybeSingle() : { data: null };
  const hienSdt = h.trang_thai === "hoan_thanh" && !!h.khach_id && coDichVu && !h.la_so_du_dau;
  // Tháng đã khoá sổ: không ghi/sửa HĐ VAT của đơn; chênh VAT ghi vào sổ VAT bổ sung theo ngày ghi (0388).
  const [kyKhoa, vatThem] = h.trang_thai === "hoan_thanh" ? await Promise.all([kyDaKhoa(h.ngay_hd), layVatBoSungCuaDon(id)]) : [false, []];
  const tongVatThem = vatThem.reduce((s, d) => s + Number(d.chenh), 0);
  const chenhVN = (n: number) => `${n < 0 ? "− " : "+ "}${tienVN(Math.abs(n))}`;
  const { data: lichDg } = hienSdt && !dgSdt && h.lich_hen_id ? await db.from("danh_gia_sau_dieu_tri").select("id").eq("lich_hen_id", h.lich_hen_id).maybeSingle() : { data: null };
  // Đơn nhập từ SalonHero: người lập là tài khoản hệ thống, người làm thật nằm ở tên thu ngân đã hoàn tất đơn. Đơn tạo ở AMIA: chốt ngay khi lập nên người hoàn thành là người lập.
  const nguoiLap = (h.la_lich_su ? h.thu_ngan_ten : tenNv.get(h.nguoi_lap_id)) ?? "";
  const diemCong = (diem ?? []).filter((x) => x.loai === "cong_hoa_don").reduce((s, x) => s + x.so_diem, 0);
  const diemTru = (diem ?? []).filter((x) => x.loai === "hoan_hoa_don").reduce((s, x) => s + x.so_diem, 0);
  const t = TRANG_THAI_HD[h.trang_thai as keyof typeof TRANG_THAI_HD];
  // Mốc sửa cuối: nhật ký (ai, lúc) / huỷ / chốt. Đơn SalonHero không có nhật ký AMIA → lúc chốt + tên thu ngân.
  const mocSua = ([
    nkCuoi ? { luc: nkCuoi.luc, ai: tenNv.get(nkCuoi.nguoi_id ?? "") ?? "" } : null,
    h.huy_luc ? { luc: h.huy_luc, ai: h.la_lich_su ? h.thu_ngan_ten ?? "" : "" } : null,
    h.chot_luc ? { luc: h.chot_luc, ai: nguoiLap } : null,
  ].filter(Boolean) as { luc: string; ai: string }[]).sort((a, b) => b.luc.localeCompare(a.luc))[0];
  // Tiền khách đưa / trả lại khách (lưu lúc thanh toán ở Thu ngân, migration 0213): trả lại = khách đưa − phần thu tiền mặt của đơn.
  const tienMatThu = (tt ?? []).filter((x) => x.phuong_thuc === "tien_mat").reduce((s, x) => s + (x.loai === "thu" ? Number(x.so_tien) : -Number(x.so_tien)), 0);
  const khachDua = h.khach_dua == null ? null : Number(h.khach_dua);
  const KHOA_SH = "Đơn chuyển từ SalonHero: sửa ở SalonHero tới 15/11 (đồng bộ đêm ghi đè).";
  type Muc = [string, React.ReactNode];
  const thongTin = ([
    ["Chi nhánh", cn?.ten],
    h.khach_moi ? ["Khách", <span key="km" className="rounded-tag bg-loi-nen px-2 py-0.5 text-[12px] font-medium text-loi">Khách mới</span>] : null, // như SalonHero: cờ khách mới của hoá đơn (0212)
    ["Tạo lúc", ngayGioVN(h.tao_luc)],
    h.chot_luc ? ["Hoàn thành lúc", ngayGioVN(h.chot_luc)] : null,
    h.chot_luc && nguoiLap ? ["Hoàn thành bởi", nguoiLap] : null,
    h.huy_luc ? ["Huỷ lúc", ngayGioVN(h.huy_luc)] : null,
    ["Giờ vào", h.gio_vao ? gioVN(h.gio_vao) : gioVN(h.tao_luc)],
    h.gio_ra || h.chot_luc ? ["Giờ ra", gioVN((h.gio_ra ?? h.chot_luc) as string)] : null,
    // Như SalonHero "Đã xác nhận với kế toán ngày dd/MM/yyyy HH:mm"; AMIA ghi thêm người xác nhận.
    h.ke_toan_xac_nhan_luc ? ["Xác nhận với kế toán", <span key="kt" className="text-nhan-dam">Đã xác nhận ngày {ngayGioVN(h.ke_toan_xac_nhan_luc)}{h.ke_toan_xac_nhan_nguoi_id ? ` · ${tenNv.get(h.ke_toan_xac_nhan_nguoi_id) ?? ""}` : ""}</span>] : null,
    mocSua ? ["Chỉnh sửa lần cuối", `${ngayGioVN(mocSua.luc)}${mocSua.ai ? ` · ${mocSua.ai}` : ""}`] : null,
    khachDua != null ? ["Tiền khách đưa", tienVN(khachDua)] : null,
    khachDua != null ? ["Trả lại khách", tienVN(Math.max(khachDua - tienMatThu, 0))] : null,
    lich?.ma_dat_lich ? ["Lịch hẹn", lich.ma_dat_lich] : null,
    lich?.phong ? ["Vị trí / chỗ", lich.phong] : null,
    nguoiGt ? ["Người giới thiệu", <Link key="gt" href={`/khach-hang/${nguoiGt.id}`} className="font-medium text-nhan-dam hover:underline">{nguoiGt.ho_ten} · {nguoiGt.ma}</Link>] : null,
    diemCong || diemTru ? ["Điểm thưởng", `${diemCong > 0 ? `+${diemCong.toLocaleString("vi-VN")} điểm` : ""}${diemCong && diemTru ? " · " : ""}${diemTru ? `${diemTru.toLocaleString("vi-VN")} điểm (hoàn)` : ""}`] : null,
    Number(h.giam_diem) > 0 ? ["Đổi điểm", `giảm ${tienVN(h.giam_diem)}`] : null,
    Number(h.giam_voucher) > 0 ? ["Voucher", `giảm ${tienVN(h.giam_voucher)}`] : null,
  ] as (Muc | null)[]).filter((x): x is Muc => !!x && x[1] !== undefined && x[1] !== null && x[1] !== "");
  const coNo = h.trang_thai === "hoan_thanh" && Number(h.con_no) > 0;
  // Chị Dung 8/12/2026: Sổ thu tiền + Lịch sử nợ gộp thành một sổ công nợ kiểu kế toán (mẫu chị gửi): mỗi dòng Ngày · Số phiếu · Diễn giải ·
  // Số tiền khách nợ · Số tiền khách trả · Ngân hàng, cuối có Cộng và Còn nợ. Bên nợ = dòng hàng (+ giảm cả đơn, VAT, phụ phí, tip, xoá nợ);
  // bên trả = sổ thu tiền (hoàn/huỷ trả nợ ghi âm). Bỏ ghi chú máy tự sinh khi chuyển từ SalonHero ("SalonHero PAYMENT · tên").
  type DongSo = { key: string; ngay: string; thuTu: number; phieu: string; dienGiai: string; phu?: string; no?: number; tra?: number; nganHang?: string; daHuy?: boolean; hanhDong?: React.ReactNode };
  const ghiChuGon = (g: string | null | undefined) => { const x = (g ?? "").trim(); return /^SalonHero PAYMENT(_DEBT)?\b/i.test(x) ? "" : x; };
  const maHd = h.sh_ma && h.sh_ma !== h.ma ? `${h.ma} (SH ${h.sh_ma})` : h.ma;
  const lsTheoRef = new Map((lsNo ?? []).map((r) => [r.ref, r]));
  const nutNo = (r: NonNullable<typeof lsNo>[number]) => (
    <span className="flex flex-wrap justify-end gap-2">
      {r.loai === "tra_no" && !r.da_huy && coQuyen(nd, "no.thu") && <Link href={`/in/phieu-thu/${r.ref}`} target="_blank" className="text-[12px] font-medium text-nhan-dam hover:underline">In phiếu thu</Link>}
      {r.la_cuoi && h.la_lich_su && r.loai !== "xoa_no" && coQuyen(nd, "ban.huy") && <span className="text-[12px] text-muc-3" title={KHOA_SH}>Huỷ: khoá tới 15/11</span>}
      {r.la_cuoi && (!h.la_lich_su || r.loai === "xoa_no") && coQuyen(nd, "ban.huy") && (
        <NutHop kieu="chu" nguy nhan="Huỷ" tieuDe={r.loai === "xoa_no" ? "Huỷ lần xoá nợ" : "Huỷ lần trả nợ"} an={{ hoa_don_id: id, ref: r.ref }} nhanLuu="Huỷ dòng này"
          moTa={r.loai === "xoa_no" ? `Nợ ${tienVN(r.so_tien)} được tính lại cho khách.` : `Ghi dòng hoàn ${tienVN(r.so_tien)} cùng ngày ${ngayVN(r.ngay)}, cùng hình thức để sổ quỹ và báo cáo về như chưa thu. Dòng gốc vẫn còn trong sổ.`}
          truong={[{ ten: "ly_do", nhan: "Lý do huỷ (ít nhất 10 ký tự)", loai: "chu", batBuoc: true, rong: true }]} action={huyLanTraNo} />
      )}
    </span>
  );
  // Chị Dung 8/12/2026: dòng hàng đã nằm trong sổ công nợ nên bỏ bảng Dòng hàng riêng; mã, giảm giá, người hưởng ghi dòng phụ dưới diễn giải.
  const nguoiHuong = (dongId: string) => VAI.map((v) => { const ds = (chia ?? []).filter((c) => c.dong_id === dongId && c.vai === v.ma); return ds.length ? `${v.ten}: ${ds.map((c) => `${tenNv.get(c.nhan_vien_id)} ${Number(c.ti_le)}%`).join(", ")}` : null; }).filter(Boolean).join(" · ");
  const soCongNo: DongSo[] = [];
  // Hoá đơn đã huỷ: vẫn liệt kê dòng hàng (gạch ngang, không cộng nợ) để biết đơn từng bán gì.
  if (h.trang_thai === "huy") for (const d of dong ?? []) soCongNo.push({ key: `d${d.id}`, ngay: h.ngay_hd, thuTu: 0, phieu: maHd, dienGiai: `${d.loai === "goi_the" && !/^mua /i.test(d.ten) ? `Mua ${d.ten}` : d.ten}${d.so_luong > 1 ? ` ×${d.so_luong}` : ""}`, phu: [phuDong(d), `Thành tiền ${tienVN(d.thanh_tien)} (đơn đã huỷ)`, nguoiHuong(d.id)].filter(Boolean).join(" · "), daHuy: true });
  if (h.trang_thai !== "huy") {
    for (const d of dong ?? []) soCongNo.push({ key: `d${d.id}`, ngay: h.ngay_hd, thuTu: 0, phieu: maHd, dienGiai: `${d.loai === "goi_the" && !/^mua /i.test(d.ten) ? `Mua ${d.ten}` : d.ten}${d.so_luong > 1 ? ` ×${d.so_luong}` : ""}`, phu: [phuDong(d), Number(d.giam_gia) > 0 ? `Giá ${tienVN(Number(d.don_gia) * d.so_luong)}${d.so_luong > 1 ? ` (${tienVN(d.don_gia)} × ${d.so_luong})` : ""}, giảm ${tienVN(d.giam_gia)}${Number(d.don_gia) * d.so_luong > 0 ? ` (${Math.round((Number(d.giam_gia) * 10000) / (Number(d.don_gia) * d.so_luong)) / 100}%)` : ""}` : "", nguoiHuong(d.id)].filter(Boolean).join(" · ") || undefined, no: Number(d.thanh_tien) });
    if (Number(h.giam_gia_don) > 0) soCongNo.push({ key: "gd", ngay: h.ngay_hd, thuTu: 1, phieu: maHd, dienGiai: `Giảm giá cả đơn${Number(h.giam_diem) > 0 ? ` (gồm đổi điểm ${tienVN(h.giam_diem)})` : ""}`, no: -Number(h.giam_gia_don) });
    if (Number(h.vat_tien) > 0) soCongNo.push({ key: "vat", ngay: h.ngay_hd, thuTu: 1, phieu: maHd, dienGiai: `Thuế GTGT ${Number(h.vat_pct)}%`, no: Number(h.vat_tien) });
    if (Number(h.phu_phi) > 0) soCongNo.push({ key: "pp", ngay: h.ngay_hd, thuTu: 1, phieu: maHd, dienGiai: "Phụ phí", no: Number(h.phu_phi) });
    if (Number(h.tip) > 0) soCongNo.push({ key: "tip", ngay: h.ngay_hd, thuTu: 1, phieu: maHd, dienGiai: "Tip", no: Number(h.tip) });
    // Khớp với Phải thu của hoá đơn: lệch (làm tròn, cách tính cũ của SalonHero) thì ghi một dòng điều chỉnh để Cộng luôn đúng số phải thu.
    const lech = Number(h.tong_phai_thu) - soCongNo.reduce((a, r) => a + (r.no ?? 0), 0);
    if (Math.abs(lech) >= 1) soCongNo.push({ key: "lech", ngay: h.ngay_hd, thuTu: 1, phieu: maHd, dienGiai: "Điều chỉnh khác của hoá đơn", no: lech });
  }
  for (const x of tt ?? []) {
    const ls = lsTheoRef.get(x.id);
    const traNo = !!ls || /PAYMENT_DEBT|^Thu nợ/i.test(x.ghi_chu ?? "");
    const nhan = x.loai === "thu" ? (traNo ? "Khách trả nợ" : "Thu tiền khách hàng") : x.dao_cua_id ? "Huỷ lần trả nợ" : "Hoàn tiền cho khách";
    const nguoi = nguoiThu(x.nguoi_id, x.ghi_chu);
    soCongNo.push({ key: `t${x.id}`, ngay: x.ngay, thuTu: 2, phieu: maPhieuThu(x.so_phieu), dienGiai: `${nhan}${ls?.da_huy ? " (đã huỷ)" : ""}`, phu: [nguoi ? `Thu bởi ${nguoi}` : "", ghiChuGon(x.ghi_chu)].filter(Boolean).join(" · ") || undefined,
      tra: x.loai === "hoan" ? -Number(x.so_tien) : Number(x.so_tien), nganHang: [nhanKhoanThu(x.phuong_thuc, x.loai_vi), taiKhoanNhan(x.tai_khoan_id, x.ngan_hang)].filter(Boolean).join(" · "), daHuy: !!ls?.da_huy, hanhDong: ls ? nutNo(ls) : undefined });
  }
  for (const r of (lsNo ?? []).filter((r) => r.loai === "xoa_no")) soCongNo.push({ key: `x${r.ref}`, ngay: r.ngay, thuTu: 3, phieu: "", dienGiai: `Xoá nợ${r.da_huy ? " (đã huỷ)" : ""}`, phu: [nguoiThu(r.nguoi_id, r.ly_do), r.ly_do].filter(Boolean).join(" · ") || undefined, no: r.da_huy ? undefined : -Number(r.so_tien), daHuy: r.da_huy, hanhDong: nutNo(r) });
  soCongNo.sort((a, b) => String(a.ngay).localeCompare(String(b.ngay)) || a.thuTu - b.thuTu);
  const congNo = soCongNo.reduce((a, r) => a + (r.no ?? 0), 0), congTra = soCongNo.reduce((a, r) => a + (r.tra ?? 0), 0);
  const conNoSo = h.trang_thai === "huy" ? 0 : Number(h.con_no);

  // Cảnh báo thu ngân (0400): hoá đơn chưa huỷ của khách có tên. Công tắc tắt / không có quyền no.thu thì rỗng, không gọi RPC.
  const canhBaoKhach = h.khach_id && h.trang_thai !== "huy" ? (await canhBaoChoNguoiDung(nd, [h.khach_id])).get(h.khach_id) : undefined;
  return (
    <>
      <TieuDeNoi tieuDe={h.ma} phu={<span className="flex flex-wrap items-center gap-2"><NhanTrangThai kieu={t.kieu}>{t.nhan}</NhanTrangThai><span>{ngayVN(h.ngay_hd)}{h.tao_luc ? ` ${gioVN(h.tao_luc)}` : ""} · lập bởi {nguoiLap}</span>{k && <Link href={`/khach-hang/${k.id}`} className="font-medium text-nhan-dam hover:underline">{k.ho_ten} · {k.ma}</Link>}{k?.dien_thoai && <a href={`tel:${k.dien_thoai}`} className="tabular-nums text-muc-2 hover:underline">{k.dien_thoai}</a>}</span>}>
        <Link href={`/in/hoa-don/${id}`} target="_blank" className="h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram">In hoá đơn</Link>
        {h.trang_thai === "hoan_thanh" && !h.ke_toan_xac_nhan_luc && coQuyen(nd, "hd.ke_toan") && (
          <NutHop kieu="phu" nhan="Xác nhận với Kế toán" tieuDe="Xác nhận với Kế toán" xacNhan={`Bạn có chắc chắn xác nhận nộp kế toán đơn ${h.ma} không? Hệ thống ghi lại người xác nhận và thời điểm, chỉ Chủ mới bỏ xác nhận được (hoá đơn mở lại để sửa cũng tự bỏ xác nhận).`}
            an={{ hoa_don_id: id }} nhanLuu="Xác nhận" action={xacNhanKeToan} />
        )}
        {h.ke_toan_xac_nhan_luc && coQuyen(nd, "hd.bo_ke_toan") && (
          <NutHop kieu="phu" nguy nhan="Bỏ xác nhận" tieuDe="Bỏ xác nhận với Kế toán" xacNhan={`Bỏ xác nhận kế toán của đơn ${h.ma} (đã xác nhận ${ngayGioVN(h.ke_toan_xac_nhan_luc)}${h.ke_toan_xac_nhan_nguoi_id ? ` · ${tenNv.get(h.ke_toan_xac_nhan_nguoi_id) ?? ""}` : ""})? Hệ thống ghi lại người bỏ và thời điểm; kế toán xác nhận lại sau.`}
            an={{ hoa_don_id: id }} nhanLuu="Bỏ xác nhận" action={boXacNhanKeToan} />
        )}
        {coNo && coQuyen(nd, "no.thu") && (
          <NutHop nhan="Thu nợ" tieuDe="Thu nợ" moTa={`Còn nợ ${tienVN(h.con_no)}. Mỗi lần thu được ghi vào sổ thu tiền, không sửa lại được.`} an={{ hoa_don_id: id }} giaTri={{ phuong_thuc: "tien_mat", so_tien: Number(h.con_no), ngay: homNayHCM() }}
            truong={[{ ten: "phuong_thuc", nhan: "Phương thức", loai: "chon", luaChon: luaChonTheTien.length ? [...PHUONG_THUC_TIEN, { gia_tri: "the_tien", nhan: "Thẻ tiền / tiền cọc" }] : PHUONG_THUC_TIEN, batBuoc: true }, { ten: "the_id", nhan: "Chọn thẻ", loai: "chon", luaChon: luaChonTheTien, batBuoc: true, rong: true, hienKhi: { ten: "phuong_thuc", la: ["the_tien"] } }, { ten: "loai_vi", nhan: "Loại ví", loai: "chon", luaChon: LOAI_VI, batBuoc: true, hienKhi: { ten: "phuong_thuc", la: ["vi_dien_tu"] } },
              { ten: "tai_khoan_id", nhan: "Tài khoản nhận", loai: "chon", luaChon: luaChonTaiKhoanForm((dsTk ?? []).filter((x) => x.hoat_dong), h.chi_nhanh_id), batBuoc: true, rong: true, hienKhi: { ten: "phuong_thuc", la: ["chuyen_khoan", "quet_the"] } }, { ten: "so_tien", nhan: "Số tiền thu", loai: "tien", batBuoc: true }, { ten: "ngay", nhan: "Ngày thu", loai: "ngay" }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "chu", rong: true }]} action={thuNo} />
        )}
        {coNo && coQuyen(nd, "no.xoa") && (
          <NutHop kieu="phu" nhan="Điều chỉnh nợ" tieuDe="Điều chỉnh nợ (xoá nợ)" moTa={`Nợ hiện tại ${tienVN(h.con_no)}. Nhập số nợ mới (nhỏ hơn nợ hiện tại; 0 = xoá hết). Phần chênh ghi là "Xoá nợ", không vào sổ quỹ.`} an={{ hoa_don_id: id }} giaTri={{ no_moi: 0 }} nhanLuu="Lưu điều chỉnh"
            truong={[{ ten: "no_moi", nhan: "Số nợ mới", loai: "tien", batBuoc: true }, { ten: "ly_do", nhan: "Lý do điều chỉnh nợ", loai: "nhieu_dong", batBuoc: true }]} action={dieuChinhNo} />
        )}
        {h.trang_thai === "hoan_thanh" && h.la_lich_su && !h.la_so_du_dau && coQuyen(nd, "ban.sua") && <button type="button" disabled title={KHOA_SH} className="h-10 cursor-not-allowed rounded-nho border border-vien px-4 text-[14px] font-medium text-muc-3">Sửa hoá đơn (khoá)</button>}
        {h.trang_thai === "hoan_thanh" && !h.la_lich_su && !h.la_so_du_dau && coQuyen(nd, "ban.sua") && (h.vat_hd_so || h.vat_hd_luc) && (
          <span className="self-center text-[13px] text-muc-3">Không sửa được: đã xuất hoá đơn điện tử{h.vat_hd_so ? ` số ${h.vat_hd_so}` : ""}. Xử lý hoá đơn điện tử (điều chỉnh/thay thế) và xoá số ở mục Hoá đơn VAT trước.</span>
        )}
        {h.trang_thai === "hoan_thanh" && !h.la_lich_su && !h.la_so_du_dau && coQuyen(nd, "ban.sua") && !h.vat_hd_so && !h.vat_hd_luc && (
          <NutHop kieu="phu" nhan="Sửa hoá đơn" tieuDe="Sửa hoá đơn đã chốt" moTa="Hoá đơn về Nháp rồi mở ở Thu ngân để sửa và thanh toán lại (giữ mã, giữ ngày). Khoản thu cũ được ghi đảo cùng ngày, thẻ đã bán (chưa dùng) bị thu hồi, sản phẩm trả kho; khi chốt lại sẽ ghi mới."
            an={{ hoa_don_id: id }} nhanLuu="Mở lại để sửa" truong={[{ ten: "ly_do", nhan: "Lý do sửa (ít nhất 10 ký tự)", loai: "nhieu_dong", batBuoc: true }]} action={moLaiHoaDon} />
        )}
        {h.trang_thai === "nhap" && h.mo_lai_luc && coQuyen(nd, "ban.tao") && (
          <Link href={`/ban-hang?sua=${id}`} className={`${NUT_CHINH} inline-flex items-center`}>Tiếp tục sửa ở Thu ngân</Link>
        )}
        {h.trang_thai === "nhap" && h.mo_lai_luc && !h.la_lich_su && (coQuyen(nd, "ban.sua") || coQuyen(nd, "ban.huy")) && (
          <NutHop kieu="phu" nguy nhan="Bỏ sửa" tieuDe="Bỏ sửa hoá đơn" xacNhan={`Bỏ sửa hoá đơn ${h.ma}? Hoá đơn trở về đã chốt như trước khi mở lại: các khoản thu, lần xoá nợ, thẻ đã bán và kho được ghi lại y như cũ (sổ chỉ ghi thêm). Những thay đổi chưa chốt ở Thu ngân sẽ bỏ. Đã thu thêm tiền sau khi mở lại thì không bỏ sửa được.`}
            an={{ hoa_don_id: id }} nhanLuu="Bỏ sửa" action={boSuaHoaDonForm} />
        )}
        {h.trang_thai !== "huy" && coQuyen(nd, "ban.huy") && (
          <NutHop kieu="phu" nhan="Huỷ hoá đơn" tieuDe="Huỷ hoá đơn" moTa="Huỷ sẽ hoàn lại các khoản đã thu (kể cả thẻ tiền), thu hồi thẻ đã bán và trả kho. Thẻ còn buổi đã dùng thì vào hồ sơ thẻ bấm Huỷ buổi trước." an={{ hoa_don_id: id }} nhanLuu="Huỷ hoá đơn"
            truong={[{ ten: "ly_do", nhan: "Lý do huỷ (ít nhất 10 ký tự)", loai: "nhieu_dong", batBuoc: true },
              { ten: "ghi_nham", nhan: "Tiền đã thu ghi nhầm, khách không nhận lại tiền (đảo phiếu thu, không ra phiếu chi)", loai: "gat", rong: true,
                ghiChu: "Chỉ bật khi khoản thu là ghi trùng/ghi sai: từng phiếu thu được đảo vào đúng ngày thu (ngày đó ròng bằng 0), không ghi khoản hoàn tiền hôm nay." }]}
            giaTri={{ ghi_nham: false }} action={huyHoaDon} />
        )}
      </TieuDeNoi>
      {h.la_lich_su && h.trang_thai === "hoan_thanh" && (coQuyen(nd, "ban.sua") || coQuyen(nd, "no.xoa") || coQuyen(nd, "no.thu")) && <p className="mb-5 rounded-nho bg-giay-tram px-3 py-2.5 text-[13px] text-muc-2">Đơn chuyển từ SalonHero: không sửa hoá đơn hay huỷ lần trả nợ cũ ở đây được. Điều chỉnh nợ (xoá nợ) và huỷ lần xoá nợ làm ngay tại đây.</p>}
      {moi === "1" && <p role="status" className="mb-5 rounded-nho bg-nhan-nhat px-3 py-2.5 text-[14px] text-nhan-dam">Đã chốt đơn {h.ma}.</p>}
      {h.trang_thai === "huy" && <p className="mb-5 rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">Đã huỷ ngày {ngayGioVN(h.huy_luc)}. Lý do: {h.ly_do_huy}</p>}
      <KhungCanhBaoThuThem cb={canhBaoKhach} />
      <HangChiSo muc={[{ nhan: "Tiền hàng", so: tienVN(h.tong_hang) }, { nhan: "Phải thu", so: tienVN(h.tong_phai_thu) }, { nhan: "Đã thu", so: tienVN(h.da_thu) }, { nhan: "Còn nợ", so: tienVN(h.trang_thai === "huy" ? 0 : h.con_no) }]} />
      <div className="mt-6 space-y-5">
        <MucTrang noi tieuDe="Thông tin hoá đơn">
          <dl className="grid gap-x-8 gap-y-2 text-[14px] sm:grid-cols-2 lg:grid-cols-3">
            {thongTin.map(([n, v]) => <div key={n} className="flex min-w-0 gap-2"><dt className="shrink-0 text-muc-3">{n}:</dt><dd className="min-w-0 break-words font-medium text-muc">{v}</dd></div>)}
          </dl>
        </MucTrang>
        <MucTrang noi tieuDe="Sổ thu tiền và công nợ" phai={h.trang_thai === "hoan_thanh" ? <span className="tabular-nums text-muc-2">{coNo ? <>Còn nợ <b className="font-semibold text-canh-bao">{tienVN(h.con_no)}</b></> : "Đã thu đủ"}</span> : undefined}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-[13.5px]">
              <thead>
                <tr className="border-b border-vien-dam text-left text-[12px] font-medium text-muc-3">
                  <th className="py-2 pr-3 font-medium">Ngày</th><th className="py-2 pr-3 font-medium">Số phiếu</th><th className="py-2 pr-3 font-medium">Diễn giải</th>
                  <th className="py-2 pr-3 text-right font-medium">Số tiền khách nợ</th><th className="py-2 pr-3 text-right font-medium">Số tiền khách trả</th><th className="py-2 pr-3 font-medium">Ngân hàng / hình thức</th><th className="py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {soCongNo.map((r) => (
                  <tr key={r.key} className={`border-b border-vien align-top ${r.daHuy ? "text-muc-3" : "text-muc"}`}>
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{ngayVN(r.ngay)}</td>
                    <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{r.phieu}</td>
                    <td className="py-2 pr-3 [overflow-wrap:anywhere]"><span className={r.daHuy ? "line-through" : ""}>{r.dienGiai}</span>{r.phu ? <span className="block text-[12px] text-muc-3">{r.phu}</span> : null}</td>
                    <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{r.no != null ? `${r.no < 0 ? "− " : ""}${tienVN(Math.abs(r.no))}` : ""}</td>
                    <td className={`whitespace-nowrap py-2 pr-3 text-right tabular-nums ${r.tra != null && r.tra < 0 ? "text-loi" : ""}`}>{r.tra != null ? `${r.tra < 0 ? "− " : ""}${tienVN(Math.abs(r.tra))}` : ""}</td>
                    <td className="py-2 pr-3 text-[13px] text-muc-2 [overflow-wrap:anywhere]">{r.nganHang}</td>
                    <td className="py-2 text-right">{r.hanhDong}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-b border-vien font-semibold text-muc">
                  <td className="py-2 pr-3" colSpan={3}>Cộng</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{tienVN(congNo)}</td><td className="py-2 pr-3 text-right tabular-nums">{tienVN(congTra)}</td><td colSpan={2} />
                </tr>
                <tr className="font-semibold">
                  <td className="py-2 pr-3" colSpan={3}>Còn nợ</td>
                  <td className={`py-2 pr-3 text-right tabular-nums ${conNoSo > 0 ? "text-canh-bao" : "text-muc"}`}>{tienVN(conNoSo)}</td><td colSpan={3} />
                </tr>
              </tfoot>
            </table>
          </div>
          {Number(h.no_da_xoa) > 0 && <p className="mt-2 text-[12px] text-muc-3">Đã xoá nợ {tienVN(h.no_da_xoa)} (không tính vào tiền đã thu).</p>}
        </MucTrang>
        {h.trang_thai === "hoan_thanh" && dongDg.length > 0 && (
          <MucTrang noi tieuDe="Đánh giá nhân viên">
            <DanhGiaNhanVien key={dongDg.map((x) => `${x.nhanVienId}${x.diem}${x.yKien}`).join("|")} hoaDonId={id} dong={dongDg} duocGhi={duocGhiDg} luu={luuDanhGia} />
          </MucTrang>
        )}
        {hienSdt && (
          <MucTrang noi tieuDe="Khách hài lòng sau điều trị">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[14px]">
              <div className="min-w-0">
                {dgSdt ? (
                  <>
                    <NhanTrangThai kieu={KET_QUA_DG[dgSdt.ket_qua].kieu}>{KET_QUA_DG[dgSdt.ket_qua].ten}</NhanTrangThai>
                    {dgSdt.ly_do && <span className="ml-2 text-muc-2">{LY_DO_KHONG_HAI_LONG[dgSdt.ly_do]}</span>}
                    {dgSdt.ghi_chu && <p className="mt-1 text-[13px] text-muc-2">{dgSdt.ghi_chu}</p>}
                    <p className="mt-1 text-[12px] text-muc-3">{ngayGioVN(dgSdt.sua_luc ?? dgSdt.tao_luc)} · {tenNv.get(dgSdt.nguoi_ghi_id ?? "") ?? "—"}{dgSdt.khieu_nai_id && <> · <Link href={`/khieu-nai/${dgSdt.khieu_nai_id}`} className="font-medium text-nhan-dam hover:underline">Xem khiếu nại đã tạo</Link></>}</p>
                  </>
                ) : lichDg ? <p className="text-muc-3">Lần điều trị này đã được đánh giá ở lịch hẹn.</p> : <p className="text-muc-3">Chưa ghi khách hài lòng hay không.</p>}
              </div>
              {duocGhiDg && !lichDg && (
                <NutHop kieu="chu" nhan={dgSdt ? "Sửa đánh giá" : "Ghi đánh giá"} tieuDe="Khách hài lòng sau điều trị" moTa="Mỗi lần điều trị một đánh giá, sửa được (có nhật ký). Không hài lòng sẽ tự tạo khiếu nại." an={{ hoa_don_id: id }}
                  giaTri={{ ket_qua: dgSdt?.ket_qua ?? "hai_long", ly_do: dgSdt?.ly_do ?? "", ghi_chu: dgSdt?.ghi_chu ?? "" }} truong={truongSauDieuTri()} action={luuDanhGiaSauDieuTri} />
              )}
            </div>
          </MucTrang>
        )}
        {h.trang_thai === "hoan_thanh" && (
          <MucTrang noi tieuDe="Hoá đơn VAT">
            <div className="flex flex-wrap items-center justify-between gap-3 text-[14px]">
              <p className={h.vat_hd_luc ? "text-nhan-dam" : "text-muc-3"}>
                {h.vat_hd_luc ? `Đã có hoá đơn${h.vat_hd_so ? ` số ${h.vat_hd_so}` : ""}${h.vat_hd_ky_hieu ? `, ký hiệu ${h.vat_hd_ky_hieu}` : ""} · ghi nhận ${ngayGioVN(h.vat_hd_luc)}${h.vat_hd_nguoi_id ? ` bởi ${tenNv.get(h.vat_hd_nguoi_id) ?? ""}` : ""}` : "Chưa có hoá đơn VAT."}
              </p>
              {!kyKhoa && coQuyen(nd, "hd.vat") && (
                <NutHop kieu="chu" nhan={h.vat_hd_luc ? "Sửa thông tin HĐ VAT" : "Ghi nhận đã xuất HĐ VAT"} tieuDe="Hoá đơn VAT" moTa="Ghi số và ký hiệu hoá đơn VAT đã xuất cho đơn này. Xoá trống số hoá đơn rồi lưu nếu đã ghi nhầm." an={{ hoa_don_id: id }}
                  giaTri={{ vat_hd_so: h.vat_hd_so ?? "", vat_hd_ky_hieu: h.vat_hd_ky_hieu ?? "" }} truong={[{ ten: "vat_hd_so", nhan: "Số hoá đơn VAT", loai: "chu" }, { ten: "vat_hd_ky_hieu", nhan: "Ký hiệu hoá đơn", loai: "chu", goiY: "Ví dụ 1C26TAA" }]} action={ghiNhanVat} />
              )}
            </div>
            {kyKhoa && <p className="mt-2 text-[13px] text-muc-3">{thangKhoaSo(h.ngay_hd)}: không ghi, sửa hay gỡ hoá đơn VAT của đơn này. VAT phải kê khác đi thì ghi VAT bổ sung, tính vào kỳ ngày ghi.</p>}
            {vatThem.length > 0 && (
              <div className="mt-3 border-t border-vien pt-3 text-[13.5px]">
                <p className="font-medium text-muc">VAT bổ sung: {chenhVN(tongVatThem)}</p>
                <ul className="mt-1 space-y-1 text-muc-2">
                  {vatThem.map((d) => (
                    <li key={d.id} className="[overflow-wrap:anywhere]">
                      <span className="tabular-nums">{ngayVN(d.ngay)} · {chenhVN(Number(d.chenh))}</span>
                      {d.so_chung_tu ? ` · chứng từ ${d.so_chung_tu}${d.ky_hieu ? `, ký hiệu ${d.ky_hieu}` : ""}` : ""} · {d.ly_do} · {tenNv.get(d.nguoi_id) ?? ""}
                    </li>
                  ))}
                </ul>
                {!kyKhoa && <p className="mt-2 rounded-nho bg-canh-bao-nen px-3 py-2 text-[13px] text-canh-bao">Tháng của đơn đã mở lại mà vẫn còn VAT bổ sung đã ghi. Sửa hoặc huỷ đơn thì rà các dòng này để khỏi tính trùng.</p>}
              </div>
            )}
            {kyKhoa && !h.la_so_du_dau && duocGhiVatBoSung(nd) && (
              <div className="mt-3">
                <NutHop kieu="phu" nhan="Ghi VAT bổ sung" tieuDe="Ghi VAT bổ sung" an={{ hoa_don_id: id }} action={ghiVatBoSung}
                  moTa={`${vatThem.length ? `Đơn này đã ghi ${vatThem.length} dòng, tổng ${chenhVN(tongVatThem)}. ` : ""}Chỉ nhập phần chênh. Số này tính vào kỳ hôm nay, không đổi tiền hoá đơn, công nợ, sổ quỹ. Đã ghi thì không sửa, không xoá; ghi nhầm thì ghi một dòng ngược lại.`}
                  truong={[
                    { ten: "huong", nhan: "Kê", loai: "chon", batBuoc: true, luaChon: [{ gia_tri: "tang", nhan: "Kê thêm VAT" }, { gia_tri: "giam", nhan: "Kê giảm VAT" }] },
                    { ten: "so_tien", nhan: "Số tiền VAT chênh", loai: "tien", batBuoc: true },
                    { ten: "so_chung_tu", nhan: "Số hoá đơn điều chỉnh / chứng từ", loai: "chu" },
                    { ten: "ky_hieu", nhan: "Ký hiệu", loai: "chu" },
                    { ten: "ly_do", nhan: "Lý do", loai: "nhieu_dong", batBuoc: true },
                  ]} />
              </div>
            )}
          </MucTrang>
        )}
        {h.so_khach > 1 && (
          <MucTrang noi tieuDe="Số khách">
            <p className="text-[14px] text-muc-2">{h.so_khach} khách</p>
          </MucTrang>
        )}
        {h.ghi_chu && <MucTrang noi tieuDe="Ghi chú"><p className="whitespace-pre-line text-[14px] text-muc-2">{h.ghi_chu}</p></MucTrang>}
      </div>
    </>
  );
}

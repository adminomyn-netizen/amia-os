"use server";

import { revalidatePath } from "next/cache";
import { layBoSungThe } from "@/lib/the-bo-sung";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { coQuyen, duocLuiNgay } from "@/lib/quyen";
import { coDiUng, quyetThaiKy, thaiKyCua } from "@/lib/y-khoa";
import { sb, thongBaoLoi } from "@/lib/db";
import { boDau, chuanSdt, homNayHCM } from "@/lib/dinh-dang";
import { cacChotChan, kiemGiaDong, kiemGioiThieuDong, kiemNgayLui, loiQuyenLuiNgay, kiemNoDong, kiemTaiKhoanKhoan, lamSachDongNhap, docHanDung, loiHanDung, loaiViKhoanThu, nganHangKhoanThu, PHUONG_THUC, tinhDon, GIA_SUA_TOI_DA, TOI_DA_NGUOI_HUONG, type DonBan, type DongDon } from "@/lib/ban-hang";
import type { TablesInsert } from "@/lib/supabase/database.types";
import { cauHinhDiem } from "@/lib/diem-thuong";
import { KHOA_BAT_BUOC_MO_CA } from "@/lib/ca-thu-ngan";
import { guiChoNhanVien } from "@/lib/push";
import { tenGonNv } from "@/lib/ten-nv";
import { docQuyDinh, duocBoQuaChan } from "@/lib/quy-dinh";
import { docLichChoCoc, taoPhieuCocSauChot } from "@/lib/phieu-coc";
import { canhBaoChoNguoiDung } from "@/lib/cong-no-canh-bao-nd";
import type { CanhBaoThuThem } from "@/lib/cong-no-canh-bao";
import { duoiGiaToiThieu, kiemTraTraTruoc } from "@/lib/quy-dinh-tinh";
import { duSoDeTimKhacCn, goiYKhacCn, type KhachKhacCn } from "@/lib/khach-trung";
import { goiYGioiThieu } from "@/lib/khach-gioi-thieu";
import { chuanMaVoucher, dsVoucherThuNgan, giamTheoDong, timVoucher, type VoucherTim } from "@/lib/voucher";
import { dauVet } from "@/lib/nhat-ky-sua-may-chu";

export async function timKhach(q: string) {
  const nd = await kiemQuyen("khach.xem");
  if (!nd) return [];
  const an = q.trim().replace(/[%,()]/g, " ");
  if (an.length < 2) return [];
  const so = chuanSdt(an);
  let q2 = sb().from("khach_hang").select("id, ma, ho_ten, dien_thoai, nguoi_phu_trach_id, ngay_sinh, doi_tac_id")
    .or([`ho_ten_khong_dau.ilike.%${boDau(an)}%`, `ma.ilike.%${an}%`, so.length >= 3 ? `dien_thoai.like.%${so}%` : ""].filter(Boolean).join(",")).eq("an_sh_xoa", false).order("ho_ten").limit(8);  // 0330: không gợi ý hồ sơ khách đã xoá bên SalonHero
  if (nd.chiNhanhId) q2 = q2.eq("chi_nhanh_id", nd.chiNhanhId);  // luật 29/10: chỉ khách của chi nhánh được gán
  const { data } = await q2;
  // Không có quyền xem SĐT thì ô gợi ý cũng không được lộ số (SalonHero: customer.phone).
  const ra: (KhachTim & { khacChiNhanh?: KhachKhacCn })[] = (data ?? []).map((k) => (coQuyen(nd, "khach.sdt") ? k : { ...k, dien_thoai: "" }));
  // CRM Đợt 1 (1.6): người gắn chi nhánh không thấy khách chi nhánh khác (việc 9). Chỉ khi gõ ĐỦ 10 số và chi nhánh mình không có ai
  // mới hiện tên + mã + chi nhánh gốc (không id, không số) để bấm "Tiếp nhận khách tại chi nhánh này".
  if (nd.chiNhanhId && !ra.length && /^[\d\s.+-]+$/.test(an) && duSoDeTimKhacCn(so)) {
    const { data: k } = await sb().from("khach_hang").select("ma, ho_ten, chi_nhanh_id").eq("dien_thoai", so).eq("an_sh_xoa", false).neq("chi_nhanh_id", nd.chiNhanhId).maybeSingle();
    if (k) {
      const { data: c } = await sb().from("chi_nhanh").select("ten").eq("id", k.chi_nhanh_id ?? "").maybeSingle();
      ra.push({ id: "", ma: k.ma, ho_ten: k.ho_ten, dien_thoai: "", nguoi_phu_trach_id: "", ngay_sinh: null, doi_tac_id: null, khacChiNhanh: goiYKhacCn(k, c?.ten) });
    }
  }
  return ra;
}
type KhachTim = { id: string; ma: string; ho_ten: string; dien_thoai: string; nguoi_phu_trach_id: string; ngay_sinh: string | null; doi_tac_id: string | null };

/** 1.6: tiếp nhận khách gốc chi nhánh khác về chi nhánh của người dùng. Nhận SỐ ĐIỆN THOẠI (tra lại ở máy chủ), không nhận id từ trình duyệt.
 *  Chỉ đổi khach_hang.chi_nhanh_id; thẻ, hoá đơn, lịch sử giữ nguyên (thẻ vẫn ghi chi nhánh cấp). Cần quyền sửa khách. Ghi nhật ký chi nhánh cũ → mới. */
export async function tiepNhanKhach(sdtNhap: string): Promise<{ loi?: string; khach?: KhachTim }> {
  const nd = await kiemQuyen("khach.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!nd.chiNhanhId) return { loi: "Tài khoản không gắn chi nhánh đã thấy mọi khách, không cần tiếp nhận." };
  const sdt = chuanSdt(String(sdtNhap ?? ""));
  if (!duSoDeTimKhacCn(sdt)) return { loi: "Gõ đủ 10 số điện thoại của khách." };
  const db = sb();
  const { data: k } = await db.from("khach_hang").select("id, ma, ho_ten, dien_thoai, chi_nhanh_id, nguoi_phu_trach_id, ngay_sinh, doi_tac_id").eq("dien_thoai", sdt).eq("an_sh_xoa", false).maybeSingle();
  if (!k) return { loi: "Không tìm thấy khách theo số này." };
  if (k.chi_nhanh_id === nd.chiNhanhId) return { khach: { ...k, dien_thoai: coQuyen(nd, "khach.sdt") ? k.dien_thoai : "" } };
  const { error } = await db.from("khach_hang").update({ chi_nhanh_id: nd.chiNhanhId, cap_nhat_luc: new Date().toISOString() }).eq("id", k.id).eq("chi_nhanh_id", k.chi_nhanh_id ?? "");
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "tiep_nhan_khach_chi_nhanh", doi_tuong: "khach_hang", doi_tuong_id: k.id, chi_tiet: { tu_chi_nhanh: k.chi_nhanh_id, den_chi_nhanh: nd.chiNhanhId } });
  revalidatePath("/khach-hang");
  return { khach: { id: k.id, ma: k.ma, ho_ten: k.ho_ten, dien_thoai: coQuyen(nd, "khach.sdt") ? k.dien_thoai : "", nguoi_phu_trach_id: k.nguoi_phu_trach_id, ngay_sinh: k.ngay_sinh, doi_tac_id: k.doi_tac_id } };
}

/** 1.5: ô "Người giới thiệu" tìm theo tên / mã / số trong chi nhánh của người dùng, bỏ hồ sơ ẩn. Chỉ tên + mã; số chỉ khi có quyền khach.sdt. */
export async function timNguoiGioiThieu(q: string) {
  const nd = await kiemQuyen("khach.sua");
  if (!nd) return [];
  const an = q.trim().replace(/[%,()]/g, " ");
  if (an.length < 2) return [];
  const so = chuanSdt(an);
  let q2 = sb().from("khach_hang").select("id, ma, ho_ten, dien_thoai")
    .or([`ho_ten_khong_dau.ilike.%${boDau(an)}%`, `ma.ilike.%${an}%`, so.length >= 6 ? `dien_thoai.eq.${so}` : ""].filter(Boolean).join(",")).eq("an_sh_xoa", false).order("ho_ten").limit(8);
  if (nd.chiNhanhId) q2 = q2.eq("chi_nhanh_id", nd.chiNhanhId);
  const { data } = await q2;
  return goiYGioiThieu(data ?? [], coQuyen(nd, "khach.sdt"));
}

export async function layTheTien(khachId: string) {
  const nd = await kiemQuyen("ban.tao");
  if (!nd || !(await khachTrongPhamVi(nd.chiNhanhId, khachId))) return [];
  const { data } = await sb().from("v_the_khach").select("id, ma, so_du_tien, han_dung, tinh_trang").eq("khach_id", khachId).eq("loai", "tien").in("tinh_trang", ["hoat_dong", "sap_het"]);
  return (data ?? []).filter((t) => Number(t.so_du_tien) > 0).map((t) => ({ id: t.id as string, ma: t.ma as string, soDu: Number(t.so_du_tien) }));
}

/** Người gắn chi nhánh chỉ lấy được thẻ/điểm của khách cùng chi nhánh (khoá ở máy chủ, không tin id từ trình duyệt). */
async function khachTrongPhamVi(chiNhanhId: string | null, khachId: string) {
  if (!chiNhanhId) return true;
  const { data } = await sb().from("khach_hang").select("chi_nhanh_id").eq("id", khachId).maybeSingle();
  return !!data && data.chi_nhanh_id === chiNhanhId;
}

/** Khung cảnh báo thu ngân khi chọn khách (mục 1.4 công nợ): thẻ đang làm quá tiền đã trả. Chỉ cảnh báo, không chặn. Công tắc cong_no.canh_bao_thu_ngan tắt hoặc thiếu quyền no.thu: trả null, không gọi RPC. */
export async function canhBaoThuThemKhach(khachId: string): Promise<CanhBaoThuThem | null> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd || !/^[0-9a-f-]{36}$/i.test(khachId)) return null;
  if (nd.chiNhanhId) {
    const { data: k } = await sb().from("khach_hang").select("chi_nhanh_id").eq("id", khachId).maybeSingle();
    if (!k || k.chi_nhanh_id !== nd.chiNhanhId) return null;
  }
  return (await canhBaoChoNguoiDung(nd, [khachId])).get(khachId) ?? null;
}

/** Cảnh báo y khoa ở Thu ngân (rà soát 24/12/2026, việc 5): thai kỳ + dị ứng từ hồ sơ sức khoẻ (0368), dịch vụ / gói có cờ chống chỉ định thai kỳ (0369).
 *  Dị ứng nguyên văn chỉ trả cho người có "hoso.xem" (dữ liệu nhạy cảm); người khác chỉ biết "có ghi chú dị ứng". Không có hồ sơ / không có gì: null. */
export type YKhoaKhach = { khachId: string; sk: { thai_ky: string | null; di_ung: string | null }; xemChiTiet: boolean; ccDv: string[]; ccGoi: Record<string, string[]>; tenDv: Record<string, string>; chan: boolean; boQua: boolean };
export async function layYKhoaKhach(khachId: string): Promise<YKhoaKhach | null> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd || !/^[0-9a-f-]{36}$/i.test(khachId)) return null;
  const db = sb();
  if (nd.chiNhanhId) {
    const { data: k } = await db.from("khach_hang").select("chi_nhanh_id").eq("id", khachId).maybeSingle();
    if (!k || k.chi_nhanh_id !== nd.chiNhanhId) return null;
  }
  const { data: sk } = await db.from("khach_suc_khoe").select("thai_ky, di_ung").eq("khach_id", khachId).maybeSingle();
  if (!sk) return null;
  const xemChiTiet = coQuyen(nd, "hoso.xem");
  const sk2 = { thai_ky: sk.thai_ky, di_ung: xemChiTiet ? sk.di_ung : coDiUng(sk) ? "có" : null };
  const thai = thaiKyCua(sk);
  if (!thai && !coDiUng(sk)) return null;
  const { data: cc } = thai ? await db.from("dich_vu").select("id, ten").eq("chong_chi_dinh_thai", true) : { data: [] as { id: string; ten: string }[] };
  const ccDv = (cc ?? []).map((x) => x.id);
  const { data: lk } = ccDv.length ? await db.from("goi_the_dich_vu").select("goi_id, dich_vu_id").in("dich_vu_id", ccDv) : { data: [] as { goi_id: string; dich_vu_id: string }[] };
  const ccGoi: Record<string, string[]> = {};
  for (const l of lk ?? []) (ccGoi[l.goi_id as string] ??= []).push(l.dich_vu_id as string);
  const qd = await docQuyDinh();
  return { khachId, sk: sk2, xemChiTiet, ccDv, ccGoi, tenDv: Object.fromEntries((cc ?? []).map((x) => [x.id, x.ten])), chan: qd.chanThaiKy, boQua: duocBoQuaChan(nd) };
}

/** Cột "Thẻ khách đang có" + hạng khách của màn Thu ngân (như SalonHero): thẻ liệu trình và thẻ tiền còn dùng được, kèm buổi/số dư/hạn. Người bị khoá chi nhánh chỉ xem khách cùng chi nhánh. */
export async function layTheKhach(khachId: string) {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return null;
  const db = sb();
  const [{ data: k }, { data: the }] = await Promise.all([
    db.from("v_khach_hang").select("hang, chi_nhanh_id").eq("id", khachId).maybeSingle(),
    db.from("v_the_khach").select("id, ma, loai, goi_id, so_buoi_con, so_buoi_tong, so_du_tien, tong_tien, ngay_cap, han_dung, tinh_trang, khach_id").eq("khach_id", khachId).in("tinh_trang", ["hoat_dong", "sap_het"]).order("ngay_cap", { ascending: false }).limit(30),
  ]);
  if (!k || (nd.chiNhanhId && k.chi_nhanh_id !== nd.chiNhanhId)) return null;
  const ids = [...new Set((the ?? []).map((t) => t.goi_id as string))];
  const [{ data: goi }, { data: lk }] = ids.length
    ? await Promise.all([db.from("goi_the").select("id, ten").in("id", ids), db.from("goi_the_dich_vu").select("goi_id, dich_vu_id").in("goi_id", ids)])
    : [{ data: [] }, { data: [] }];
  const ten = new Map((goi ?? []).map((g) => [g.id as string, g.ten as string]));
  const dvGoi = new Map<string, string[]>();
  for (const l of lk ?? []) dvGoi.set(l.goi_id as string, [...(dvGoi.get(l.goi_id as string) ?? []), l.dich_vu_id as string]);
  // "Dùng buổi" điền sẵn theo lần trước: buổi gần nhất của chính thẻ đó (dịch vụ + người làm + bác sĩ);
  // thẻ chưa có buổi nào trong AMIA thì lấy dịch vụ khách làm gần nhất (dòng hoá đơn) thuộc các dịch vụ của thẻ.
  const idsThe = (the ?? []).filter((t) => t.loai === "lan").map((t) => t.id as string);
  const [{ data: buoi }, { data: hdGan }] = await Promise.all([
    idsThe.length ? db.from("buoi_thuc_hien").select("the_id, dich_vu_id, nv_thuc_hien_id, bac_si_id").in("the_id", idsThe).is("huy_luc", null).order("tao_luc", { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
    db.from("hoa_don").select("id").eq("khach_id", khachId).eq("trang_thai", "hoan_thanh").order("ngay_hd", { ascending: false }).limit(40),
  ]);
  const buoiCuoi = new Map<string, { dv: string; nv: string; bs: string }>();
  for (const b of buoi ?? []) if (b.the_id && !buoiCuoi.has(b.the_id)) buoiCuoi.set(b.the_id, { dv: b.dich_vu_id, nv: b.nv_thuc_hien_id, bs: b.bac_si_id ?? "" });
  const idsHd = (hdGan ?? []).map((h) => h.id as string);
  const { data: dongGan } = idsHd.length ? await db.from("hoa_don_dong").select("hoa_don_id, dich_vu_id").in("hoa_don_id", idsHd).not("dich_vu_id", "is", null) : { data: [] };
  const bs = await layBoSungThe((the ?? []).map((t) => ({ id: t.id as string, khach_id: t.khach_id as string, loai: t.loai as string })), nd.chiNhanhId);
  const thuTuHd = new Map(idsHd.map((id, i) => [id, i]));
  const dvDaLam = [...(dongGan ?? [])].sort((a, b) => (thuTuHd.get(a.hoa_don_id) ?? 0) - (thuTuHd.get(b.hoa_don_id) ?? 0)).map((d) => d.dich_vu_id as string);
  const lanTruoc = (theId: string, dvThe: string[]) => {
    const b = buoiCuoi.get(theId);
    if (b) return b;
    const dv = dvThe.length ? dvDaLam.find((d) => dvThe.includes(d)) : dvDaLam[0];
    return dv ? { dv, nv: "", bs: "" } : null;
  };
  return {
    hang: (k.hang as string | null) ?? "",
    the: (the ?? []).map((t) => ({
      id: t.id as string, ma: t.ma as string, goiId: t.goi_id as string, loai: t.loai as "lan" | "tien", ten: ten.get(t.goi_id as string) ?? "Thẻ",
      buoiCon: Number(t.so_buoi_con ?? 0), buoiTong: t.so_buoi_tong == null ? null : Number(t.so_buoi_tong), soDu: Number(t.so_du_tien ?? 0), han: (t.han_dung as string | null) ?? null, tinhTrang: (t.tinh_trang as string | null) ?? "hoat_dong",
      tongTien: t.tong_tien == null ? null : Number(t.tong_tien), ngayCap: (t.ngay_cap as string | null) ?? null, lanGan: bs.lanGan(t.id as string), lichToi: bs.lichToi(khachId), phuTrach: bs.phuTrach(khachId),
      /** Dịch vụ của gói (nút "Dùng buổi" chọn sẵn); rỗng = gói không gắn dịch vụ, thu ngân chọn trong cả danh mục. */
      dichVu: dvGoi.get(t.goi_id as string) ?? [],
      /** Lần trước khách dùng thẻ này (để "Dùng buổi" điền sẵn); null = chưa có. */
      lanTruoc: t.loai === "lan" ? lanTruoc(t.id as string, dvGoi.get(t.goi_id as string) ?? []) : null,
    })),
  };
}

/** Số dư điểm thưởng của khách + cấu hình đổi điểm (cho màn Thu ngân). */
export async function layDiemKhach(khachId: string) {
  const nd = await kiemQuyen("ban.tao");
  if (!nd || !(await khachTrongPhamVi(nd.chiNhanhId, khachId))) return null;
  const db = sb();
  // Tỉ lệ đổi điểm theo HẠNG khách (màn Điểm khách hàng, như SalonHero).
  const [{ data: k }, { data: vk }] = await Promise.all([db.from("khach_hang").select("diem_so_du").eq("id", khachId).maybeSingle(), db.from("v_khach_hang").select("hang").eq("id", khachId).maybeSingle()]);
  if (!k) return null;
  const ch = await cauHinhDiem(db, vk?.hang ?? null);
  return { soDu: Number(k.diem_so_du ?? 0), ...ch };
}

/** Hộp "Áp dụng voucher" ở màn Bán hàng. "Kiểm tra mã": kiểm mã (có, không khoá, trong hạn, đúng chi nhánh/ngày/hạng khách, còn lượt) rồi trả định nghĩa để màn hình tự tính theo dòng hàng. Máy chủ tính lại và DB kiểm lại khi chốt. */
export async function layVoucher(ma: string, chiNhanhId: string, khachId: string | null, lichId: string | null = null): Promise<{ ok: true; v: VoucherTim } | { ok: false; loi: string }> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { ok: false, loi: KHONG_DU_QUYEN };
  return timVoucher(sb(), ma, { chiNhanhId: nd.chiNhanhId ?? chiNhanhId, khachId, lichId });
}
/** Danh sách voucher hiện sẵn trong hộp "Áp dụng voucher" (SalonHero: "Hiển thị trên tìm kiếm thu ngân"). */
export async function dsVoucher(chiNhanhId: string, khachId: string | null, lichId: string | null = null): Promise<VoucherTim[]> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd || !(nd.chiNhanhId ?? chiNhanhId)) return [];
  return dsVoucherThuNgan(sb(), { chiNhanhId: nd.chiNhanhId ?? chiNhanhId, khachId, lichId });
}

type KQ = { ok: true; id: string; ma: string; /** Kết quả gửi dòng dịch vụ cho chuyên viên trị liệu xác nhận (đơn đã chốt, chỉ để báo). */ guiCv?: string; /** Thẻ liệu trình vừa cấp từ đơn này (để thu ngân gửi chuyên viên làm buổi đầu ngay trên quầy). */ theMoi?: { khachId: string; ids: string[] }; /** Cảnh báo phiếu theo dõi cọc (thiếu phiếu / chưa gắn lịch) — đơn và tiền đã ghi bình thường. */ canhBaoCoc?: string } | { ok?: false; loi: string };

/** Tạo hoá đơn + dòng + người hưởng + thanh toán rồi chốt. Giá lấy từ DB (không tin giá gửi lên). Lỗi trước khi có thanh toán thì xoá nháp; sau đó thì huỷ có hoàn tiền. */
export async function chotDonBanHang(json: string): Promise<KQ> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  let don: DonBan;
  try { don = JSON.parse(json) as DonBan; } catch { return { loi: "Dữ liệu đơn không đọc được." }; }
  if (!don.dong?.length) return { loi: "Đơn chưa có dòng hàng nào." };
  // Theo SalonHero: giảm giá và tip là quyền riêng, chặn ở máy chủ chứ không chỉ ẩn ô nhập.
  if (!coQuyen(nd, "ban.giamgia") && (don.giamDon > 0 || don.dong.some((d) => d.giam > 0))) return { loi: "Tài khoản này chưa có quyền giảm giá." };
  if (!coQuyen(nd, "ban.tip") && don.tip > 0) return { loi: "Tài khoản này chưa có quyền nhập tip." };
  const db = sb();
  if (nd.chiNhanhId && don.khachId) {
    const { data: kc } = await db.from("khach_hang").select("chi_nhanh_id").eq("id", don.khachId).maybeSingle();
    if (!kc || kc.chi_nhanh_id !== nd.chiNhanhId) return { loi: "Khách này thuộc chi nhánh khác." };
  }
  // Người có chi nhánh cố định chỉ bán ở chi nhánh của mình; người xem mọi chi nhánh phải chọn rõ, không tự rơi về chi nhánh đầu.
  if (nd.chiNhanhId) don.chiNhanhId = nd.chiNhanhId;
  else if (!don.chiNhanhId || !(await db.from("chi_nhanh").select("id").eq("id", don.chiNhanhId).eq("hoat_dong", true).maybeSingle()).data) return { loi: "Chọn chi nhánh bán trước khi chốt đơn." };
  // Bắt buộc mở ca (0423, cấu hình ban.bat_buoc_mo_ca, mặc định TẮT): chỉ khi bật mới đòi thu ngân có ca đang mở ở chi nhánh bán.
  if ((await db.from("cau_hinh").select("gia_tri").eq("khoa", KHOA_BAT_BUOC_MO_CA).maybeSingle()).data?.gia_tri === "1"
    && !(await db.from("ca_thu_ngan").select("id").eq("thu_ngan_id", nd.nhanVienId).eq("chi_nhanh_id", don.chiNhanhId).eq("trang_thai", "mo").maybeSingle()).data) return { loi: "Chưa mở ca thu ngân. Vào Bán hàng › Chốt ca để mở ca trước khi chốt đơn." };

  const idsDv = don.dong.filter((d) => d.loai === "dich_vu").map((d) => d.ref);
  const idsGoi = don.dong.filter((d) => d.loai === "goi_the").map((d) => d.ref);
  const idsSp = don.dong.filter((d) => d.loai === "san_pham").map((d) => d.ref);
  const [dv, goi, sp] = await Promise.all([
    idsDv.length ? db.from("dich_vu").select("id, ten, gia, hoat_dong, cho_sua_gia, gia_toi_thieu, chong_chi_dinh_thai").in("id", idsDv) : Promise.resolve({ data: [] }),
    idsGoi.length ? db.from("goi_the").select("id, ten, gia, hoat_dong, cho_sua_gia, loai, gia_toi_thieu, la_coc").in("id", idsGoi) : Promise.resolve({ data: [] }),
    idsSp.length ? db.from("san_pham").select("id, ten, gia_ban, hoat_dong, ban_le, cho_sua_gia, bat_buoc_han_dung").in("id", idsSp) : Promise.resolve({ data: [] }),
  ]);
  const gia = new Map<string, { ten: string; gia: number; ok: boolean; choSuaGia: boolean; theTien?: boolean; min?: number | null; thai?: boolean; coc?: boolean }>();
  for (const x of dv.data ?? []) gia.set(`dich_vu:${x.id}`, { ten: x.ten, gia: x.gia, ok: x.hoat_dong, choSuaGia: x.cho_sua_gia, min: x.gia_toi_thieu, thai: x.chong_chi_dinh_thai });
  for (const x of goi.data ?? []) gia.set(`goi_the:${x.id}`, { ten: x.ten, gia: x.gia, ok: x.hoat_dong, choSuaGia: x.cho_sua_gia, theTien: x.loai === "tien", min: x.gia_toi_thieu, coc: x.la_coc });
  for (const x of sp.data ?? []) gia.set(`san_pham:${x.id}`, { ten: x.ten, gia: x.gia_ban, ok: x.hoat_dong && x.ban_le, choSuaGia: x.cho_sua_gia });
  // Đơn giá từng dòng: giá danh mục, hoặc giá thu ngân sửa khi mục bật "Sửa giá khi thanh toán" (kiểm lại cờ ở đây, không tin trình duyệt).
  const donGia: number[] = [];

  let hang = 0;
  for (const d of don.dong) {
    const m = gia.get(`${d.loai}:${d.ref}`);
    if (!m || !m.ok) return { loi: "Có mục trong đơn đã ngừng bán hoặc không tồn tại. Tải lại trang rồi chọn lại." };
    const kg = kiemGiaDong(d, m);
    if (!kg.ok) return { loi: kg.loi };
    donGia.push(kg.gia);
    if (!Number.isInteger(d.sl) || d.sl < 1 || d.sl > 999) return { loi: `Số lượng của "${m.ten}" chưa hợp lệ.` };
    if (!Number.isInteger(d.giam) || d.giam < 0 || d.giam > kg.gia * d.sl) return { loi: `Giảm giá của "${m.ten}" chưa hợp lệ.` };
    for (const vai of ["phuc_vu", "tu_van", "ban"] as const) {
      const ds = d.nv?.[vai] ?? [];
      if (ds.length > TOI_DA_NGUOI_HUONG) return { loi: `"${m.ten}": mỗi vai chỉ có tối đa ${TOI_DA_NGUOI_HUONG} người hưởng.` };
      if (ds.length && Math.abs(ds.reduce((s, x) => s + Number(x.ti), 0) - 100) > 0.01) return { loi: `"${m.ten}": phần chia cho vai ${vai === "phuc_vu" ? "Phục vụ" : vai === "tu_van" ? "Tư vấn" : "Bán hàng"} phải cộng đủ 100%.` };
      if (new Set(ds.map((x) => x.id)).size !== ds.length) return { loi: `"${m.ten}": một người không được xuất hiện hai lần trong cùng một vai.` };
    }
    hang += kg.gia * d.sl - d.giam;
    // Thẻ tiền / tiền đặt cọc nạp số dư bằng THÀNH TIỀN của dòng (tiền khách thật sự trả). Dòng 0 đ sinh thẻ cọc 0 đ, không trừ được ở đơn sau
    // (Vân Anh 30/11/2026, HD000104 khách KHAVI23009527: chuyển đổi thẻ cũ sang cọc 5 triệu nhưng thành tiền 0 → TH000192/TH000193 số dư 0).
    if (m.theTien && kg.gia * d.sl - d.giam <= 0) return { loi: `"${m.ten}" đang 0 đ nên thẻ sẽ không có số dư để trừ. Nhập đúng số tiền khách nộp cọc. Nếu là chuyển đổi thẻ cũ sang đơn mới: thu hồi thẻ cũ rồi dùng "Giảm cả đơn" ở đơn mới, không bán thẻ cọc 0 đ.` };
  }
  for (const v of [don.giamDon, don.phuPhi, don.tip]) if (!Number.isInteger(v) || v < 0) return { loi: "Giảm giá, phụ phí hoặc tip chưa hợp lệ." };
  // Đổi điểm: máy chủ tự tính tiền theo cấu hình, cộng vào giảm giá cả đơn; trừ điểm cùng giao dịch với chốt đơn (chot_hoa_don_doi_diem).
  const diem = don.doiDiem ?? 0;
  if (!Number.isInteger(diem) || diem < 0) return { loi: "Số điểm đổi chưa hợp lệ." };
  let tienDiem = 0;
  if (diem > 0) {
    if (!don.khachId) return { loi: "Đổi điểm phải chọn khách hàng." };
    const { data: vk } = await db.from("v_khach_hang").select("hang").eq("id", don.khachId).maybeSingle();
    const ch = await cauHinhDiem(db, vk?.hang ?? null);
    if (!ch.bat) return { loi: "Đổi điểm thưởng đang tắt (Cài đặt › Thông tin chung / Điểm khách hàng)." };
    const { data: k } = await db.from("khach_hang").select("diem_so_du").eq("id", don.khachId).maybeSingle();
    if ((k?.diem_so_du ?? 0) < diem) return { loi: `Khách chỉ còn ${k?.diem_so_du ?? 0} điểm.` };
    tienDiem = diem * ch.tienMoiDiem;
  }
  // Voucher: máy chủ tự tính tiền giảm từ giá trong DB (không tin số gửi lên), cộng vào giảm giá cả đơn như đổi điểm; DB kiểm lại lúc chốt.
  const maVoucher = chuanMaVoucher(don.voucher);
  let tienVoucher = 0;
  if (maVoucher) {
    const t = await timVoucher(db, maVoucher, { chiNhanhId: don.chiNhanhId, khachId: don.khachId, lichId: don.lichId });
    if (!t.ok) return { loi: t.loi };
    const g = giamTheoDong(t.v, don.dong.map((d, i) => ({ loai: d.loai, ref: d.ref, thanh: donGia[i] * d.sl - d.giam })));
    if (!g.ok) return { loi: g.loi };
    tienVoucher = g.tien;
  }
  if (don.giamDon + tienDiem + tienVoucher > hang) return { loi: tienVoucher ? "Giảm giá cả đơn, voucher và tiền đổi điểm cộng lại lớn hơn tiền hàng." : tienDiem ? "Giảm giá cả đơn cộng tiền đổi điểm lớn hơn tiền hàng." : "Giảm giá cả đơn lớn hơn tiền hàng." };
  if (!(don.vatPct >= 0 && don.vatPct <= 100)) return { loi: "VAT chưa hợp lệ." };
  const { phai } = tinhDon(hang, don.giamDon + tienDiem + tienVoucher, don.vatPct, don.phuPhi, don.tip);
  const tongThu = (don.thu ?? []).reduce((s, t) => s + t.so_tien, 0);
  if ((don.thu ?? []).some((t) => !Number.isInteger(t.so_tien) || t.so_tien <= 0 || !PHUONG_THUC.some((p) => p.gia_tri === t.phuong_thuc))) return { loi: "Có khoản thu chưa hợp lệ." };
  if ((don.thu ?? []).some((t) => loaiViKhoanThu(t.phuong_thuc, t.loai_vi) === undefined)) return { loi: "Khoản thu bằng ví điện tử phải chọn loại ví." };
  // Tài khoản nhận (0323): đọc một lần, kiểm từng khoản (đang dùng, đúng chi nhánh, đúng chức năng); tên ngân hàng ghi theo tài khoản để sổ quỹ / HĐĐT chạy nguyên.
  const idsTk = [...new Set((don.thu ?? []).map((t) => t.tai_khoan_id).filter((x): x is string => typeof x === "string" && !!x))];
  const { data: dsTk } = idsTk.length ? await db.from("tai_khoan_ngan_hang").select("id, ngan_hang, hoat_dong, chi_nhanh_id, dung_chuyen_khoan, dung_quet_the").in("id", idsTk) : { data: [] };
  const tkTheoId = new Map((dsTk ?? []).map((x) => [x.id, x]));
  for (const t of don.thu ?? []) if (t.tai_khoan_id) { const l = kiemTaiKhoanKhoan(t.phuong_thuc, tkTheoId.get(t.tai_khoan_id), don.chiNhanhId); if (l) return { loi: l }; }
  if (tongThu > phai) return { loi: "Tổng các khoản thu lớn hơn số phải thu." };
  if (tongThu < phai && !don.khachId) return { loi: "Còn nợ thì phải chọn khách hàng." };
  // Chia nợ theo dòng ("Xác nhận các mục còn nợ" của SalonHero): các phần cộng đúng số còn nợ.
  const kn = kiemNoDong(don.dong.map((d) => d.no), phai - tongThu);
  if (!kn.ok) return { loi: kn.loi };
  // Người giới thiệu theo dòng: nguồn phải có trong danh sách nguồn giới thiệu đang dùng.
  const idsGt = [...new Set(don.dong.map((d) => d.gt?.id).filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)))];
  const { data: gtCo } = idsGt.length ? await db.from("doi_tac_gt").select("id").in("id", idsGt).eq("hoat_dong", true) : { data: [] as { id: string }[] };
  const coGt = new Set((gtCo ?? []).map((x) => x.id));
  const gtDong: ({ id: string; kieu: "phan_tram" | "tien"; giaTri: number } | null)[] = [];
  for (const d of don.dong) {
    const g = kiemGioiThieuDong(d.gt, (id) => coGt.has(id));
    if (!g.ok) return { loi: g.loi };
    gtDong.push(g.gt);
  }
  const khachDua = Number.isInteger(don.khachDua) && (don.khachDua ?? 0) > 0 && (don.khachDua ?? 0) <= GIA_SUA_TOI_DA ? don.khachDua! : null;
  if (don.dong.some((d) => d.loai === "goi_the") && !don.khachId) return { loi: "Bán thẻ phải chọn khách hàng." };

  if (don.khachId) {
    const { data: k } = await db.from("khach_hang").select("id, ngay_sinh").eq("id", don.khachId).maybeSingle();
    if (!k) return { loi: "Không tìm thấy khách hàng." };
    const { count } = await db.from("hoa_don").select("id", { count: "exact", head: true }).eq("khach_id", k.id).eq("trang_thai", "hoan_thanh");
    if (!k.ngay_sinh && (count ?? 0) === 0) return { loi: "Khách mua lần đầu: cần nhập ngày sinh trong hồ sơ khách trước khi chốt đơn." };
  }

  // Sửa hoá đơn đã chốt (đã mở lại về nháp bằng mo_lai_hoa_don, quyền ban.sua): chốt lại vào chính hoá đơn đó, giữ mã + ngày; không lùi ngày.
  let suaCu: { id: string; ma: string; ngay_hd: string } | null = null;
  if (don.hoaDonId) {
    if (!/^[0-9a-f-]{36}$/i.test(don.hoaDonId)) return { loi: "Hoá đơn đang sửa không hợp lệ." };
    const { data: hs } = await db.from("hoa_don").select("id, ma, chi_nhanh_id, trang_thai, mo_lai_luc, la_lich_su, ngay_hd").eq("id", don.hoaDonId).maybeSingle();
    if (!hs || hs.trang_thai !== "nhap" || !hs.mo_lai_luc || hs.la_lich_su) return { loi: "Hoá đơn đang sửa không còn ở trạng thái nháp (có thể đã chốt ở máy khác). Tải lại trang." };
    if (hs.chi_nhanh_id !== don.chiNhanhId) return { loi: "Hoá đơn đang sửa thuộc chi nhánh khác, không đổi chi nhánh khi sửa." };
    suaCu = { id: hs.id, ma: hs.ma, ngay_hd: hs.ngay_hd };
    don.ngayHd = "";
  }
  // Lùi ngày hoá đơn (chỉ lùi). Doanh thu và các khoản thu của đơn ghi về ngày lùi, như SalonHero (không thành "thu nợ cũ"). Tháng đã khoá sổ kế toán thì không lùi vào được.
  // Rà soát 24/12/2026 (việc 5): chỉ người có "ban.lui_ngay" (mặc định Chủ, Kế toán); lùi ngày KHÔNG còn bỏ qua chốt chặn nào (giá sàn, trả trước, cọc có lịch, người phục vụ, thai kỳ).
  const lui = kiemNgayLui(don.ngayHd);
  if (!lui.ok) return { loi: lui.loi };
  const loiLui = loiQuyenLuiNgay(lui.lui, duocLuiNgay(nd));
  if (loiLui) return { loi: loiLui };
  const chan = cacChotChan({ suaCu: !!suaCu, boQua: duocBoQuaChan(nd), coKhach: !!don.khachId });
  // Dòng DỊCH VỤ phải có người Phục vụ (chị Lâm 23/11/2026, vụ HD000056): không có thì chốt xong dịch vụ không về Hoá đơn dịch vụ của chuyên viên (guiDongDichVuChoCv bỏ qua dòng này).
  // Áp mọi đơn của khách có hồ sơ, kể cả đơn lùi ngày; sửa lại đơn cũ / khách lẻ giữ như trước.
  if (chan.nguoiPhucVu) {
    const thieuNguoi = don.dong.filter((d) => d.loai === "dich_vu" && !(d.nv?.phuc_vu ?? []).some((x) => x.id)).map((d) => gia.get(`dich_vu:${d.ref}`)?.ten ?? "Dịch vụ");
    if (thieuNguoi.length) return { loi: `Dịch vụ chưa chọn người Phục vụ: ${[...new Set(thieuNguoi)].join(", ")}. Chọn người làm ở dòng đó (vai Phục vụ) rồi chốt lại, để dịch vụ về Hoá đơn dịch vụ của chuyên viên.` };
  }
  // Lịch gắn phiếu cọc (rà soát T02): chọn TRƯỚC khi chốt (lúc chốt lịch trên đơn chuyển sang hoàn thành). Đúng khách + đúng cơ sở của đơn;
  // lịch trên đơn sai thì không lấy lịch khác; nhiều lịch mà đơn không chọn lịch thì không tự chọn.
  const lichCoc = chan.lichCoc && don.khachId && don.dong.some((d) => gia.get(`${d.loai}:${d.ref}`)?.coc)
    ? await docLichChoCoc({ khachId: don.khachId, chiNhanhId: don.chiNhanhId, lichDonId: don.lichId ?? null }) : null;
  const qd = suaCu ? null : await docQuyDinh();
  // Hồ sơ sức khoẻ (bước 3) đọc một lần cho cả hai chốt: thiếu hồ sơ (quy định) và chống chỉ định thai kỳ.
  const coDichVu = don.dong.some((d) => d.loai === "dich_vu" || d.loai === "goi_the");
  const { data: sk } = qd && don.khachId && coDichVu ? await db.from("khach_suc_khoe").select("thai_ky, di_ung").eq("khach_id", don.khachId).maybeSingle() : { data: null };
  // Quy định đặc tả CRM 02/12/2026 (chị Lâm). Mỗi quy định có công tắc trong cau_hinh: 0 = chỉ cảnh báo trên chuông (mặc định), 1 = chặn chốt đơn.
  // Trưởng phòng / giám đốc chi nhánh (quản lý) và Chủ vẫn chốt được ("trừ khi trưởng phòng duyệt"). Sửa lại đơn cũ không kiểm. Đơn lùi ngày KIỂM như đơn thường (việc 5).
  if (qd && chan.quyDinh) {
    // PL11: đơn có nợ phải trả trước tối thiểu 30%; khách mua lần đầu nợ tối đa 50%.
    if (qd.chanThieuTraTruoc && don.khachId && phai > tongThu) {
      const { count: daMua } = await db.from("hoa_don").select("id", { count: "exact", head: true }).eq("khach_id", don.khachId).eq("trang_thai", "hoan_thanh");
      const l = kiemTraTraTruoc({ phai, thu: tongThu, khachMuaLanDau: (daMua ?? 0) === 0, pctToiThieu: qd.traTruocPct, pctNoToiDaLanDau: qd.noKhachDauPct });
      if (l) return { loi: `${l} Cần trưởng phòng / quản lý duyệt mới chốt được.` };
    }
    // Bảng giá: không bán dưới giá tối thiểu (dịch vụ / gói để trống giá tối thiểu thì không kiểm).
    if (qd.chanDuoiGiaToiThieu) {
      const thap = don.dong.map((d, i) => ({ d, m: gia.get(`${d.loai}:${d.ref}`)!, g: donGia[i] })).filter((x) => duoiGiaToiThieu({ donGia: x.g, soLuong: x.d.sl, giam: x.d.giam, giaToiThieu: x.m.min })).map((x) => x.m.ten);
      if (thap.length) return { loi: `Bán dưới giá tối thiểu: ${[...new Set(thap)].join(", ")}. Muốn bán dưới thì xin giá ngoại lệ (trưởng phòng / quản lý duyệt).` };
    }
    // Cọc (PL11): chỉ nhận cọc khi khách đã có lịch hẹn cụ thể. Công tắc coc.chan_khi_khong_lich (mặc định 0 = vẫn bán, phiếu cọc báo "chưa có lịch" cho tư vấn viên).
    if (qd.chanCocKhongLich && lichCoc) {
      if (!lichCoc.lichId && lichCoc.soUngVien === 0) return { loi: "Chỉ nhận cọc khi khách đã có lịch hẹn cụ thể. Đặt lịch cho khách (Lịch hẹn) rồi bán lại phiếu cọc." };
    }
    // Hồ sơ sức khoẻ (bước 3): chưa khai thì không chốt dịch vụ / gói.
    if (don.khachId && coDichVu && qd.chanChotThieuSucKhoe && !sk) return { loi: "Khách chưa khai hồ sơ sức khoẻ (dị ứng, thuốc đang dùng, thai kỳ, từng điều trị). Vào hồ sơ khách → Sức khoẻ để khai trước khi chốt dịch vụ / gói." };
  }
  // Chống chỉ định thai kỳ (việc 5): áp cả Quản lý / Chủ và đơn lùi ngày. Công tắc suc_khoe.chan_thai_ky bật thì chặn; Quản lý / Chủ vẫn chốt được khi ghi lý do (ghi nhật ký sau khi chốt).
  let boQuaThai: { thai: string; dv: string[]; lyDo: string } | null = null;
  if (qd && chan.thaiKy && sk?.thai_ky && sk.thai_ky !== "khong") {
    const dvTrongDon = new Set(don.dong.filter((d) => d.loai === "dich_vu").map((d) => d.ref));
    const goiIds = don.dong.filter((d) => d.loai === "goi_the").map((d) => d.ref);
    if (goiIds.length) { const { data: lk } = await db.from("goi_the_dich_vu").select("dich_vu_id").in("goi_id", goiIds); for (const l of lk ?? []) dvTrongDon.add(l.dich_vu_id as string); }
    const { data: cc } = dvTrongDon.size ? await db.from("dich_vu").select("ten").in("id", [...dvTrongDon]).eq("chong_chi_dinh_thai", true) : { data: [] as { ten: string }[] };
    const tenCc = (cc ?? []).map((x) => x.ten);
    const q = quyetThaiKy({ sk, dvChongChiDinh: tenCc, chan: qd.chanThaiKy, boQua: duocBoQuaChan(nd), lyDo: don.lyDoYKhoa });
    if (!q.ok) return { loi: q.loi };
    if (q.ghiNhatKy) boQuaThai = { thai: sk.thai_ky, dv: tenCc, lyDo: (don.lyDoYKhoa ?? "").trim().slice(0, 500) };
  }
  // Kỳ khoá chặn cả đơn lùi ngày lẫn đơn đang sửa chốt lại: kiểm ở đây, trước khi xoá dòng hàng cũ.
  const ngayKy = suaCu?.ngay_hd ?? lui.lui?.ngay;
  if (ngayKy) {
    const { data: ky } = await db.from("ky_ke_toan").select("trang_thai").eq("thang", ngayKy.slice(0, 7)).maybeSingle();
    if (ky?.trang_thai === "da_khoa") return { loi: `Tháng ${ngayKy.slice(5, 7)}/${ngayKy.slice(0, 4)} đã khoá sổ, ${suaCu ? `không chốt lại hoá đơn ${suaCu.ma} được` : "không lùi ngày hoá đơn vào tháng này được"}.` };
  }
  const ngayDon = suaCu?.ngay_hd ?? lui.lui?.ngay ?? homNayHCM();
  // Hạn dùng từng dòng mỹ phẩm (chị Dung 22/12/2026, 0409): dd/mm/yyyy; sản phẩm bat_buoc_han_dung thì không có hạn không lưu; hạn trước ngày bán = hết hạn → chặn.
  const batBuocHan = new Map((sp.data ?? []).map((x) => [x.id, !!x.bat_buoc_han_dung]));
  const hanDong: (string | null)[] = [];
  for (const d of don.dong) {
    if (d.loai !== "san_pham") { hanDong.push(null); continue; }
    const lh = loiHanDung(gia.get(`san_pham:${d.ref}`)?.ten ?? "Sản phẩm", typeof d.han === "string" ? d.han : null, batBuocHan.get(d.ref) ?? true, ngayDon);
    if (lh) return { loi: lh };
    hanDong.push(docHanDung(typeof d.han === "string" ? d.han : null));
  }
  // Ngày ghi các khoản thu: ngày lùi, hoặc ngày hoá đơn cũ khi sửa (khoản thu cũ đã đảo về đúng ngày đó); trống = hôm nay.
  const ngayThu = lui.lui?.ngay ?? suaCu?.ngay_hd ?? null;
  // Giờ vào / ra (HH:MM giờ Việt Nam, trong ngày của hoá đơn) và số khách; sai định dạng hoặc ra trước vào thì báo lỗi, không đoán.
  const gioDon = (g: string | undefined) => (g ? new Date(`${ngayDon}T${g}:00+07:00`) : null);
  if ((don.gioVao && !/^([01]\d|2[0-3]):[0-5]\d$/.test(don.gioVao)) || (don.gioRa && !/^([01]\d|2[0-3]):[0-5]\d$/.test(don.gioRa))) return { loi: "Giờ vào hoặc giờ ra chưa đúng." };
  const gioVao = gioDon(don.gioVao), gioRa = gioDon(don.gioRa);
  if (gioVao && gioRa && gioRa < gioVao) return { loi: "Giờ ra phải sau giờ vào." };
  const soKhach = Math.min(99, Math.max(1, Math.floor(Number(don.soKhach) || 1)));

  const dauDon = { khach_id: don.khachId, lich_hen_id: don.lichId, giam_gia_don: don.giamDon + tienDiem + tienVoucher, vat_pct: don.vatPct, phu_phi: don.phuPhi, tip: don.tip,
    nguoi_gioi_thieu_id: don.nguoiGioiThieu || null, ghi_chu: don.ghiChu?.trim() || null, gio_vao: gioVao?.toISOString() ?? null, gio_ra: gioRa?.toISOString() ?? null, so_khach: soKhach, khach_dua: khachDua };
  // Chống lập TRÙNG (29/11: khách KH…4210 bị HD000094 và HD000095 giống hệt, cách nhau 7 giây, sinh 2 thẻ 10 buổi): đơn MỚI cho khách có tên, cùng người lập, cùng chi nhánh,
  // đúng các dòng hàng và số lượng như một hoá đơn vừa chốt trong 2 phút → từ chối và chỉ mã hoá đơn đã có. Đơn sửa lại hoá đơn nháp và khách lẻ (không chọn khách) không bị chặn.
  if (!suaCu && don.khachId) {
    const { data: gan } = await db.from("hoa_don").select("id, ma").eq("khach_id", don.khachId).eq("chi_nhanh_id", don.chiNhanhId).eq("nguoi_lap_id", nd.nhanVienId)
      .eq("trang_thai", "hoan_thanh").gte("tao_luc", new Date(Date.now() - 120_000).toISOString()).order("tao_luc", { ascending: false }).limit(5);
    const dau = (d: { loai: string; ref: string; sl: number }) => `${d.loai}:${d.ref}:${d.sl}`;
    const chuKy = don.dong.map(dau).sort().join("|");
    for (const g of gan ?? []) {
      const { data: dg } = await db.from("hoa_don_dong").select("loai, dich_vu_id, san_pham_id, goi_id, so_luong").eq("hoa_don_id", g.id);
      const cu = (dg ?? []).map((x) => dau({ loai: x.loai, ref: String((x.loai === "dich_vu" ? x.dich_vu_id : x.loai === "san_pham" ? x.san_pham_id : x.goi_id) ?? ""), sl: x.so_luong })).sort().join("|");
      if (cu && cu === chuKy) return { loi: `Đơn giống hệt vừa chốt cho khách này (hoá đơn ${g.ma}, trong 2 phút qua). Mở hoá đơn ${g.ma} để kiểm tra, không chốt lại. Nếu khách thật sự mua thêm một đơn giống hệt, tăng số lượng ở đơn đó hoặc chờ 2 phút.` };
    }
  }
  let h: { id: string };
  let ma: string;
  if (suaCu) {
    // Dòng cũ xoá được vì hoá đơn đang nháp (thẻ đã bán đã được gỡ khỏi dòng khi mở lại). Người hưởng xoá TRƯỚC: xoá dây chuyền theo dòng thì trigger
    // dong_nhan_vien không còn thấy hoá đơn (dòng đã mất) và chặn nhầm.
    const { data: dongCu } = await db.from("hoa_don_dong").select("id").eq("hoa_don_id", suaCu.id);
    const idsCu = (dongCu ?? []).map((x) => x.id);
    if (idsCu.length) {
      const { error: env } = await db.from("dong_nhan_vien").delete().in("dong_id", idsCu);
      if (env) return { loi: thongBaoLoi(env) };
    }
    const vet = await dauVet(nd.nhanVienId);
    const { error: exd } = await db.from("hoa_don_dong").delete().eq("hoa_don_id", suaCu.id).setHeader(...vet);
    if (exd) return { loi: thongBaoLoi(exd) };
    const { data: hu, error: eu } = await db.from("hoa_don").update(dauDon).eq("id", suaCu.id).eq("trang_thai", "nhap").select("id").setHeader(...vet).maybeSingle();
    if (eu || !hu) return { loi: eu ? thongBaoLoi(eu) : "Hoá đơn đang sửa không còn ở trạng thái nháp. Tải lại trang." };
    h = hu; ma = suaCu.ma;
  } else {
    ma = "HD" + String(Number((await db.rpc("so_tiep_theo", { p_khoa: "hoa_don" })).data ?? 0)).padStart(6, "0");
    const { data: hm, error: eh } = await db.from("hoa_don").insert({
      ma, chi_nhanh_id: don.chiNhanhId, nguoi_lap_id: nd.nhanVienId, ...dauDon,
      ...(lui.lui ? { ngay_hd: lui.lui.ngay, tao_luc: lui.lui.iso } : {}),
    }).select("id").single();
    if (eh || !hm) return { loi: thongBaoLoi(eh) };
    h = hm;
  }
  // Lỗi giữa chừng: đơn mới thì xoá nháp; đơn đang sửa thì GIỮ nháp (sửa tiếp được), khoản thu mới ghi dở thì đảo lại từng dòng.
  const thuMoi: { id: string; phuong_thuc: string; so_tien: number; the_id: string | null; ngan_hang: string | null; tai_khoan_id: string | null; loai_vi: string | null; ngay: string }[] = [];
  const huyNhap = async () => { if (!suaCu) await db.from("hoa_don").delete().eq("id", h.id); };
  const goDo = async (lyDo: string) => {
    if (!suaCu) {
      const daCo = await db.from("thanh_toan").select("id", { count: "exact", head: true }).eq("hoa_don_id", h.id);
      if ((daCo.count ?? 0) === 0) await huyNhap(); else await db.rpc("huy_hoa_don", { p_id: h.id, p_ly_do: lyDo, p_nguoi: nd.nhanVienId });
      return;
    }
    for (const t of thuMoi) await db.from("thanh_toan").insert({ hoa_don_id: h.id, loai: "hoan", phuong_thuc: t.phuong_thuc, so_tien: t.so_tien, the_id: t.the_id, ngan_hang: t.ngan_hang, tai_khoan_id: t.tai_khoan_id, loai_vi: t.loai_vi, ngay: t.ngay, nguoi_id: nd.nhanVienId, ghi_chu: lyDo, dao_cua_id: t.id });
  };

  const ghiChuThe: { dongId: string; ghiChu: string }[] = [];
  const idDong: string[] = [];
  for (const [i, d] of don.dong.entries()) {
    const m = gia.get(`${d.loai}:${d.ref}`)!;
    const row: TablesInsert<"hoa_don_dong"> = { hoa_don_id: h.id, loai: d.loai, ten: m.ten, so_luong: d.sl, don_gia: donGia[i], giam_gia: d.giam,
      dich_vu_id: d.loai === "dich_vu" ? d.ref : null, goi_id: d.loai === "goi_the" ? d.ref : null, san_pham_id: d.loai === "san_pham" ? d.ref : null,
      ghi_chu: typeof d.ghiChu === "string" && d.ghiChu.trim() ? d.ghiChu.trim().slice(0, 500) : null,
      gt_doi_tac_id: gtDong[i]?.id ?? null, gt_kieu: gtDong[i]?.kieu ?? null, gt_gia_tri: gtDong[i]?.giaTri ?? null, no_dong: kn.no ? kn.no[i] : null, han_dung: hanDong[i] ?? null };
    const { data: dg, error: ed } = await db.from("hoa_don_dong").insert(row).select("id").single();
    if (ed || !dg) { await huyNhap(); return { loi: thongBaoLoi(ed) }; }
    idDong.push(dg.id);
    if (row.ghi_chu && d.loai === "goi_the") ghiChuThe.push({ dongId: dg.id, ghiChu: row.ghi_chu });
    const chia = (["phuc_vu", "tu_van", "ban"] as const).flatMap((vai) => (d.nv?.[vai] ?? []).map((x) => ({ dong_id: dg.id, nhan_vien_id: x.id, vai, ti_le: x.ti })));
    if (chia.length) {
      const { error: ec } = await db.from("dong_nhan_vien").insert(chia);
      if (ec) { await huyNhap(); return { loi: thongBaoLoi(ec) }; }
    }
  }

  for (const t of don.thu ?? []) {
    const { data: tm, error: et } = await db.from("thanh_toan").insert({ hoa_don_id: h.id, loai: "thu", phuong_thuc: t.phuong_thuc, so_tien: t.so_tien, the_id: t.phuong_thuc === "the_tien" ? t.the_id ?? null : null, ngan_hang: nganHangKhoanThu(t.phuong_thuc, t.tai_khoan_id ? tkTheoId.get(t.tai_khoan_id)?.ngan_hang : t.ngan_hang), tai_khoan_id: t.tai_khoan_id || null, loai_vi: loaiViKhoanThu(t.phuong_thuc, t.loai_vi), nguoi_id: nd.nhanVienId, ...(ngayThu ? { ngay: ngayThu } : {}) })
      .select("id, phuong_thuc, so_tien, the_id, ngan_hang, tai_khoan_id, loai_vi, ngay").single();
    if (et || !tm) {
      await goDo("Tự huỷ do lỗi khi tạo đơn");
      return { loi: thongBaoLoi(et) };
    }
    thuMoi.push(tm);
  }
  const vetChot = await dauVet(nd.nhanVienId);
  const { error: ex } = maVoucher
    ? await db.rpc("chot_hoa_don_voucher", { p_id: h.id, p_nguoi: nd.nhanVienId, p_ma: maVoucher, p_tien_voucher: tienVoucher, p_diem: diem, p_tien_diem: tienDiem }).setHeader(...vetChot)
    : diem > 0
      ? await db.rpc("chot_hoa_don_doi_diem", { p_id: h.id, p_nguoi: nd.nhanVienId, p_diem: diem, p_tien: tienDiem }).setHeader(...vetChot)
      : await db.rpc("chot_hoa_don", { p_id: h.id, p_nguoi: nd.nhanVienId }).setHeader(...vetChot);
  if (ex) {
    await goDo("Tự huỷ do lỗi khi chốt đơn");
    return { loi: thongBaoLoi(ex) };
  }
  // Ghi chú dòng bán thẻ → ghi chú của thẻ vừa cấp (SalonHero: ghi chú thẻ dịch vụ / liệu trình). Thẻ do chot_hoa_don cấp theo hoa_don_dong_id.
  for (const g of ghiChuThe) await db.from("the_khach").update({ ghi_chu: g.ghiChu }).eq("hoa_don_dong_id", g.dongId).is("ghi_chu", null);
  if (suaCu) await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "chot_lai_hoa_don_sua", doi_tuong: "hoa_don", doi_tuong_id: h.id, chi_tiet: { ma, ngay_hd: suaCu.ngay_hd, bam_luc: new Date().toISOString() } });
  if (boQuaThai) await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "bo_qua_chong_chi_dinh_thai", doi_tuong: "hoa_don", doi_tuong_id: h.id, chi_tiet: { ma, khach_id: don.khachId, thai_ky: boQuaThai.thai, dich_vu: boQuaThai.dv, ly_do: boQuaThai.lyDo, lui_ngay: lui.lui?.ngay ?? null } });
  if (lui.lui) await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "lui_ngay_hoa_don", doi_tuong: "hoa_don", doi_tuong_id: h.id, chi_tiet: { ma, ngay_hd: lui.lui.ngay, tao_luc: lui.lui.iso, bam_luc: new Date().toISOString() } });
  if (don.lichId) await db.from("lich_hen").update({ trang_thai: "hoan_thanh", sua_boi: nd.nhanVienId }).eq("id", don.lichId).eq("chi_nhanh_id", don.chiNhanhId).in("trang_thai", ["cho_phuc_vu", "dang_phuc_vu", "da_xac_nhan", "chua_xac_nhan"]);
  // Đơn đã chốt. Gửi dòng dịch vụ cho chuyên viên trị liệu xác nhận — lỗi ở đây chỉ báo, không đụng hoá đơn / tiền.
  // Không gửi khi lùi ngày (nhập đơn cũ) hoặc sửa hoá đơn của ngày trước (dịch vụ đã làm từ hôm đó).
  const guiCv = lui.lui || (suaCu && suaCu.ngay_hd !== homNayHCM()) ? "" : await guiDongDichVuChoCv(nd, { hoaDonId: h.id, ma, khachId: don.khachId, chiNhanhId: don.chiNhanhId, lichId: don.lichId, sua: !!suaCu },
    don.dong.map((d, i) => ({ loai: d.loai, ref: d.ref, sl: d.sl, ten: gia.get(`${d.loai}:${d.ref}`)?.ten ?? "Dịch vụ", dongId: idDong[i], phucVu: (d.nv?.phuc_vu ?? []).map((x) => x.id) })))
    .catch(() => "Chưa gửi được dịch vụ cho chuyên viên trị liệu (lỗi kết nối). Hoá đơn đã chốt bình thường.");
  // Bán thẻ liệu trình: chot_hoa_don cấp thẻ nhưng KHÔNG tự đưa vào hàng Chờ làm (khách có thể chưa làm hôm nay). Trả id thẻ mới để màn Thu ngân hiện
  // nút "Gửi chuyên viên làm buổi đầu" ngay sau khi chốt, khỏi chọn lại khách (chị Diệu Thuý 16/11/2026: "hoá đơn thu ngân chưa chuyển lên được trị liệu").
  let theMoi: { khachId: string; ids: string[] } | undefined;
  if (!lui.lui && don.khachId && don.dong.some((d) => d.loai === "goi_the")) {
    const { data: tm } = await db.from("the_khach").select("id").in("hoa_don_dong_id", idDong);
    if (tm?.length) theMoi = { khachId: don.khachId, ids: tm.map((t) => t.id) };
  }
  // Phiếu cọc theo dõi hạn tất toán (0371): chỉ cho đơn mới bán hôm nay; lỗi không ảnh hưởng đơn đã chốt.
  let canhBaoCoc = "";
  if (lichCoc && !lui.lui && don.khachId) {
    const dongCoc = don.dong.map((d, i) => ({ d, i })).filter(({ d }) => gia.get(`${d.loai}:${d.ref}`)?.coc).map(({ d, i }) => ({ dongId: idDong[i], soTien: donGia[i] * d.sl - d.giam, tuVanId: d.nv?.tu_van?.[0]?.id ?? null }));
    // Lỗi không làm hỏng đơn / tiền đã ghi, nhưng KHÔNG nuốt im: trả câu báo cho thu ngân + ghi nhật ký (kế toán đối chiếu, tạo bù theo mã hoá đơn).
    if (dongCoc.length) canhBaoCoc = await docQuyDinh().then((qd) => taoPhieuCocSauChot({ hoaDonId: h.id, khachId: don.khachId!, chiNhanhId: don.chiNhanhId, nguoiId: nd.nhanVienId, ngay: ngayDon, dong: dongCoc, qd, lich: lichCoc }))
      .catch(async (e: unknown) => {
        await Promise.resolve(db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "loi_tao_phieu_coc", doi_tuong: "hoa_don", doi_tuong_id: h.id, chi_tiet: { buoc: "ngoai_le", loi: String(e instanceof Error ? e.message : e).slice(0, 300) } })).catch(() => null);
        return "Chưa tạo được phiếu theo dõi cọc (lỗi kết nối). Tiền đã ghi bình thường; đã ghi nhật ký để kế toán đối chiếu, tạo bù theo mã hoá đơn.";
      });
  }
  return { ok: true, id: h.id, ma, ...(guiCv ? { guiCv } : {}), ...(theMoi ? { theMoi } : {}), ...(canhBaoCoc ? { canhBaoCoc } : {}) };
}

/** Hoá đơn dịch vụ → chuyên viên trị liệu xác nhận (quản lý cơ sở 15/11/2026: "tạo hoá đơn dịch vụ không đẩy về chuyên viên trị liệu xác nhận").
 *  Mỗi dòng DỊCH VỤ của hoá đơn (khách trả tiền, không trừ thẻ) thành một lượt "Khách chờ làm" của người Phục vụ trên dòng (0333: the_id = null,
 *  gắn hoa_don_id / hoa_don_dong_id, so_luong = số lượng). Chuyên viên Bắt đầu làm / Kết thúc như lượt thẻ; Kết thúc chỉ xác nhận, KHÔNG trừ thẻ,
 *  không sổ cái, không tiền. Bỏ qua: hoá đơn lùi ngày (nhập đơn cũ), khách lẻ (lượt cần khách), hoá đơn sửa lại đã có lượt.
 *  Trả câu báo cho thu ngân (rỗng = không có dòng dịch vụ). */
async function guiDongDichVuChoCv(nd: { nhanVienId: string; hoTen?: string | null },
  hd: { hoaDonId: string; ma: string; khachId: string | null; chiNhanhId: string; lichId: string | null; sua: boolean },
  dong: { loai: string; ref: string; sl: number; ten: string; dongId: string; phucVu: string[] }[]): Promise<string> {
  const dv = dong.filter((d) => d.loai === "dich_vu");
  if (!dv.length) return "";
  if (!hd.khachId) return "Khách lẻ (chưa chọn khách) nên dịch vụ chưa gửi chuyên viên trị liệu xác nhận.";
  const db = sb();
  if (hd.sua) {
    const { count } = await db.from("buoi_cho_lam").select("id", { count: "exact", head: true }).eq("hoa_don_id", hd.hoaDonId);
    if ((count ?? 0) > 0) return "";
  }
  const coNguoi = dv.filter((d) => d.phucVu.length > 0), thieu = dv.filter((d) => d.phucVu.length === 0);
  const baoThieu = thieu.length ? `Chưa gửi chuyên viên vì dòng chưa có người Phục vụ: ${thieu.map((d) => d.ten).join(", ")}.` : "";
  if (!coNguoi.length) return baoThieu;
  const { error } = await db.from("buoi_cho_lam").insert(coNguoi.map((d) => ({
    the_id: null, khach_id: hd.khachId!, chi_nhanh_id: hd.chiNhanhId, dich_vu_id: d.ref, nv_ids: [...new Set(d.phucVu)].slice(0, 7), lich_hen_id: hd.lichId,
    hoa_don_id: hd.hoaDonId, hoa_don_dong_id: d.dongId, so_luong: Math.min(99, Math.max(1, d.sl)), chuyen_boi: nd.nhanVienId,
  })));
  if (error) return `Chưa gửi được dịch vụ cho chuyên viên trị liệu (${thongBaoLoi(error)}). Hoá đơn đã chốt bình thường.`;
  revalidatePath("/the/cho-lam"); revalidatePath("/trang-chu");
  const { data: kh } = await db.from("khach_hang").select("ho_ten").eq("id", hd.khachId).maybeSingle();
  const theoNv = new Map<string, string[]>();
  for (const d of coNguoi) for (const id of new Set(d.phucVu)) theoNv.set(id, [...(theoNv.get(id) ?? []), d.sl > 1 ? `${d.ten} × ${d.sl}` : d.ten]);
  await Promise.all([...theoNv].map(([id, ds]) => guiChoNhanVien([id], { tieuDe: "Khách chờ làm", noiDung: `${kh?.ho_ten ?? "Khách"} · ${ds.join(", ")} (hoá đơn ${hd.ma}${nd.hoTen ? `, ${tenGonNv(nd.hoTen)} chuyển` : ""}). Bấm Bắt đầu làm, xong bấm Kết thúc để xác nhận.`, url: "/the/cho-lam", tag: "buoi-cho-lam" }).catch(() => null)));
  return `Đã gửi ${coNguoi.length} dịch vụ cho chuyên viên trị liệu xác nhận.${baoThieu ? ` ${baoThieu}` : ""}`;
}

// ─── Đơn nháp (như SalonHero DRAFT) ─────────────────────────────────────────
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOI_DA_NHAP = 30;
export type DonNhapRut = { id: string; tieuDe: string; khach: { id: string; ma: string; ho_ten: string; dien_thoai: string; nguoi_phu_trach_id: string } | null; dong: DongDon[]; capNhat: string };

/** Lưu (hoặc cập nhật) đơn nháp của chính mình: khách + các dòng hàng. Không đụng doanh thu, kho hay công nợ. */
export async function luuDonNhap(p: { id?: string | null; khachId: string | null; chiNhanhId: string; tieuDe: string; dong: DongDon[] }): Promise<{ ok: true; id: string } | { ok?: false; loi: string }> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const dong = lamSachDongNhap(p.dong);
  if (!dong.length) return { loi: "Đơn chưa có dòng hàng nào để lưu nháp." };
  const db = sb();
  const cn = nd.chiNhanhId ?? p.chiNhanhId;
  if (!cn || !UUID_RE.test(cn)) return { loi: "Chọn chi nhánh trước khi lưu nháp." };
  if (p.khachId) {
    if (!UUID_RE.test(p.khachId) || !(await khachTrongPhamVi(nd.chiNhanhId, p.khachId))) return { loi: "Khách này thuộc chi nhánh khác." };
  }
  const tieuDe = (p.tieuDe ?? "").trim().slice(0, 80) || null;
  if (p.id) {
    if (!UUID_RE.test(p.id)) return { loi: "Đơn nháp không hợp lệ." };
    // Đơn chờ thanh toán dùng chung trong chi nhánh như SalonHero: ai mở đơn nháp của chi nhánh cũng lưu tiếp được vào chính đơn đó.
    let qu = db.from("don_nhap").update({ khach_id: p.khachId, tieu_de: tieuDe, dong: dong as unknown as TablesInsert<"don_nhap">["dong"], chi_nhanh_id: cn, cap_nhat_luc: new Date().toISOString() }).eq("id", p.id);
    qu = nd.chiNhanhId ? qu.eq("chi_nhanh_id", nd.chiNhanhId) : qu;
    const { data, error } = await qu.select("id").maybeSingle();
    if (error) return { loi: thongBaoLoi(error) };
    if (data) return { ok: true, id: data.id };
  }
  const { count } = await db.from("don_nhap").select("id", { count: "exact", head: true }).eq("nguoi_lap_id", nd.nhanVienId);
  if ((count ?? 0) >= TOI_DA_NHAP) return { loi: `Đã có ${TOI_DA_NHAP} đơn nháp. Xoá bớt đơn nháp cũ rồi lưu lại.` };
  const { data, error } = await db.from("don_nhap").insert({ chi_nhanh_id: cn, nguoi_lap_id: nd.nhanVienId, khach_id: p.khachId, tieu_de: tieuDe, dong: dong as unknown as TablesInsert<"don_nhap">["dong"] }).select("id").single();
  if (error) return { loi: thongBaoLoi(error) };
  return { ok: true, id: data.id };
}

/** Các đơn nháp của chính mình (mới sửa trước). */
export async function dsDonNhap(): Promise<DonNhapRut[]> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return [];
  const { data } = await sb().from("don_nhap").select("id, tieu_de, dong, cap_nhat_luc, khach_hang(id, ma, ho_ten, dien_thoai, nguoi_phu_trach_id, chi_nhanh_id)").eq("nguoi_lap_id", nd.nhanVienId).order("cap_nhat_luc", { ascending: false }).limit(TOI_DA_NHAP);
  const xemSdt = coQuyen(nd, "khach.sdt");
  return (data ?? []).map((r) => {
    const k = r.khach_hang as unknown as { id: string; ma: string; ho_ten: string; dien_thoai: string; nguoi_phu_trach_id: string; chi_nhanh_id: string | null } | null;
    // Khoá chi nhánh như màn Bán hàng: khách chi nhánh khác không hiện; không có quyền xem SĐT thì bỏ số.
    const khach = k && !(nd.chiNhanhId && k.chi_nhanh_id !== nd.chiNhanhId) ? { id: k.id, ma: k.ma, ho_ten: k.ho_ten, dien_thoai: xemSdt ? k.dien_thoai : "", nguoi_phu_trach_id: k.nguoi_phu_trach_id } : null;
    return { id: r.id, tieuDe: r.tieu_de ?? "", khach, dong: lamSachDongNhap(r.dong), capNhat: r.cap_nhat_luc };
  });
}

/** Xoá đơn nháp của chính mình (sau khi chốt đơn hoặc bỏ nháp). */
export async function xoaDonNhap(id: string): Promise<{ ok: true } | { ok?: false; loi: string }> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!UUID_RE.test(id)) return { loi: "Đơn nháp không hợp lệ." };
  // Xoá được đơn nháp của mình; đơn của người khác trong cùng chi nhánh (mở từ "Chờ thanh toán") cũng xoá được khi đã chốt thành hoá đơn.
  let q = sb().from("don_nhap").delete().eq("id", id);
  q = nd.chiNhanhId ? q.eq("chi_nhanh_id", nd.chiNhanhId) : q;
  const { error } = await q;
  if (error) return { loi: thongBaoLoi(error) };
  return { ok: true };
}

/** Xoá đơn nháp của NGƯỜI KHÁC: quyền huỷ hoá đơn (ban.huy: Chủ, Kế toán) hoặc sửa hoá đơn đã chốt (ban.sua: thêm Quản lý).
 *  Chị Lâm 10/11/2026: "quản lý được xóa đơn nháp của người khác nhé". Không cấp ban.huy cho Quản lý vì ban.huy còn là huỷ hoá đơn ĐÃ CHỐT. */
// 16/12/2026: Quản lý không còn ban.sua (chỉ Kế toán) nhưng vẫn giữ quyền xoá đơn nháp người khác (chị Lâm 10/11) — đơn nháp chưa thu tiền.
const xoaNhapNguoiKhac = (nd: Parameters<typeof coQuyen>[0]) => coQuyen(nd, "ban.huy") || coQuyen(nd, "ban.sua") || nd?.vaiTro === "quan_ly";

/** Nút "Xoá" ở khung Chờ thanh toán / Đơn nháp (chị Lâm 10/11/2026: "xoá đơn chứ em").
 *  SalonHero: đơn chờ là DRAFT, bỏ bằng "Huỷ đơn" (quyền pos.void: Chủ, Kế toán, Nhà đầu tư) có hỏi lại + ô lý do. AMIA: người lập xoá được đơn nháp của mình,
 *  đơn của người khác cần quyền ban.huy (= pos.void/pos.delete của SalonHero) hoặc ban.sua (Quản lý, chị Lâm 10/11/2026). Đơn nháp chỉ là bản dựng tạm (không thu tiền, không trừ kho/thẻ) nên xoá hẳn;
 *  xoá xong ghi nhật ký kèm nguyên nội dung đơn để tra lại được. */
export async function xoaDonCho(id: string, lyDo?: string): Promise<{ ok: true } | { ok?: false; loi: string }> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!UUID_RE.test(id)) return { loi: "Đơn nháp không hợp lệ." };
  const db = sb();
  const { data: n } = await db.from("don_nhap").select("id, chi_nhanh_id, nguoi_lap_id, khach_id, tieu_de, dong, tao_luc, cap_nhat_luc").eq("id", id).maybeSingle();
  if (!n || (nd.chiNhanhId && n.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy đơn (có thể đã được chốt hoặc xoá ở máy khác). Tải lại danh sách." };
  if (n.nguoi_lap_id !== nd.nhanVienId && !xoaNhapNguoiKhac(nd)) return { loi: "Chỉ người lập đơn hoặc Quản lý, Kế toán, Chủ mới xoá được đơn nháp của người khác." };
  // Xoá trước (xác nhận đúng 1 dòng đã mất) rồi mới ghi nhật ký từ bản đã đọc, để không có dòng nhật ký "đã xoá" cho đơn vẫn còn.
  const { data: da, error } = await db.from("don_nhap").delete().eq("id", n.id).select("id");
  if (error) return { loi: thongBaoLoi(error) };
  if (!da?.length) return { loi: "Đơn này đã được chốt hoặc xoá ở máy khác. Tải lại danh sách." };
  const dong = lamSachDongNhap(n.dong);
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "xoa_don_nhap", doi_tuong: "don_nhap", doi_tuong_id: n.id,
    chi_tiet: { ly_do: (lyDo ?? "").trim().slice(0, 300) || null, nguoi_lap_id: n.nguoi_lap_id, chi_nhanh_id: n.chi_nhanh_id, khach_id: n.khach_id, tieu_de: n.tieu_de, so_dong: dong.length, tao_luc: n.tao_luc, cap_nhat_luc: n.cap_nhat_luc, dong: n.dong } });
  return { ok: true };
}

/** "Xoá" một hoá đơn đã mở lại để sửa trong khung Chờ thanh toán = BỎ SỬA: trả hoá đơn về đã chốt y như trước khi mở (không xoá hoá đơn đã chốt).
 *  DB (bo_sua_hoa_don, 0328) ghi lại các khoản thu và lần xoá nợ mà lúc mở lại đã đảo, rồi chốt lại; sổ chỉ ghi thêm. Đã có khoản thu mới sau lúc mở thì DB chặn.
 *  Quyền: ai được mở lại để sửa (ban.sua) hoặc được huỷ hoá đơn (ban.huy). */
export async function boSuaHoaDon(id: string): Promise<{ ok: true; ma: string } | { ok?: false; loi: string }> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (!coQuyen(nd, "ban.sua") && !coQuyen(nd, "ban.huy")) return { loi: "Chỉ người có quyền sửa hoặc huỷ hoá đơn (Kế toán, Chủ) mới bỏ sửa được." };
  if (!UUID_RE.test(id)) return { loi: "Hoá đơn không hợp lệ." };
  const db = sb();
  const { data: h } = await db.from("hoa_don").select("chi_nhanh_id, ma").eq("id", id).maybeSingle();
  if (!h || (nd.chiNhanhId && h.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy hoá đơn." };
  const { error } = await db.rpc("bo_sua_hoa_don", { p_id: id, p_nguoi: nd.nhanVienId });
  if (error) return { loi: thongBaoLoi(error) };
  revalidatePath(`/hoa-don/${id}`);
  revalidatePath("/hoa-don");
  revalidatePath("/ban-hang");
  revalidatePath("/bao-cao");
  return { ok: true, ma: h.ma };
}

export type DonCho = { id: string; loai: "nhap" | "sua"; khach: string; soDong: number; nguoiLap: string; capNhat: string; ma?: string; nhap?: DonNhapRut; /** Người đang xem được bấm Xoá / Bỏ sửa (tính ở máy chủ). */ coTheXoa: boolean };
/** "Chờ thanh toán" như SalonHero: các đơn đang xử lý (chưa thanh toán) của chi nhánh — đơn nháp của mọi thu ngân + hoá đơn đã mở lại để sửa. */
export async function dsDonCho(chiNhanhId: string): Promise<DonCho[]> {
  const nd = await kiemQuyen("ban.tao");
  if (!nd) return [];
  const cn = nd.chiNhanhId ?? (UUID_RE.test(chiNhanhId) ? chiNhanhId : null);
  const db = sb();
  let qn = db.from("don_nhap").select("id, tieu_de, dong, cap_nhat_luc, nguoi_lap_id, chi_nhanh_id, khach_hang(id, ma, ho_ten, dien_thoai, nguoi_phu_trach_id, chi_nhanh_id)").order("cap_nhat_luc", { ascending: false }).limit(100);
  let qh = db.from("hoa_don").select("id, ma, mo_lai_luc, nguoi_lap_id, khach_hang!hoa_don_khach_id_fkey(ho_ten)").eq("trang_thai", "nhap").not("mo_lai_luc", "is", null).eq("la_lich_su", false).order("mo_lai_luc", { ascending: false }).limit(50);
  if (cn) { qn = qn.eq("chi_nhanh_id", cn); qh = qh.eq("chi_nhanh_id", cn); }
  const [{ data: n }, { data: h }, { data: nv }] = await Promise.all([qn, qh, db.from("nhan_vien").select("id, ho_ten")]);
  const ten = new Map((nv ?? []).map((x) => [x.id, x.ho_ten]));
  const xemSdt = coQuyen(nd, "khach.sdt");
  const huy = coQuyen(nd, "ban.huy");
  const xoaKhac = xoaNhapNguoiKhac(nd);
  return [
    ...(n ?? []).map((r) => {
      const k = r.khach_hang as unknown as { id: string; ma: string; ho_ten: string; dien_thoai: string; nguoi_phu_trach_id: string } | null;
      const khach = k ? { id: k.id, ma: k.ma, ho_ten: k.ho_ten, dien_thoai: xemSdt ? k.dien_thoai : "", nguoi_phu_trach_id: k.nguoi_phu_trach_id } : null;
      const dong = lamSachDongNhap(r.dong);
      return { id: r.id, loai: "nhap" as const, khach: k?.ho_ten ?? "Khách lẻ", soDong: dong.length, nguoiLap: ten.get(r.nguoi_lap_id) ?? "", capNhat: r.cap_nhat_luc, coTheXoa: r.nguoi_lap_id === nd.nhanVienId || xoaKhac, nhap: { id: r.id, tieuDe: r.tieu_de ?? "", khach, dong, capNhat: r.cap_nhat_luc } };
    }),
    ...(h ?? []).map((r) => ({ id: r.id, loai: "sua" as const, khach: (r.khach_hang as unknown as { ho_ten: string } | null)?.ho_ten ?? "Khách lẻ", soDong: 0, nguoiLap: ten.get(r.nguoi_lap_id ?? "") ?? "", capNhat: r.mo_lai_luc ?? "", ma: r.ma, coTheXoa: huy || coQuyen(nd, "ban.sua") })),
  ];
}

import "server-only";
import { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { docQuyDinh, type QuyDinh } from "@/lib/quy-dinh";
import { hanTatToanCoc, ngayNhacCoc, trangThaiCoc, type TrangThaiCoc } from "@/lib/quy-dinh-tinh";
import type { CanhBao } from "@/lib/canh-bao";
import { chonLichChoCoc, doiChieuCocThieuPhieu, ghiChuLichCoc, LUI_GIO_LICH_SAP_TOI, tienDongCoc, TT_LICH_CON_HIEU_LUC, type CocThieu, type KetQuaChonLich, type LichCoc } from "@/lib/phieu-coc-tinh";

/** Cọc bán từ ngày này trở đi mới có hạn tất toán 14 ngày (cọc cũ SalonHero không dồn vào "chờ xử lý"). */
export const NGAY_BAT_DAU_COC = "2026-12-02";

const COT_LICH = "id, khach_id, chi_nhanh_id, bat_dau, trang_thai, huy_luc, la_lich_su";

/** Chọn lịch gắn vào phiếu cọc (rà soát T02): lịch trên đơn (thu ngân xác nhận) phải đúng khách + đúng cơ sở + chưa huỷ, sai thì để trống chứ
 *  KHÔNG lấy lịch khác; đơn không có lịch thì chỉ tự gắn khi khách có đúng 1 lịch sắp tới ở ĐÚNG cơ sở của hoá đơn, nhiều lịch thì để trống chờ chọn.
 *  Gọi TRƯỚC khi chốt đơn (lúc chốt lịch trên đơn chuyển sang hoàn thành). */
export async function docLichChoCoc(p: { khachId: string; chiNhanhId: string; lichDonId: string | null; bayGioMs?: number }): Promise<KetQuaChonLich> {
  const db = sb(), bayGio = p.bayGioMs ?? Date.now();
  const [{ data: uv }, lichDon] = await Promise.all([
    db.from("lich_hen").select(COT_LICH).eq("khach_id", p.khachId).eq("chi_nhanh_id", p.chiNhanhId).gte("bat_dau", new Date(bayGio - LUI_GIO_LICH_SAP_TOI).toISOString())
      .is("huy_luc", null).eq("la_lich_su", false).in("trang_thai", [...TT_LICH_CON_HIEU_LUC]).order("bat_dau").limit(20),
    p.lichDonId ? db.from("lich_hen").select(COT_LICH).eq("id", p.lichDonId).maybeSingle().then((r) => (r.data as LichCoc | null) ?? null) : Promise.resolve(null),
  ]);
  return chonLichChoCoc({ khachId: p.khachId, chiNhanhId: p.chiNhanhId, lichDonId: p.lichDonId, lichDon, ungVien: (uv ?? []) as LichCoc[], bayGioMs: bayGio });
}

type DongCoc = { dongId: string; soTien: number; tuVanId: string | null };
export type KetQuaTaoPhieuCoc = { tao: number; daCo: number; thieuThe: number; loi: string[]; ghiChuLich: string };

/** Ghi nhật ký lỗi phiếu cọc (để đối chiếu "cọc đã thu nhưng thiếu phiếu"). Không ném lỗi. */
async function ghiLoiPhieuCoc(nguoiId: string, hoaDonId: string, chiTiet: Record<string, unknown>) {
  try { await sb().from("nhat_ky_truy_cap").insert({ nguoi_id: nguoiId, hanh_dong: "loi_tao_phieu_coc", doi_tuong: "hoa_don", doi_tuong_id: hoaDonId, chi_tiet: chiTiet as never }); } catch { /* nhật ký lỗi thì thôi, câu báo vẫn trả về thu ngân */ }
}

/** Tạo phiếu cọc cho các thẻ tiền cọc của một hoá đơn. KHÔNG đụng hoá đơn / thanh toán / thẻ — chỉ thêm phiếu theo dõi.
 *  Thẻ đã có phiếu thì bỏ qua (không tạo trùng; unique(the_id) chặn thêm lần nữa). Lỗi trả về trong kết quả + ghi nhật ký, không nuốt im. */
export async function taoPhieuCocChoHoaDon(p: { hoaDonId: string; khachId: string; chiNhanhId: string; nguoiId: string; ngay: string; dong: DongCoc[]; qd: QuyDinh; lich: KetQuaChonLich; taoBu?: boolean }): Promise<KetQuaTaoPhieuCoc> {
  const kq: KetQuaTaoPhieuCoc = { tao: 0, daCo: 0, thieuThe: 0, loi: [], ghiChuLich: p.lich.lichId ? "" : ghiChuLichCoc(p.lich) };
  const dong = p.dong.filter((d) => d.soTien > 0);
  if (!dong.length) return kq;
  const db = sb();
  const { data: the, error: et } = await db.from("the_khach").select("id, hoa_don_dong_id").in("hoa_don_dong_id", dong.map((d) => d.dongId));
  if (et) { kq.loi.push(`Không đọc được thẻ cọc (${et.message}).`); await ghiLoiPhieuCoc(p.nguoiId, p.hoaDonId, { buoc: "doc_the", loi: et.message, tao_bu: !!p.taoBu }); return kq; }
  const theTheoDong = new Map((the ?? []).map((t) => [t.hoa_don_dong_id as string, t.id as string]));
  const thieuThe = dong.filter((d) => !theTheoDong.has(d.dongId));
  kq.thieuThe = thieuThe.length;
  if (thieuThe.length) await ghiLoiPhieuCoc(p.nguoiId, p.hoaDonId, { buoc: "thieu_the", dong_ids: thieuThe.map((d) => d.dongId), tao_bu: !!p.taoBu });
  const idsThe = [...theTheoDong.values()];
  const { data: cu } = idsThe.length ? await db.from("phieu_coc").select("the_id").in("the_id", idsThe) : { data: [] as { the_id: string | null }[] };
  const daCo = new Set((cu ?? []).map((x) => x.the_id));
  for (const d of dong) {
    const theId = theTheoDong.get(d.dongId);
    if (!theId) continue;
    if (daCo.has(theId)) { kq.daCo++; continue; }
    const { error } = await db.from("phieu_coc").insert({ khach_id: p.khachId, chi_nhanh_id: p.chiNhanhId, the_id: theId, hoa_don_id: p.hoaDonId, lich_hen_id: p.lich.lichId, tu_van_id: d.tuVanId ?? p.nguoiId,
      so_tien: d.soTien, ngay_coc: p.ngay, han_tat_toan: hanTatToanCoc(p.ngay, p.qd.cocTatToanNgay), tao_boi: p.nguoiId, ghi_chu: kq.ghiChuLich || null });
    if (!error) { kq.tao++; daCo.add(theId); continue; }
    if (error.code === "23505") { kq.daCo++; continue; }
    kq.loi.push(error.message);
    await ghiLoiPhieuCoc(p.nguoiId, p.hoaDonId, { buoc: "tao_phieu", the_id: theId, dong_id: d.dongId, so_tien: d.soTien, loi: error.message, tao_bu: !!p.taoBu });
  }
  return kq;
}

/** Sau khi chốt đơn: thẻ tiền thuộc gói "đặt cọc" vừa cấp → sinh phiếu cọc. Trả câu cảnh báo cho thu ngân (rỗng = ổn). Tiền đã ghi giữ nguyên. */
export async function taoPhieuCocSauChot(p: { hoaDonId: string; khachId: string; chiNhanhId: string; nguoiId: string; ngay: string; dong: DongCoc[]; qd: QuyDinh; lich: KetQuaChonLich }): Promise<string> {
  if (!p.dong.length || p.ngay < NGAY_BAT_DAU_COC) return "";
  const kq = await taoPhieuCocChoHoaDon(p);
  return cauBaoPhieuCoc(kq);
}

/** Câu báo thu ngân / kế toán từ kết quả tạo phiếu cọc. */
export function cauBaoPhieuCoc(kq: KetQuaTaoPhieuCoc): string {
  const c: string[] = [];
  if (kq.loi.length || kq.thieuThe) c.push(`Chưa tạo được ${kq.loi.length + kq.thieuThe} phiếu theo dõi cọc${kq.thieuThe ? ` (${kq.thieuThe} dòng cọc chưa thấy thẻ tiền)` : ""}. Tiền đã ghi bình thường; đã ghi nhật ký để kế toán đối chiếu, tạo bù theo mã hoá đơn.`);
  if (kq.tao && kq.ghiChuLich) c.push(kq.ghiChuLich);
  return c.join(" ");
}

export type CocThieuHienThi = CocThieu & { maHd: string; khachId: string | null; chiNhanhId: string; ngayHd: string };
/** Đối chiếu: cọc đã thu (hoá đơn đã chốt, dòng gói đặt cọc, từ NGAY_BAT_DAU_COC) mà thiếu thẻ hoặc thiếu phiếu cọc. Không ghi gì. */
export async function dsCocThieuPhieu(p: { chiNhanhId: string | null; tuNgay?: string; denNgay?: string }): Promise<CocThieuHienThi[]> {
  const db = sb();
  const { data: goi } = await db.from("goi_the").select("id").eq("la_coc", true);
  const idsGoi = (goi ?? []).map((g) => g.id as string);
  if (!idsGoi.length) return [];
  let q = db.from("hoa_don").select("id, ma, khach_id, chi_nhanh_id, ngay_hd").eq("trang_thai", "hoan_thanh").is("huy_luc", null).gte("ngay_hd", p.tuNgay && p.tuNgay > NGAY_BAT_DAU_COC ? p.tuNgay : NGAY_BAT_DAU_COC);
  if (p.denNgay) q = q.lte("ngay_hd", p.denNgay);
  if (p.chiNhanhId) q = q.eq("chi_nhanh_id", p.chiNhanhId);
  const { data: hd } = await q.order("ngay_hd").limit(2000);
  if (!hd?.length) return [];
  const hdTheoId = new Map(hd.map((h) => [h.id as string, h]));
  const dong: { id: string; hoa_don_id: string; don_gia: number; so_luong: number; giam_gia: number }[] = [];
  const idsHd = [...hdTheoId.keys()];
  for (let i = 0; i < idsHd.length; i += 200) {
    const { data } = await db.from("hoa_don_dong").select("id, hoa_don_id, don_gia, so_luong, giam_gia").in("hoa_don_id", idsHd.slice(i, i + 200)).in("goi_id", idsGoi);
    dong.push(...((data ?? []) as typeof dong));
  }
  if (!dong.length) return [];
  const the: { id: string; hoa_don_dong_id: string | null }[] = [];
  for (let i = 0; i < dong.length; i += 200) {
    const { data } = await db.from("the_khach").select("id, hoa_don_dong_id").in("hoa_don_dong_id", dong.slice(i, i + 200).map((d) => d.id));
    the.push(...((data ?? []) as typeof the));
  }
  const phieu: { the_id: string | null }[] = [];
  for (let i = 0; i < the.length; i += 200) {
    const { data } = await db.from("phieu_coc").select("the_id").in("the_id", the.slice(i, i + 200).map((t) => t.id));
    phieu.push(...((data ?? []) as typeof phieu));
  }
  return doiChieuCocThieuPhieu(dong.map((d) => ({ dongId: d.id, hoaDonId: d.hoa_don_id, soTien: tienDongCoc(d) })), the, phieu).map((x) => {
    const h = hdTheoId.get(x.hoaDonId)!;
    return { ...x, maHd: h.ma as string, khachId: (h.khach_id as string | null) ?? null, chiNhanhId: h.chi_nhanh_id as string, ngayHd: h.ngay_hd as string };
  });
}

export type PhieuCocHienThi = { id: string; soTien: number; ngayCoc: string; hanTatToan: string; baoLuuDen: string | null; tt: TrangThaiCoc; lichBatDau: string | null; soDuThe: number; conNgay: number };
/** Phiếu cọc của một khách kèm trạng thái tính lúc đọc: số dư thẻ tiền hết = đã tất toán (đã trừ vào đơn). */
export async function layPhieuCocKhach(khachId: string, hom: string): Promise<PhieuCocHienThi[]> {
  const db = sb();
  const { data } = await db.from("phieu_coc").select("id, the_id, so_tien, ngay_coc, han_tat_toan, bao_luu_den, huy_luc, lich_hen_id").eq("khach_id", khachId).order("ngay_coc", { ascending: false }).limit(20);
  if (!data?.length) return [];
  const idsThe = data.map((x) => x.the_id).filter((x): x is string => !!x), idsLich = data.map((x) => x.lich_hen_id).filter((x): x is string => !!x);
  const [{ data: vt }, { data: lh }] = await Promise.all([
    idsThe.length ? db.from("v_the_khach").select("id, so_du_tien, tinh_trang").in("id", idsThe) : Promise.resolve({ data: [] as { id: string; so_du_tien: number; tinh_trang: string }[] }),
    idsLich.length ? db.from("lich_hen").select("id, bat_dau").in("id", idsLich) : Promise.resolve({ data: [] as { id: string; bat_dau: string }[] }),
  ]);
  const the = new Map((vt ?? []).map((x) => [x.id as string, x])), lich = new Map((lh ?? []).map((x) => [x.id as string, x.bat_dau as string]));
  return data.map((x) => {
    const t = x.the_id ? the.get(x.the_id) : undefined, soDu = Number(t?.so_du_tien ?? 0);
    const daDung = !!t && (soDu <= 0 || !["hoat_dong", "sap_het"].includes(String(t.tinh_trang)));
    const tt = trangThaiCoc({ ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, daDung, baoLuuDen: x.bao_luu_den, huy: !!x.huy_luc });
    return { id: x.id, soTien: Number(x.so_tien), ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, baoLuuDen: x.bao_luu_den, tt, lichBatDau: x.lich_hen_id ? lich.get(x.lich_hen_id) ?? null : null, soDuThe: soDu, conNgay: Math.round((Date.parse(`${x.han_tat_toan}T00:00:00Z`) - Date.parse(`${hom}T00:00:00Z`)) / 86400000) };
  });
}

/** Chuông cọc: tư vấn viên phụ trách thấy phiếu đến ngày nhắc (7/12/14) và chưa gắn lịch; quản lý thấy cả chi nhánh + phiếu quá hạn (chờ xử lý). */
export async function themCanhBaoCoc(nd: CoQuyen & { chiNhanhId: string | null; nhanVienId?: string }, ra: CanhBao[], hom: string) {
  const quanLy = nd.vaiTro === "quan_ly" || nd.vaiTro === "chu" || nd.vaiTro === "ky_thuat";
  if (!quanLy && !nd.nhanVienId) return;
  if (!quanLy && !coQuyen(nd, "khach.xem")) return;
  const db = sb();
  let q = db.from("phieu_coc").select("id, the_id, khach_id, ngay_coc, han_tat_toan, lich_hen_id, bao_luu_den, tu_van_id").is("huy_luc", null).gte("ngay_coc", NGAY_BAT_DAU_COC).limit(500);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  if (!quanLy) q = q.eq("tu_van_id", nd.nhanVienId!);
  const { data } = await q;
  if (!data?.length) return;
  const qd = await docQuyDinh();
  const idsThe = data.map((x) => x.the_id).filter((x): x is string => !!x);
  const { data: vt } = idsThe.length ? await db.from("v_the_khach").select("id, so_du_tien, tinh_trang").in("id", idsThe) : { data: [] as { id: string; so_du_tien: number; tinh_trang: string }[] };
  const dang = new Map((vt ?? []).map((x) => [x.id as string, Number(x.so_du_tien) > 0 && ["hoat_dong", "sap_het"].includes(String(x.tinh_trang))]));
  // Lịch đã gắn mà sau đó bị huỷ → coi như chưa gắn lịch (rà soát T02).
  const idsLich = [...new Set(data.map((x) => x.lich_hen_id).filter((x): x is string => !!x))];
  const { data: lh } = idsLich.length ? await db.from("lich_hen").select("id, huy_luc, trang_thai").in("id", idsLich) : { data: [] as { id: string; huy_luc: string | null; trang_thai: string }[] };
  const lichHuy = new Set((lh ?? []).filter((x) => x.huy_luc || x.trang_thai === "huy").map((x) => x.id as string));
  let nhac = 0, qua = 0, khongLich = 0;
  for (const x of data) {
    if (x.the_id && !dang.get(x.the_id)) continue; // đã tất toán
    const tt = trangThaiCoc({ ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, daDung: false, baoLuuDen: x.bao_luu_den });
    if (tt === "cho_xu_ly") qua++;
    if (tt === "dang_giu" && ngayNhacCoc(x.ngay_coc, hom, qd.cocNhacNgay) != null) nhac++;
    if ((!x.lich_hen_id || lichHuy.has(x.lich_hen_id)) && (tt === "dang_giu" || tt === "cho_xu_ly")) khongLich++;
  }
  const vk = quanLy ? "cả chi nhánh" : "của bạn";
  if (nhac > 0) ra.push({ ma: "coc", nhan: `${nhac} phiếu cọc ${vk} đến ngày nhắc tất toán (ngày ${qd.cocNhacNgay.join("/")} kể từ ngày cọc, hạn ${qd.cocTatToanNgay} ngày)`, href: "/khach-hang/coc" });
  if (qua > 0) ra.push({ ma: "cocqua", nhan: `${qua} phiếu cọc ${vk} QUÁ hạn tất toán ${qd.cocTatToanNgay} ngày → chờ xử lý`, href: "/khach-hang/coc" });
  if (khongLich > 0) ra.push({ ma: "coclich", nhan: `${khongLich} phiếu cọc ${vk} chưa gắn lịch hẹn cụ thể (quy định: chỉ nhận cọc khi có lịch)`, href: "/khach-hang/coc" });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Tạo bù phiếu cọc theo hoá đơn gốc (id hoặc mã HD…): chỉ THÊM phiếu theo dõi cho thẻ cọc chưa có phiếu — KHÔNG tạo dòng thu, không đụng
 *  hoá đơn / thanh toán / thẻ. Ngày cọc + hạn tất toán tính theo ngày hoá đơn gốc (tạo bù muộn không kéo dài hạn). Lịch: chỉ lịch trên hoá đơn
 *  nếu đúng khách + cơ sở + chưa huỷ, không tự chọn lịch khác. Ghi nhật ký "tao_bu_phieu_coc". */
export async function taoBuPhieuCoc(p: { maHoacId: string; nguoiId: string; chiNhanhId: string | null }): Promise<{ loi: string } | { ok: true; hoaDonId: string; khachId: string; kq: KetQuaTaoPhieuCoc }> {
  const db = sb(), k = p.maHoacId.trim();
  if (!k) return { loi: "Nhập mã hoá đơn gốc." };
  const { data: h } = await db.from("hoa_don").select("id, ma, khach_id, chi_nhanh_id, ngay_hd, trang_thai, huy_luc, lich_hen_id, nguoi_lap_id").eq(UUID.test(k) ? "id" : "ma", UUID.test(k) ? k : k.toUpperCase()).maybeSingle();
  if (!h || (p.chiNhanhId && h.chi_nhanh_id !== p.chiNhanhId)) return { loi: "Không tìm thấy hoá đơn." };
  if (h.trang_thai !== "hoan_thanh" || h.huy_luc) return { loi: `Hoá đơn ${h.ma} chưa chốt hoặc đã huỷ, không tạo phiếu cọc.` };
  if (!h.khach_id) return { loi: `Hoá đơn ${h.ma} là khách lẻ, phiếu cọc cần khách.` };
  if (h.ngay_hd < NGAY_BAT_DAU_COC) return { loi: `Cọc trước ${NGAY_BAT_DAU_COC} không theo dõi bằng phiếu cọc.` };
  const { data: goi } = await db.from("goi_the").select("id").eq("la_coc", true);
  const idsGoi = (goi ?? []).map((g) => g.id as string);
  const { data: dong } = idsGoi.length ? await db.from("hoa_don_dong").select("id, don_gia, so_luong, giam_gia").eq("hoa_don_id", h.id).in("goi_id", idsGoi) : { data: [] as { id: string; don_gia: number; so_luong: number; giam_gia: number }[] };
  if (!dong?.length) return { loi: `Hoá đơn ${h.ma} không có dòng đặt cọc.` };
  // Phiếu còn mở của hoá đơn này mà mất thẻ (thẻ bị xoá / đơn sửa lại) → không tạo thêm kẻo trùng, kiểm tay.
  const { data: mo } = await db.from("phieu_coc").select("id").eq("hoa_don_id", h.id).is("the_id", null).is("huy_luc", null);
  if (mo?.length) return { loi: `Hoá đơn ${h.ma} còn ${mo.length} phiếu cọc mất liên kết thẻ. Kiểm tay trước khi tạo bù để không trùng phiếu.` };
  const { data: nv } = await db.from("dong_nhan_vien").select("dong_id, nhan_vien_id, vai").in("dong_id", dong.map((d) => d.id)).eq("vai", "tu_van");
  const tv = new Map<string, string>();
  for (const x of nv ?? []) if (!tv.has(x.dong_id as string)) tv.set(x.dong_id as string, x.nhan_vien_id as string);
  let lich: KetQuaChonLich = { lichId: null, lyDo: "khong_lich", soUngVien: 0 };
  if (h.lich_hen_id) {
    const { data: l } = await db.from("lich_hen").select(COT_LICH).eq("id", h.lich_hen_id).maybeSingle();
    lich = chonLichChoCoc({ khachId: h.khach_id, chiNhanhId: h.chi_nhanh_id, lichDonId: h.lich_hen_id, lichDon: (l as LichCoc | null) ?? null, ungVien: [], bayGioMs: Date.now() });
  }
  const kq = await taoPhieuCocChoHoaDon({ hoaDonId: h.id, khachId: h.khach_id, chiNhanhId: h.chi_nhanh_id, nguoiId: p.nguoiId, ngay: h.ngay_hd, qd: await docQuyDinh(), lich, taoBu: true,
    dong: dong.map((d) => ({ dongId: d.id, soTien: tienDongCoc(d), tuVanId: tv.get(d.id) ?? h.nguoi_lap_id ?? null })) });
  if (kq.tao) await db.from("nhat_ky_truy_cap").insert({ nguoi_id: p.nguoiId, hanh_dong: "tao_bu_phieu_coc", doi_tuong: "hoa_don", doi_tuong_id: h.id, chi_tiet: { ma: h.ma, tao: kq.tao, da_co: kq.daCo, thieu_the: kq.thieuThe, lich_hen_id: lich.lichId } });
  return { ok: true, hoaDonId: h.id, khachId: h.khach_id, kq };
}

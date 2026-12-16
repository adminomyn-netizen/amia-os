import { NextResponse } from "next/server";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import {
  LOAI_THU_CHI_KHACH, PHAM_VI_THU_CHI_KHACH, anhXaThuChiKhach, docNgay, docTheo, khoaTuTieuDe, timKhoaKhop, tongThuChiKhach, type DongThanhToanDb,
} from "@/lib/api-msc-tinh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho app MSC Group (noibo): từng khoản tiền liên quan khách của MỘT ngày, để noibo nạp vào sổ quỹ cuối ngày (kế toán chị Dung yêu cầu 16/12/2026).
 * GET /api/msc/thu-chi-khach?ngay=YYYY-MM-DD[&theo=ngay_thu|ngay_nhap]   (thiếu ngay ⇒ hôm nay, giờ VN)
 *
 * Xác thực: Authorization: Bearer <khoá MSC> — bảng khoa_api_ngoai (0389), khoá phải bật và có phạm vi "msc.thu_chi_khach". KHÔNG dùng CRON_SECRET.
 * Mỗi lần gọi hợp lệ ghi nhat_ky_truy_cap (hanh_dong api_msc_doc) và cập nhật dung_lan_cuoi. Không nhớ đệm.
 * Có trả TÊN KHÁCH (ten_khach, chuỗi hoặc null = khách lẻ): kế toán chốt 16/12/2026, lý do sổ quỹ MSC chỉ người có quyền quỹ xem được.
 * KHÔNG trả SĐT, mã khách, ghi chú, bệnh án, tên nhân viên, tên/số tài khoản ngân hàng. Ngoài tên khách chỉ có mã hoá đơn, số phiếu thu, id tài khoản (uuid).
 *
 * NGUỒN: bảng thanh_toan (sổ thu tiền khách, CHỈ THÊM DÒNG — trigger chặn sửa/xoá). id = thanh_toan.id: ỔN ĐỊNH, noibo dùng để chống nạp trùng.
 *  • Sửa hoá đơn đã chốt / ghi sai ngày / ghi sai tài khoản / huỷ lần trả nợ: AMIA ghi một dòng ĐẢO (loai hoan, dao_cua_id = id dòng thu gốc,
 *    CÙNG ngày + hình thức + tài khoản với dòng gốc) rồi ghi lại dòng thu đúng (dòng thu mới, id mới). Huỷ hoá đơn: dòng hoàn (không có dao_cua_id).
 *  • API trả NGUYÊN các dòng đó, không gộp, không bỏ: dòng đảo là loai "dao_khoan_thu", huong "chi" (ngược dòng gốc), so_tien dương.
 *    so_tien LUÔN dương; ròng = Σ(huong thu) − Σ(huong chi), cộng lại tự đúng.
 *  • Bỏ thẻ tiền (the_tien: trừ số dư thẻ khách, không phải tiền vào quỹ) và ship_cod (sổ quỹ AMIA cũng bỏ, 0306).
 *    ⇒ ròng cả ngày = "Thực thu" của Báo cáo › Doanh thu (bc_doanh_thu_ngay) − ship_cod (dòng ship_cod cuối cùng là năm 2021).
 *  • quy_loai: tiền mặt → tien_mat; chuyển khoản / quẹt thẻ / ví → ngan_hang (như quy_tt_ngay, 0306). tai_khoan_id chỉ có ở quỹ ngân hàng, null = dòng cũ chưa gán.
 *  • Phân loại dòng thu: hoá đơn chỉ gồm gói cọc → tien_coc; hoá đơn lập trước ngày thu → tra_no_cu (như cột "Thu nợ cũ" của báo cáo); còn lại theo hình thức.
 *
 * GHI LÙI NGÀY: dòng đảo / ghi lại mang NGÀY CỦA DÒNG GỐC, nên có thể xuất hiện ở một ngày noibo đã nạp xong (vd. bấm 15/12 nhưng ngày thu 14/12).
 *  ?theo=ngay_thu (mặc định) lọc theo ngày thu (thanh_toan.ngay) — số khớp báo cáo doanh thu ngày đó.
 *  ?theo=ngay_nhap lọc theo lúc bấm ghi (tao_luc, giờ VN) — bắt được dòng ghi lùi; mỗi dòng vẫn mang `ngay` thu thật.
 *  Cách nạp đề nghị cho noibo: cuối ngày D gọi cả hai (theo=ngay_thu và theo=ngay_nhap cho D), gộp theo id, ghi mỗi dòng vào ngày `ngay` của nó.
 */
const KHONG_DUOC_PHEP = () => NextResponse.json({ loi: "Không được phép" }, { status: 401, headers: { "Cache-Control": "no-store", "WWW-Authenticate": "Bearer" } });
const HINH_THUC = ["tien_mat", "chuyen_khoan", "quet_the", "vi_dien_tu"];
const TRANG = 1000;
const congNgay = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

async function docThuChi(ngay: string, theo: "ngay_thu" | "ngay_nhap") {
  const db = sb();
  const dong: DongThanhToanDb[] = [];
  for (let tu = 0; ; tu += TRANG) {
    let q = db.from("thanh_toan")
      .select("id, ngay, loai, phuong_thuc, so_tien, tai_khoan_id, dao_cua_id, so_phieu, hoa_don_id, hoa_don(ma, sh_ma, ngay_hd, chi_nhanh_id, khach_hang!hoa_don_khach_id_fkey(ho_ten))")
      .in("phuong_thuc", HINH_THUC);
    q = theo === "ngay_thu" ? q.eq("ngay", ngay) : q.gte("tao_luc", `${ngay}T00:00:00+07:00`).lt("tao_luc", `${congNgay(ngay, 1)}T00:00:00+07:00`);
    const { data, error } = await q.order("id").range(tu, tu + TRANG - 1);
    if (error) throw new Error(`thanh_toan: ${error.message}`);
    dong.push(...((data ?? []) as unknown as DongThanhToanDb[]));
    if ((data ?? []).length < TRANG) break;
  }

  // Hoá đơn CHỈ gồm gói cọc (goi_the.la_coc) ⇒ khoản thu là tiền cọc. Hoá đơn trộn cọc + dịch vụ khác thì không tính là cọc.
  const hdIds = [...new Set(dong.filter((d) => d.loai === "thu").map((d) => d.hoa_don_id))];
  const hoaDonChiCoc = new Set<string>();
  for (let i = 0; i < hdIds.length; i += 100) {
    const { data, error } = await db.from("hoa_don_dong").select("hoa_don_id, goi_the(la_coc)").in("hoa_don_id", hdIds.slice(i, i + 100));
    if (error) throw new Error(`hoa_don_dong: ${error.message}`);
    const coc = new Map<string, boolean>();
    for (const r of (data ?? []) as unknown as { hoa_don_id: string; goi_the: { la_coc: boolean } | null }[]) {
      coc.set(r.hoa_don_id, (coc.get(r.hoa_don_id) ?? true) && !!r.goi_the?.la_coc);
    }
    for (const [id, la] of coc) if (la) hoaDonChiCoc.add(id);
  }

  const { data: cns, error: ec } = await db.from("chi_nhanh").select("id, ma");
  if (ec) throw new Error(`chi_nhanh: ${ec.message}`);
  const chiNhanhMa = Object.fromEntries((cns ?? []).map((c) => [c.id, c.ma]));

  const ra = anhXaThuChiKhach(dong, { chiNhanhMa, hoaDonChiCoc });
  return {
    phien_ban: 1, ngay, theo,
    dong: ra,
    tong: tongThuChiKhach(ra),
    loai_co_the: LOAI_THU_CHI_KHACH,
    ghi_chu: "id = thanh_toan.id (ổn định). so_tien luôn dương; ròng = Σthu − Σchi. Dòng đảo (dao_khoan_thu) mang ngày của dòng gốc: gọi thêm theo=ngay_nhap để bắt dòng ghi lùi, gộp theo id. Đơn vị: đồng; ngày giờ Việt Nam.",
  };
}

export async function GET(req: Request) {
  const khoa = khoaTuTieuDe(req.headers.get("authorization"));
  if (!khoa) return KHONG_DUOC_PHEP();
  const db = sb();
  const { data: dsKhoa, error } = await db.from("khoa_api_ngoai").select("id, ten, hash, pham_vi").eq("bat", true).limit(50);
  if (error) return NextResponse.json({ loi: "Tạm thời không kiểm được khoá" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const k = timKhoaKhop(khoa, dsKhoa ?? [], PHAM_VI_THU_CHI_KHACH);
  if (!k) return KHONG_DUOC_PHEP();

  const q = new URL(req.url).searchParams;
  const n = docNgay(q.get("ngay"), homNayHCM());
  const theo = docTheo(q.get("theo"));
  const ghiNhatKy = (ketQua: string) => Promise.allSettled([
    db.from("nhat_ky_truy_cap").insert({ nguoi_id: null, hanh_dong: "api_msc_doc", doi_tuong: "api", doi_tuong_id: k.id, chi_tiet: { khoa: k.ten, cong: "thu-chi-khach", ngay: n.ok ? n.ngay : q.get("ngay"), theo: theo ?? q.get("theo"), ket_qua: ketQua } }),
    db.from("khoa_api_ngoai").update({ dung_lan_cuoi: new Date().toISOString() }).eq("id", k.id),
  ]);
  if (!n.ok || !theo) {
    await ghiNhatKy("sai_tham_so");
    return NextResponse.json({ loi: !n.ok ? n.loi : "theo phải là ngay_thu hoặc ngay_nhap." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const duLieu = await docThuChi(n.ngay, theo);
    await ghiNhatKy("ok");
    return NextResponse.json(duLieu, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/msc/thu-chi-khach]", e instanceof Error ? e.message : e);
    await ghiNhatKy("loi");
    return NextResponse.json({ loi: "Không đọc được số liệu, thử lại sau" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

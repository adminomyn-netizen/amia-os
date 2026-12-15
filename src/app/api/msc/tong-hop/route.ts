import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { layChiTieuNho } from "@/lib/kpi-chi-tieu";
import { PHAM_VI_TONG_HOP, docKhoang, ghepTongHop, khoaTuTieuDe, timKhoaKhop, type DongBcNgay, type MocKpi } from "@/lib/api-msc-tinh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * CỔNG API CHỈ ĐỌC cho app MSC Group (noibo.mscvn.com), chị Lâm duyệt 15/12/2026. GET /api/msc/tong-hop?tu=YYYY-MM-DD&den=YYYY-MM-DD
 * Trả số tổng hợp theo ngày × chi nhánh đang hoạt động (doanh số, thực thu, số hoá đơn, khách đến) + KPI tháng hiện tại; định nghĩa từng số ở `dinh_nghia`.
 * KHÔNG trả tên/SĐT/mã khách, ghi chú, bệnh án, tên nhân viên.
 * Xác thực: Authorization: Bearer <khoá riêng của MSC> — bảng khoa_api_ngoai (migration 0389) chỉ lưu sha256, khoá phải bật và có phạm vi "msc.tong_hop".
 * KHÔNG dùng CRON_SECRET. Mỗi lần gọi hợp lệ ghi nhat_ky_truy_cap (hanh_dong api_msc_doc) và cập nhật dung_lan_cuoi.
 * Số liệu nhớ đệm 5 phút theo (tu, den, hôm nay); số tiền lấy đúng hàm báo cáo bc_doanh_thu_ngay (mỗi chi nhánh một lần), khách đến một truy vấn gom (msc_khach_den_ngay).
 */
const KHONG_DUOC_PHEP = () => NextResponse.json({ loi: "Không được phép" }, { status: 401, headers: { "Cache-Control": "no-store", "WWW-Authenticate": "Bearer" } });

const tinhTongHop = unstable_cache(async (tu: string, den: string, hom: string) => {
  const db = sb();
  const cns = await chiNhanhHoatDong();
  const [bc, kh, kpi] = await Promise.all([
    Promise.all(cns.map((c) => db.rpc("bc_doanh_thu_ngay", { p_tu: tu, p_den: den, p_cn: c.id }))),
    db.rpc("msc_khach_den_ngay", { p_tu: tu, p_den: den }),
    // KPI lỗi ở một chi nhánh thì để null (co_so = false), không làm hỏng cả cổng.
    Promise.all(cns.map((c) => layChiTieuNho(c.id, hom).then((d): MocKpi => ({ chiTieu: d.kq.cn.thang.chiTieu, thuc: d.kq.cn.thang.thuc, pct: d.kq.cn.thang.pct })).catch(() => null))),
  ]);
  // Lỗi số tiền / khách ⇒ ném ra để KHÔNG nhớ đệm kết quả hỏng.
  for (const r of bc) if (r.error) throw new Error(`bc_doanh_thu_ngay: ${r.error.message}`);
  if (kh.error) throw new Error(`msc_khach_den_ngay: ${kh.error.message}`);
  return ghepTongHop({
    tu, den, hom,
    chiNhanh: cns,
    bcNgay: Object.fromEntries(cns.map((c, i) => [c.id, (bc[i].data ?? []) as DongBcNgay[]])),
    khach: kh.data ?? [],
    kpi: Object.fromEntries(cns.map((c, i) => [c.id, kpi[i]])),
  });
}, ["api-msc-tong-hop-v1"], { revalidate: 300 });

export async function GET(req: Request) {
  const khoa = khoaTuTieuDe(req.headers.get("authorization"));
  if (!khoa) return KHONG_DUOC_PHEP();
  const db = sb();
  const { data: dsKhoa, error } = await db.from("khoa_api_ngoai").select("id, ten, hash, pham_vi").eq("bat", true).limit(50);
  if (error) return NextResponse.json({ loi: "Tạm thời không kiểm được khoá" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const k = timKhoaKhop(khoa, dsKhoa ?? [], PHAM_VI_TONG_HOP);
  if (!k) return KHONG_DUOC_PHEP();

  const q = new URL(req.url).searchParams, hom = homNayHCM();
  const kh = docKhoang(q.get("tu"), q.get("den"), hom);
  const ghiNhatKy = (ketQua: string) => Promise.allSettled([
    db.from("nhat_ky_truy_cap").insert({ nguoi_id: null, hanh_dong: "api_msc_doc", doi_tuong: "api", doi_tuong_id: k.id, chi_tiet: { khoa: k.ten, tu: kh.ok ? kh.tu : q.get("tu"), den: kh.ok ? kh.den : q.get("den"), ket_qua: ketQua } }),
    db.from("khoa_api_ngoai").update({ dung_lan_cuoi: new Date().toISOString() }).eq("id", k.id),
  ]);
  if (!kh.ok) { await ghiNhatKy("sai_tham_so"); return NextResponse.json({ loi: kh.loi }, { status: 400, headers: { "Cache-Control": "no-store" } }); }

  try {
    const duLieu = await tinhTongHop(kh.tu, kh.den, hom);
    await ghiNhatKy("ok");
    return NextResponse.json(duLieu, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[api/msc/tong-hop]", e instanceof Error ? e.message : e);
    await ghiNhatKy("loi");
    return NextResponse.json({ loi: "Không tính được số liệu, thử lại sau" }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

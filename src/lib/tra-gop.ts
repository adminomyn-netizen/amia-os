import "server-only";
/**
 * Trả góp theo kỳ (0481): phần ĐỌC CSDL, dùng chung cho màn danh sách, màn từng hoá đơn, khối ở hồ sơ khách và chuông.
 * Tiến độ từng kỳ lấy từ hàm tra_gop_tinh (nợ theo đúng cong_no_dong như Công nợ tổng hợp). Không đọc giá vốn / lãi.
 */
import type { sb } from "@/lib/db";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { MOC_DEN_HAN_NGAY } from "@/lib/khach-no-den-han-tinh";
import { chuanDongKy, gomLich, loiNhacTraGop, type TomTatLich } from "@/lib/tra-gop-tinh";
import { tienVN } from "@/lib/dinh-dang";
import type { CanhBao } from "@/lib/canh-bao";

type Db = ReturnType<typeof sb>;
type Nd = CoQuyen & { chiNhanhId: string | null; nhanVienId?: string };

/** Người lập được lịch (Thu ngân, Kế toán, Chủ) thấy cả chi nhánh; người chỉ có quyền xem (Tư vấn) chỉ thấy khoản mình phụ trách. */
export const xemCaChiNhanh = (nd: CoQuyen) => coQuyen(nd, "tragop.lap");

/** Các lịch đang hiệu lực (cn = chi nhánh, null = toàn bộ; khach = chỉ một khách, nhẹ hơn nhiều). */
export async function docLichTraGop(db: Db, p: { cn: string | null; khach?: string | null }): Promise<TomTatLich[]> {
  const { data, error } = await db.rpc("tra_gop_tinh", { p_cn: p.cn ?? undefined, p_khach: p.khach ?? undefined });
  if (error) throw new Error(error.message);
  return gomLich(((data ?? []) as Record<string, unknown>[]).map(chuanDongKy));
}

export type LichHien = TomTatLich & { khach: { ma: string | null; ho_ten: string; dien_thoai: string | null } | null };

/** Danh sách cho màn Trả góp theo kỳ: lịch + khách. Tư vấn chỉ nhận khoản mình phụ trách (người phụ trách đúng no_den_han, 0476). */
export async function docDanhSachTraGop(db: Db, nd: Nd): Promise<LichHien[]> {
  const caCn = xemCaChiNhanh(nd);
  const [ds, pt] = await Promise.all([
    docLichTraGop(db, { cn: nd.chiNhanhId }),
    // Người phụ trách chỉ cần để lọc cho Tư vấn (hàm no_den_han tính nợ cả chi nhánh, ~2 giây): người xem cả chi nhánh bỏ qua cho nhanh.
    caCn ? Promise.resolve(new Map<string, string | null>()) : db.rpc("no_den_han", { p_cn: nd.chiNhanhId ?? undefined, p_moc: MOC_DEN_HAN_NGAY }).then((r) => new Map((r.data ?? []).map((x) => [x.hoa_don_id, x.phu_trach_id]))),
  ]);
  const loc = caCn ? ds : ds.filter((l) => !!nd.nhanVienId && pt.get(l.hoa_don_id) === nd.nhanVienId);
  const ids = [...new Set(loc.map((l) => l.khach_id))];
  const kh: { id: string; ma: string | null; ho_ten: string; dien_thoai: string | null }[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("khach_hang").select("id, ma, ho_ten, dien_thoai").in("id", ids.slice(i, i + 200));
    kh.push(...((data ?? []) as typeof kh));
  }
  const mKh = new Map(kh.map((k) => [k.id, k]));
  return loc.map((l) => ({ ...l, khach: mKh.get(l.khach_id) ?? null }));
}

/** Chuông (gộp vào mã "nhacno", không thêm mã mới): đọc dòng pg_cron 07:30 ghi hôm nay. Người lập lịch thấy cả chi nhánh; người phụ trách thấy khoản của mình. */
export async function nhanNhacTraGop(db: Db, nd: Nd, homNay: string): Promise<string> {
  if (!coQuyen(nd, "tragop.xem")) return "";
  const caCn = xemCaChiNhanh(nd);
  let q = db.from("nhac_tra_gop_ngay").select("so_ky, so_qua_han, tong").eq("ngay", homNay);
  if (caCn) { q = q.eq("loai", "cn"); if (nd.chiNhanhId) q = q.eq("doi_tuong_id", nd.chiNhanhId); }
  else if (nd.nhanVienId) q = q.eq("loai", "nv").eq("doi_tuong_id", nd.nhanVienId);
  else return "";
  const { data } = await q;
  const soKy = (data ?? []).reduce((s, r) => s + Number(r.so_ky), 0);
  if (!soKy) return "";
  const qua = (data ?? []).reduce((s, r) => s + Number(r.so_qua_han), 0), tong = (data ?? []).reduce((s, r) => s + Number(r.tong), 0);
  return loiNhacTraGop(soKy, qua, tienVN(tong), caCn);
}

/** Ghép nhắc trả góp vào mục chuông "nhacno" có sẵn (nhãn đổi thì chuông hiện lại chưa đọc). */
export function ghepChuongTraGop(ra: CanhBao[], nhan: string) {
  if (!nhan) return;
  const cu = ra.find((x) => x.ma === "nhacno");
  if (cu) cu.nhan = `${cu.nhan} · ${nhan}`;
  else ra.push({ ma: "nhacno", nhan, href: "/tai-chinh/tra-gop" });
}

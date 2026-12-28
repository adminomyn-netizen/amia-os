import "server-only";
import webpush from "web-push";
import { after } from "next/server";
import { sb } from "@/lib/db";
import { quyenHieuLuc, laVaiTro, type Quyen } from "@/lib/quyen";
import { dsCoSoDuocVao, vaiTaiChiNhanh } from "@/lib/vai-chi-nhanh";

export type Tin = { tieuDe: string; noiDung: string; url: string; tag?: string; /** true = gửi im lặng cho mọi người nhận (VD Web đặt lịch tắt "thông báo bằng âm thanh"). */ imLang?: boolean };
export type KetQuaGui = { thietBi: number; thanhCong: number; daGo: number };

/** Khoá công khai VAPID (đặt ở NEXT_PUBLIC_VAPID_PUBLIC_KEY hoặc VAPID_PUBLIC_KEY). Rỗng = chưa cấu hình, mọi lệnh gửi tự bỏ qua. */
export const khoaCongKhaiVapid = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || "";

let daCauHinh: boolean | null = null;
function cauHinh() {
  if (daCauHinh !== null) return daCauHinh;
  const pub = khoaCongKhaiVapid(), pri = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !pri) { console.warn("[push] thiếu khoá VAPID, bỏ qua gửi thông báo"); return (daCauHinh = false); }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:adminomyn@gmail.com", pub, pri);
  return (daCauHinh = true);
}

/** Gửi một thông báo tới mọi thiết bị đã đăng ký của các nhân viên. Thiết bị hết hạn (404/410) tự bị gỡ. Không bao giờ ném lỗi ra ngoài: thông báo hỏng không được làm hỏng nghiệp vụ. */
export async function guiChoNhanVien(nhanVienIds: string[], tin: Tin): Promise<KetQuaGui> {
  const ra: KetQuaGui = { thietBi: 0, thanhCong: 0, daGo: 0 };
  const ids = [...new Set(nhanVienIds.filter(Boolean))];
  if (ids.length === 0 || !cauHinh()) return ra;
  try {
    const db = sb();
    const [{ data: ds }, { data: imLang }] = await Promise.all([
      db.from("dang_ky_thong_bao").select("id, endpoint, p256dh, auth, nhan_vien_id").in("nhan_vien_id", ids),
      db.from("nhan_vien").select("id").in("id", ids).eq("tat_tieng_thong_bao", true),
    ]);
    ra.thietBi = ds?.length ?? 0;
    // Người đã bấm "Tắt tiếng" ở chuông: thông báo vẫn tới thiết bị của họ nhưng không kêu/không rung (chỉ áp cho chính họ).
    const tatTieng = new Set((imLang ?? []).map((n) => n.id));
    const goiTin = (im: boolean) => JSON.stringify({ tieuDe: tin.tieuDe.slice(0, 80), noiDung: tin.noiDung.slice(0, 420), url: tin.url, tag: tin.tag, ...(im ? { imLang: true } : {}) });
    const goi = goiTin(!!tin.imLang), goiIm = goiTin(true);
    const hong: string[] = [], tot: string[] = [];
    await Promise.all((ds ?? []).map(async (d) => {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, tatTieng.has(d.nhan_vien_id) ? goiIm : goi, { TTL: 60 * 60 * 12, urgency: "normal" });
        tot.push(d.id);
      } catch (e) {
        const ma = (e as { statusCode?: number }).statusCode;
        if (ma === 404 || ma === 410) hong.push(d.id); else console.error("[push] gửi lỗi", ma);
      }
    }));
    ra.thanhCong = tot.length; ra.daGo = hong.length;
    if (hong.length) await db.from("dang_ky_thong_bao").delete().in("id", hong);
    if (tot.length) await db.from("dang_ky_thong_bao").update({ gui_cuoi_luc: new Date().toISOString() }).in("id", tot);
  } catch (e) {
    console.error("[push] lỗi", (e as Error).message);
  }
  return ra;
}

/** Chạy việc báo thông báo SAU khi đã trả kết quả cho người bấm (không làm chậm thao tác; lỗi chỉ ghi log, không bao giờ làm hỏng nghiệp vụ). */
export function chayNen(viec: () => Promise<unknown>): void {
  const chay = () => viec().catch((e) => console.error("[push] gửi nền lỗi", (e as Error).message));
  try { after(chay); } catch { void chay(); /* ngoài phạm vi một yêu cầu: chạy luôn, không chờ */ }
}

/** Nhân viên đang làm việc, có quyền `quyen` (theo quyền thật: vai trò + danh sách riêng) và thuộc chi nhánh đó (hoặc phụ trách mọi chi nhánh). */
export async function nguoiCoQuyen(quyen: Quyen, chiNhanhId: string | null): Promise<string[]> {
  const { data } = await sb().from("nhan_vien").select("id, vai_tro, quyen_rieng, chi_nhanh_id, them:nhan_vien_chi_nhanh!nhan_vien_chi_nhanh_nhan_vien_id_fkey(chi_nhanh_id, vai_tro)").eq("hoat_dong", true);
  // Vai trò theo từng chi nhánh (0280): việc của một chi nhánh → xét vai của người đó TẠI chi nhánh ấy; việc chung → vai ở bất kỳ chi nhánh nào được vào.
  return (data ?? []).filter((n) => {
    if (!laVaiTro(n.vai_tro)) return false;
    const hs = { vai_tro: n.vai_tro, chi_nhanh_id: n.chi_nhanh_id, quyen_rieng: n.quyen_rieng };
    if (chiNhanhId) return !!vaiTaiChiNhanh(hs, n.them, chiNhanhId)?.quyen.includes(quyen);
    return quyenHieuLuc(n.vai_tro, n.quyen_rieng).includes(quyen) || dsCoSoDuocVao(hs, n.them).some((c) => vaiTaiChiNhanh(hs, n.them, c.chiNhanhId)?.quyen.includes(quyen));
  }).map((n) => n.id);
}

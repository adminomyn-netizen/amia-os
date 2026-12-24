import "server-only";
import { sb } from "@/lib/db";
import { tenGonNv } from "@/lib/lua-chon-nhan-vien";
import { docNguongQuaGio, KHOA_NGUONG_QUA_GIO, locBuoiQuaGio, mocQuaGio, MOC_BUOI_SALONHERO } from "@/lib/buoi-qua-gio-tinh";

/** Ngưỡng (giờ) đang dùng: cau_hinh cho_lam.qua_gio_canh_bao, chưa có thì 3 giờ. Lỗi đọc cũng về mặc định. */
export async function layNguongQuaGio(): Promise<number> {
  const { data } = await sb().from("cau_hinh").select("gia_tri").eq("khoa", KHOA_NGUONG_QUA_GIO).maybeSingle();
  return docNguongQuaGio(data?.gia_tri);
}

export type BuoiQuaGio = { id: string; khachId: string; khachTen: string; dichVuTen: string; nvTen: string[]; batDauLuc: string; phutQua: number; ngayGui: string };

/** Lượt "Đang làm" cả chi nhánh (mọi ngày gửi, kể cả hôm trước quên bấm) đã bắt đầu quá ngưỡng mà chưa bấm "Đã làm xong". Tên khách / dịch vụ / chuyên viên lấy từ DB. */
export async function docBuoiQuaGio(chiNhanhId: string | null, nguongGio: number, bayGio: Date = new Date()): Promise<BuoiQuaGio[]> {
  const db = sb();
  let q = db.from("buoi_cho_lam").select("id, trang_thai, khach_id, dich_vu_id, nv_ids, bat_dau_luc, chuyen_luc, ngay")
    .eq("trang_thai", "dang_lam").lt("bat_dau_luc", mocQuaGio(nguongGio, bayGio)).gte("chuyen_luc", MOC_BUOI_SALONHERO).order("bat_dau_luc").limit(200);
  if (chiNhanhId) q = q.eq("chi_nhanh_id", chiNhanhId);
  const { data, error } = await q;
  if (error) { console.error("docBuoiQuaGio:", error.message); return []; }
  const ds = locBuoiQuaGio(data ?? [], nguongGio, bayGio);
  if (!ds.length) return [];
  const [{ data: kh }, { data: dv }, { data: nv }] = await Promise.all([
    db.from("khach_hang").select("id, ho_ten").in("id", [...new Set(ds.map((r) => r.khach_id))]),
    db.from("dich_vu").select("id, ten").in("id", [...new Set(ds.map((r) => r.dich_vu_id))]),
    db.from("nhan_vien").select("id, ho_ten").in("id", [...new Set(ds.flatMap((r) => r.nv_ids))]),
  ]);
  const mK = new Map((kh ?? []).map((k) => [k.id, k.ho_ten])), mD = new Map((dv ?? []).map((d) => [d.id, d.ten])), mN = new Map((nv ?? []).map((n) => [n.id, tenGonNv(n.ho_ten)]));
  return ds.map((r) => ({ id: r.id, khachId: r.khach_id, khachTen: mK.get(r.khach_id) ?? "Khách", dichVuTen: mD.get(r.dich_vu_id) ?? "", nvTen: r.nv_ids.map((x) => mN.get(x) ?? "?"), batDauLuc: r.batDauLuc, phutQua: r.phutQua, ngayGui: r.ngay }));
}

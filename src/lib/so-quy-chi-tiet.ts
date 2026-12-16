// Sổ theo dõi quỹ chi tiết (chị Dung, 16/12): chọn MỘT quỹ tiền mặt hoặc MỘT tài khoản ngân hàng + khoảng ngày,
// ra sổ: dòng Đầu kỳ, từng phiếu (ngày, số phiếu, nội dung, thu, chi, tồn), cộng phát sinh, cuối kỳ.
// Đầu kỳ cùng nguồn với màn tổng để số khớp: quỹ → so_quy_tong (0387); tài khoản → so_quy_theo_tai_khoan (0394).
import type { sb } from "@/lib/db";
import { laDongDao, soDuChay } from "@/lib/so-quy-du";
import { nhanTaiKhoan } from "@/lib/tai-khoan-nhan";

type Db = ReturnType<typeof sb>;
export type LuaChonSo = { gia_tri: string; nhan: string };
export type DongChiTiet = { id: string; ngay: string; ma: string; noi_dung: string; doi_tuong: string; thu: number; chi: number; du: number };
/** goc: quỹ / tài khoản đang xem, để màn hình hiện nút nhập số dư đầu kỳ (lần đầu chạy). */
export type GocSo = { kieu: "q" | "tk"; id: string; soDuDau: number; ngayBatDau: string | null; daNhap: boolean };
export type SoChiTiet = { ten: string; dau: number; dong: DongChiTiet[]; thu: number; chi: number; cuoi: number; goc: GocSo };

const NHAN_CHUYEN: Record<string, string> = { nap: "Nạp tiền", rut: "Rút tiền" };

/** Các lựa chọn: "q:<quy_id>" cho từng quỹ tiền mặt / ngân hàng (theo chi nhánh), "tk:<id>" cho từng tài khoản ngân hàng (chỉ người xem toàn công ty). */
export async function luaChonSoQuy(db: Db, chiNhanhNd: string | null): Promise<LuaChonSo[]> {
  let qq = db.from("quy").select("id, ten, loai, chi_nhanh_id").eq("hoat_dong", true).order("loai", { ascending: false }).order("ten");
  if (chiNhanhNd) qq = qq.eq("chi_nhanh_id", chiNhanhNd);
  const [{ data: dsQuy }, { data: dsTk }] = await Promise.all([
    qq,
    chiNhanhNd ? Promise.resolve({ data: [] as { id: string; ngan_hang: string; so_tai_khoan: string; chu_tai_khoan: string }[] }) : db.from("tai_khoan_ngan_hang").select("id, ngan_hang, so_tai_khoan, chu_tai_khoan").eq("hoat_dong", true).order("ngan_hang").order("so_tai_khoan"),
  ]);
  return [
    ...(dsTk ?? []).map((t) => ({ gia_tri: `tk:${t.id}`, nhan: `Tài khoản ${nhanTaiKhoan(t)}` })),
    ...(dsQuy ?? []).map((q) => ({ gia_tri: `q:${q.id}`, nhan: `${q.ten}${q.loai === "ngan_hang" ? " (gộp mọi tài khoản)" : ""}` })),
  ];
}

type DongView = { id: string | null; ngay: string | null; ma: string | null; quy_id: string | null; loai: string | null; so_tien: number | null; bien_dong: number | null; da_dao: boolean | null; nguon: string | null; noi_dung: string | null; doi_tuong: string | null; khach_ten: string | null; nguoi_nhan: string | null; loai_quy: string | null; tai_khoan_id: string | null; sh_id: number | null };

const dongRa = (r: DongView & { du: number }): DongChiTiet => {
  const bd = Number(r.bien_dong ?? 0), tien = Number(r.so_tien ?? 0);
  const chuyen = r.nguon === "chuyen_quy" ? (r.loai === "rut" ? "Chuyển quỹ đi · " : "Nhận chuyển quỹ · ") : NHAN_CHUYEN[r.loai ?? ""] ? `${NHAN_CHUYEN[r.loai ?? ""]} · ` : "";
  return {
    id: r.id ?? "", ngay: r.ngay ?? "", ma: r.ma ?? "", noi_dung: `${chuyen}${r.noi_dung ?? ""}`,
    doi_tuong: r.khach_ten ?? r.nguoi_nhan ?? (r.sh_id == null ? r.doi_tuong ?? "" : ""),
    thu: bd > 0 ? tien : 0, chi: bd < 0 ? tien : 0, du: r.du,
  };
};

const tong = (ten: string, dau: number, dong: DongChiTiet[], goc: GocSo): SoChiTiet => {
  const thu = dong.reduce((s, d) => s + d.thu, 0), chi = dong.reduce((s, d) => s + d.chi, 0);
  return { ten, dau, dong, thu, chi, cuoi: dau + thu - chi, goc };
};

/** Trả null nếu lựa chọn không hợp lệ / ngoài phạm vi; ném lỗi nếu truy vấn lỗi (màn hình báo "hệ thống chậm", không hiện số 0 sai). */
export async function taiSoChiTiet(db: Db, chon: string, tu: string, den: string, chiNhanhNd: string | null): Promise<SoChiTiet | null> {
  const [kieu, id] = chon.split(":");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const cot = "id, ngay, ma, quy_id, loai, so_tien, bien_dong, da_dao, nguon, noi_dung, doi_tuong, khach_ten, nguoi_nhan, loai_quy, tai_khoan_id, sh_id";

  if (kieu === "q") {
    const { data: q } = await db.from("quy").select("id, ten, chi_nhanh_id, ngay_bat_dau, so_du_dau, da_nhap_so_du").eq("id", id).maybeSingle();
    if (!q || (chiNhanhNd && q.chi_nhanh_id !== chiNhanhNd)) return null;
    const [{ data: t, error: e1 }, { data: dong, error: e2 }] = await Promise.all([
      db.rpc("so_quy_tong", { p_quy: [id], p_tu: tu, p_den: den }),
      db.from("v_so_quy").select(cot).eq("quy_id", id).gte("ngay", tu).lte("ngay", den).order("ngay").order("tao_luc").limit(20000),
    ]);
    if (e1 || e2) throw new Error(e1?.message ?? e2?.message);
    const dau = Number(t?.[0]?.dau ?? 0);
    const ds = soDuChay((dong ?? []) as DongView[], dau, new Map([[id, q.ngay_bat_dau]])).filter((r) => r.tinh).map(dongRa);
    return tong(q.ten, dau, ds, { kieu: "q", id, soDuDau: Number(q.so_du_dau ?? 0), ngayBatDau: q.ngay_bat_dau, daNhap: !!q.da_nhap_so_du });
  }

  if (kieu === "tk") {
    if (chiNhanhNd) return null; // tài khoản dùng chung nhiều chi nhánh
    const { data: tk } = await db.from("tai_khoan_ngan_hang").select("id, ngan_hang, so_tai_khoan, chu_tai_khoan, ngay_bat_dau, da_nhap_so_du, so_du_dau").eq("id", id).maybeSingle();
    if (!tk) return null;
    const tuTinh = tk.ngay_bat_dau && tk.ngay_bat_dau > tu ? tk.ngay_bat_dau : tu;
    const [{ data: kq, error: e1 }, { data: dong, error: e2 }] = await Promise.all([
      db.rpc("so_quy_theo_tai_khoan", { p_tu: tu, p_den: den }),
      db.from("v_so_quy").select(cot).eq("tai_khoan_id", id).eq("loai_quy", "ngan_hang").gte("ngay", tuTinh).lte("ngay", den).order("ngay").order("tao_luc").limit(20000),
    ]);
    if (e1 || e2) throw new Error(e1?.message ?? e2?.message);
    const dau = Number(((kq as { tai_khoan?: { id: string; dau: number }[] } | null)?.tai_khoan ?? []).find((x) => x.id === id)?.dau ?? 0);
    let du = dau;
    const ds = ((dong ?? []) as DongView[]).filter((r) => !laDongDao(r)).map((r) => { du += Number(r.bien_dong ?? 0); return dongRa({ ...r, du }); });
    return tong(`Tài khoản ${nhanTaiKhoan(tk)}`, dau, ds, { kieu: "tk", id, soDuDau: Number(tk.so_du_dau ?? 0), ngayBatDau: tk.ngay_bat_dau, daNhap: !!tk.da_nhap_so_du });
  }
  return null;
}

import Link from "next/link";
import { sb } from "@/lib/db";
import { ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { PHUONG_THUC_VN } from "@/lib/bao-cao-gap";
import { maPhieuThu } from "@/lib/phieu-thu";
import { Bang } from "@/components/ui/Table";
import { NgayChon } from "@/components/ui/NgayChon";

const MOI_TRANG = 30;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const KHONG_CO = "00000000-0000-0000-0000-000000000000";

/** Tab "Thanh toán" của hồ sơ khách (chị Dung 7/12/2026: "kích vào xem được giao dịch thanh toán của khách đó ngày nào, bn tiền").
 *  Mỗi dòng là một phiếu thu, mới nhất lên đầu, kèm khách trả cho gì (tên dịch vụ/gói trên hoá đơn). Lọc theo ngày thu. Chỉ đọc. */
export async function ThanhToanKhach({ khachId, t }: { khachId: string; t: { tu?: string; den?: string; trang?: string } }) {
  const db = sb();
  const tu = t.tu && NGAY.test(t.tu) ? t.tu : "";
  const den = t.den && NGAY.test(t.den) ? t.den : "";
  const trang = Math.max(1, Math.min(10_000, Number(t.trang) || 1));

  // Lấy mã hoá đơn (không huỷ) của khách trước rồi mới lọc phiếu thu — lọc qua bảng cha làm CSDL quét cả bảng.
  const { data: idHd } = await db.from("hoa_don").select("id").eq("khach_id", khachId).neq("trang_thai", "huy").limit(2000);
  const ds = (idHd ?? []).map((x) => x.id);
  const idLoc = ds.length ? ds : [KHONG_CO];
  let q1 = db.from("thanh_toan").select("id, ngay, tao_luc, la_lich_su, so_tien, phuong_thuc, ngan_hang, so_phieu, dao_cua_id, ghi_chu, nguoi_id, hoa_don(id, ma, sh_ma, ngay_hd)", { count: "exact" }).in("hoa_don_id", idLoc);
  let q2 = db.from("thanh_toan").select("so_tien").neq("phuong_thuc", "the_tien").in("hoa_don_id", idLoc);
  if (tu) { q1 = q1.gte("ngay", tu); q2 = q2.gte("ngay", tu); }
  if (den) { q1 = q1.lte("ngay", den); q2 = q2.lte("ngay", den); }
  const [tt, tong] = await Promise.all([
    q1.order("ngay", { ascending: false }).order("tao_luc", { ascending: false }).order("id").range((trang - 1) * MOI_TRANG, trang * MOI_TRANG - 1),
    q2.limit(10000),
  ]);
  if (tt.error) console.error("[thanh-toan-khach]", tt.error.code, tt.error.message);
  type Dong = { id: string; ngay: string; tao_luc: string; la_lich_su: boolean; so_tien: number; phuong_thuc: string; ngan_hang: string | null; so_phieu: number; dao_cua_id: string | null; ghi_chu: string | null; nguoi_id: string; hoa_don: { id: string; ma: string; sh_ma: string | null; ngay_hd: string } };
  const dong = (tt.data ?? []) as unknown as Dong[];
  const tongTien = (tong.data ?? []).reduce((s, x) => s + Number(x.so_tien), 0);
  const soLan = (tong.data ?? []).filter((x) => Number(x.so_tien) > 0).length;

  // Khách trả cho gì: tên các dòng trên hoá đơn của đúng các phiếu đang hiện.
  const idHdTrang = [...new Set(dong.map((x) => x.hoa_don.id))];
  const idNv = [...new Set(dong.map((x) => x.nguoi_id))];
  const [{ data: dongHd }, { data: nv }] = await Promise.all([
    idHdTrang.length ? db.from("hoa_don_dong").select("hoa_don_id, ten, so_luong").in("hoa_don_id", idHdTrang) : Promise.resolve({ data: [] as { hoa_don_id: string; ten: string; so_luong: number }[] }),
    idNv.length ? db.from("nhan_vien").select("id, ho_ten").in("id", idNv) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
  ]);
  const noiDung = new Map<string, string[]>();
  for (const d of dongHd ?? []) { const a = noiDung.get(d.hoa_don_id) ?? []; a.push(Number(d.so_luong) > 1 ? `${d.ten} ×${Number(d.so_luong)}` : d.ten); noiDung.set(d.hoa_don_id, a); }
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));

  const lk = (p: number) => {
    const u = new URLSearchParams({ tab: "thanh-toan" });
    if (tu) u.set("tu", tu);
    if (den) u.set("den", den);
    if (p > 1) u.set("trang", String(p));
    return `/khach-hang/${khachId}?${u}`;
  };
  const soTrang = Math.max(1, Math.ceil((tt.count ?? 0) / MOI_TRANG));

  return (
    <div className="space-y-4">
      <form method="get" className="flex flex-wrap items-end gap-2.5" aria-label="Lọc thanh toán theo ngày">
        <input type="hidden" name="tab" value="thanh-toan" />
        <label className="grid gap-1 text-[12px] text-muc-3">Từ ngày<NgayChon ten="tu" giaTriMacDinh={tu} ariaLabel="Từ ngày" tuNam={2015} className="w-[150px]" /></label>
        <label className="grid gap-1 text-[12px] text-muc-3">Đến ngày<NgayChon ten="den" giaTriMacDinh={den} ariaLabel="Đến ngày" tuNam={2015} className="w-[150px]" /></label>
        <button type="submit" className="nut-vang h-9 rounded-nho px-4 text-[13px]">Lọc</button>
        {(tu || den) && <Link scroll={false} href={`/khach-hang/${khachId}?tab=thanh-toan`} className="flex h-9 items-center text-[13px] font-medium text-nhan-dam hover:underline">Bỏ lọc ngày</Link>}
      </form>

      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div><dt className="text-[12px] text-muc-3">Tổng đã trả{tu || den ? " (trong khoảng)" : ""}</dt><dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-muc">{tienVN(tongTien)}</dd></div>
        <div><dt className="text-[12px] text-muc-3">Số lần trả</dt><dd className="mt-0.5 text-[18px] font-medium tabular-nums text-muc">{soLan.toLocaleString("vi-VN")}</dd></div>
        {dong[0] && <div><dt className="text-[12px] text-muc-3">Lần trả gần nhất</dt><dd className="mt-0.5 text-[18px] font-medium tabular-nums text-muc">{ngayVN(dong[0].ngay)}</dd></div>}
      </dl>
      {tt.error && <p role="alert" className="rounded-nho bg-canh-bao-nen px-3 py-2 text-[13px] text-canh-bao">Chưa tải được (hệ thống đang chậm). Tải lại trang để thử lại.</p>}

      <Bang duLieu={dong} khoa={(x) => x.id} trong="Khách chưa có lần trả tiền nào trong khoảng này." cot={[
        // Phiếu chuyển từ SalonHero: giờ tạo là lúc chuyển dữ liệu, nên chỉ hiện ngày thu gốc.
        { nhan: "Ngày trả", chinh: true, hienThi: (x) => <span className="tabular-nums">{x.la_lich_su ? ngayVN(x.ngay) : ngayGioVN(x.tao_luc)}</span> },
        { nhan: "Số tiền", phai: true, hienThi: (x) => <span className={`font-semibold tabular-nums ${x.so_tien < 0 ? "text-loi" : "text-muc"}`}>{tienVN(x.so_tien)}</span> },
        { nhan: "Hình thức", hienThi: (x) => [PHUONG_THUC_VN[x.phuong_thuc] ?? x.phuong_thuc, x.ngan_hang].filter(Boolean).join(" · ") + (x.dao_cua_id ? " (phiếu đảo)" : "") },
        { nhan: "Trả cho", hienThi: (x) => { const a = noiDung.get(x.hoa_don.id) ?? []; return <span className="text-[13px] [overflow-wrap:anywhere]">{a.slice(0, 3).join(", ")}{a.length > 3 ? ` và ${a.length - 3} mục khác` : ""}</span>; } },
        { nhan: "Hoá đơn", hienThi: (x) => <Link className="text-nhan-dam hover:underline" href={`/hoa-don/${x.hoa_don.id}`}>{x.hoa_don.sh_ma ?? x.hoa_don.ma}</Link> },
        { nhan: "Phiếu", hienThi: (x) => <span className="tabular-nums text-muc-3">{maPhieuThu(x.so_phieu)}</span> },
        { nhan: "Người thu", hienThi: (x) => tenNv.get(x.nguoi_id) ?? "" },
      ]} />
      {soTrang > 1 && (
        <nav aria-label="Trang thanh toán" className="flex items-center justify-between gap-3 text-[13px]">
          {trang > 1 ? <Link scroll={false} href={lk(trang - 1)} className="font-medium text-nhan-dam hover:underline">← Trang trước</Link> : <span />}
          <span className="tabular-nums">Trang {trang}/{soTrang} · {(tt.count ?? 0).toLocaleString("vi-VN")} lần</span>
          {trang < soTrang ? <Link scroll={false} href={lk(trang + 1)} className="font-medium text-nhan-dam hover:underline">Trang sau →</Link> : <span />}
        </nav>
      )}
      <p className="text-[12px] text-muc-3">Tổng đã trả không cộng các lần trừ vào thẻ tiền (tiền đó đã tính lúc khách nạp thẻ). Số âm là phiếu đảo khi huỷ hoặc sửa hoá đơn. Xem đủ hoá đơn, dùng thẻ, lịch hẹn ở tab Lịch sử giao dịch.</p>
    </div>
  );
}

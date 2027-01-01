import Link from "next/link";
import { sb } from "@/lib/db";
import { ngayVN, tienVN } from "@/lib/dinh-dang";
import { coQuyen, type CoQuyen } from "@/lib/quyen";
import { docLichTraGop, xemCaChiNhanh } from "@/lib/tra-gop";
import { KIEU_TT_KY, TEN_TT_KY } from "@/lib/tra-gop-tinh";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";

/**
 * Khối "Trả góp" trên hồ sơ khách (0481): tra nhanh khách còn nợ bao nhiêu theo lịch, kỳ nào đến hạn. Chỉ người lập được lịch (Thu ngân / Kế toán / Chủ)
 * — tư vấn xem khoản mình phụ trách ở màn "Khách trả góp của tôi". Chỉ đọc; lỗi thì ẩn khối, không làm hỏng hồ sơ.
 */
export async function KhoiTraGopKhach({ nd, khachId, hoaDonNo }: { nd: CoQuyen & { chiNhanhId: string | null }; khachId: string; hoaDonNo: { id: string; ma: string }[] }) {
  if (!coQuyen(nd, "tragop.xem") || !xemCaChiNhanh(nd)) return null;
  const ds = await docLichTraGop(sb(), { cn: nd.chiNhanhId, khach: khachId }).catch(() => null);
  if (!ds) return null;
  const mo = ds.filter((l) => l.con_lai > 0 || l.lech), coLich = new Set(ds.map((l) => l.hoa_don_id));
  const chuaLich = hoaDonNo.filter((h) => !coLich.has(h.id));
  if (!mo.length && !chuaLich.length) return null;
  return (
    <div className="mt-3 rounded-nho border border-vien px-3 py-2 text-[13px]" aria-label="Trả góp">
      <span className="font-medium text-muc">Trả góp <span className="font-normal text-muc-3">· đã trả tự tính từ tiền thu nợ của hoá đơn</span></span>
      <ul className="mt-1 space-y-1">
        {mo.map((l) => (
          <li key={l.lich_id} className="flex flex-wrap items-center justify-between gap-2">
            <Link href={`/tai-chinh/tra-gop/${l.hoa_don_id}`} className="text-muc-2 hover:underline">
              {l.ma} · còn <b className="tabular-nums text-muc">{tienVN(l.con_lai)}</b> · {l.ky_xong}/{l.so_ky} kỳ xong
              {l.ky_toi ? ` · kỳ ${l.ky_toi.ky} ${ngayVN(l.ky_toi.den_han)}: ${tienVN(l.ky_toi.con_lai)}` : ""}
              {l.tien_qua_han > 0 ? ` · quá hạn ${tienVN(l.tien_qua_han)}` : ""}
            </Link>
            {l.lech ? <NhanTrangThai kieu="loi">Lệch nợ, cần lập lại</NhanTrangThai> : l.ky_toi && <NhanTrangThai kieu={KIEU_TT_KY[l.ky_toi.trang_thai]}>{TEN_TT_KY[l.ky_toi.trang_thai]}</NhanTrangThai>}
          </li>
        ))}
        {chuaLich.slice(0, 5).map((h) => (
          <li key={h.id}><Link href={`/tai-chinh/tra-gop/${h.id}`} className="text-nhan-dam hover:underline">Lập lịch trả góp cho {h.ma}</Link></li>
        ))}
      </ul>
    </div>
  );
}

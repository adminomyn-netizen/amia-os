import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { docQuyDinh } from "@/lib/quy-dinh";

/** Khách NGỦ ĐÔNG (đặc tả CRM 02/12/2026): đủ N ngày (mặc định 90) không có lịch hẹn và không phát sinh đơn, hiện không có lịch sắp tới. Khác "đã mất" (180 ngày) của báo cáo KPI. */
export default async function TrangNguDong({ searchParams }: { searchParams: Promise<{ moc?: string }> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const sp = await searchParams;
  const qd = await docQuyDinh();
  const moc = Math.min(Math.max(Number(sp.moc) || qd.nguDongNgay, 30), 720);
  const db = sb();
  const { data } = await db.rpc("ds_khach_ngu_dong", { p_cn: nd.chiNhanhId ?? undefined, p_ngay: moc, p_gioi_han: 300 });
  const ds = data ?? [];
  const idsNv = [...new Set(ds.map((x) => x.nguoi_phu_trach_id).filter((x): x is string => !!x))];
  const { data: nv } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] as { id: string; ho_ten: string }[] };
  const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const nguDong = ds.filter((x) => x.so_ngay < 180).length;
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/khach-hang", nhan: "Khách hàng" }} tieuDe="Khách ngủ đông" phu={<>Từ {moc} ngày không có lịch hẹn và không phát sinh đơn (khách có thẻ liệu trình tính từ buổi cuối), hiện không có lịch sắp tới. Từ 180 ngày trở đi báo cáo KPI tính là “mất khách”; ở đây vẫn liệt kê để tư vấn viên gọi đánh thức. Mốc đổi ở cấu hình <code>khach.ngu_dong_ngay</code>. Hiện tối đa 300 khách mới nhất.</>} />
      <p className="mb-3 text-[13.5px] text-muc-2">{soVN(ds.length)} khách trong danh sách · {soVN(nguDong)} đang “ngủ đông” (dưới 180 ngày) · {soVN(ds.length - nguDong)} từ 180 ngày. Mốc khác: <Link className="text-nhan-dam hover:underline" href="?moc=60">60</Link> · <Link className="text-nhan-dam hover:underline" href="?moc=90">90</Link> · <Link className="text-nhan-dam hover:underline" href="?moc=120">120</Link> · <Link className="text-nhan-dam hover:underline" href="?moc=180">180</Link> ngày.</p>
      <Bang noi duLieu={ds} khoa={(r) => r.khach_id} trong="Không có khách ngủ đông ở mốc này."
        cot={[
          { nhan: "Khách", chinh: true, hienThi: (r) => <div><Link href={`/khach-hang/${r.khach_id}`} className="text-nhan-dam hover:underline">{r.ho_ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma}</div></div> },
          { nhan: "Hoạt động cuối", hienThi: (r) => ngayVN(r.cuoi) },
          { nhan: "Đã bao lâu", hienThi: (r) => <NhanTrangThai kieu={r.so_ngay >= 180 ? "tram" : "cho"}>{r.so_ngay} ngày{r.so_ngay >= 180 ? " · ≥180" : ""}</NhanTrangThai> },
          { nhan: "Người phụ trách", hienThi: (r) => (r.nguoi_phu_trach_id ? ten.get(r.nguoi_phu_trach_id) ?? "" : "") },
        ]} />
    </div>
  );
}

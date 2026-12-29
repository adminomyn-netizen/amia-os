import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { sdtTheoQuyen } from "@/lib/che-sdt";
import { docNoCanNhac } from "@/lib/khach-no-den-han";
import { MOC_DEN_HAN_NGAY } from "@/lib/khach-no-den-han-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { BangNoCanNhac } from "@/components/cong-no/BangNoCanNhac";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Khách nợ cần nhắc của tôi (Kế toán duyệt 29/12/2026): mỗi người chỉ thấy khoản nợ mình đang phụ trách
 * (người kế toán giao → tư vấn trên hoá đơn → người phụ trách khách). Không nhận tham số nhân viên. Không có giá vốn / lãi.
 */
export default async function TrangKhachNoCuaToi() {
  const nd = await yeuCauNoiBo();
  const db = sb();
  const [{ ds, daGoiTuanNay, tuTuan }, { data: nv }] = await Promise.all([docNoCanNhac(db, null), db.from("nhan_vien").select("id, ho_ten")]);
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten as string]));
  const cuaToi = ds.filter((d) => d.phu_trach_id === nd.nhanVienId).map((d) => ({ ...d, sdt: sdtTheoQuyen(nd, d.khach?.dien_thoai) }));
  const denHan = cuaToi.filter((d) => d.den_han), daHen = cuaToi.filter((d) => !d.den_han && d.hen_tra);
  const khach = new Set(denHan.map((d) => d.khach_id ?? d.hoa_don_id)), daGoi = new Set(denHan.filter((d) => daGoiTuanNay.has(d.hoa_don_id)).map((d) => d.khach_id ?? d.hoa_don_id));
  const muc = [
    { nhan: "Khách đến hạn", so: soVN(khach.size), ghiChu: `${soVN(denHan.length)} hoá đơn` },
    { nhan: "Tổng tiền đến hạn", so: tienVN(denHan.reduce((s, d) => s + d.con_no, 0)), ghiChu: "cần nhắc khách trả" },
    { nhan: "Đã gọi tuần này", so: `${soVN(daGoi.size)}/${soVN(khach.size)}`, ghiChu: `từ thứ 2 ${ngayVN(tuTuan)}` },
  ];
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/noi-lam-viec", nhan: "Nơi làm việc" }} tieuDe="Khách nợ cần nhắc của tôi"
        phu={`Khoản nợ bạn phụ trách đã đến hạn: khách hẹn trả tới ngày, hoặc chưa hẹn mà đã quá ${MOC_DEN_HAN_NGAY} ngày kể từ ngày mua. Gọi xong bấm "Ghi kết quả gọi"; khách hẹn ngày mới thì tới ngày đó khoản nợ mới hiện lại.`} />
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        {muc.map((m, i) => (
          <div key={m.nhan} className="the-noi the-noi-nang vao px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6" style={{ animationDelay: `${i * 70}ms` }}>
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className="mt-2 text-[25px] font-medium leading-none tabular-nums text-muc max-sm:text-[20px]">{m.so}</dd>
            <dd className="mt-2 text-[12px] text-muc-3">{m.ghiChu}</dd>
          </div>
        ))}
      </dl>
      <h2 className="mb-3 mt-7 text-[15px] font-semibold text-muc-1">Đến hạn cần gọi</h2>
      <BangNoCanNhac ds={denHan} tenNv={tenNv} choGhi={() => true} trong="Bạn chưa có khách nợ nào đến hạn. Tốt quá!" />
      {daHen.length > 0 && <>
        <h2 className="mb-3 mt-7 text-[15px] font-semibold text-muc-1">Đã hẹn, chưa tới ngày ({soVN(daHen.length)})</h2>
        <BangNoCanNhac ds={daHen} tenNv={tenNv} choGhi={() => true} trong="" />
      </>}
    </div>
  );
}

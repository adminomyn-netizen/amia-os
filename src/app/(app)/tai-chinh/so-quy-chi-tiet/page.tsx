import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { khoangNgay } from "@/lib/bao-cao";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NutHop } from "@/components/ui/BieuMau";
import { LocBaoCao } from "@/components/bao-cao/LocBaoCao";
import { luaChonSoQuy, taiSoChiTiet, type SoChiTiet } from "@/lib/so-quy-chi-tiet";
import { datSoDuDauQuy } from "../bao-cao-quy/actions";
import { datSoDuTaiKhoan } from "../so-quy-tai-khoan/actions";

type SP = { tu?: string; den?: string; nhom?: string };
const so0 = (n: number) => (n ? soVN(n) : "");
const GOC = "/tai-chinh/so-quy-chi-tiet";

/** Sổ theo dõi quỹ chi tiết theo từng tài khoản ngân hàng / tiền mặt (chị Dung, 16/12): chọn ngày và quỹ, ra sổ Đầu kỳ → từng phiếu → Cuối kỳ. */
export default async function TrangSoQuyChiTiet({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("quy.xem");
  const sp = await searchParams;
  const { tu, den, homNay } = khoangNgay(sp.tu, sp.den);
  const db = sb();
  const luaChon = await luaChonSoQuy(db, nd.chiNhanhId);
  const chon = luaChon.find((l) => l.gia_tri === sp.nhom)?.gia_tri ?? luaChon[0]?.gia_tri ?? "";
  const dau = <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính - Kế toán" }} tieuDe="Sổ theo dõi quỹ chi tiết" phu="Chọn khoảng ngày và một quỹ (tiền mặt, hoặc từng tài khoản ngân hàng): sổ ra dòng Đầu kỳ, từng phiếu thu/chi theo ngày và tồn sau mỗi phiếu. Đầu kỳ phần mềm tự tính; lần đầu chạy thì nhập số dư đầu kỳ và ngày bắt đầu." />;
  const loc = <LocBaoCao goc={GOC} tu={tu} den={den} nhom={chon} cacNhom={luaChon.length ? luaChon : [{ gia_tri: "", nhan: "Chưa có quỹ" }]} />;

  let so: SoChiTiet | null = null;
  let loi = false;
  try { so = chon ? await taiSoChiTiet(db, chon, tu, den, nd.chiNhanhId) : null; } catch (e) { console.error("[so-quy-chi-tiet]", (e as Error).message); loi = true; }
  if (loi) return <div>{dau}{loc}<div role="alert" className="rounded-nho bg-loi-nen px-3.5 py-3 text-[14px] text-loi">Chưa tính được sổ vì hệ thống đang chậm. Chờ vài giây rồi tải lại trang, hoặc thu hẹp khoảng ngày.</div></div>;
  if (!so) return <div>{dau}{loc}<p className="text-muc-2">Chọn một quỹ để xem sổ.</p></div>;

  const g = so.goc;
  const sua = coQuyen(nd, "ky.khoa") && (g.kieu === "q" || !nd.chiNhanhId);
  const nutDau = sua ? (
    <NutHop kieu="chu" nhan={g.daNhap ? "Sửa số dư đầu kỳ" : "Nhập số dư đầu kỳ"} tieuDe={`Số dư đầu kỳ · ${so.ten}`} action={g.kieu === "q" ? datSoDuDauQuy : datSoDuTaiKhoan} an={{ id: g.id }} giaTri={{ so_du: g.soDuDau, ngay_bat_dau: g.ngayBatDau ?? homNay }} nhanLuu="Lưu"
      truong={[{ ten: "ngay_bat_dau", nhan: "Ngày bắt đầu chạy (số dư tính đầu ngày này)", loai: "ngay", batBuoc: true }, { ten: "so_du", nhan: "Số dư đầu kỳ (đ)", loai: "tien", batBuoc: true }, { ten: "ly_do", nhan: "Lý do / căn cứ (biên bản kiểm quỹ, sao kê…)", loai: "nhieu_dong", batBuoc: true, rong: true }]} />
  ) : null;
  const o = "px-2.5 py-1.5", oPhai = `${o} text-right`;

  return (
    <div>
      {dau}
      {loc}
      {!g.daNhap && (
        <div className="mb-4 rounded-lg border border-vien bg-giay-tram px-4 py-3 text-[14px] text-muc-2">
          {so.ten} chưa nhập <b>số dư đầu kỳ và ngày bắt đầu</b>, nên Đầu kỳ đang cộng dồn từ dòng đầu tiên và có thể lệch thực tế. {sua ? nutDau : "Nhờ kế toán trưởng nhập."}
        </div>
      )}
      <HangChiSo muc={[{ nhan: "Đầu kỳ", so: tienVN(so.dau) }, { nhan: "Tổng thu", so: tienVN(so.thu) }, { nhan: "Tổng chi", so: tienVN(so.chi) }, { nhan: "Cuối kỳ", so: tienVN(so.cuoi), ghiChu: "Đầu kỳ + thu − chi" }]} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href={`/api/xuat/so-quy-chi-tiet?nhom=${chon}&tu=${tu}&den=${den}`} className="h-10 rounded-nho border border-vien-dam px-4 text-[14px] font-medium leading-10 text-muc-2 hover:bg-giay-tram">Xuất Excel</a>
        {g.daNhap && <span className="text-[13px] text-muc-3">Số dư đầu kỳ {tienVN(g.soDuDau)} từ ngày {ngayVN(g.ngayBatDau)}. {nutDau}</span>}
      </div>
      <div className="mt-3 overflow-x-auto rounded-lg border border-vien bg-nen">
        <div className="border-b border-vien bg-giay-tram px-3 py-2 text-center">
          <div className="font-medium uppercase text-muc">Sổ theo dõi quỹ · {so.ten}</div>
          <div className="text-[13px] text-muc-3">Thời gian: {ngayVN(tu)} – {ngayVN(den)}</div>
        </div>
        <table className="min-w-[860px] w-full border-collapse text-[13px] tabular-nums">
          <thead>
            <tr className="bg-giay-tram text-left text-[12px] uppercase tracking-wide text-muc-3">
              <th className={o}>Ngày</th><th className={o}>Số phiếu</th><th className={o}>Nội dung</th><th className={o}>Khách / người nhận</th><th className={oPhai}>Thu</th><th className={oPhai}>Chi</th><th className={oPhai}>Tồn</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-vien/60 font-medium"><td className={o}>{ngayVN(tu)}</td><td className={o} /><td className={o}>Đầu kỳ</td><td className={o} /><td className={oPhai} /><td className={oPhai} /><td className={oPhai}>{soVN(so.dau)}</td></tr>
            {so.dong.map((d) => (
              <tr key={d.id} className="border-t border-vien/60">
                <td className={`${o} whitespace-nowrap`}>{ngayVN(d.ngay)}</td><td className={`${o} whitespace-nowrap`}>{d.ma}</td><td className={`${o} text-muc`}>{d.noi_dung}</td><td className={o}>{d.doi_tuong}</td>
                <td className={`${oPhai} text-nhan-dam`}>{so0(d.thu)}</td><td className={`${oPhai} text-loi`}>{so0(d.chi)}</td><td className={oPhai}>{soVN(d.du)}</td>
              </tr>
            ))}
            {so.dong.length === 0 && <tr className="border-t border-vien/60"><td colSpan={7} className={`${o} text-center text-muc-3`}>Không có phiếu thu/chi nào trong kỳ.</td></tr>}
            <tr className="border-t border-vien bg-giay-tram font-medium"><td className={o} /><td className={o} /><td className={o}>Cộng phát sinh</td><td className={o} /><td className={oPhai}>{soVN(so.thu)}</td><td className={oPhai}>{soVN(so.chi)}</td><td className={oPhai} /></tr>
            <tr className="border-t border-vien bg-giay-tram font-medium"><td className={o}>{ngayVN(den)}</td><td className={o} /><td className={o}>Cuối kỳ</td><td className={o} /><td className={oPhai} /><td className={oPhai} /><td className={oPhai}>{soVN(so.cuoi)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12px] text-muc-3">Thu gồm tiền khách trả và phiếu thu, nạp tiền, nhận chuyển quỹ; chi gồm phiếu chi, hoàn tiền khách, rút tiền, chuyển quỹ đi. Phiếu đã đảo và dòng đảo không hiện. Tiền thẻ tiền và Ship COD không vào quỹ. Xem tổng mọi tài khoản ở <Link className="underline" href={`/tai-chinh/so-quy-tai-khoan?tu=${tu}&den=${den}`}>Sổ quỹ theo tài khoản</Link>.</p>
    </div>
  );
}

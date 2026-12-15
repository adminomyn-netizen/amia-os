import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { khoangNgay } from "@/lib/bao-cao";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { nhanTaiKhoan } from "@/lib/tai-khoan-nhan";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { LocBaoCao } from "@/components/bao-cao/LocBaoCao";
import { datSoDuTaiKhoan } from "./actions";

type SP = { tu?: string; den?: string };
type Tk = { id: string; ngan_hang: string; so_tai_khoan: string; chu_tai_khoan: string; hoat_dong: boolean; so_du_dau: number; ngay_bat_dau: string | null; da_nhap_so_du: boolean; dau: number; thu: number; chi: number; nap: number; rut: number; cuoi: number; n: number };
type KQ = { tai_khoan: Tk[]; chua_gan: { dau_phat_sinh: number; thu: number; chi: number; nap: number; rut: number; n: number }; ton_quy: { dau: number; cuoi: number } };
const so0 = (n: number) => (n ? soVN(n) : "–");

/** Sổ quỹ theo từng tài khoản ngân hàng (chị Dung, 15/12): mỗi tài khoản một dòng — đầu kỳ, thu, chi, nạp, rút, cuối kỳ — và một dòng "chưa gán" cho dòng cũ chưa biết tài khoản. */
export default async function TrangSoQuyTaiKhoan({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("quy.xem");
  const sp = await searchParams;
  const { tu, den, homNay } = khoangNgay(sp.tu, sp.den);
  const sua = coQuyen(nd, "ky.khoa") && !nd.chiNhanhId;
  const phamVi = <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính - Kế toán" }} tieuDe="Sổ quỹ theo tài khoản ngân hàng" phu="Mỗi tài khoản một dòng: tiền khách chuyển vào, phiếu thu/chi/nạp/rút và chuyển quỹ ghi theo tài khoản. Tài khoản dùng chung nhiều chi nhánh nên số dư tính gộp toàn công ty." />;
  if (nd.chiNhanhId) return <div>{phamVi}<p className="text-muc-2">Tài khoản ngân hàng dùng chung nhiều chi nhánh, nên báo cáo này chỉ hiện cho người xem toàn công ty. Xem Sổ quỹ ngân hàng của chi nhánh ở trang Sổ quỹ.</p></div>;

  const { data, error } = await sb().rpc("so_quy_theo_tai_khoan", { p_tu: tu, p_den: den });
  if (error || !data) {
    console.error("[so-quy-tai-khoan]", error?.message);
    return <div>{phamVi}<LocBaoCao goc="/tai-chinh/so-quy-tai-khoan" tu={tu} den={den} /><div role="alert" className="rounded-nho bg-loi-nen px-3.5 py-3 text-[14px] text-loi">Chưa tính được số liệu theo tài khoản vì hệ thống đang chậm. Chờ vài giây rồi tải lại trang, hoặc thu hẹp khoảng ngày.</div></div>;
  }
  const kq = data as unknown as KQ;
  const ds = kq.tai_khoan.map((t) => ({ ...t, dau: Number(t.dau), thu: Number(t.thu), chi: Number(t.chi), nap: Number(t.nap), rut: Number(t.rut), cuoi: Number(t.cuoi) }));
  const g = kq.chua_gan;
  const ganDau = Number(g.dau_phat_sinh), ganCuoi = ganDau + Number(g.thu) - Number(g.chi) + Number(g.nap) - Number(g.rut);
  const tongCuoi = ds.reduce((s, t) => s + t.cuoi, 0);
  const tonQuy = Number(kq.ton_quy.cuoi);
  const chenh = tonQuy - tongCuoi - ganCuoi;
  const chuaNhap = ds.filter((t) => t.hoat_dong && !t.da_nhap_so_du);
  const nhan = (t: Tk) => nhanTaiKhoan(t);

  return (
    <div>
      {phamVi}
      <LocBaoCao goc="/tai-chinh/so-quy-tai-khoan" tu={tu} den={den} />
      {chuaNhap.length > 0 && (
        <div className="mb-4 rounded-lg border border-vien bg-giay-tram px-4 py-3 text-[14px] text-muc-2">
          Chưa nhập <b>số dư đầu kỳ và ngày bắt đầu</b> cho {chuaNhap.length} tài khoản. Số dư của các tài khoản này đang cộng dồn từ dòng đầu tiên (đầu kỳ 0) nên có thể lệch so với sao kê.{sua ? " Nhập bằng nút «Đặt số dư» ở từng dòng." : " Nhờ kế toán trưởng nhập."}
        </div>
      )}
      <HangChiSo muc={[
        { nhan: "Tồn quỹ ngân hàng cuối kỳ (Sổ quỹ)", so: tienVN(tonQuy) },
        { nhan: "Tổng các tài khoản", so: tienVN(tongCuoi) },
        { nhan: "Chưa gán tài khoản", so: tienVN(ganCuoi), ghiChu: `${g.n} dòng trong kỳ` },
        { nhan: "Chênh", so: tienVN(chenh), ghiChu: chenh === 0 ? "Khớp sổ quỹ" : "Số dư đầu của quỹ ngân hàng chưa chia cho tài khoản, hoặc ngày bắt đầu hai bên khác nhau" },
      ]} />
      <div className="mt-5 overflow-x-auto rounded-lg border border-vien bg-nen">
        <table className="min-w-[1000px] w-full border-collapse text-[13px] tabular-nums">
          <thead>
            <tr className="bg-giay-tram text-left text-[12px] uppercase tracking-wide text-muc-3">
              <th className="px-2.5 py-2">Tài khoản</th><th className="px-2.5 py-2 text-right">Đầu kỳ</th><th className="px-2.5 py-2 text-right">Thu</th><th className="px-2.5 py-2 text-right">Chi</th>
              <th className="px-2.5 py-2 text-right">Nạp</th><th className="px-2.5 py-2 text-right">Rút</th><th className="px-2.5 py-2 text-right">Cuối kỳ</th><th className="px-2.5 py-2">Số dư đầu kỳ</th>
            </tr>
          </thead>
          <tbody>
            {ds.map((t) => (
              <tr key={t.id} className="border-t border-vien/60">
                <td className="px-2.5 py-1.5"><span className="text-muc">{nhan(t)}</span>{t.hoat_dong ? null : <span className="text-muc-3"> · ngừng dùng</span>}</td>
                <td className="px-2.5 py-1.5 text-right">{so0(t.dau)}</td><td className="px-2.5 py-1.5 text-right">{so0(t.thu)}</td><td className="px-2.5 py-1.5 text-right">{so0(t.chi)}</td>
                <td className="px-2.5 py-1.5 text-right">{so0(t.nap)}</td><td className="px-2.5 py-1.5 text-right">{so0(t.rut)}</td><td className="px-2.5 py-1.5 text-right font-medium">{soVN(t.cuoi)}</td>
                <td className="whitespace-nowrap px-2.5 py-1.5">
                  <NhanTrangThai kieu={t.da_nhap_so_du ? "tot" : "cho"}>{t.da_nhap_so_du ? `${tienVN(Number(t.so_du_dau))} · từ ${ngayVN(t.ngay_bat_dau)}` : "Chưa nhập"}</NhanTrangThai>{" "}
                  {sua && <NutHop kieu="chu" nhan="Đặt số dư" tieuDe={`Số dư đầu kỳ · ${nhan(t)}`} action={datSoDuTaiKhoan} an={{ id: t.id }} giaTri={{ so_du: t.so_du_dau, ngay_bat_dau: t.ngay_bat_dau ?? homNay }} nhanLuu="Lưu"
                    truong={[{ ten: "ngay_bat_dau", nhan: "Ngày bắt đầu (số dư tính đầu ngày này)", loai: "ngay", batBuoc: true }, { ten: "so_du", nhan: "Số dư đầu kỳ (đ)", loai: "tien", batBuoc: true }, { ten: "ly_do", nhan: "Lý do / căn cứ (sao kê ngân hàng…)", loai: "nhieu_dong", batBuoc: true, rong: true }]} />}
                </td>
              </tr>
            ))}
            <tr className="border-t border-vien bg-giay-tram font-medium">
              <td className="px-2.5 py-1.5">Chưa gán tài khoản (dòng cũ, SalonHero)</td>
              <td className="px-2.5 py-1.5 text-right">{so0(ganDau)}</td><td className="px-2.5 py-1.5 text-right">{so0(Number(g.thu))}</td><td className="px-2.5 py-1.5 text-right">{so0(Number(g.chi))}</td>
              <td className="px-2.5 py-1.5 text-right">{so0(Number(g.nap))}</td><td className="px-2.5 py-1.5 text-right">{so0(Number(g.rut))}</td><td className="px-2.5 py-1.5 text-right">{soVN(ganCuoi)}</td><td />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12px] text-muc-3">Tiền khách trả: chuyển khoản, quẹt thẻ, ví điện tử theo tài khoản nhận ghi trên phiếu thu (trừ thẻ tiền và Ship COD). Phiếu đã đảo và dòng đảo không tính, như Sổ quỹ. Dòng trước ngày bắt đầu của tài khoản không tính; dòng chưa biết tài khoản tính từ ngày bắt đầu của quỹ ngân hàng.</p>
    </div>
  );
}

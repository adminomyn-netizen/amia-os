import Link from "next/link";
import { CheckCircle2, Gauge } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chiNhanhCoChiTieu, layChiTieu } from "@/lib/kpi-chi-tieu";
import { bangTheoGio, cauHomNay, chuoiXacNhan, luyKeTaiGio } from "@/lib/kpi-chi-tieu-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { The } from "@/components/hoa-hong/cs/KhoiCs";
import { BangGio, KY, LuoiMoc, NhanMuc, ThanhChuyenKy, dong, laMaKy, pct, type MaKy } from "@/components/kpi/KhoiChiTieu";
import { KhoiKpiLon } from "@/components/kpi/KhoiKpiLon";
import { NutDaXem } from "@/components/kpi/NutDaXem";
import { NutXacNhanChiTieu } from "@/components/kpi/NutXacNhanChiTieu";
import { KhoiKhachMoi } from "@/components/kpi/KhoiKhachMoi";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { layKhachMoiCuaToi } from "@/lib/kpi-khach-moi";
import { quyenKhachMoi } from "@/lib/kpi-khach-moi-tinh";
import { xacNhanCuaToi } from "@/lib/kpi-xac-nhan";

/** "Số liệu của tôi": nhân viên thấy chỉ tiêu và thực đạt của CHÍNH MÌNH theo Năm / Quý / Tháng / Ngày / Giờ, còn cần bao nhiêu, và bấm "Đã xem" mỗi ngày. Chỉ ĐỌC, không gửi tin ra ngoài. */
export default async function TrangSoLieuCuaToi({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM();
  const cn = (await chiNhanhCoChiTieu(nd.nhanVienId, hom)) ?? nd.chiNhanhId;
  // Khách hàng mới của RIÊNG tôi (email chỉ tiêu 11/2026): chỉ dòng của chính mình; nhập số khách mới đã có.
  const [v, kmToi] = await Promise.all([nguoiGiaoMoi(nd), layKhachMoiCuaToi(nd.nhanVienId, Number(hom.slice(0, 4)), Number(hom.slice(5, 7)))]);
  const khoiKm = <KhoiKhachMoi rieng tieuDe="Khách hàng mới của bạn" nam={Number(hom.slice(0, 4))} thang={Number(hom.slice(5, 7))} ds={kmToi.map((r) => { const q = quyenKhachMoi(v, r); return { ...r, suaChiTieu: q.giao, suaThuc: q.thuc }; })} />;
  const ky: MaKy = laMaKy(sp.ky) ? sp.ky : "ngay";
  const tieuDe = <TieuDeNoi tieuDe="Số liệu của tôi" icon={Gauge} quayLai={{ href: "/trang-chu", nhan: "Việc của tôi" }} phu="Chỉ tiêu doanh số và thực đạt của riêng bạn theo năm, quý, tháng, ngày và giờ. Tự chạy từ hoá đơn, chia cho người chốt đúng như tính hoa hồng." />;
  if (!cn) return <div>{tieuDe}<p className="mb-4 text-[14px] text-muc-3">Bạn chưa thuộc chi nhánh nào có chỉ tiêu.</p><div className="mb-4">{khoiKm}</div><KhoiKpiLon nd={nd} /></div>;
  const dl = await layChiTieu(cn);
  const toi = dl.kq.nguoi.find((x) => x.id === nd.nhanVienId);
  if (!toi) return <div>{tieuDe}<p className="mb-4 text-[14px] text-muc-3">Tháng {dl.thang}/{dl.nam} bạn chưa có chỉ tiêu cá nhân và chưa có doanh số riêng; dưới đây là số liệu của chi nhánh. Cần chỉ tiêu cá nhân thì nhờ quản lý đặt.</p><div className="mb-4">{khoiKm}</div><KhoiKpiLon nd={nd} /></div>;
  const [xn, lichSu] = await Promise.all([
    sb().from("kpi_xac_nhan_ngay").select("luc_xac_nhan").eq("nhan_vien_id", nd.nhanVienId).eq("ngay", hom).maybeSingle(),
    sb().from("kpi_xac_nhan_ngay").select("ngay").eq("nhan_vien_id", nd.nhanVienId).gte("ngay", `${dl.nam - 1}-01-01`).order("ngay", { ascending: false }).limit(400),
  ]);
  const xnToi = (await xacNhanCuaToi(nd.nhanVienId, dl.nam, dl.thang, [{ cnId: cn, mucTieu: dl.mtThang[dl.thang]?.nv[nd.nhanVienId] ?? 0 }]))[0] ?? null;
  const chuoi = chuoiXacNhan((lichSu.data ?? []).map((x) => x.ngay), hom);
  const luyKeNgayPct = luyKeTaiGio(dl.trongSo.trongSo, dl.gioVN, dl.phutVN);
  const m = ky === "gio" ? toi.ngay : toi[ky];
  const gioDong = bangTheoGio({ chiTieuNgay: toi.ngay.chiTieu, trongSo: dl.trongSo.trongSo, thucTheoGio: toi.thucTheoGio, gioVN: dl.gioVN, phutVN: dl.phutVN });
  const ghiChu = { ngay: `tới ${String(dl.gioVN).padStart(2, "0")}:${String(dl.phutVN).padStart(2, "0")} (${pct(luyKeNgayPct)} chỉ tiêu ngày theo tỉ trọng giờ)`, thang: "tính cả phần hôm nay đã qua", quy: "tổng 3 tháng, tháng đang chạy tính theo ngày đã qua", nam: "chia đều theo ngày lịch cả năm" } as const;
  const xaNhan = !!xn.data;
  return (
    <div>
      {tieuDe}
      {xnToi && <div className="mb-4"><NutXacNhanChiTieu lon cn={xnToi.cnId} nam={xnToi.nam} thang={xnToi.thang} mucTieu={xnToi.mucTieu} trangThai={xnToi.trangThai} luc={xnToi.luc} /></div>}
      <div className="mb-4 rounded-hop border border-vien bg-giay-sang p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0"><p className="text-[15px] font-semibold text-muc">{toi.ten}<span className="ml-2 text-[12.5px] font-normal text-muc-3">{toi.pb}</span></p><p className="mt-1 text-[14px] text-muc-2">{cauHomNay(toi.ngay)}</p></div>
          <div className="flex items-center gap-3">
            <NhanMuc mau={toi.mau} />
            {xaNhan ? <span className="inline-flex items-center gap-1 text-[13px] text-nhan-dam"><CheckCircle2 className="h-4 w-4" aria-hidden />Đã xem hôm nay{chuoi > 1 ? ` · chuỗi ${chuoi} ngày` : ""}</span> : <NutDaXem daXem={false} lon />}
          </div>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(["ngay", "thang", "quy", "nam"] as const).map((k) => {
          const x = toi[k];
          return (
            <Link key={k} href={`?ky=${k}`} scroll={false} className={`rounded-the border p-3.5 ${ky === k ? "border-nhan bg-nhan-nhat" : "border-vien bg-giay-sang hover:bg-giay-tram"}`}>
              <p className="text-[12.5px] text-muc-3">{KY.find((y) => y.ma === k)!.nhan}</p>
              <p className="mt-0.5 text-[17px] font-bold tabular-nums text-muc">{dong(x.thuc)}</p>
              <p className="text-[12px] tabular-nums text-muc-3">{x.chiTieu == null ? "chưa có chỉ tiêu" : `/ ${dong(x.chiTieu)} · ${pct(x.pct)}`}</p>
              <div className="mt-1"><NhanMuc mau={x.mau} /></div>
            </Link>
          );
        })}
      </div>
      <The icon={Gauge} mau="xanh" tieuDe={`Chi tiết: ${KY.find((k) => k.ma === ky)!.nhan}${ky === "thang" ? ` ${dl.thang}/${dl.nam}` : ky === "quy" ? ` ${dl.kq.quy}/${dl.nam}` : ky === "nam" ? ` ${dl.nam}` : ky === "ngay" ? ` ${hom.split("-").reverse().join("/")}` : " hôm nay"}`}
        moTa="Mức báo động so với tiến độ: xanh = kịp tiến độ, vàng = dưới 90% tiến độ, đỏ = dưới 70% tiến độ. Chỉ hiện trong phần mềm.">
        <ThanhChuyenKy dang={ky} href={(k) => `?ky=${k}`} />
        {ky === "gio" ? <BangGio dong={gioDong} cach={dl.trongSo.cach} soHd={dl.trongSo.soHd} chiTieuNgay={toi.ngay.chiTieu} /> : <LuoiMoc m={m} ky={ky} ghiChuTienDo={ghiChu[ky]} />}
      </The>
      <div className="mt-4">{khoiKm}</div>
      <div className="mt-4"><KhoiKpiLon nd={nd} anPhanToi /></div>
    </div>
  );
}

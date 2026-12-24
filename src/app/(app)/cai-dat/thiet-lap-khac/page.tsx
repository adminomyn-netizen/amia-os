import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { SlidersHorizontal } from "lucide-react";
import { ThietLapKhacForm } from "@/components/cai-dat/ThietLapKhac";
import { layThietLapKhac } from "@/lib/thiet-lap-khac";
import { CongTacCanhBaoThuNgan } from "@/components/cai-dat/CongTacCanhBaoThuNgan";
import { docQuyDinh } from "@/lib/quy-dinh";
import { NguongBuoiQuaGio } from "@/components/cai-dat/NguongBuoiQuaGio";
import { layNguongQuaGio } from "@/lib/buoi-qua-gio";
import { luuCanhBaoThuNgan, luuNguongQuaGio, luuThietLapKhac } from "./actions";

/** Ngày tháng + Tiền tệ & thuế, đối chiếu SalonHero #/othersettings (đọc 29/10/2026). */
export default async function TrangThietLapKhac() {
  const nd = await yeuCauQuyen("danhmuc.xem");
  const [t, qd, nguongQg] = await Promise.all([layThietLapKhac(sb()), docQuyDinh(), layNguongQuaGio()]);
  return (
    <div>
      <TieuDeNoi icon={SlidersHorizontal} quayLai={{ href: "/cai-dat", nhan: "Cài đặt" }} tieuDe="Các thiết lập khác" phu="Ngày tháng, ngôn ngữ, tiền tệ, thuế VAT, phụ phí và tiền tip." />
      <ThietLapKhacForm dau={t} sua={coQuyen(nd, "hethong.phanquyen")} luu={luuThietLapKhac} />
      <CongTacCanhBaoThuNgan dau={qd.canhBaoThuNgan} sua={coQuyen(nd, "hethong.phanquyen")} luu={luuCanhBaoThuNgan} />
      <NguongBuoiQuaGio dau={nguongQg} sua={coQuyen(nd, "hethong.phanquyen")} luu={luuNguongQuaGio} />
    </div>
  );
}

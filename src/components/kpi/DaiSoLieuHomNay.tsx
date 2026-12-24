"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { DaiKpi } from "@/lib/kpi-dai";
import { cauChiNhanh, cauTienDo, type MocGon } from "@/lib/kpi-dai-tinh";
import { cauHomNay, gonTien, type Muc } from "@/lib/kpi-chi-tieu-tinh";
import { NutDaXem } from "./NutDaXem";
import { NutXacNhanChiTieu } from "./NutXacNhanChiTieu";

const NHIP_MS = 3 * 60_000;
const MAU = { xanh: "border-nhan bg-nhan-nhat text-nhan-dam", vang: "border-canh-bao bg-canh-bao-nen text-canh-bao", do: "border-loi bg-loi-nen text-loi", chua: "border-vien bg-giay-tram text-muc-2" } as const;
const VIEN_CHIP = { xanh: "border-nhan/50", vang: "border-canh-bao/60", do: "border-loi/60", chua: "border-vien" } as const;
const pc = (x: number | null) => (x == null ? "—" : `${Math.round(x * 100).toLocaleString("vi-VN")}%`);

function Chip({ href, nhan, mau, children }: { href: string; nhan: string; mau: Muc; children: React.ReactNode }) {
  return <Link href={href} className={`flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-nho border bg-white/60 px-2.5 py-1 text-[12.5px] tabular-nums ${VIEN_CHIP[mau]}`}><span className="opacity-75">{nhan}</span><span className="font-semibold">{children}</span></Link>;
}
/** "1,2 tr / 3 tr · 40%" hoặc chỉ "40%" khi người xem không có quyền xem tiền. */
const giaTri = (m: MocGon) => (m.thuc != null && m.chiTieu != null ? `${gonTien(m.thuc)} / ${gonTien(m.chiTieu)} · ${pc(m.pct)}` : m.pct != null ? pc(m.pct) : m.thuc != null ? `${gonTien(m.thuc)} · chưa có chỉ tiêu` : "chưa đặt chỉ tiêu");

/**
 * Dải "Số liệu" đứng ĐẦU mọi trang cho MỌI người đăng nhập (trừ Nhà đầu tư), 2 dòng: một câu + hàng chip cuộn ngang. Người có chỉ tiêu cá nhân thấy phần của mình + chip Chi nhánh;
 * người không có (quản lý, kế toán, admin, chủ...) thấy dải chi nhánh. Chủ/admin chưa chọn chi nhánh: cộng các chi nhánh có chỉ tiêu (ghi rõ). Số tiền chi nhánh chỉ có khi có quyền xem báo cáo (che ở máy chủ).
 * KHÔNG phải hộp thoại: nằm trong dòng chảy trang (máy tính thì dính ngay dưới thanh đầu khi cuộn), không che, không bắt chuột, không khoá thao tác nào (thu ngân vẫn bấm bình thường).
 * Lấy số từ /api/kpi/hom-nay sau khi trang đã hiện (không chặn dựng trang, máy chủ nhớ đệm 60 giây); lỗi thì không hiện gì. Chỉ báo trong phần mềm, không gửi tin ra ngoài.
 */
export function DaiSoLieuHomNay() {
  const [d, setD] = useState<DaiKpi | null>(null);
  const duong = usePathname();
  // Trang có cột dính riêng sát thanh đầu (bán hàng: giỏ hàng, lịch hẹn, khách): dải KHÔNG dính để không đè lên thu ngân / lịch / danh sách.
  const dinh = !/^\/(ban-hang|lich-hen|khach-hang)(\/|$)/.test(duong ?? "");
  const hoi = useCallback(() => {
    fetch("/api/kpi/hom-nay", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<DaiKpi>) : null)).then((j) => setD(j && "bat" in j ? j : null)).catch(() => { /* mất mạng: giữ như cũ */ });
  }, []);
  useEffect(() => {
    hoi();
    const t = setInterval(hoi, NHIP_MS);
    const khiHien = () => { if (document.visibilityState === "visible") hoi(); };
    document.addEventListener("visibilitychange", khiHien);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", khiHien); };
  }, [hoi]);

  if (!d || !d.bat) return null;
  const { toi, cn, namInfo } = d;
  const cau = toi ? cauHomNay({ chiTieu: toi.ngay.chiTieu, thuc: toi.ngay.thuc ?? 0, conThieu: toi.ngay.conThieu ?? 0 }) : cauChiNhanh(cn.ten, cn.ngay, d.coTien);
  const dongHo = toi ? "" : d.mau === "do" ? " Đang chậm so với tiến độ." : d.mau === "vang" ? " Hơi chậm so với tiến độ." : "";
  const namChip = cn.nam.pct != null ? pc(cn.nam.pct) : "chưa đặt chỉ tiêu năm";
  return (
    <div role="status" data-kpi-dai className={`khong-in bg-giay px-4 pb-1 pt-3 lg:px-10 ${dinh ? "lg:sticky lg:top-[72px] lg:z-20" : ""}`}>
      <div className={`rounded-hop border px-3 py-2 text-[13.5px] ${MAU[d.mau]}`}>
        <div className="flex items-center gap-x-3">
          <Link href={d.href} title={`${cau}${dongHo}`} className="min-w-0 flex-1 truncate font-medium underline-offset-2 hover:underline">{cau}{dongHo}</Link>
          <NutDaXem daXem={d.daXem} />
        </div>
        <div className="mt-1.5 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]" aria-label="Số liệu theo kỳ">
          {d.xacNhan && d.xacNhan.trangThai !== "da" && <NutXacNhanChiTieu gon cn={d.xacNhan.cnId} nam={d.xacNhan.nam} thang={d.xacNhan.thang} mucTieu={d.xacNhan.mucTieu} trangThai={d.xacNhan.trangThai} luc={d.xacNhan.luc} />}
          {d.checklist && <Chip href={d.checklist.href} nhan="Checklist" mau={d.checklist.mau}>{d.checklist.pct != null ? pc(d.checklist.pct) : "—"} · {d.checklist.xong}/{d.checklist.batBuoc} bắt buộc{d.checklist.treDo > 0 ? ` · ${d.checklist.treDo} quá giờ lâu` : d.checklist.treVang > 0 ? ` · ${d.checklist.treVang} quá giờ` : ""}</Chip>}
          {toi ? (
            <>
              <Chip href={d.href} nhan="Tôi hôm nay" mau={toi.ngay.mau}>{giaTri(toi.ngay)}</Chip>
              <Chip href={d.href} nhan="Tôi tháng" mau={toi.thang.mau}>{giaTri(toi.thang)}</Chip>
              <Chip href={d.coXemBaoCao ? "/bao-cao/kpi/theo-doi" : d.href} nhan={d.capNhan} mau={cn.thang.mau}>{cn.ngay.pct != null ? `hôm nay ${pc(cn.ngay.pct)} · ` : ""}{cn.thang.pct != null ? `tháng ${pc(cn.thang.pct)}` : "chưa đặt chỉ tiêu tháng"}</Chip>
            </>
          ) : (
            <>
              <Chip href={d.href} nhan={d.coTien ? "Thực thu hôm nay" : "Hôm nay"} mau={cn.ngay.mau}>{giaTri(cn.ngay)}{cn.ngay.chiTieu != null && cn.ngay.pct != null && d.coTien && cn.ngay.conThieu != null && cn.ngay.conThieu > 0 ? ` · còn cần ${gonTien(cn.ngay.conThieu)}` : ""}</Chip>
              <Chip href={d.href} nhan={d.coTien ? "Thực thu tháng" : "Tháng"} mau={cn.thang.mau}>{giaTri(cn.thang)}{cn.thang.chenh != null && cn.thang.thuc != null ? ` · ${cauTienDo(cn.thang.thuc, cn.thang.chenh)}` : ""}</Chip>
            </>
          )}
          <Chip href={d.hrefNam} nhan={`Cả năm ${namInfo.nam}`} mau={namInfo.chuaCoChiTieuNam ? "vang" : cn.nam.mau}>{namChip}{namInfo.soThangChuaDat > 0 ? ` · ${namInfo.soThangChuaDat} tháng chưa có chỉ tiêu` : ""}</Chip>
          {d.phongToi && <Chip href={d.href} nhan={`Phòng ${d.phongToi.ten}`} mau={d.phongToi.mau}>{d.phongToi.pct != null ? pc(d.phongToi.pct) : "chưa đặt chỉ tiêu"}</Chip>}
          {d.chuaGiao != null && <Chip href={d.hrefGiao} nhan="Chưa giao chỉ tiêu" mau="vang">{d.chuaGiao} nút tháng này</Chip>}
          {d.con.map((c) => <Chip key={c.href} href={c.href} nhan={c.ten} mau={c.mau}>{pc(c.pct)}</Chip>)}
          {cn.ghiChu && <span className="flex shrink-0 items-center whitespace-nowrap px-1 text-[12px] opacity-80">{cn.ghiChu}</span>}
        </div>
      </div>
    </div>
  );
}

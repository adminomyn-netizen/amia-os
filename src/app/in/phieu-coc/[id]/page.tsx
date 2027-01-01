import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { sdtTheoQuyen } from "@/lib/che-sdt";
import { nhanKhoanThu } from "@/lib/ban-hang";
import { homNayHCM, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { docSoTien } from "@/lib/phieu-thu";
import { docQuyDinh } from "@/lib/quy-dinh";
import { TEN_TT_COC, trangThaiCoc } from "@/lib/quy-dinh-tinh";
import { docGoiBm08, duocXemPhieuCoc, phanTramCoc } from "@/lib/phieu-coc-bm08";
import { NutIn } from "@/components/hoa-don/NutIn";
import { NutHop } from "@/components/ui/BieuMau";
import { ghiGoiBm08 } from "../actions";

/**
 * In phiếu chốt đơn / đặt cọc theo mẫu BM08 (khung kinh doanh 0050: gói, giá, % cọc, hình thức thanh toán; TV + Kế toán ký).
 * Chỉ đọc phiếu cọc (0371) và thanh toán của hoá đơn thu cọc; không tạo / đổi tiền, thẻ hay phiếu. Khổ A5 dọc.
 */
export default async function InPhieuCoc({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = sb();
  const { data: p } = await db.from("phieu_coc").select("*").eq("id", id).maybeSingle();
  if (!p || !duocXemPhieuCoc(nd, p)) notFound();
  const [{ data: cn }, { data: k }, { data: tv }, { data: h }, { data: tt }, { data: lh }, { data: vt }, goi, qd] = await Promise.all([
    db.from("chi_nhanh").select("ten, dia_chi, dien_thoai").eq("id", p.chi_nhanh_id).maybeSingle(),
    db.from("khach_hang").select("ho_ten, ma, dien_thoai").eq("id", p.khach_id).maybeSingle(),
    p.tu_van_id ? db.from("nhan_vien").select("ho_ten").eq("id", p.tu_van_id).maybeSingle() : Promise.resolve({ data: null }),
    p.hoa_don_id ? db.from("hoa_don").select("ma").eq("id", p.hoa_don_id).maybeSingle() : Promise.resolve({ data: null }),
    p.hoa_don_id ? db.from("thanh_toan").select("id, loai, phuong_thuc, loai_vi, ngan_hang, so_tien, dao_cua_id").eq("hoa_don_id", p.hoa_don_id).eq("loai", "thu") : Promise.resolve({ data: [] as { id: string; loai: string; phuong_thuc: string; loai_vi: string | null; ngan_hang: string | null; so_tien: number; dao_cua_id: string | null }[] }),
    p.lich_hen_id ? db.from("lich_hen").select("bat_dau").eq("id", p.lich_hen_id).maybeSingle() : Promise.resolve({ data: null }),
    p.the_id ? db.from("v_the_khach").select("so_du_tien, tinh_trang").eq("id", p.the_id).maybeSingle() : Promise.resolve({ data: null }),
    docGoiBm08(db, p),
    docQuyDinh(),
  ]);
  // Hình thức thanh toán của lần thu cọc: các dòng thu của hoá đơn cọc, bỏ dòng đã bị đảo.
  const daDao = new Set((tt ?? []).map((x) => x.dao_cua_id).filter(Boolean));
  const hinhThuc = [...new Set((tt ?? []).filter((x) => !daDao.has(x.id) && !x.dao_cua_id).map((x) => `${nhanKhoanThu(x.phuong_thuc, x.loai_vi)}${x.ngan_hang ? ` · ${x.ngan_hang}` : ""}`))].join("; ");
  const soTien = Number(p.so_tien), pct = phanTramCoc(soTien, goi?.gia ?? null);
  const daDung = !!vt && (Number(vt.so_du_tien) <= 0 || !["hoat_dong", "sap_het"].includes(String(vt.tinh_trang)));
  const tt0 = trangThaiCoc({ ngayCoc: p.ngay_coc, hanTatToan: p.han_tat_toan, hom: homNayHCM(), daDung, baoLuuDen: p.bao_luu_den, huy: !!p.huy_luc });
  const trong = "……………………………………";
  const dong: [string, string][] = [
    ["Khách hàng", k ? `${k.ho_ten} · ${k.ma}` : "—"], ...(k?.dien_thoai ? [["Điện thoại", sdtTheoQuyen(nd, k.dien_thoai)] as [string, string]] : []),
    ["Gói / dịch vụ chốt", goi?.ten ?? trong], ["Giá gói", goi ? tienVN(goi.gia) : trong],
    ["Số tiền cọc", tienVN(soTien)], ["Bằng chữ", docSoTien(soTien)],
    ["Tỷ lệ cọc", pct != null ? `${pct}%${pct < qd.cocPct ? ` (dưới mức tối thiểu ${qd.cocPct}%)` : ""}` : `${trong} (tối thiểu ${qd.cocPct}%)`],
    ["Hình thức thanh toán", hinhThuc || trong], ["Hoá đơn thu cọc", h?.ma ?? "—"],
    ["Ngày cọc", ngayVN(p.ngay_coc)], ["Hạn tất toán", `${ngayVN(p.han_tat_toan)} (${qd.cocTatToanNgay} ngày kể từ ngày cọc)`],
    ["Lịch hẹn", lh?.bat_dau ? ngayGioVN(lh.bat_dau) : "Chưa gắn lịch"], ["Trạng thái", TEN_TT_COC[tt0]],
    ...(p.ghi_chu ? [["Ghi chú", p.ghi_chu] as [string, string]] : []),
  ];
  return (
    <main data-theme="light" className="mx-auto bg-white text-muc">
      <style>{"@media print{@page{size:A5 portrait;margin:10mm}}"}</style>
      <div className="khong-in mx-auto mb-4 flex max-w-[640px] flex-wrap items-center justify-between gap-3 px-6 pt-8">
        <p className="text-[12.5px] text-muc-3">{goi?.nguon === "don_tru_coc" ? `Gói / giá lấy từ đơn đã trừ cọc ${goi.maDon}.` : goi ? "Gói / giá theo lần ghi gần nhất." : "Chưa có gói / giá: ghi để in % cọc, hoặc để trống viết tay."}</p>
        <div className="flex items-center gap-3">
          {goi?.nguon !== "don_tru_coc" && <NutHop kieu="phu" nhan={goi ? "Sửa gói / giá" : "Ghi gói / giá"} tieuDe="Gói khách chốt (BM08)" moTa="Chỉ để in phiếu và tính % cọc; không đổi tiền cọc, thẻ hay hoá đơn. Ghi lại thì bản mới thay bản cũ."
            truong={[{ ten: "ten_goi", nhan: "Gói / dịch vụ", loai: "chu", batBuoc: true, rong: true }, { ten: "gia_goi", nhan: "Giá gói", loai: "tien", batBuoc: true }, { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true }]}
            giaTri={{ ten_goi: goi?.ten ?? "", gia_goi: goi?.gia ?? 0 }} an={{ phieu_coc_id: p.id }} action={ghiGoiBm08} />}
          <NutIn kho="A5" />
        </div>
      </div>
      <section className="to-in mx-auto px-6 pb-10 text-[14px]" style={{ width: "100%", maxWidth: 640 }}>
        <header className="text-center">
          <p className="font-semibold">{cn?.ten ?? "AMIA"}</p>
          {cn?.dia_chi && <p className="text-[12.5px] text-muc-2">{cn.dia_chi}</p>}
          {cn?.dien_thoai && <p className="text-[12.5px] text-muc-2">ĐT: {cn.dien_thoai}</p>}
          <h1 className="mt-4 text-[19px] font-bold tracking-wide">PHIẾU CHỐT ĐƠN / ĐẶT CỌC</h1>
          <p className="text-[12.5px] text-muc-2">Mẫu BM08 · Ngày {ngayVN(p.ngay_coc)}</p>
          {p.huy_luc && <p className="mt-1 text-[13px] font-medium text-loi">Phiếu cọc này đã huỷ{p.ly_do_huy ? `: ${p.ly_do_huy}` : ""}.</p>}
        </header>
        <dl className="mt-5 space-y-1.5">
          {dong.map(([n, v]) => <div key={n} className="flex gap-2"><dt className="w-[150px] shrink-0 text-muc-3">{n}:</dt><dd className="min-w-0 break-words font-medium">{v}</dd></div>)}
        </dl>
        <p className="mt-4 text-[12px] leading-relaxed text-muc-2">Khách đặt cọc tối thiểu {qd.cocPct}% giá gói và có lịch hẹn cụ thể. Tiền cọc được trừ vào đơn khi khách làm dịch vụ; tất toán trong {qd.cocTatToanNgay} ngày kể từ ngày cọc, bảo lưu tối đa {qd.cocBaoLuuNgay} ngày theo quy định của phòng khám.</p>
        <div className="mt-8 grid grid-cols-3 gap-4 text-center text-[13px]">
          <div><p className="font-semibold">Khách hàng</p><p className="text-muc-3">(Ký, ghi rõ họ tên)</p></div>
          <div><p className="font-semibold">Tư vấn viên</p><p className="text-muc-3">(Ký, ghi rõ họ tên)</p><p className="mt-14 font-medium">{tv?.ho_ten ?? ""}</p></div>
          <div><p className="font-semibold">Kế toán / Thu ngân</p><p className="text-muc-3">(Ký, ghi rõ họ tên)</p></div>
        </div>
        <p className="mt-8 text-center text-[11.5px] text-muc-3">In lúc {ngayGioVN(new Date().toISOString())}</p>
      </section>
    </main>
  );
}

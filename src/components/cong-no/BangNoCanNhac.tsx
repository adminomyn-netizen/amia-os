import { Bang } from "@/components/ui/Table";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { KET_QUA_GOI, NGUON_PHU_TRACH } from "@/lib/khach-no-den-han-tinh";
import type { DongNoDu } from "@/lib/khach-no-den-han";
import { ghiKetQuaGoi, giaoNguoiPhuTrachNo } from "@/app/(app)/khach-no-cua-toi/actions";

export type DongHien = DongNoDu & { sdt: string };

const TRUONG_GOI: Truong[] = [
  { ten: "ket_qua", nhan: "Kết quả gọi", loai: "chon", batBuoc: true, luaChon: Object.entries(KET_QUA_GOI).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
  { ten: "hen_tra_moi", nhan: "Ngày khách hẹn trả mới", loai: "ngay", ghiChu: "Tới ngày này khoản nợ mới hiện lại trong danh sách cần gọi." },
  { ten: "ghi_chu", nhan: "Khách nói gì", loai: "nhieu_dong", rong: true },
];

/** Bảng khoản nợ cần nhắc (màn "của tôi" và màn tổng của kế toán). Số điện thoại đã che theo quyền ở máy chủ trước khi vào đây. */
export function BangNoCanNhac({ ds, tenNv, choGhi, luaChonNv, hienNguoi = false, trong }: {
  ds: DongHien[]; tenNv: Map<string, string>; choGhi: (d: DongHien) => boolean;
  /** Có danh sách = được giao / đổi người phụ trách (quyền Thu nợ). */
  luaChonNv?: { gia_tri: string; nhan: string }[]; hienNguoi?: boolean; trong: string;
}) {
  return (
    <Bang<DongHien> noi duLieu={ds} khoa={(d) => d.hoa_don_id} trong={trong}
      cot={[
        { nhan: "Khách", chinh: true, hienThi: (d) => <div><div className="font-medium text-muc-1">{d.khach?.ho_ten ?? "—"}</div><div className="text-[12.5px] text-muc-3">{d.khach?.ma}{d.sdt ? <> · {/^0\d+$/.test(d.sdt) ? <a href={`tel:${d.sdt}`} className="text-nhan-dam hover:underline">{d.sdt}</a> : d.sdt}</> : null}</div></div> },
        { nhan: "Gói / hoá đơn", hienThi: (d) => <div className="max-w-[260px]"><div className="text-[13px]">{d.goi || "—"}</div><div className="text-[12.5px] text-muc-3">{d.ma}</div></div> },
        { nhan: "Còn nợ", phai: true, hienThi: (d) => <span className="font-semibold tabular-nums">{tienVN(d.con_no)}</span> },
        { nhan: "Ngày mua", hienThi: (d) => ngayVN(d.ngay_hd) },
        { nhan: "Quá hạn", phai: true, hienThi: (d) => (d.den_han ? <span className={`tabular-nums ${d.qua_ngay > 30 ? "text-canh-bao font-medium" : ""}`}>{d.qua_ngay} ngày</span> : <span className="text-muc-3">chưa tới hẹn</span>) },
        { nhan: "Hẹn trả", hienThi: (d) => (d.hen_tra ? <span className={d.den_han ? "" : "text-nhan-dam"}>{ngayVN(d.hen_tra)}</span> : <span className="text-muc-3">—</span>) },
        ...(hienNguoi ? [{ nhan: "Phụ trách", hienThi: (d: DongHien) => <div className="text-[13px]">{d.phu_trach_id ? tenNv.get(d.phu_trach_id) ?? "—" : <span className="text-canh-bao">Chưa có</span>}{d.nguon ? <div className="text-[12px] text-muc-3">{NGUON_PHU_TRACH[d.nguon]}</div> : null}</div> }] : []),
        { nhan: "Lần gọi gần nhất", hienThi: (d) => (d.lanCuoi
          ? <div className="max-w-[240px] text-[13px]"><NhanTrangThai kieu={d.lanCuoi.ket_qua === "hen_tra" || d.lanCuoi.ket_qua === "da_tra" ? "tot" : d.lanCuoi.ket_qua === "tu_choi" ? "loi" : "cho"}>{KET_QUA_GOI[d.lanCuoi.ket_qua] ?? d.lanCuoi.ket_qua}</NhanTrangThai>
              <div className="mt-1 text-[12px] text-muc-3">{ngayGioVN(d.lanCuoi.luc)}{tenNv.get(d.lanCuoi.nhan_vien_id) ? ` · ${tenNv.get(d.lanCuoi.nhan_vien_id)}` : ""}</div>
              {d.lanCuoi.ghi_chu ? <div className="text-[12.5px] text-muc-2">{d.lanCuoi.ghi_chu}</div> : null}</div>
          : <span className="text-muc-3">Chưa gọi</span>) },
        { nhan: "", hienThi: (d) => <div className="flex flex-wrap gap-2">
          {choGhi(d) && <NutHop kieu="phu" nhan="Ghi kết quả gọi" tieuDe={`Gọi ${d.khach?.ho_ten ?? "khách"} · ${d.ma}`} moTa={`Còn nợ ${tienVN(d.con_no)}. Mỗi lần gọi ghi một dòng; ngày hẹn mới thay ngày hẹn cũ.`} truong={TRUONG_GOI} action={ghiKetQuaGoi} an={{ hoa_don_id: d.hoa_don_id }} giaTri={{ ket_qua: "", hen_tra_moi: "", ghi_chu: "" }} />}
          {luaChonNv && <NutHop kieu="chu" nhan="Giao người" tieuDe={`Người phụ trách nợ ${d.ma}`} moTa="Để trống = theo tư vấn trên hoá đơn, rồi tới người phụ trách khách." truong={[{ ten: "nguoi_phu_trach_id", nhan: "Người phụ trách", loai: "chon", luaChon: luaChonNv }]} action={giaoNguoiPhuTrachNo} an={{ hoa_don_id: d.hoa_don_id }} giaTri={{ nguoi_phu_trach_id: d.nguon === "giao" ? d.phu_trach_id ?? "" : "" }} />}
        </div> },
      ]} />
  );
}

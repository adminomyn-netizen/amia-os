import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { docQuyDinh } from "@/lib/quy-dinh";
import { NGAY_BAT_DAU_COC } from "@/lib/phieu-coc";
import { TEN_TT_COC, trangThaiCoc, type TrangThaiCoc } from "@/lib/quy-dinh-tinh";

const KIEU: Record<TrangThaiCoc, "tot" | "cho" | "loi" | "tram"> = { dang_giu: "cho", da_tat_toan: "tot", cho_xu_ly: "loi", bao_luu: "tram", het_hieu_luc: "tram" };

/** Phiếu cọc theo dõi hạn tất toán (đặc tả CRM 02/12/2026, PL11). Tư vấn viên thấy phiếu của mình; quản lý / Chủ thấy cả chi nhánh. */
export default async function TrangPhieuCoc() {
  const nd = await yeuCauQuyen("khach.xem");
  const quanLy = ["quan_ly", "chu", "ky_thuat"].includes(nd.vaiTro);
  const db = sb(), hom = homNayHCM(), qd = await docQuyDinh();
  let q = db.from("phieu_coc").select("id, khach_id, the_id, so_tien, ngay_coc, han_tat_toan, bao_luu_den, huy_luc, lich_hen_id, tu_van_id").order("han_tat_toan").limit(500);
  if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
  if (!quanLy) q = q.eq("tu_van_id", nd.nhanVienId);
  const { data } = await q;
  const ds = data ?? [];
  const idsK = [...new Set(ds.map((x) => x.khach_id))], idsThe = ds.map((x) => x.the_id).filter((x): x is string => !!x), idsL = ds.map((x) => x.lich_hen_id).filter((x): x is string => !!x), idsNv = [...new Set(ds.map((x) => x.tu_van_id).filter((x): x is string => !!x))];
  const [{ data: kh }, { data: vt }, { data: lh }, { data: nv }] = await Promise.all([
    idsK.length ? db.from("khach_hang").select("id, ma, ho_ten").in("id", idsK) : Promise.resolve({ data: [] as { id: string; ma: string; ho_ten: string }[] }),
    idsThe.length ? db.from("v_the_khach").select("id, so_du_tien, tinh_trang").in("id", idsThe) : Promise.resolve({ data: [] as { id: string; so_du_tien: number; tinh_trang: string }[] }),
    idsL.length ? db.from("lich_hen").select("id, bat_dau").in("id", idsL) : Promise.resolve({ data: [] as { id: string; bat_dau: string }[] }),
    idsNv.length ? db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
  ]);
  const tenK = new Map((kh ?? []).map((k) => [k.id, k])), the = new Map((vt ?? []).map((x) => [x.id as string, x])), lich = new Map((lh ?? []).map((x) => [x.id as string, x.bat_dau as string])), tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const dong = ds.map((x) => {
    const t = x.the_id ? the.get(x.the_id) : undefined;
    const daDung = !!t && (Number(t.so_du_tien) <= 0 || !["hoat_dong", "sap_het"].includes(String(t.tinh_trang)));
    return { ...x, soDu: Number(t?.so_du_tien ?? 0), tt: trangThaiCoc({ ngayCoc: x.ngay_coc, hanTatToan: x.han_tat_toan, hom, daDung, baoLuuDen: x.bao_luu_den, huy: !!x.huy_luc }) };
  });
  const mo = dong.filter((d) => d.tt === "dang_giu" || d.tt === "cho_xu_ly" || d.tt === "bao_luu");
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/khach-hang", nhan: "Khách hàng" }} tieuDe="Phiếu cọc" phu={<>Cọc tối thiểu {qd.cocPct}%, chỉ nhận khi khách có lịch cụ thể. Tất toán trong {qd.cocTatToanNgay} ngày kể từ ngày cọc (nhắc ngày {qd.cocNhacNgay.join(", ")}); quá hạn thì “chờ xử lý” và báo trưởng phòng. Bảo lưu cọc tối đa {qd.cocBaoLuuNgay} ngày. Chỉ áp cho cọc bán từ {ngayVN(NGAY_BAT_DAU_COC)}.</>} />
      <p className="mb-3 text-[13.5px] text-muc-2">{mo.length} phiếu đang mở · {mo.filter((d) => d.tt === "cho_xu_ly").length} quá hạn (chờ xử lý) · {mo.filter((d) => !d.lich_hen_id).length} chưa gắn lịch hẹn.</p>
      <Bang noi duLieu={dong} khoa={(r) => r.id} trong="Chưa có phiếu cọc nào (phiếu tự sinh khi bán gói “Tiền đặt cọc”)."
        cot={[
          { nhan: "Khách", chinh: true, hienThi: (r) => <Link href={`/khach-hang/${r.khach_id}`} className="text-nhan-dam hover:underline">{tenK.get(r.khach_id)?.ho_ten ?? "Khách"}</Link> },
          { nhan: "Tiền cọc", phai: true, hienThi: (r) => <div>{tienVN(Number(r.so_tien))}<div className="text-[12.5px] text-muc-3">còn trong thẻ {tienVN(r.soDu)}</div></div> },
          { nhan: "Ngày cọc → hạn tất toán", hienThi: (r) => <div>{ngayVN(r.ngay_coc)} → {ngayVN(r.han_tat_toan)}</div> },
          { nhan: "Lịch hẹn", hienThi: (r) => (r.lich_hen_id && lich.get(r.lich_hen_id) ? ngayVN(lich.get(r.lich_hen_id)!.slice(0, 10)) : <NhanTrangThai kieu="cho">Chưa có lịch</NhanTrangThai>) },
          { nhan: "Tư vấn viên", hienThi: (r) => (r.tu_van_id ? tenNv.get(r.tu_van_id) ?? "" : "") },
          { nhan: "Trạng thái", hienThi: (r) => <NhanTrangThai kieu={KIEU[r.tt]}>{TEN_TT_COC[r.tt]}</NhanTrangThai> },
          { nhan: "Phiếu", hienThi: (r) => <a href={`/in/phieu-coc/${r.id}`} target="_blank" rel="noopener" className="text-nhan-dam hover:underline">In BM08</a> },
        ]} />
    </div>
  );
}

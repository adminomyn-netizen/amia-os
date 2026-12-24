import Link from "next/link";
import { notFound } from "next/navigation";
import { Moon } from "lucide-react";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayGioVN, ngayVN, soVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { nhanTrangThaiGoi, sdtHienThi, sdtTel } from "@/lib/cham-soc-hang-doi";
import { TRUONG_GOI } from "@/lib/truong-goi";
import { ptDot, tongDot } from "@/lib/danh-thuc";
import { ghiKetQuaGoi } from "../../../cham-soc/goi-actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 2.6 CRM Đợt 2: một đợt đánh thức khách ngủ đông — từng khách, người gọi, kết quả gọi mới nhất, đặt lịch lại, quay lại trong 30 ngày.
 *  Ghi kết quả dùng đúng hành động của màn Chăm sóc (sổ cham_soc_cuoc_goi loại 'danh_thuc'). SĐT che theo quyền khach.sdt. */
export default async function TrangDotDanhThuc({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const db = sb();
  const { data: dot } = await db.from("danh_thuc_dot").select("id, ma, ten, ngay_bat_dau, tu_ngay, den_ngay, dong_luc, chi_nhanh_id, nhom_id").eq("id", id).maybeSingle();
  if (!dot || (nd.chiNhanhId && dot.chi_nhanh_id !== nd.chiNhanhId)) notFound();
  const { data } = await db.rpc("ds_danh_thuc", { p_dot: id });
  const ds = data ?? [];
  const t = tongDot(ds);
  const idsNv = [...new Set(ds.flatMap((x) => [x.nguoi_goi_id, x.goi_nguoi_id]).filter((x): x is string => !!x))];
  const { data: nv } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] as { id: string; ho_ten: string }[] };
  const ten = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const sua = coQuyen(nd, "khach.sua") && !dot.dong_luc, xemSdt = coQuyen(nd, "khach.sdt"), datLich = coQuyen(nd, "lich.sua");
  const o = [
    { nhan: "Khách trong đợt", so: soVN(t.khach), phu: `${dot.tu_ngay}${dot.den_ngay ? `–${dot.den_ngay}` : "+"} ngày ngủ đông` },
    { nhan: "Đã gọi", so: soVN(t.daGoi), phu: ptDot(t.daGoi, t.khach) },
    { nhan: "Liên lạc được", so: soVN(t.lienLac), phu: ptDot(t.lienLac, t.khach) },
    { nhan: "Đặt lịch lại", so: soVN(t.datLich), phu: ptDot(t.datLich, t.khach) },
    { nhan: "Quay lại trong 30 ngày", so: soVN(t.quayLai), phu: ptDot(t.quayLai, t.khach) },
  ];
  return (
    <div className="space-y-4">
      <TieuDeNoi gon icon={Moon} tieuDe={dot.ten} quayLai={{ href: "/khach-hang/ngu-dong", nhan: "Khách ngủ đông" }}
        phu={<>{dot.ma} · bắt đầu {ngayVN(dot.ngay_bat_dau)}{dot.dong_luc ? ` · đã đóng ${ngayGioVN(dot.dong_luc)}` : " · đang mở"}. Quay lại = khách đến thật (lịch hoàn thành, hoá đơn, buổi đã làm) đến hết ngày {ngayVN(new Date(Date.parse(`${dot.ngay_bat_dau}T00:00:00Z`) + 30 * 864e5).toISOString().slice(0, 10))}.</>} />
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {o.map((m) => (
          <div key={m.nhan} className="the-noi min-w-0 px-4 pb-3 pt-4">
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className="mt-1.5 text-[22px] font-medium leading-none tabular-nums text-muc">{m.so}</dd>
            <dd className="mt-1.5 text-[12px] text-muc-3">{m.phu}</dd>
          </div>
        ))}
      </dl>
      {!dot.dong_luc && <p className="text-[13px] text-muc-3">Người gọi xem khách được giao ở <Link href="/khach-hang/viec-goi?tab=danh_thuc" className="font-medium text-nhan-dam hover:underline">Việc gọi hôm nay › Đánh thức khách</Link>.</p>}
      <Bang noi duLieu={ds} khoa={(r) => r.khach_id} trong="Đợt chưa có khách."
        cot={[
          { nhan: "Khách hàng", chinh: true, hienThi: (r) => <div><Link href={`/khach-hang/${r.khach_id}`} className="font-medium text-muc hover:underline">{r.ho_ten}</Link>
            <div className="text-[12px] tabular-nums text-muc-3">{[sdtHienThi(r.dien_thoai, xemSdt), r.ma].filter(Boolean).join(" · ")}</div></div> },
          { nhan: "Ngủ đông", hienThi: (r) => <div className="text-[13px]">{r.so_ngay_ngu ?? "?"} ngày<div className="text-muc-3">lần cuối {r.cuoi ? ngayVN(r.cuoi) : "?"}</div></div> },
          { nhan: "Người gọi", hienThi: (r) => <span className="text-[13px]">{ten.get(r.nguoi_goi_id ?? "") ?? ""}</span> },
          { nhan: "Lần gọi mới nhất", hienThi: (r) => {
              const tt = nhanTrangThaiGoi(r.goi_tt);
              return r.goi_tt ? <div className="text-[13px]">{tt && <NhanTrangThai kieu={tt.kieu}>{tt.nhan}</NhanTrangThai>}<div className="mt-0.5 tabular-nums text-muc-3">{ngayGioVN(r.goi_luc)}{r.goi_nguoi_id ? ` · ${ten.get(r.goi_nguoi_id) ?? ""}` : ""}{r.so_lan_goi > 1 ? ` · ${r.so_lan_goi} lần` : ""}{r.ngay_goi_lai ? ` · hẹn ${ngayVN(r.ngay_goi_lai)}` : ""}</div></div>
                : <span className="text-[13px] text-muc-3">Chưa gọi</span>;
            } },
          { nhan: "Kết quả", hienThi: (r) => (r.quay_lai_ngay ? <NhanTrangThai kieu="tot">Đã quay lại {ngayVN(r.quay_lai_ngay)}</NhanTrangThai>
              : r.dat_lich_ngay ? <NhanTrangThai kieu="cho">Đã đặt lịch {ngayVN(r.dat_lich_ngay)}</NhanTrangThai> : <span className="text-[13px] text-muc-3">Chưa quay lại</span>) },
          { nhan: "", hienThi: (r) => (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {xemSdt && r.dien_thoai && <a href={`tel:${sdtTel(r.dien_thoai)}`} className="rounded-nho border border-vien-dam px-2.5 py-1 text-[13px] font-medium text-nhan-dam hover:border-nhan">Gọi</a>}
              {sua && <NutHop kieu="chu" nhan="Ghi kết quả" tieuDe={`Kết quả gọi: ${r.ho_ten}`} moTa={`Đánh thức khách ngủ đông · ${dot.ten}`} truong={TRUONG_GOI} nhanLuu="Lưu kết quả"
                an={{ khach_id: r.khach_id, loai: "danh_thuc", ngay_goc: dot.ngay_bat_dau, chi_nhanh_id: r.chi_nhanh_id ?? "" }} giaTri={{ trang_thai: "da_lien_lac" }} action={ghiKetQuaGoi} />}
              {datLich && !r.dat_lich_ngay && <Link href={`/lich-hen?khach=${r.khach_id}`} className="text-[13px] font-medium text-nhan-dam hover:underline">Đặt lịch</Link>}
            </span>) },
        ]} />
    </div>
  );
}

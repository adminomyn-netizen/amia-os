import Link from "next/link";
import { notFound } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { sdtTheoQuyen } from "@/lib/che-sdt";
import { MOC_DEN_HAN_NGAY } from "@/lib/khach-no-den-han-tinh";
import { docLichTraGop, xemCaChiNhanh } from "@/lib/tra-gop";
import { KHOANG_CACH, KIEU_TT_KY, SO_KY_TOI_DA, TEN_TT_KY, type DongKy } from "@/lib/tra-gop-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { huyTraGop, lapTraGop, xemTruocTraGop } from "../actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TRUONG_LAP: Truong[] = [
  { ten: "so_ky", nhan: "Số kỳ", loai: "so", batBuoc: true, ghiChu: `Từ 1 đến ${SO_KY_TOI_DA} kỳ.` },
  { ten: "ngay_dau", nhan: "Ngày đến hạn kỳ 1", loai: "ngay", batBuoc: true },
  { ten: "cach", nhan: "Khoảng cách giữa các kỳ", loai: "chon", batBuoc: true, luaChon: Object.entries(KHOANG_CACH).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
  { ten: "ky_dau", nhan: "Số tiền kỳ 1 (không bắt buộc)", loai: "tien", ghiChu: "Để trống = chia đều. Các kỳ làm tròn nghìn đồng, kỳ cuối nhận phần lẻ." },
  { ten: "ghi_chu", nhan: "Ghi chú", loai: "nhieu_dong", rong: true },
];

/**
 * Trả góp của MỘT hoá đơn: nợ hiện tại (đúng cong_no_dong), lịch đang hiệu lực và tiến độ từng kỳ, các lịch đã huỷ.
 * Thu ngân / Kế toán / Chủ lập, lập lại, huỷ lịch. Tư vấn chỉ xem khoản mình phụ trách. Khách trả tiền thì thu nợ ở hoá đơn như thường:
 * màn này không ghi thanh toán.
 */
export default async function TrangTraGopHoaDon({ params }: { params: Promise<{ id: string }> }) {
  const nd = await yeuCauQuyen("tragop.xem");
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const db = sb(), caCn = xemCaChiNhanh(nd);
  const { data: h } = await db.from("hoa_don").select("id, ma, ngay_hd, chi_nhanh_id, khach_id, trang_thai, huy_luc, tong_phai_thu").eq("id", id).maybeSingle();
  if (!h || !h.khach_id || (nd.chiNhanhId && h.chi_nhanh_id !== nd.chiNhanhId)) notFound();
  if (!caCn) {
    // Tư vấn: chỉ khoản mình đang phụ trách (cùng thứ tự no_den_han của màn "Khách nợ cần nhắc của tôi").
    const { data } = await db.rpc("no_den_han", { p_cn: h.chi_nhanh_id, p_moc: MOC_DEN_HAN_NGAY });
    if (!nd.nhanVienId || (data ?? []).find((x) => x.hoa_don_id === h.id)?.phu_trach_id !== nd.nhanVienId) notFound();
  }
  const [{ data: k }, { data: n }, lich, { data: dong }, { data: cu }] = await Promise.all([
    db.from("khach_hang").select("id, ma, ho_ten, dien_thoai").eq("id", h.khach_id).maybeSingle(),
    db.rpc("tra_gop_no_hd", { p_hoa_don: h.id }),
    docLichTraGop(db, { cn: null, khach: h.khach_id }).then((ds) => ds.find((l) => l.hoa_don_id === h.id) ?? null),
    db.from("hoa_don_dong").select("ten, thanh_tien").eq("hoa_don_id", h.id).order("thanh_tien", { ascending: false }).limit(5),
    db.from("tra_gop_lich").select("id, so_ky, no_lap, tao_luc, tao_boi, huy_luc, huy_boi, ly_do_huy").eq("hoa_don_id", h.id).not("huy_luc", "is", null).order("tao_luc", { ascending: false }).limit(20),
  ]);
  const idsNv = [...new Set([...(cu ?? []).flatMap((x) => [x.tao_boi, x.huy_boi])].filter((x): x is string => !!x))];
  const { data: nv } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] as { id: string; ho_ten: string }[] };
  const tenNv = new Map((nv ?? []).map((x) => [x.id, x.ho_ten as string]));
  const conNo = Math.round(Number(n?.[0]?.con_no ?? 0)), hom = homNayHCM();
  const chot = h.trang_thai === "hoan_thanh" && !h.huy_luc;
  const lapDuoc = caCn && chot && conNo > 0;
  const goi = [...new Set((dong ?? []).map((d) => d.ten).filter(Boolean))].join(", ");
  const muc = [
    { nhan: "Còn nợ hiện tại", so: tienVN(conNo), ghiChu: "cùng số Công nợ tổng hợp" },
    { nhan: lich && lich.xoa_them > 0 ? "Đã trả / xoá nợ theo lịch" : "Đã trả theo lịch", so: lich ? tienVN(lich.da_tra) : "—", ghiChu: lich ? `/ ${tienVN(lich.no_lap)} lúc lập · ${lich.ky_xong}/${lich.so_ky} kỳ xong` : "chưa có lịch" },
    { nhan: "Quá hạn", so: lich ? tienVN(lich.tien_qua_han) : "—", ghiChu: lich ? `${lich.so_ky_qua_han} kỳ chưa trả đủ` : "" },
    { nhan: "Kỳ tới", so: lich?.ky_toi ? tienVN(lich.ky_toi.con_lai) : lich ? "Đã trả đủ" : "—", ghiChu: lich?.ky_toi ? `kỳ ${lich.ky_toi.ky} · ${ngayVN(lich.ky_toi.den_han)}` : "" },
  ];

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh/tra-gop", nhan: "Trả góp theo kỳ" }} tieuDe={`Trả góp ${h.ma}`}
        phu={<>{k?.ho_ten ?? "Khách"} · {k?.ma}{k?.dien_thoai ? ` · ${sdtTheoQuyen(nd, k.dien_thoai)}` : ""} · mua {ngayVN(h.ngay_hd)}{goi ? ` · ${goi}` : ""}. Khách trả tiền thì thu nợ ở <Link href={`/hoa-don/${h.id}`} className="text-nhan-dam hover:underline">hoá đơn</Link> như thường; lịch tự cập nhật, không tính lãi, không phạt.</>}>
        {lapDuoc && (
          <NutHop nhan={lich ? "Lập lại lịch" : "Lập lịch trả góp"} tieuDe={`Lịch trả góp ${h.ma}`} nhanLuu="Lập lịch"
            moTa={`Còn nợ ${tienVN(conNo)}. Tổng các kỳ luôn bằng đúng số còn nợ.${lich ? " Lịch đang có sẽ tự huỷ và thay bằng lịch mới." : ""}`}
            truong={TRUONG_LAP} giaTri={{ so_ky: 3, ngay_dau: hom, cach: "thang" }} an={{ hoa_don_id: h.id }} action={lapTraGop}
            thongTin={{ theoDoi: ["so_ky", "ngay_dau", "cach", "ky_dau"], lay: xemTruocTraGop }} />
        )}
      </TieuDeNoi>
      {!chot && <p className="mb-4 rounded-nho bg-giay-tram px-3 py-2.5 text-[13px] text-canh-bao">Hoá đơn chưa chốt hoặc đã huỷ: không lập trả góp được.</p>}
      {lich?.lech && <p className="mb-4 rounded-nho bg-giay-tram px-3 py-2.5 text-[13px] text-canh-bao">Nợ hiện tại ({tienVN(conNo)}) không khớp lịch (lúc lập {tienVN(lich.no_lap)}, thu thêm {tienVN(lich.thu_them)}, xoá nợ {tienVN(lich.xoa_them)}): hoá đơn đã được sửa / mở lại / hoàn tiền. Cần lập lại lịch.</p>}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        {muc.map((m, i) => (
          <div key={m.nhan} className="the-noi the-noi-nang vao px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6" style={{ animationDelay: `${i * 70}ms` }}>
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className="mt-2 text-[22px] font-medium leading-none tabular-nums text-muc max-sm:text-[18px]">{m.so}</dd>
            <dd className="mt-2 text-[12px] text-muc-3">{m.ghiChu}</dd>
          </div>
        ))}
      </dl>
      {lich ? <>
        <div className="mb-3 mt-7 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold text-muc-1">Các kỳ ({lich.so_ky}) · lập {ngayGioVN(lich.tao_luc)}</h2>
          {caCn && <NutHop kieu="chu" nguy nhan="Huỷ lịch" tieuDe={`Huỷ lịch trả góp ${h.ma}`} moTa="Chỉ huỷ lịch theo dõi, không đổi số nợ hay tiền đã thu." nhanLuu="Huỷ lịch"
            truong={[{ ten: "ly_do", nhan: "Lý do huỷ", loai: "nhieu_dong", batBuoc: true, rong: true }]} an={{ lich_id: lich.lich_id }} action={huyTraGop} />}
        </div>
        <Bang<DongKy> noi duLieu={lich.ky} khoa={(x) => String(x.ky)}
          cot={[
            { nhan: "Kỳ", chinh: true, hienThi: (x) => <span className="tabular-nums">Kỳ {x.ky}</span> },
            { nhan: "Đến hạn", hienThi: (x) => ngayVN(x.den_han) },
            { nhan: "Phải trả", phai: true, hienThi: (x) => <span className="tabular-nums">{tienVN(x.so_tien)}</span> },
            { nhan: lich.xoa_them > 0 ? "Đã trả / xoá nợ" : "Đã trả", phai: true, hienThi: (x) => <span className="tabular-nums">{tienVN(x.da_tra)}</span> },
            { nhan: "Còn lại", phai: true, hienThi: (x) => <span className="font-semibold tabular-nums">{tienVN(x.con_lai)}</span> },
            { nhan: "Trạng thái", hienThi: (x) => <NhanTrangThai kieu={KIEU_TT_KY[x.trang_thai]}>{TEN_TT_KY[x.trang_thai]}</NhanTrangThai> },
          ]} />
        {lich.xoa_them > 0 && <p className="mt-2 text-[12.5px] text-muc-3">Từ lúc lập lịch đã xoá nợ {tienVN(lich.xoa_them)}; phần này được tính như đã trả, dồn vào kỳ sớm nhất.</p>}
      </> : <p className="mt-7 text-[14px] text-muc-3">{conNo > 0 ? "Hoá đơn này chưa có lịch trả góp." : "Hoá đơn này không còn nợ."}</p>}
      {(cu?.length ?? 0) > 0 && <>
        <h2 className="mb-3 mt-7 text-[15px] font-semibold text-muc-1">Lịch đã huỷ</h2>
        <ul className="space-y-1.5 text-[13px] text-muc-2">
          {(cu ?? []).map((x) => <li key={x.id}>{x.so_ky} kỳ · {tienVN(Number(x.no_lap))} · lập {ngayGioVN(x.tao_luc)}{tenNv.get(x.tao_boi) ? ` bởi ${tenNv.get(x.tao_boi)}` : ""} · huỷ {ngayGioVN(x.huy_luc)}{x.huy_boi && tenNv.get(x.huy_boi) ? ` bởi ${tenNv.get(x.huy_boi)}` : ""}{x.ly_do_huy ? `: ${x.ly_do_huy}` : ""}</li>)}
        </ul>
      </>}
    </div>
  );
}

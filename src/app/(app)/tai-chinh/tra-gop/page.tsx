import Link from "next/link";
import { redirect } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { boDau, congNgay, homNayHCM, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { sdtTheoQuyen } from "@/lib/che-sdt";
import { docDanhSachTraGop, xemCaChiNhanh, type LichHien } from "@/lib/tra-gop";
import { KIEU_TT_KY, NHAC_TRUOC_NGAY, TEN_TT_KY, tienDenHan } from "@/lib/tra-gop-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NUT_PHU, O_NHAP } from "@/components/ui/dinh-dang";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Trả góp theo kỳ (0481): mỗi hoá đơn đang trả góp một dòng — kỳ tới (ngày, tiền), quá hạn, đã trả / còn lại. Đã trả tính từ công nợ thật
 * (cùng hàm Công nợ tổng hợp), không nhập tay. Thu ngân / Kế toán / Chủ thấy cả chi nhánh và lập lịch; Tư vấn chỉ thấy khoản mình phụ trách.
 * Không có giá vốn / lãi.
 */
export default async function TrangTraGop({ searchParams }: { searchParams: Promise<{ q?: string; hd?: string; loc?: string }> }) {
  const nd = await yeuCauQuyen("tragop.xem");
  const sp = await searchParams, db = sb(), hom = homNayHCM(), caCn = xemCaChiNhanh(nd);
  // Lập lịch cho một hoá đơn: nhập mã HD → mở màn hoá đơn đó.
  const maHd = (sp.hd ?? "").trim().toUpperCase();
  let khongThay = "";
  if (maHd && caCn) {
    let q = db.from("hoa_don").select("id").eq("ma", maHd);
    if (nd.chiNhanhId) q = q.eq("chi_nhanh_id", nd.chiNhanhId);
    const { data } = await q.maybeSingle();
    if (data) redirect(`/tai-chinh/tra-gop/${data.id}`);
    khongThay = `Không thấy hoá đơn ${maHd}${nd.chiNhanhId ? " ở chi nhánh của bạn" : ""}.`;
  }
  const tat = await docDanhSachTraGop(db, nd);
  const tu = boDau((sp.q ?? "").trim());
  const ds = tat.filter((l) => l.con_lai > 0 || l.lech)
    .filter((l) => !tu || boDau(`${l.khach?.ho_ten ?? ""} ${l.khach?.ma ?? ""} ${l.ma}`).includes(tu) || (coQuyen(nd, "khach.sdt") && !!l.khach?.dien_thoai && l.khach.dien_thoai.replace(/\D/g, "").includes(tu.replace(/\D/g, "") || "#")))
    .filter((l) => sp.loc !== "den_han" || tienDenHan(l, congNgay(hom, NHAC_TRUOC_NGAY)) > 0);
  const den3 = congNgay(hom, NHAC_TRUOC_NGAY);
  const muc = [
    { nhan: "Khách đang trả góp", so: soVN(new Set(tat.filter((l) => l.con_lai > 0).map((l) => l.khach_id)).size), ghiChu: `${soVN(tat.filter((l) => l.con_lai > 0).length)} hoá đơn` },
    { nhan: "Quá hạn", so: tienVN(tat.reduce((s, l) => s + l.tien_qua_han, 0)), ghiChu: `${soVN(tat.reduce((s, l) => s + l.so_ky_qua_han, 0))} kỳ chưa trả đủ` },
    { nhan: `Cần thu tới ${ngayVN(den3)}`, so: tienVN(tat.reduce((s, l) => s + tienDenHan(l, den3), 0)), ghiChu: `gồm quá hạn + ${NHAC_TRUOC_NGAY} ngày tới` },
    { nhan: "Còn lại theo lịch", so: tienVN(tat.reduce((s, l) => s + l.con_lai, 0)), ghiChu: "tổng các kỳ chưa trả" },
  ];
  type Dong = LichHien & { sdt: string };
  const dong: Dong[] = ds.map((l) => ({ ...l, sdt: sdtTheoQuyen(nd, l.khach?.dien_thoai) }));
  const link = (o: Record<string, string | undefined>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) u.set(k, v); const s = u.toString(); return `/tai-chinh/tra-gop${s ? `?${s}` : ""}`; };

  return (
    <div>
      <TieuDeNoi quayLai={caCn ? { href: "/tai-chinh", nhan: "Tài chính" } : { href: "/noi-lam-viec", nhan: "Nơi làm việc" }} tieuDe={caCn ? "Trả góp theo kỳ" : "Khách trả góp của tôi"}
        phu={`Mỗi hoá đơn đang trả góp một dòng. Đã trả tự tính từ tiền thu nợ thật của hoá đơn (cùng số Công nợ tổng hợp), dồn vào kỳ sớm nhất trước; không nhập tay. Không tính lãi, không phạt. 07:30 mỗi sáng chuông nhắc kỳ đến hạn trong ${NHAC_TRUOC_NGAY} ngày tới.${caCn ? "" : " Bạn chỉ thấy khoản nợ mình phụ trách."}`} />
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 sm:gap-4">
        {muc.map((m, i) => (
          <div key={m.nhan} className="the-noi the-noi-nang vao px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6" style={{ animationDelay: `${i * 70}ms` }}>
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className="mt-2 text-[22px] font-medium leading-none tabular-nums text-muc max-sm:text-[18px]">{m.so}</dd>
            <dd className="mt-2 text-[12px] text-muc-3">{m.ghiChu}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <form className="flex flex-wrap items-center gap-2" action="/tai-chinh/tra-gop">
          <input name="q" defaultValue={sp.q ?? ""} placeholder="Tìm tên, mã khách, SĐT, mã hoá đơn" className={`${O_NHAP} w-[280px] max-w-full`} autoFocus />
          {sp.loc && <input type="hidden" name="loc" value={sp.loc} />}
          <button className={NUT_PHU}>Tìm</button>
        </form>
        <Link href={link({ q: sp.q, loc: sp.loc === "den_han" ? undefined : "den_han" })} className="text-[13px] font-medium text-nhan-dam hover:underline">
          {sp.loc === "den_han" ? "Xem tất cả" : `Chỉ khoản cần thu tới ${ngayVN(den3)}`}
        </Link>
        {caCn && (
          <form className="ml-auto flex flex-wrap items-center gap-2" action="/tai-chinh/tra-gop">
            <input name="hd" placeholder="Mã hoá đơn còn nợ, vd HD000123" className={`${O_NHAP} w-[230px]`} />
            <button className={NUT_PHU}>Lập lịch trả góp</button>
          </form>
        )}
      </div>
      {khongThay && <p className="mt-2 text-[13px] text-loi">{khongThay}</p>}
      <div className="mt-4">
        <Bang<Dong> noi duLieu={dong} khoa={(l) => l.lich_id} hrefDong={(l) => `/tai-chinh/tra-gop/${l.hoa_don_id}`}
          trong={tu ? "Không thấy khách nào khớp." : caCn ? "Chưa có hoá đơn nào đang trả góp. Nhập mã hoá đơn còn nợ để lập lịch." : "Bạn chưa phụ trách khoản trả góp nào."}
          cot={[
            { nhan: "Khách", chinh: true, hienThi: (l) => <div><div className="font-medium text-muc-1">{l.khach?.ho_ten ?? "—"}</div><div className="text-[12.5px] text-muc-3">{l.khach?.ma}{l.sdt ? ` · ${l.sdt}` : ""}</div></div> },
            { nhan: "Hoá đơn", hienThi: (l) => <div><div>{l.ma}</div><div className="text-[12.5px] text-muc-3">mua {ngayVN(l.ngay_hd)}</div></div> },
            { nhan: "Kỳ tới", hienThi: (l) => (l.ky_toi
              ? <div><div className="tabular-nums">Kỳ {l.ky_toi.ky}/{l.so_ky} · {ngayVN(l.ky_toi.den_han)}</div><div className="mt-0.5 flex items-center gap-2"><span className="font-semibold tabular-nums">{tienVN(l.ky_toi.con_lai)}</span><NhanTrangThai kieu={KIEU_TT_KY[l.ky_toi.trang_thai]}>{TEN_TT_KY[l.ky_toi.trang_thai]}</NhanTrangThai></div></div>
              : <NhanTrangThai kieu="tot">Đã trả đủ</NhanTrangThai>) },
            { nhan: "Quá hạn", phai: true, hienThi: (l) => (l.tien_qua_han > 0 ? <span className="font-medium tabular-nums text-loi">{tienVN(l.tien_qua_han)}<span className="block text-[12px] font-normal">{l.so_ky_qua_han} kỳ</span></span> : <span className="text-muc-3">—</span>) },
            { nhan: "Đã trả / theo lịch", phai: true, hienThi: (l) => <span className="tabular-nums">{tienVN(l.da_tra)}<span className="block text-[12px] text-muc-3">/ {tienVN(l.no_lap)} · {l.ky_xong}/{l.so_ky} kỳ xong</span></span> },
            { nhan: "Còn lại", phai: true, hienThi: (l) => <span className="font-semibold tabular-nums">{tienVN(l.con_lai)}{l.lech && <span className="block text-[12px] font-normal text-canh-bao">Nợ hiện tại {tienVN(l.no_nay)}, lệch lịch: cần lập lại</span>}</span> },
          ]} />
      </div>
    </div>
  );
}

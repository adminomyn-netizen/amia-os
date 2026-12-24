import Link from "next/link";
import { Suspense } from "react";
import { PhoneCall } from "lucide-react";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { NUT_PHU } from "@/components/ui/dinh-dang";
import { Chon } from "@/components/ui/Chon";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { gioVN, homNayHCM, ngayGioVN, ngayVN, soVN } from "@/lib/dinh-dang";
import { chiNhanhXem, demChamSoc, docNguongCSKH } from "@/lib/cham-soc-khach";
import { DONG_MOI_TRANG, nhanHang, nhanTrangThaiGoi, sdtHienThi, sdtTel, tomTatDiem } from "@/lib/cham-soc-hang-doi";
import { sb } from "@/lib/db";
import { docQuyDinh } from "@/lib/quy-dinh";
import { truongGoiTheoLoai, TRUONG_LIEN_HE_LEAD } from "@/lib/truong-goi";
import { TAB_VIEC_GOI, laTabViecGoi, lienHeGanNhat, type TabViecGoi } from "@/lib/viec-goi";
import { docHenLead, docLienHe24h, docTabChamSoc, docTabCoc, docTabDanhThuc, docTabLead, docTabThe, type DongGoi } from "@/lib/viec-goi-may-chu";
import { ghiKetQuaGoi } from "../cham-soc/goi-actions";
import { ghiLienHe, nhanLead } from "@/app/(app)/marketing/actions";

/** /khach-hang/viec-goi — "Việc gọi hôm nay" (CRM Đợt 1, việc 1.2 + 1.3). Gom các danh sách gọi rời nhau về một chỗ, đứng CẠNH các màn cũ (Sếp chốt câu 7):
 *  không thêm bảng nguồn, Ghi kết quả dùng đúng hành động của màn Chăm sóc (cuộc gọi) và Hộp Lead (liên hệ lead). Mỗi dòng có cờ "đã có người liên hệ trong 24 giờ". */
export default async function ViecGoiHomNay({ searchParams }: { searchParams: Promise<{ tab?: string; cn?: string }> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const sp = await searchParams;
  const xemLead = coQuyen(nd, "lead.xu_ly") || coQuyen(nd, "mkt.xem"), xemThe = coQuyen(nd, "the.xem");
  const tabs = TAB_VIEC_GOI.filter((t) => (t.ma !== "lead" || xemLead) && (t.ma !== "the_sap_het" || xemThe));
  const tab: TabViecGoi = laTabViecGoi(sp.tab) && tabs.some((t) => t.ma === sp.tab) ? sp.tab : tabs[0].ma;
  const [ng, { cn, ds: dsCn, khoa }] = await Promise.all([docNguongCSKH(), chiNhanhXem(nd, sp.cn)]);
  const sauDt = ng.sauDieuTriNgay;
  const hom = homNayHCM(), bay = new Date().getTime();
  const pDem = demChamSoc(cn, sauDt).catch(() => null);
  const muc = TAB_VIEC_GOI.find((t) => t.ma === tab)!;

  // Chỉ đọc tab đang mở (số ở các nút lọc điền sau, không chặn danh sách).
  let ds: DongGoi[] = [], tongCs = 0;
  if (tab === "lead") ds = await docTabLead(cn, bay);
  else if (tab === "the_sap_het") ds = await docTabThe(cn, hom);
  else if (tab === "coc_den_han") ds = await docTabCoc(cn, hom, (await docQuyDinh()).cocNhacNgay, ["quan_ly", "chu", "ky_thuat"].includes(nd.vaiTro) ? null : nd.nhanVienId);
  else if (tab === "danh_thuc") ds = await docTabDanhThuc(cn, hom, ["quan_ly", "chu", "ky_thuat"].includes(nd.vaiTro) ? null : nd.nhanVienId);
  else {
    const r = await docTabChamSoc(muc.hang ?? [], cn, sauDt);
    ds = r.ds; tongCs = r.tong;
    if (tab === "hen_goi_lai" && xemLead) ds = [...ds, ...(await docHenLead(cn, hom))];
  }

  // 2.7: điểm hài lòng 30 ngày qua (ghi khi gọi Sau điều trị).
  let diem: ReturnType<typeof tomTatDiem> = null;
  if (tab === "sau_dieu_tri") {
    let qd = sb().from("cham_soc_cuoc_goi").select("diem").eq("loai", "sau_dieu_tri").not("diem", "is", null).gte("tao_luc", new Date(bay - 30 * 864e5).toISOString()).limit(5000);
    if (cn) qd = qd.eq("chi_nhanh_id", cn);
    diem = tomTatDiem(((await qd).data ?? []).map((x) => x.diem));
  }

  // 1.3: ai đã liên hệ khách / lead này trong 24 giờ (gọi chăm sóc + liên hệ lead).
  const lh = await docLienHe24h(ds.map((d) => d.khachId ?? d.lead?.khachId).filter((x): x is string => !!x), ds.map((d) => d.lead?.id).filter((x): x is string => !!x), bay);
  const ganDay = (d: DongGoi) => {
    const kh = d.khachId ?? d.lead?.khachId ?? null;
    return lienHeGanNhat(lh.ds, { khachId: kh, leadIds: [...(d.lead ? [d.lead.id] : []), ...(kh ? lh.leadCuaKhach.get(kh) ?? [] : [])] }, bay);
  };

  const sua = coQuyen(nd, "khach.sua"), xemSdt = coQuyen(nd, "khach.sdt"), datLich = coQuyen(nd, "lich.sua");
  const xuLyLead = coQuyen(nd, "lead.xu_ly") && nd.vaiTro !== "chi_xem", duyet = coQuyen(nd, "mkt.duyet");
  const tenCn = new Map(dsCn.map((c) => [c.id, c.ten]));
  const lk = (t: string) => { const q = new URLSearchParams({ tab: t }); if (cn && !khoa) q.set("cn", cn); return `/khach-hang/viec-goi?${q}`; };
  // Số khách che theo quyền khach.sdt (như màn Chăm sóc); số lead hiện cho người xử lý lead (như Hộp Lead).
  const duocGoi = (d: DongGoi) => !!d.sdt && (d.kieu === "lead" ? xuLyLead || xemSdt : xemSdt);

  return (
    <div className="space-y-4">
      <TieuDeNoi gon tieuDe="Việc gọi hôm nay" icon={PhoneCall} quayLai={{ href: "/khach-hang", nhan: "Danh sách khách" }} quayLaiDienThoai
        phu={<>Mọi danh sách cần gọi ở một chỗ: lead mới, nhắc lịch, không đến, sau điều trị, đến mà không mua, hẹn gọi lại, thẻ sắp hết, cọc đến hạn. Gọi xong bấm Ghi kết quả. Cờ vàng = đã có người liên hệ trong 24 giờ, xem trước khi gọi để khỏi làm phiền khách.</>} />

      <nav aria-label="Việc gọi" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {tabs.map((t) => (
          <Link key={t.ma} href={lk(t.ma)} scroll={false} aria-current={t.ma === tab ? "page" : undefined}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-nho border px-3 text-[13px] font-medium ${t.ma === tab ? "border-nhan bg-nhan-nhat text-nhan-dam" : "border-vien-dam text-muc-2 hover:border-nhan"}`}>
            {t.nhan}{t.hang && <Suspense fallback={<span aria-hidden className="h-3 w-5 animate-pulse rounded-[3px] bg-giay-tram" />}><SoTab pDem={pDem} hang={t.hang} /></Suspense>}
          </Link>
        ))}
      </nav>

      {!khoa && (
        <form method="get" className="the-noi the-noi-thap flex flex-wrap items-end gap-3 px-4 pb-3.5 pt-4 text-[13px]">
          <input type="hidden" name="tab" value={tab} />
          <label className="block"><span className="mb-1 block font-medium text-muc-2">Chi nhánh</span>
            <div className="w-52"><Chon ten="cn" ariaLabel="Chi nhánh" giaTriMacDinh={cn ?? ""} luaChon={[{ gia_tri: "", nhan: "Tất cả chi nhánh" }, ...dsCn.map((c) => ({ gia_tri: c.id, nhan: c.ten }))]} /></div></label>
          <button type="submit" className={NUT_PHU}>Lọc</button>
        </form>
      )}

      <p className="text-[13px] text-muc-3">{muc.mota}{tab === "sau_dieu_tri" && " Gọi được khách thì hỏi điểm 1–5 và ý kiến, ghi trong Ghi kết quả."}
        {tab === "danh_thuc" && <> <Link href="/khach-hang/ngu-dong" className="font-medium text-nhan-dam hover:underline">Tạo / xem đợt ở màn Khách ngủ đông</Link></>}</p>
      {tab === "sau_dieu_tri" && <p className="text-[13px] text-muc">Điểm hài lòng 30 ngày qua: {diem ? <><b className="tabular-nums">{diem.tb.toLocaleString("vi-VN")}/5</b> · {soVN(diem.n)} lượt chấm{diem.thap ? <> · <span className="text-loi">{soVN(diem.thap)} lượt 1–2 điểm</span></> : ""}</> : <span className="text-muc-3">chưa có lượt chấm nào</span>}</p>}
      <p className="text-[13px] text-muc"><b className="tabular-nums">{soVN(ds.length)}</b> dòng ở «{muc.nhan}»{cn ? ` · ${tenCn.get(cn) ?? ""}` : ""}
        {tongCs > ds.filter((d) => d.kieu === "cs").length && <> · hiện {DONG_MOI_TRANG} dòng đầu mỗi hàng, <Link href={`/khach-hang/cham-soc?loai=${muc.hang?.[0] ?? ""}`} className="font-medium text-nhan-dam hover:underline">xem đủ ở Chăm sóc khách</Link></>}</p>

      <Bang noi duLieu={ds} khoa={(r) => r.khoa} trong="Không có ai cần gọi ở mục này."
        cot={[
          { chinh: true, nhan: "Khách hàng", hienThi: (r) => <div>
              {r.kieu === "lead" ? <Link href={`/marketing/lead/${r.lead!.id}`} className="font-medium text-muc hover:underline">{r.hoTen}</Link>
                : <Link href={`/khach-hang/${r.khachId}?tab=nhac-nho`} className="font-medium text-muc hover:underline">{r.hoTen}</Link>}
              <div className="text-[12px] tabular-nums text-muc-3">{[sdtHienThi(r.sdt, duocGoi(r)), r.ma].filter(Boolean).join(" · ")}</div></div> },
          { nhan: "Lý do gọi", hienThi: (r) => <div className="text-[13px]">
              {r.henNgay && <div className="mb-0.5"><NhanTrangThai kieu="cho">Hẹn {ngayVN(r.henNgay)}</NhanTrangThai></div>}
              <div className={`font-medium ${r.lead?.quaSla ? "text-loi" : "text-muc-2"}`}>{r.kieu === "cs" && tab === "hen_goi_lai" && r.loai ? nhanHang(r.loai) : r.lyDo}</div>
              <div className="tabular-nums text-muc-3">{r.kieu === "lead" && r.gio ? ngayGioVN(r.gio) : r.gio ? `${gioVN(r.gio)} ${ngayVN(r.moc ?? "")}` : r.moc ? ngayVN(r.moc) : ""}</div>
              {r.phu && <div className="line-clamp-2 text-muc-3">{r.phu}</div>}
              {r.kieu === "lead" && <div className="text-muc-3">{r.lead!.ownerId ? "" : "Chưa có người phụ trách"}</div>}
            </div> },
          { nhan: "Chi nhánh", hienThi: (r) => <span className="text-[13px]">{tenCn.get(r.chiNhanhId ?? "") ?? ""}</span> },
          { nhan: "Liên hệ 24 giờ", hienThi: (r) => {
              const x = ganDay(r);
              return x ? <div className="text-[13px]"><NhanTrangThai kieu="cho">Đã có người liên hệ</NhanTrangThai><div className="mt-0.5 tabular-nums text-muc-3">{lh.ten.get(x.nguoiId ?? "") ?? "Không rõ người"} · {ngayGioVN(x.luc)}</div></div>
                : <span className="text-[13px] text-muc-3">Chưa ai liên hệ</span>;
            } },
          { nhan: "Lần gọi trước", hienThi: (r) => (r.goiTruoc?.tt ? (
              <div className="text-[13px]">
                {nhanTrangThaiGoi(r.goiTruoc.tt) && <NhanTrangThai kieu={nhanTrangThaiGoi(r.goiTruoc.tt)!.kieu}>{nhanTrangThaiGoi(r.goiTruoc.tt)!.nhan}</NhanTrangThai>}
                <div className="mt-0.5 tabular-nums text-muc-3">{ngayGioVN(r.goiTruoc.luc)}{r.goiTruoc.nguoi ? ` · ${r.goiTruoc.nguoi}` : ""}{r.goiTruoc.soLan > 1 ? ` · ${r.goiTruoc.soLan} lần` : ""}</div>
              </div>) : <span className="text-[13px] text-muc-3">{r.kieu === "lead" ? "" : "Chưa gọi"}</span>) },
          { nhan: "", hienThi: (r) => (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {duocGoi(r) && <a href={`tel:${sdtTel(r.sdt)}`} className="rounded-nho border border-vien-dam px-2.5 py-1 text-[13px] font-medium text-nhan-dam hover:border-nhan">Gọi</a>}
              {r.kieu === "cs" && sua && r.khachId && r.loai && r.ngayGoc && <NutHop kieu="chu" nhan="Ghi kết quả" tieuDe={`Kết quả gọi: ${r.hoTen}`} moTa={`${nhanHang(r.loai)} · ${ngayVN(r.ngayGoc)}`} truong={truongGoiTheoLoai(r.loai)} nhanLuu="Lưu kết quả"
                an={{ khach_id: r.khachId, loai: r.loai, ngay_goc: r.ngayGoc, chi_nhanh_id: r.chiNhanhId ?? "" }} giaTri={{ trang_thai: "da_lien_lac" }} action={ghiKetQuaGoi} />}
              {r.kieu === "lead" && xuLyLead && !r.lead!.ownerId && <NutHop kieu="chu" nhan="Nhận lead" tieuDe={`Nhận lead ${r.hoTen}`} moTa="Nhận làm người phụ trách lead này, sau đó Ghi kết quả liên hệ." nhanLuu="Nhận lead" an={{ id: r.lead!.id }} action={nhanLead} />}
              {r.kieu === "lead" && xuLyLead && (duyet || r.lead!.ownerId === nd.nhanVienId || r.lead!.hoTroIds.includes(nd.nhanVienId)) && (
                <NutHop kieu="chu" nhan="Ghi kết quả" tieuDe={`Liên hệ ${r.hoTen}`} truong={TRUONG_LIEN_HE_LEAD} nhanLuu="Lưu kết quả" action={ghiLienHe} an={{ id: r.lead!.id }} giaTri={{ kenh: "goi", ket_qua: "da_lien_he" }} />)}
              {r.kieu === "cs" && datLich && r.khachId && <Link href={`/lich-hen?khach=${r.khachId}`} className="text-[13px] font-medium text-nhan-dam hover:underline">Đặt lịch</Link>}
            </span>) },
        ]} />
    </div>
  );
}

/** Số khách của các hàng đợi Chăm sóc gộp trong một tab (chờ dem_cham_soc; lỗi thì để trống). */
async function SoTab({ pDem, hang }: { pDem: Promise<Record<string, number> | null>; hang: string[] }) {
  const dem = await pDem;
  return dem ? <span className="tabular-nums text-muc-3">{soVN(hang.reduce((s, h) => s + (dem[h] ?? 0), 0))}</span> : null;
}

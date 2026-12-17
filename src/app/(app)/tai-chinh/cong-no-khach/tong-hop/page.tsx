import Link from "next/link";
import { coQuyen } from "@/lib/quyen";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { chuNguonCoc, docNgay, docNguonCoc, docTongHopCongNo, dongNet, duNoNet, ketLuanNet, laUuid, tomTatNet, type DongTongHop, type NguonCoc } from "@/lib/cong-no-the";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop, type Truong } from "@/components/ui/BieuMau";
import { NHAN_DANH_GIA } from "@/lib/cong-no-danh-gia";
import { TEN_NHOM_NO, VIEC_NHOM_NO, type NhomNo } from "@/lib/quy-dinh-tinh";
import { docNoTheoHoaDon, NHOM_TUOI_NO, TT_XU_LY, type NoHoaDon } from "@/lib/cong-no-hoa-don";
import { capNhatGhiChuKt, capNhatXuLyNo } from "../actions";

const TOI_DA = 500;

/** Báo cáo 2 của Kế toán (chị Dung 15/12/2026): tổng hợp công nợ liệu trình và tiền đặt cọc của mọi khách. */
export default async function TrangTongHopCongNo({ searchParams }: { searchParams: Promise<{ q?: string; tu?: string; den?: string; cn?: string; xem?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  const sp = await searchParams;
  const db = sb();
  const tu = docNgay(sp.tu), den = docNgay(sp.den), q = (sp.q ?? "").trim().slice(0, 80);
  const cn = nd.chiNhanhId ?? (laUuid(sp.cn) ? sp.cn : null);
  // xem: "cong-no" = Công nợ tổng hợp tất cả khách; "coc" = Đặt cọc tổng hợp tất cả khách (chị Dung 17/12: 4 báo cáo riêng); trống = gộp như cũ.
  // "net" = Tổng hợp đặt cọc – công nợ – dư nợ net từng khách (chị Dung 17/12 16:25, theo form file Excel chị gửi).
  const xem = sp.xem === "coc" || sp.xem === "cong-no" || sp.xem === "net" ? sp.xem : undefined;
  const [kq, { data: dsCn }, no, { data: nv }, nguonCoc] = await Promise.all([
    docTongHopCongNo(db, { cn, tu, den }),
    nd.chiNhanhId ? Promise.resolve({ data: [] as { id: string; ten: string }[] }) : db.from("chi_nhanh").select("id, ten").order("thu_tu").order("ma"),
    // Chị Dung 17/12 14:46: đưa tuổi nợ, đánh giá, ghi chú kế toán, xử lý (trước ở "Công nợ khách hàng") vào đây theo từng khách.
    xem === "coc" ? Promise.resolve(null) : docNoTheoHoaDon(db, cn),
    db.from("nhan_vien").select("id, ho_ten, hoat_dong").order("ho_ten"),
    // Chị Dung 17/12 15:55: cọc ngày nào, hình thức gì, hay thẻ 0đ.
    xem === "coc" || xem === "net" ? docNguonCoc(db, cn) : Promise.resolve(new Map<string, NguonCoc[]>()),
  ]);
  const sua = coQuyen(nd, "no.thu");
  const noCuaKhach = new Map<string, NoHoaDon[]>();
  for (const h of no?.dong ?? []) if (h.khach_id) noCuaKhach.set(h.khach_id, [...(noCuaKhach.get(h.khach_id) ?? []), h]);
  const dsNo = no?.dong ?? [], tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten]));
  const tinhNo = (l: NoHoaDon[]) => l.filter((d) => d.xl?.trang_thai !== "tranh_chap").reduce((s, d) => s + d.con_no, 0);
  const nhomKhach = new Map<string, NhomNo>();
  for (const d of dsNo) if (d.khach_id) nhomKhach.set(d.khach_id, Math.max(nhomKhach.get(d.khach_id) ?? 1, d.nhom4) as NhomNo);
  const demKhach = (n: NhomNo) => [...nhomKhach.values()].filter((x) => x === n).length;
  const tranhChap = dsNo.filter((d) => d.xl?.trang_thai === "tranh_chap");
  const lcNv = (giu?: string | null) => [{ gia_tri: "", nhan: "—" }, ...(nv ?? []).filter((n) => n.hoat_dong || n.id === giu).map((n) => ({ gia_tri: n.id, nhan: n.hoat_dong ? n.ho_ten : `${n.ho_ten} (đã nghỉ)` }))];
  const truongGc: Truong[] = [{ ten: "thuc_te", nhan: "Thực tế nợ (gọi khách, khách nói gì)", loai: "nhieu_dong", rong: true }, { ten: "phuong_an", nhan: "Phương án xử lý", loai: "nhieu_dong", rong: true }];
  const truongXl = (giu?: string | null): Truong[] => [
    { ten: "trang_thai", nhan: "Trạng thái", loai: "chon", batBuoc: true, luaChon: Object.entries(TT_XU_LY).map(([gia_tri, v]) => ({ gia_tri, nhan: v.ten })) },
    { ten: "nguoi_phu_trach_id", nhan: "Người phụ trách", loai: "chon", luaChon: lcNv(giu) },
    { ten: "hen_tra", nhan: "Hẹn trả (bắt buộc khi đã cam kết)", loai: "ngay" }, { ten: "ghi_chu", nhan: "Ghi chú (bắt buộc khi tranh chấp)", loai: "nhieu_dong", rong: true },
  ];
  /** Mỗi hoá đơn còn nợ của khách một khối nhỏ, đầu khối là mã hoá đơn + số còn nợ. */
  const theoHd = (r: DongTongHop, f: (h: NoHoaDon) => React.ReactNode) => {
    const l = noCuaKhach.get(r.khach_id) ?? [];
    return l.length ? <div className="min-w-[220px] max-w-[340px] space-y-2 text-[12.5px]">{l.map((h) => <div key={h.id}>{l.length > 1 && <div className="text-[12px] text-muc-3"><Link href={`/hoa-don/${h.id}`} className="hover:underline">{h.ma}</Link> · nợ {tienVN(h.con_no)}</div>}{f(h)}</div>)}</div> : null;
  };
  const t = kq.tong, tim = q.toLocaleLowerCase("vi");
  const net = xem === "net" ? tomTatNet(kq.dong) : null;
  const nguon = xem === "net" ? dongNet(kq.dong) : xem === "coc" ? kq.dong.filter((r) => r.coc_dau || r.coc_dat || r.coc_tru || r.coc_dc || r.coc_con).sort((a, b) => b.coc_con - a.coc_con) : kq.dong;
  const loc = tim ? nguon.filter((r) => r.ho_ten.toLocaleLowerCase("vi").includes(tim) || (r.ma ?? "").toLocaleLowerCase("vi").includes(tim)) : nguon;
  const oKhach = (r: DongTongHop) => <div><Link href={lienKet(r.khach_id)} className="text-nhan-dam hover:underline">{r.ho_ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma}{r.canh > 0 && <span className="text-canh-bao"> · {r.canh} thẻ cần thu thêm</span>}</div></div>;
  const oNguonCoc = (r: DongTongHop) => { const l = nguonCoc.get(r.khach_id) ?? []; return l.length ? <div className="min-w-[260px] max-w-[420px] space-y-1 text-[12.5px] text-muc-2">{l.map((n) => <div key={n.ma_the} className={!n.hd_ma || !Object.keys(n.tt ?? {}).length || Number(n.gia_coc) === 0 ? "text-canh-bao" : undefined}>{n.hd_id ? <Link href={`/hoa-don/${n.hd_id}`} className="hover:underline">{chuNguonCoc(n)}</Link> : chuNguonCoc(n)}</div>)}</div> : <span className="text-muc-3">—</span>; };
  const lienKet = (khach: string) => {
    const u = new URLSearchParams({ khach });
    if (xem) u.set("xem", "ca"); // chị Dung 17/12: bấm khách thì xem chung công nợ + đặt cọc trên 1 màn hình
    if (tu) u.set("tu", tu);
    if (den) u.set("den", den);
    if (cn) u.set("cn", cn);
    return `/tai-chinh/cong-no-khach/chi-tiet?${u}`;
  };

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe={xem === "net" ? "Tổng hợp đặt cọc – công nợ – dư nợ net từng khách hàng" : xem === "coc" ? "Đặt cọc tổng hợp tất cả khách" : xem === "cong-no" ? "Công nợ tổng hợp tất cả khách" : "Tổng hợp công nợ & tiền cọc"}
        phu={xem === "net" ? `Khách còn cọc hoặc còn nợ, số dư tính đến ${ngayVN(kq.den)}. Dư nợ net = Tổng nợ − Cọc còn lại: dương là khách còn nợ ròng, âm là công ty đang giữ tiền cọc của khách.` : `Mỗi khách một dòng, số dư tính đến ${ngayVN(kq.den)}${tu ? `, phát sinh từ ${ngayVN(tu)}` : ""}. Bấm tên khách để xem chi tiết${xem === "coc" ? " tiền cọc" : " từng gói"}.`}>
        <NutXuatExcel loai="cong-no-tong-hop" ten={xem === "net" ? "tổng hợp cọc – nợ – dư nợ net" : xem === "coc" ? "tổng hợp đặt cọc" : "tổng hợp công nợ"} tham={{ tu, den, cn: cn ?? undefined, xem }} />
        {!xem || xem === "cong-no" ? <NutXuatExcel loai="cong-no-canh-bao" ten="danh sách thẻ cần thu thêm" nhan="Xuất thẻ cần thu thêm" tham={{ cn: cn ?? undefined }} /> : null}
      </TieuDeNoi>

      <form action="/tai-chinh/cong-no-khach/tong-hop" className="mb-5 flex flex-wrap items-end gap-2.5">
        {xem && <input type="hidden" name="xem" value={xem} />}
        <input name="q" defaultValue={q} placeholder="Tìm tên hoặc mã khách" className="h-11 w-full max-w-xs rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] outline-none focus:border-nhan" />
        <label className="text-[12.5px] text-muc-3">Từ ngày<input type="date" name="tu" defaultValue={tu} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
        <label className="text-[12.5px] text-muc-3">Đến ngày<input type="date" name="den" defaultValue={den} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
        {!nd.chiNhanhId && (
          <select name="cn" defaultValue={cn ?? ""} aria-label="Chi nhánh" className="h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px]">
            <option value="">Tất cả chi nhánh</option>
            {(dsCn ?? []).map((c) => <option key={c.id} value={c.id}>{c.ten}</option>)}
          </select>
        )}
        <button className="h-11 rounded-nho border border-vien-dam px-4 text-[14px] text-muc-2 hover:bg-giay-tram">Xem</button>
      </form>

      {net ? <>
        <HangChiSo muc={[
          { nhan: "1. Tổng cọc còn lại", so: tienVN(net.coc), ghiChu: `${soVN(net.coKhachCoc)} khách đang gửi cọc` },
          { nhan: "2. Tổng nợ phải thu", so: tienVN(net.no), ghiChu: `${soVN(net.coKhachNo)} khách · gói + ngoài thẻ` },
          { nhan: "3. Dư nợ net (2 − 1)", so: tienVN(net.net), ghiChu: `${soVN(net.soKhach)} khách` },
        ]} />
        <p className="mb-2 mt-5 text-[13.5px] font-semibold text-muc-1">Phân loại theo từng khách</p>
        <Bang<{ ten: string; so_khach: number; coc: number; no: number; net: number }> noi duLieu={[...net.nhom, { ten: "Cộng", so_khach: net.soKhach, coc: net.coc, no: net.no, net: net.net }]} khoa={(r) => r.ten} cot={[
          { nhan: "Phân loại", chinh: true, hienThi: (r) => (r.ten === "Cộng" ? <b>Cộng</b> : r.ten) },
          { nhan: "Số khách", phai: true, hienThi: (r) => soVN(r.so_khach) },
          { nhan: "Cọc còn lại", phai: true, hienThi: (r) => tienVN(r.coc) },
          { nhan: "Tổng nợ", phai: true, hienThi: (r) => tienVN(r.no) },
          { nhan: "Dư nợ net", phai: true, hienThi: (r) => <span className={r.net > 0 ? "text-canh-bao" : r.net < 0 ? "text-nhan-dam" : undefined}>{tienVN(r.net)}</span> },
        ]} />
      </> : <HangChiSo muc={xem === "coc" ? [
        { nhan: "Khách có cọc", so: soVN(nguon.length), ghiChu: "có phát sinh hoặc còn số dư cọc" },
        { nhan: "Cọc đầu kỳ", so: tienVN(t.coc_dau), ghiChu: "gồm số dư chuyển từ SalonHero" },
        { nhan: "Đặt / trừ cọc", so: `${tienVN(t.coc_dat)} / ${tienVN(t.coc_tru)}`, ghiChu: t.coc_dc ? `điều chỉnh ${tienVN(t.coc_dc)}` : "trong kỳ" },
        { nhan: "Tiền cọc còn lại", so: tienVN(t.coc_con), ghiChu: "tính đến cuối kỳ" },
      ] : [
        { nhan: "Còn phải thu", so: tienVN(t.con_no), ghiChu: t.no_khac ? `trong đó ngoài thẻ ${tienVN(t.no_khac)}` : `${soVN(kq.so_khach)} khách` },
        { nhan: "Giá trị đã làm", so: tienVN(t.i), ghiChu: "buổi đã làm × giá trị 1 buổi" },
        { nhan: "Giá trị buổi còn", so: tienVN(t.k), ghiChu: "buổi còn × giá trị 1 buổi" },
        ...(xem === "cong-no" ? [] : [{ nhan: "Tiền cọc còn lại", so: tienVN(t.coc_con), ghiChu: `đặt ${tienVN(t.coc_dat)} · trừ ${tienVN(t.coc_tru)}` }]),
      ]} />}
      {no && !net && <>
        <p className="mb-2 mt-5 text-[13.5px] font-semibold text-muc-1">Nhóm nợ theo quy định (1–4) · hiện tại</p>
        <HangChiSo muc={([1, 2, 3, 4] as NhomNo[]).map((n) => ({ nhan: TEN_NHOM_NO[n], so: tienVN(tinhNo(dsNo.filter((d) => d.nhom4 === n))), ghiChu: `${demKhach(n)} khách · ${VIEC_NHOM_NO[n]}` }))} />
        <p className="mb-2 mt-5 text-[13.5px] font-semibold text-muc-1">Tuổi nợ (tính từ ngày kế tiếp ngày đến hạn, hạn {no.qd.hanNoNgay} ngày kể từ ngày hoá đơn)</p>
        <HangChiSo muc={NHOM_TUOI_NO.map((n) => ({ nhan: n.ten, so: tienVN(tinhNo(dsNo.filter((d) => d.nhom.ma === n.ma))), ghiChu: n.chu }))} />
        {tranhChap.length > 0 && <p className="mt-3 text-[13.5px] text-canh-bao">{tranhChap.length} hoá đơn đang tranh chấp, tổng {tienVN(tranhChap.reduce((s, d) => s + d.con_no, 0))} (không tính vào các nhóm trên).</p>}
        <p className="mb-2 mt-5 text-[13.5px] font-semibold text-muc-1">Đánh giá: dịch vụ đã dùng so với tiền đã trả</p>
        <HangChiSo muc={(["no_that", "dang_toi", "co_the_clear"] as const).map((k) => { const l = dsNo.filter((d) => d.dg?.kieu === k); return { nhan: NHAN_DANH_GIA[k].ten, so: tienVN(l.reduce((s, d) => s + d.con_no, 0)), ghiChu: `${l.length} hoá đơn` }; })} />
      </>}
      <div className="mt-6" />
      <Bang<DongTongHop> noi duLieu={loc.slice(0, TOI_DA)} khoa={(r) => r.khach_id} trong="Không có khách nào khớp bộ lọc."
        cot={net ? [
          { nhan: "Khách", chinh: true, hienThi: oKhach },
          { nhan: "Cọc đầu kỳ", phai: true, hienThi: (r) => tienVN(r.coc_dau) },
          { nhan: "Đặt cọc trong kỳ", phai: true, hienThi: (r) => tienVN(r.coc_dat) },
          { nhan: "Trừ cọc trong kỳ", phai: true, hienThi: (r) => tienVN(r.coc_tru) },
          { nhan: "Điều chỉnh cọc", phai: true, hienThi: (r) => (r.coc_dc ? tienVN(r.coc_dc) : "—") },
          { nhan: "Cọc còn lại", phai: true, hienThi: (r) => <b>{tienVN(r.coc_con)}</b> },
          { nhan: "Còn phải thu (gói)", phai: true, hienThi: (r) => tienVN(r.e) },
          { nhan: "Nợ ngoài thẻ", phai: true, hienThi: (r) => tienVN(r.no_khac) },
          { nhan: "Tổng nợ", phai: true, hienThi: (r) => <b>{tienVN(r.con_no)}</b> },
          { nhan: "Dư nợ net (Nợ − Cọc)", phai: true, hienThi: (r) => { const v = duNoNet(r); return <b className={v > 0 ? "text-canh-bao" : v < 0 ? "text-nhan-dam" : undefined}>{tienVN(v)}</b>; } },
          { nhan: "Kết luận", hienThi: (r) => <span className="whitespace-nowrap">{ketLuanNet(r)}</span> },
          { nhan: "Đến hạn / tuổi nợ", hienThi: (r) => theoHd(r, (h) => <div>{ngayVN(h.denHan)}<div className={h.tuoi > 30 ? "text-canh-bao" : "text-muc-3"}>{h.tuoi === 0 ? "Chưa đến hạn" : `Quá ${h.tuoi} ngày · ${h.nhom.ten}`} · nhóm {h.nhom4}</div></div>) },
          { nhan: "Đánh giá (dùng so với đã trả)", hienThi: (r) => theoHd(r, (h) => (h.dg ? <div><NhanTrangThai kieu={NHAN_DANH_GIA[h.dg.kieu].kieu}>{NHAN_DANH_GIA[h.dg.kieu].ten}</NhanTrangThai><div className="mt-1 text-muc-2">{h.dg.nhan}</div></div> : null)) },
          { nhan: "Ghi chú kế toán", hienThi: (r) => theoHd(r, (h) => <div>{h.gc?.thuc_te && <div className="whitespace-pre-line text-muc-2"><b>Thực tế:</b> {h.gc.thuc_te}</div>}{h.gc?.phuong_an && <div className="whitespace-pre-line text-muc-2"><b>Phương án:</b> {h.gc.phuong_an}</div>}</div>) },
          { nhan: "Xử lý", hienThi: (r) => theoHd(r, (h) => (h.xl ? <span>{TT_XU_LY[h.xl.trang_thai]?.ten ?? h.xl.trang_thai}{h.xl.hen_tra && ` · hẹn ${ngayVN(h.xl.hen_tra)}`}</span> : <span className="text-muc-3">{h.nhom.chu}</span>)) },
          { nhan: "Chi tiết cọc (ngày · hình thức · hoá đơn gốc)", hienThi: oNguonCoc },
        ] : xem === "coc" ? [
          { nhan: "Khách", chinh: true, hienThi: oKhach },
          { nhan: "Cọc đầu kỳ", phai: true, hienThi: (r) => tienVN(r.coc_dau) },
          { nhan: "Đặt cọc", phai: true, hienThi: (r) => tienVN(r.coc_dat) },
          { nhan: "Trừ cọc", phai: true, hienThi: (r) => tienVN(r.coc_tru) },
          { nhan: "Điều chỉnh", phai: true, hienThi: (r) => (r.coc_dc ? tienVN(r.coc_dc) : "—") },
          { nhan: "Cọc còn lại", phai: true, hienThi: (r) => <span className={r.coc_con > 0 ? "font-semibold text-muc-1" : "text-muc-3"}>{tienVN(r.coc_con)}</span> },
          { nhan: "Ngày cọc · hình thức · hoá đơn gốc", hienThi: oNguonCoc },
        ] : [
          { nhan: "Khách", chinh: true, hienThi: oKhach },
          { nhan: "Phải thu (giá trị gói)", phai: true, hienThi: (r) => tienVN(r.c) },
          { nhan: "Đã thu", phai: true, hienThi: (r) => tienVN(r.d) },
          { nhan: "Còn phải thu", phai: true, hienThi: (r) => <div><span className={r.con_no > 0 ? "font-semibold text-canh-bao" : "text-muc-3"}>{tienVN(r.con_no)}</span>{r.no_khac !== 0 && <div className="text-[12.5px] text-muc-3">ngoài thẻ {tienVN(r.no_khac)}</div>}</div> },
          { nhan: "Giá trị đã làm", phai: true, hienThi: (r) => tienVN(r.i) },
          { nhan: "Giá trị buổi còn", phai: true, hienThi: (r) => tienVN(r.k) },
          { nhan: "Đến hạn / tuổi nợ", hienThi: (r) => theoHd(r, (h) => <div>{ngayVN(h.denHan)}<div className={h.tuoi > 30 ? "text-canh-bao" : "text-muc-3"}>{h.tuoi === 0 ? "Chưa đến hạn" : `Quá ${h.tuoi} ngày · ${h.nhom.ten}`} · nhóm {h.nhom4}</div></div>) },
          { nhan: "Đánh giá (dùng so với đã trả)", hienThi: (r) => theoHd(r, (h) => (h.dg ? <div><NhanTrangThai kieu={NHAN_DANH_GIA[h.dg.kieu].kieu}>{NHAN_DANH_GIA[h.dg.kieu].ten}</NhanTrangThai><div className="mt-1 text-muc-2">{h.dg.nhan}</div>{h.dg.chiTiet && <div className="text-muc-3">{h.dg.chiTiet}</div>}</div> : null)) },
          { nhan: "Ghi chú kế toán", hienThi: (r) => theoHd(r, (h) => <div>{h.gc?.thuc_te && <div className="whitespace-pre-line text-muc-2"><b>Thực tế:</b> {h.gc.thuc_te}</div>}{h.gc?.phuong_an && <div className="whitespace-pre-line text-muc-2"><b>Phương án:</b> {h.gc.phuong_an}</div>}{sua && <NutHop kieu="chu" nhan={h.gc ? "Sửa ghi chú" : "Thêm ghi chú"} tieuDe={`Ghi chú kế toán ${h.ma}`} truong={truongGc} action={capNhatGhiChuKt} an={{ hoa_don_id: h.id }} giaTri={{ thuc_te: h.gc?.thuc_te ?? "", phuong_an: h.gc?.phuong_an ?? "" }} />}</div>) },
          { nhan: "Xử lý", hienThi: (r) => theoHd(r, (h) => <div>{h.xl ? <><NhanTrangThai kieu={TT_XU_LY[h.xl.trang_thai]?.kieu ?? "tram"}>{TT_XU_LY[h.xl.trang_thai]?.ten ?? h.xl.trang_thai}</NhanTrangThai><div className="mt-1 text-muc-3">{h.xl.nguoi_phu_trach_id && `${tenNv.get(h.xl.nguoi_phu_trach_id)} · `}{h.xl.hen_tra && `hẹn ${ngayVN(h.xl.hen_tra)}`}</div>{h.xl.ghi_chu && <div className="text-muc-3">{h.xl.ghi_chu}</div>}</> : <span className="text-muc-3">{h.nhom.chu}</span>}{sua && <NutHop kieu="chu" nhan="Cập nhật xử lý" tieuDe={`Xử lý nợ ${h.ma}`} truong={truongXl(h.xl?.nguoi_phu_trach_id)} action={capNhatXuLyNo} an={{ hoa_don_id: h.id }} giaTri={{ trang_thai: h.xl?.trang_thai ?? "dang_nhac", nguoi_phu_trach_id: h.xl?.nguoi_phu_trach_id ?? "", hen_tra: h.xl?.hen_tra ?? "", ghi_chu: h.xl?.ghi_chu ?? "" }} />}</div>) },
          ...(xem === "cong-no" ? [] : [{ nhan: "Cọc: đặt / trừ", phai: true, hienThi: (r: DongTongHop) => (r.coc_dat || r.coc_tru ? `${tienVN(r.coc_dat)} / ${tienVN(r.coc_tru)}` : "—") },
          { nhan: "Cọc còn", phai: true, hienThi: (r: DongTongHop) => (r.coc_con ? tienVN(r.coc_con) : "—") }]),
        ]} />
      {loc.length > TOI_DA && <p className="mt-3 text-[13px] text-muc-3">Đang hiện {soVN(TOI_DA)}/{soVN(loc.length)} khách (xếp theo còn phải thu, rồi cọc còn). Số tổng phía trên tính đủ; tìm theo tên hoặc xuất Excel để xem hết.</p>}
      {net && <div className="mt-4 space-y-1 text-[13px] leading-relaxed text-muc-3">
        <p><b>Cách đọc.</b> Dư nợ net của từng khách = Tổng nợ − Cọc còn lại. Số dương (đỏ): khách còn nợ ròng. Số âm (xanh): công ty đang giữ tiền cọc lớn hơn nợ.</p>
        <p>Khách vừa có cọc vừa có nợ: xem cọc có được dùng để cấn trừ nợ hay vẫn là tiền cọc cho dịch vụ chưa làm (Ban giám đốc / Kế toán trưởng xác nhận trước khi cấn trừ trên sổ).</p>
        <p>Chỉ gồm khách còn cọc hoặc còn nợ. Cọc còn lại = Cọc đầu kỳ + Đặt cọc − Trừ cọc + Điều chỉnh. Tổng nợ = Còn phải thu (gói) + Nợ ngoài thẻ.</p>
      </div>}
      {!xem || xem === "cong-no" ? <p className="mt-4 text-[13px] leading-relaxed text-muc-3">Phải thu và Đã thu chỉ tính các gói liệu trình chia được tiền theo thẻ. Còn phải thu là toàn bộ nợ của khách, khớp sổ nợ hoá đơn.</p> : null}
    </div>
  );
}

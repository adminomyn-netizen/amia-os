import Link from "next/link";
import { coQuyen } from "@/lib/quyen";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { docNgay, docTongHopCongNo, laUuid, type DongTongHop } from "@/lib/cong-no-the";

const TOI_DA = 500;

/** Báo cáo 2 của Kế toán (chị Dung 15/12/2026): tổng hợp công nợ liệu trình và tiền đặt cọc của mọi khách. */
export default async function TrangTongHopCongNo({ searchParams }: { searchParams: Promise<{ q?: string; tu?: string; den?: string; cn?: string; xem?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  const sp = await searchParams;
  const db = sb();
  const tu = docNgay(sp.tu), den = docNgay(sp.den), q = (sp.q ?? "").trim().slice(0, 80);
  const cn = nd.chiNhanhId ?? (laUuid(sp.cn) ? sp.cn : null);
  const [kq, { data: dsCn }] = await Promise.all([
    docTongHopCongNo(db, { cn, tu, den }),
    nd.chiNhanhId ? Promise.resolve({ data: [] as { id: string; ten: string }[] }) : db.from("chi_nhanh").select("id, ten").order("thu_tu").order("ma"),
  ]);
  // xem: "cong-no" = Công nợ tổng hợp tất cả khách; "coc" = Đặt cọc tổng hợp tất cả khách (chị Dung 17/12: 4 báo cáo riêng); trống = gộp như cũ.
  const xem = sp.xem === "coc" || sp.xem === "cong-no" ? sp.xem : undefined;
  const t = kq.tong, tim = q.toLocaleLowerCase("vi");
  const nguon = xem === "coc" ? kq.dong.filter((r) => r.coc_dau || r.coc_dat || r.coc_tru || r.coc_dc || r.coc_con).sort((a, b) => b.coc_con - a.coc_con) : kq.dong;
  const loc = tim ? nguon.filter((r) => r.ho_ten.toLocaleLowerCase("vi").includes(tim) || (r.ma ?? "").toLocaleLowerCase("vi").includes(tim)) : nguon;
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
      <TieuDeNoi quayLai={{ href: "/tai-chinh/cong-no-khach", nhan: "Công nợ khách hàng" }} tieuDe={xem === "coc" ? "Đặt cọc tổng hợp tất cả khách" : xem === "cong-no" ? "Công nợ tổng hợp tất cả khách" : "Tổng hợp công nợ & tiền cọc"}
        phu={`Mỗi khách một dòng, số dư tính đến ${ngayVN(kq.den)}${tu ? `, phát sinh từ ${ngayVN(tu)}` : ""}. Bấm tên khách để xem chi tiết${xem === "coc" ? " tiền cọc" : " từng gói"}.`}>
        <NutXuatExcel loai="cong-no-tong-hop" ten={xem === "coc" ? "tổng hợp đặt cọc" : "tổng hợp công nợ"} tham={{ tu, den, cn: cn ?? undefined, xem }} />
        {xem !== "coc" && <NutXuatExcel loai="cong-no-canh-bao" ten="danh sách thẻ cần thu thêm" nhan="Xuất thẻ cần thu thêm" tham={{ cn: cn ?? undefined }} />}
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

      <HangChiSo muc={xem === "coc" ? [
        { nhan: "Khách có cọc", so: soVN(nguon.length), ghiChu: "có phát sinh hoặc còn số dư cọc" },
        { nhan: "Cọc đầu kỳ", so: tienVN(t.coc_dau), ghiChu: "gồm số dư chuyển từ SalonHero" },
        { nhan: "Đặt / trừ cọc", so: `${tienVN(t.coc_dat)} / ${tienVN(t.coc_tru)}`, ghiChu: t.coc_dc ? `điều chỉnh ${tienVN(t.coc_dc)}` : "trong kỳ" },
        { nhan: "Tiền cọc còn lại", so: tienVN(t.coc_con), ghiChu: "tính đến cuối kỳ" },
      ] : [
        { nhan: "Còn phải thu", so: tienVN(t.con_no), ghiChu: t.no_khac ? `trong đó ngoài thẻ ${tienVN(t.no_khac)}` : `${soVN(kq.so_khach)} khách` },
        { nhan: "Giá trị đã làm", so: tienVN(t.i), ghiChu: "buổi đã làm × giá trị 1 buổi" },
        { nhan: "Giá trị buổi còn", so: tienVN(t.k), ghiChu: "buổi còn × giá trị 1 buổi" },
        ...(xem === "cong-no" ? [] : [{ nhan: "Tiền cọc còn lại", so: tienVN(t.coc_con), ghiChu: `đặt ${tienVN(t.coc_dat)} · trừ ${tienVN(t.coc_tru)}` }]),
      ]} />
      <div className="mt-6" />
      <Bang<DongTongHop> noi duLieu={loc.slice(0, TOI_DA)} khoa={(r) => r.khach_id} trong="Không có khách nào khớp bộ lọc."
        cot={xem === "coc" ? [
          { nhan: "Khách", chinh: true, hienThi: (r) => <div><Link href={lienKet(r.khach_id)} className="text-nhan-dam hover:underline">{r.ho_ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma}{r.canh > 0 && <span className="text-canh-bao"> · {r.canh} thẻ cần thu thêm</span>}</div></div> },
          { nhan: "Cọc đầu kỳ", phai: true, hienThi: (r) => tienVN(r.coc_dau) },
          { nhan: "Đặt cọc", phai: true, hienThi: (r) => tienVN(r.coc_dat) },
          { nhan: "Trừ cọc", phai: true, hienThi: (r) => tienVN(r.coc_tru) },
          { nhan: "Điều chỉnh", phai: true, hienThi: (r) => (r.coc_dc ? tienVN(r.coc_dc) : "—") },
          { nhan: "Cọc còn lại", phai: true, hienThi: (r) => <span className={r.coc_con > 0 ? "font-semibold text-muc-1" : "text-muc-3"}>{tienVN(r.coc_con)}</span> },
        ] : [
          { nhan: "Khách", chinh: true, hienThi: (r) => <div><Link href={lienKet(r.khach_id)} className="text-nhan-dam hover:underline">{r.ho_ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma}{r.canh > 0 && <span className="text-canh-bao"> · {r.canh} thẻ cần thu thêm</span>}</div></div> },
          { nhan: "Phải thu (giá trị gói)", phai: true, hienThi: (r) => tienVN(r.c) },
          { nhan: "Đã thu", phai: true, hienThi: (r) => tienVN(r.d) },
          { nhan: "Còn phải thu", phai: true, hienThi: (r) => <div><span className={r.con_no > 0 ? "font-semibold text-canh-bao" : "text-muc-3"}>{tienVN(r.con_no)}</span>{r.no_khac !== 0 && <div className="text-[12.5px] text-muc-3">ngoài thẻ {tienVN(r.no_khac)}</div>}</div> },
          { nhan: "Giá trị đã làm", phai: true, hienThi: (r) => tienVN(r.i) },
          { nhan: "Giá trị buổi còn", phai: true, hienThi: (r) => tienVN(r.k) },
          ...(xem === "cong-no" ? [] : [{ nhan: "Cọc: đặt / trừ", phai: true, hienThi: (r: DongTongHop) => (r.coc_dat || r.coc_tru ? `${tienVN(r.coc_dat)} / ${tienVN(r.coc_tru)}` : "—") },
          { nhan: "Cọc còn", phai: true, hienThi: (r: DongTongHop) => (r.coc_con ? tienVN(r.coc_con) : "—") }]),
        ]} />
      {loc.length > TOI_DA && <p className="mt-3 text-[13px] text-muc-3">Đang hiện {soVN(TOI_DA)}/{soVN(loc.length)} khách (xếp theo còn phải thu, rồi cọc còn). Số tổng phía trên tính đủ; tìm theo tên hoặc xuất Excel để xem hết.</p>}
      {xem !== "coc" && <p className="mt-4 text-[13px] leading-relaxed text-muc-3">Phải thu và Đã thu chỉ tính các gói liệu trình chia được tiền theo thẻ. Còn phải thu là toàn bộ nợ của khách, khớp sổ nợ hoá đơn.</p>}
    </div>
  );
}

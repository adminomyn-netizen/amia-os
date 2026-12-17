import Link from "next/link";
import { coQuyen } from "@/lib/quyen";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { TabCongNo } from "../TabCongNo";
import { chuCanhBao, chuGiaoDich, chuThuHoaDon, nhomTuoiNo, tuoiNo, docChiTietCongNo, docThuTheoHoaDon, type ThuHoaDon, docNgay, laUuid, tongCoc, type ChiTietCongNo, type TheCongNo } from "@/lib/cong-no-the";

/** Báo cáo 1 của Kế toán (chị Dung 15/12/2026): chi tiết công nợ một khách theo từng gói, kèm sổ tiền đặt cọc. */
export default async function TrangChiTietCongNo({ searchParams }: { searchParams: Promise<{ khach?: string; tu?: string; den?: string; cn?: string; q?: string; xem?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  const sp = await searchParams;
  // xem: "cong-no" = Chi tiết công nợ từng khách; "coc" = Đặt cọc từng khách (chị Dung 17/12: 4 báo cáo riêng); trống = cả hai phần như cũ.
  // "ca" (chị Dung 17/12 14:04): gộp Chi tiết công nợ + Đặt cọc từng khách vào 1 màn hình, 2 bảng.
  const xem = sp.xem === "coc" || sp.xem === "cong-no" || sp.xem === "ca" ? sp.xem : undefined;
  const quayLai = xem ? { href: `/tai-chinh/cong-no-khach/tong-hop?xem=${xem === "coc" ? "coc" : "cong-no"}`, nhan: xem === "coc" ? "Đặt cọc tổng hợp" : "Công nợ tổng hợp" } : { href: "/tai-chinh/cong-no-khach/phan-bo", nhan: "Công nợ từng khách hàng" };
  const db = sb();
  const tu = docNgay(sp.tu), den = docNgay(sp.den);
  const cn = nd.chiNhanhId ?? (laUuid(sp.cn) ? sp.cn : null);
  const tenBc = xem === "coc" ? "Đặt cọc" : xem === "ca" ? "Công nợ & đặt cọc" : "Công nợ";
  const q = (sp.q ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
  const oTim = (
    <form action="/tai-chinh/cong-no-khach/chi-tiet" className="mb-3 flex flex-wrap gap-2.5">
      {xem && <input type="hidden" name="xem" value={xem} />}
      {cn && !nd.chiNhanhId && <input type="hidden" name="cn" value={cn} />}
      <input name="q" defaultValue={laUuid(sp.khach) ? "" : q} placeholder="Tìm khách: tên, mã, số điện thoại" className="h-11 w-full max-w-xs rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] outline-none focus:border-nhan" />
      <button className="h-11 rounded-nho border border-vien-dam px-4 text-[14px] text-muc-2 hover:bg-giay-tram">Tìm</button>
    </form>
  );
  if (!laUuid(sp.khach)) {
    const { data: ds } = q.length >= 2
      ? await db.from("khach_hang").select("id, ma, ho_ten, dien_thoai").or(`ho_ten.ilike.%${q}%,ma.ilike.%${q}%,dien_thoai.ilike.%${q}%`).order("ho_ten").limit(30)
      : { data: [] as { id: string; ma: string | null; ho_ten: string; dien_thoai: string | null }[] };
    const den2 = (id: string) => { const u = new URLSearchParams({ khach: id }); if (xem) u.set("xem", xem); if (cn) u.set("cn", cn); return `/tai-chinh/cong-no-khach/chi-tiet?${u}`; };
    return (
      <div>
        <TieuDeNoi quayLai={quayLai} tieuDe={xem === "coc" ? "Đặt cọc từng khách" : xem === "ca" ? "Chi tiết công nợ & đặt cọc từng khách" : "Chi tiết công nợ từng khách"} phu="Gõ tên, mã hoặc số điện thoại rồi bấm vào khách để xem báo cáo." />
        {!xem && <TabCongNo dang="khach" />}
        {oTim}
        {q.length >= 2 && ((ds ?? []).length
          ? <ul className="divide-y divide-vien rounded-nho border border-vien-dam bg-giay-sang">{(ds ?? []).map((k) => <li key={k.id}><Link href={den2(k.id)} className="block px-4 py-3 text-[14px] hover:bg-giay-tram"><span className="text-nhan-dam">{k.ho_ten}</span><span className="text-[12.5px] text-muc-3"> · {k.ma}{k.dien_thoai ? ` · ${k.dien_thoai}` : ""}</span></Link></li>)}</ul>
          : <p className="text-[14px] text-muc-3">Không thấy khách nào khớp “{q}”.</p>)}
      </div>
    );
  }
  const [kq, { data: dsCn }] = await Promise.all([
    docChiTietCongNo(db, sp.khach, { cn, tu, den }),
    nd.chiNhanhId ? Promise.resolve({ data: [] as { id: string; ten: string }[] }) : db.from("chi_nhanh").select("id, ten").order("thu_tu").order("ma"),
  ]);
  const thu = xem === "coc" ? new Map<string, ThuHoaDon>() : await docThuTheoHoaDon(db, kq.the.map((t) => t.hoa_don_id ?? ""), den);

  return (
    <div>
      <TieuDeNoi quayLai={quayLai} tieuDe={`${tenBc}: ${kq.khach?.ho_ten ?? "khách"}`} phu={`${kq.khach?.ma ?? ""} · số dư tính đến ${ngayVN(kq.den)}${tu ? `, phát sinh từ ${ngayVN(tu)}` : ""}`}>
        <NutXuatExcel loai="cong-no-chi-tiet" ten={xem === "coc" ? "đặt cọc của khách" : xem === "ca" ? "công nợ và đặt cọc" : "chi tiết công nợ"} tham={{ khach: sp.khach, tu, den, cn: cn ?? undefined, xem }} />
      </TieuDeNoi>
      {!xem && <TabCongNo dang="khach" />}

      {oTim}

      <form action="/tai-chinh/cong-no-khach/chi-tiet" className="mb-5 flex flex-wrap items-end gap-2.5">
        <input type="hidden" name="khach" value={sp.khach} />
        {xem && <input type="hidden" name="xem" value={xem} />}
        <label className="text-[12.5px] text-muc-3">Từ ngày<input type="date" name="tu" defaultValue={tu} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
        <label className="text-[12.5px] text-muc-3">Đến ngày<input type="date" name="den" defaultValue={den} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
        {!nd.chiNhanhId && (
          <select name="cn" defaultValue={cn ?? ""} aria-label="Chi nhánh" className="h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px]">
            <option value="">Tất cả chi nhánh</option>
            {(dsCn ?? []).map((c) => <option key={c.id} value={c.id}>{c.ten}</option>)}
          </select>
        )}
        <button className="h-11 rounded-nho border border-vien-dam px-4 text-[14px] text-muc-2 hover:bg-giay-tram">Xem</button>
        <Link href={`/khach-hang/${sp.khach}`} className="h-11 content-center text-[13px] text-nhan-dam hover:underline">Hồ sơ khách</Link>
      </form>

      {xem !== "coc" && <PhanLieuTrinh kq={kq} thu={thu} />}
      {xem !== "cong-no" && <PhanTienCoc kq={kq} dau={xem === "coc"} />}
    </div>
  );
}

type DongI = { khoa: string; t: TheCongNo | null; ten: string; c: number | null; d: number | null; e: number | null; i: number | null; k: number | null };

function PhanLieuTrinh({ kq, thu }: { kq: ChiTietCongNo; thu: Map<string, ThuHoaDon> }) {
  const tach = kq.the.filter((t) => t.tach);
  const cong = (f: (t: TheCongNo) => number | null) => tach.reduce((s, t) => s + (f(t) ?? 0), 0);
  const dong: DongI[] = kq.the.map((t) => ({ khoa: t.the_id, t, ten: t.ten ?? "Thẻ liệu trình", c: t.c, d: t.d, e: t.e, i: t.i, k: t.k }));
  if (Math.abs(kq.no_khac) >= 1) dong.push({ khoa: "khac", t: null, ten: "Nợ không gắn được vào thẻ (mỹ phẩm, dịch vụ lẻ, thẻ không tách được)", c: null, d: null, e: kq.no_khac, i: null, k: null });
  if (dong.length) dong.push({ khoa: "tong", t: null, ten: "Tổng", c: cong((t) => t.c), d: cong((t) => t.d), e: kq.con_no, i: cong((t) => t.i), k: cong((t) => t.k) });
  const tien = (v: number | null) => (v == null ? "—" : tienVN(Math.round(v)));
  const coKhongTach = kq.the.some((t) => !t.tach) && kq.con_no > 0;
  return (
    <section aria-label="Liệu trình">
      <h2 className="mb-2 text-[15px] font-semibold text-muc-1">I. Gói liệu trình</h2>
      <Bang<DongI> noi duLieu={dong} khoa={(r) => r.khoa} trong="Không có gói liệu trình hay khoản nợ nào trong khoảng này."
        cot={[
          { nhan: "Gói / diễn giải", chinh: true, hienThi: (r) => r.t ? (
            <div><Link href={`/the/${r.t.the_id}`} className="text-nhan-dam hover:underline">{r.ten}</Link>
              <div className="text-[12.5px] text-muc-3">{ngayVN(r.t.ngay_cap)} · {r.t.ma}{r.t.hoa_don_id && <> · <Link href={`/hoa-don/${r.t.hoa_don_id}`} className="hover:underline">{r.t.hoa_don_ma}</Link></>}{!r.t.tach && " · không tách được tiền theo thẻ"}</div></div>
          ) : <b className="font-semibold text-muc-1">{r.ten}</b> },
          { nhan: "Phải thu (giá trị gói)", phai: true, hienThi: (r) => tien(r.c) },
          { nhan: "Đã thu", phai: true, hienThi: (r) => <div>{tien(r.d)}{(r.t?.xoa ?? 0) >= 1 && <div className="text-[12.5px] text-muc-3">xoá nợ {tien(r.t!.xoa)}</div>}{r.t?.hoa_don_id && chuThuHoaDon(thu.get(r.t.hoa_don_id)) && <div className="max-w-[240px] text-[12.5px] font-medium text-nhan-dam">{chuThuHoaDon(thu.get(r.t.hoa_don_id))}</div>}</div> },
          { nhan: "Ngày thu từng lần", hienThi: (r) => { const gd = r.t?.hoa_don_id ? thu.get(r.t.hoa_don_id)?.gd ?? [] : []; return gd.length ? <ul className="min-w-[230px] space-y-0.5 text-[12.5px] text-muc-2">{gd.map((g, n) => <li key={n} className={g.hoan ? "text-canh-bao" : ""}>{chuGiaoDich(g)}</li>)}</ul> : ""; } },
          { nhan: "Còn phải thu", phai: true, hienThi: (r) => <span className={(r.e ?? 0) >= 1 ? "font-semibold text-canh-bao" : "text-muc-3"}>{tien(r.e)}</span> },
          { nhan: "Tuổi nợ", hienThi: (r) => { const n = r.t && (r.e ?? 0) >= 1 ? tuoiNo(r.t.ngay_cap, kq.den) : null; return n == null ? "" : <span className={n > 90 ? "font-semibold text-canh-bao" : ""}>{soVN(n)} ngày<span className="block text-[12px] text-muc-3">{nhomTuoiNo(n)}</span></span>; } },
          { nhan: "Buổi mua", phai: true, hienThi: (r) => (r.t ? soVN(r.t.f) : "") },
          { nhan: "Giá trị 1 buổi", phai: true, hienThi: (r) => (r.t ? tien(r.t.g) : "") },
          { nhan: "Buổi đã làm", phai: true, hienThi: (r) => (r.t ? soVN(r.t.h) : "") },
          { nhan: "Giá trị đã làm", phai: true, hienThi: (r) => tien(r.i) },
          { nhan: "Buổi còn", phai: true, hienThi: (r) => (r.t ? soVN(r.t.j) : "") },
          { nhan: "Giá trị buổi còn", phai: true, hienThi: (r) => tien(r.k) },
          { nhan: "Cảnh báo", hienThi: (r) => (r.t?.canh ? <span className="text-[13px] font-semibold text-canh-bao">{chuCanhBao(r.t)}</span> : "") },
        ]} />
      {coKhongTach && <p className="mt-2 text-[13px] text-muc-3">Có thẻ không nối được chắc chắn với hoá đơn nên không chia tiền theo thẻ. Khách còn nợ tổng cộng {tienVN(kq.con_no)}.</p>}
      <p className="mt-2 text-[13px] leading-relaxed text-muc-3">Đã thu gồm cả tiền trừ từ thẻ cọc, thẻ tiền; dòng nào có trừ thẻ thì dưới số Đã thu ghi rõ hoá đơn đó thu bao nhiêu tiền thật, trừ bao nhiêu từ thẻ cọc/thẻ tiền nào. Cột Ngày thu từng lần liệt kê mọi lần thu/hoàn của hoá đơn mua gói (một hoá đơn nhiều gói thì các gói cùng hoá đơn hiện chung danh sách). Tuổi nợ tính từ ngày mua gói đến ngày xem báo cáo, chỉ hiện ở gói còn nợ. Đơn không ghi nợ từng món thì mỹ phẩm coi như đã trả đủ, phần nợ chia cho các món còn lại theo giá trị. Thẻ đã thu hồi không hiện.</p>
    </section>
  );
}

type DongII = { khoa: string; ngay: string; dienGiai: string; dat: number | null; tru: number | null; dc: number | null; dam?: boolean };

function PhanTienCoc({ kq, dau }: { kq: ChiTietCongNo; dau?: boolean }) {
  const t = tongCoc(kq.coc);
  const coDc = t.dc !== 0;
  const dong: DongII[] = t.dong.map((x, n) => ({ khoa: String(n), ngay: ngayVN(x.ngay), dienGiai: x.dienGiai, dat: x.dat || null, tru: x.tru || null, dc: x.dc || null }));
  const co = dong.length > 0 || kq.coc.dau_ky !== 0;
  if (co) {
    dong.unshift({ khoa: "dau", ngay: "", dienGiai: "Số dư đầu (gồm số dư chuyển từ SalonHero)", dat: kq.coc.dau_ky, tru: null, dc: null, dam: true });
    dong.push({ khoa: "tong", ngay: "", dienGiai: "Tổng", dat: kq.coc.dau_ky + t.dat, tru: t.tru, dc: coDc ? t.dc : null, dam: true });
    dong.push({ khoa: "con", ngay: "", dienGiai: "Còn lại", dat: t.con, tru: null, dc: null, dam: true });
  }
  const tien = (v: number | null) => (v == null ? "" : tienVN(v));
  return (
    <section className={dau ? "" : "mt-8"} aria-label="Tiền đặt cọc">
      <h2 className="mb-2 text-[15px] font-semibold text-muc-1">{dau ? "Theo dõi tiền đặt cọc" : "II. Theo dõi tiền đặt cọc"}</h2>
      <Bang<DongII> noi duLieu={dong} khoa={(r) => r.khoa} trong="Khách không có tiền đặt cọc."
        cot={[
          { nhan: "Diễn giải", chinh: true, hienThi: (r) => <span className={r.dam ? "font-semibold text-muc-1" : ""}>{r.dienGiai}</span> },
          { nhan: "Ngày", hienThi: (r) => r.ngay },
          { nhan: "Tiền đặt cọc", phai: true, hienThi: (r) => tien(r.dat) },
          { nhan: "Tiền trừ cọc", phai: true, hienThi: (r) => tien(r.tru) },
          ...(coDc ? [{ nhan: "Điều chỉnh", phai: true, hienThi: (r: DongII) => tien(r.dc) }] : []),
        ]} />
      {kq.coc.thu_hoi_du !== 0 && <p className="mt-2 text-[13px] text-canh-bao">Thẻ cọc đã thu hồi còn số dư {tienVN(kq.coc.thu_hoi_du)}, chưa tính vào Còn lại.</p>}
      <p className="mt-2 text-[13px] text-muc-3">{dau ? "Tiền trừ cọc đã tính vào Đã thu ở báo cáo công nợ." : "Tiền trừ cọc đã nằm trong cột Đã thu của phần I."} Hoàn cọc bằng tiền mặt hoặc chuyển khoản ghi ở sổ quỹ, không nằm trong sổ thẻ.</p>
    </section>
  );
}

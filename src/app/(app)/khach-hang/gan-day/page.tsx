import Link from "next/link";
import { History } from "lucide-react";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { unstable_cache } from "next/cache";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayGioVN, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { chiNhanhXem } from "@/lib/cham-soc-khach";
import { Chon } from "@/components/ui/Chon";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { ThanhTrang } from "@/components/ui/ThanhTrang";
import { NUT_PHU, O_NHAP } from "@/components/ui/dinh-dang";
import { NgayChon } from "@/components/ui/NgayChon";

const MOI_TRANG = 30;
/** Nhớ 1 phút (khách gần đây không cần tới từng giây; giảm tải CSDL khi nhiều người mở cùng lúc). Khoá theo chi nhánh + trang. */
/** Lỗi CSDL (quá giờ…) thì ném ra để KHÔNG bị nhớ lại như một kết quả rỗng. */
type DongDen = { khach_id: string; lan_cuoi: string; hd_id: string | null; hd_ma: string | null; so_lan: number; so_hd: number; doanh_so: number; da_tra: number; con_no: number; so_ngay: number; tt_luc: string | null; so_ngay_tt: number | null };
/** Mỗi khách một dòng, cộng dồn trong khoảng ngày đang lọc (như SalonHero, chị Thuý 21/12), sắp theo cột (0408); thêm số ngày chưa tương tác (0471). */
const docDen = unstable_cache(async (cn: string, trang: number, tu = "", den = "", q = "", xep = "gan_nhat", tang = false, ct = "", cd = "", tt = "", td = "") => {
  const { data, error } = await (sb().rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: DongDen[] | null; error: { code: string; message: string } | null }>)("khach_gan_den_tich_luy_2", { p_cn: cn || undefined, p_lim: MOI_TRANG + 1, p_off: (trang - 1) * MOI_TRANG, ...(tu ? { p_tu: tu } : {}), ...(den ? { p_den: den } : {}), ...(q ? { p_q: q } : {}), p_xep: xep, p_tang: tang, ...(ct ? { p_chua_tu: Number(ct) } : {}), ...(cd ? { p_chua_den: Number(cd) } : {}), ...(tt ? { p_tt_tu: Number(tt) } : {}), ...(td ? { p_tt_den: Number(td) } : {}) });
  if (error) throw new Error(`${error.code} ${error.message}`);
  return data ?? [];
}, ["khach-gan-den-tich-luy-4"], { revalidate: 60 });
const COT_XEP = ["gan_nhat", "chua_tt", "so_lan", "doanh_so", "da_tra", "con_no"] as const;
type CotXep = (typeof COT_XEP)[number];
const docTong = unstable_cache(async (cn: string, tu = "", den = "", q = "", ct = "", cd = "", tt = "", td = "") => {
  const { data, error } = await sb().rpc("khach_gan_den_tong_2", { p_cn: cn || undefined, ...(tu ? { p_tu: tu } : {}), ...(den ? { p_den: den } : {}), ...(q ? { p_q: q } : {}), ...(ct ? { p_chua_tu: Number(ct) } : {}), ...(cd ? { p_chua_den: Number(cd) } : {}), ...(tt ? { p_tt_tu: Number(tt) } : {}), ...(td ? { p_tt_den: Number(td) } : {}) });
  if (error) throw new Error(`${error.code} ${error.message}`);
  return Number(data ?? 0);
}, ["khach-gan-den-tong-5"], { revalidate: 300 });
const NGAY = /^\d{4}-\d{2}-\d{2}$/, SO_NGAY = /^\d{1,5}$/;
type KhachNho = { id: string; ma: string; ho_ten: string; dien_thoai: string };
/** Nguồn tính "Số ngày chưa tương tác" (view khach_tuong_tac_cuoi, 0471). Ghi ở tooltip tiêu đề cột. */
const NGUON_TT = "Số ngày từ lần liên hệ gần nhất NGOÀI lần đến làm, tính theo khách ở mọi chi nhánh. Nguồn: ghi chú CSKH (gồm cả cuộc gọi không nghe máy), cuộc gọi chăm sóc, lịch hẹn đặt trước ngày hẹn, nhắc chăm sóc đã xong, hội thoại hộp thư chat, tin Zalo/SMS đã gửi, khiếu nại, đánh giá ZNS, liên hệ/ghi chú lead, nhắc tái khám đã gọi. Không tính hoá đơn, buổi làm.";

/** /khach-hang/gan-day — Khách gần đây (như SalonHero): mỗi khách một dòng, cộng dồn số lần đến / doanh số / đã trả / còn nợ trong khoảng ngày đang lọc, bấm tiêu đề cột để sắp xếp (0408) và khách vừa tạo hồ sơ; lọc chi nhánh; Xuất Excel. Chỉ đọc. */
export default async function KhachGanDay({ searchParams }: { searchParams: Promise<{ cn?: string; trang?: string; tu?: string; den?: string; q?: string; xep?: string; chieu?: string; chua_tu?: string; chua_den?: string; tt_tu?: string; tt_den?: string }> }) {
  const nd = await yeuCauQuyen("khach.xem");
  const sp = await searchParams;
  const { cn, ds: dsCn, khoa } = await chiNhanhXem(nd, sp.cn);
  const trang = Math.max(1, Math.min(Number(sp.trang) || 1, 300));
  const xemSdt = coQuyen(nd, "khach.sdt");
  // Khoảng ngày hoá đơn + ô tìm khách (tên, SĐT, mã) như "Khách hàng gần đây" của SalonHero.
  const tu = NGAY.test(sp.tu ?? "") ? sp.tu! : "", den = NGAY.test(sp.den ?? "") ? sp.den! : "", q = (sp.q ?? "").trim().slice(0, 60);
  // "Chưa tới từ … đến … ngày": lọc theo số ngày từ lần đến gần nhất CHUNG tới hôm nay (0413), không phụ thuộc khoảng Ngày đến.
  const ct = SO_NGAY.test((sp.chua_tu ?? "").trim()) ? String(Number(sp.chua_tu)) : "", cd = SO_NGAY.test((sp.chua_den ?? "").trim()) ? String(Number(sp.chua_den)) : "";
  // "Chưa tương tác từ … đến … ngày" (0471): khách chưa từng có tương tác coi như vô hạn ngày (có trong "từ N", không có khi đặt "đến").
  const tt = SO_NGAY.test((sp.tt_tu ?? "").trim()) ? String(Number(sp.tt_tu)) : "", td = SO_NGAY.test((sp.tt_den ?? "").trim()) ? String(Number(sp.tt_den)) : "";
  const xep: CotXep = (COT_XEP as readonly string[]).includes(sp.xep ?? "") ? (sp.xep as CotXep) : "gan_nhat", tang = sp.chieu === "tang";
  const db = sb();
  const [kqDen, { data: moi }, tong] = await Promise.all([
    docDen(cn ?? "", trang, tu, den, q, xep, tang, ct, cd, tt, td).then((data) => ({ data, loi: null as string | null }), (e: Error) => ({ data: [] as Awaited<ReturnType<typeof docDen>>, loi: e.message })),
    db.from("khach_hang").select("id, ma, ho_ten, dien_thoai, tao_luc").match(cn ? { chi_nhanh_id: cn } : {}).eq("an_sh_xoa", false).order("tao_luc", { ascending: false }).limit(MOI_TRANG),
    docTong(cn ?? "", tu, den, q, ct, cd, tt, td).catch(() => null as number | null),
  ]);
  const loiHd = kqDen.loi;
  if (loiHd) console.error("[khach-gan-day]", loiHd);
  const coTrangSau = kqDen.data.length > MOI_TRANG, ds = kqDen.data.slice(0, MOI_TRANG);
  const ids = ds.map((d) => d.khach_id);
  const { data: ks } = ids.length ? await db.from("khach_hang").select("id, ma, ho_ten, dien_thoai").in("id", ids) : { data: [] as KhachNho[] };
  const khach = new Map((ks ?? []).map((k) => [k.id, k as KhachNho]));
  const sdt = (s: string | null) => (xemSdt ? s : "") ?? "";
  const ganX = (t: number | undefined, x: CotXep = xep, tg = tang) => {
    const u = new URLSearchParams({ ...(cn && !khoa ? { cn } : {}), ...(tu ? { tu } : {}), ...(den ? { den } : {}), ...(q ? { q } : {}), ...(ct ? { chua_tu: ct } : {}), ...(cd ? { chua_den: cd } : {}), ...(tt ? { tt_tu: tt } : {}), ...(td ? { tt_den: td } : {}), ...(x !== "gan_nhat" ? { xep: x } : {}), ...(tg ? { chieu: "tang" } : {}), ...(t && t > 1 ? { trang: String(t) } : {}) });
    return `/khach-hang/gan-day${u.size ? `?${u}` : ""}`;
  };
  const gan = (t: number | undefined) => ganX(t);
  const muiXep = (dang: boolean, len: boolean) => (dang ? (len ? "▲" : "▼") : "↕");
  // Bấm tiêu đề: lần đầu xếp cao → thấp (mới → cũ); bấm lại cột đang xếp thì đảo chiều.
  const tieuDeCot = (cot: CotXep, nhan: string, phai = false, goiY?: string) => {
    const dang = xep === cot;
    return (
      <th key={cot} scope="col" title={goiY} aria-sort={dang ? (tang ? "ascending" : "descending") : "none"} className={`whitespace-nowrap px-3 py-2.5 font-medium ${phai ? "text-right" : "text-left"}`}>
        <Link href={ganX(1, cot, dang ? !tang : false)} className={`inline-flex items-center gap-1 hover:text-nhan-dam ${dang ? "font-semibold text-nhan-dam" : "text-muc-2"}`}>
          {nhan}<span aria-hidden className="text-[11px]">{muiXep(dang, tang)}</span>
        </Link>
      </th>
    );
  };
  // "Số ngày chưa tới" dùng lại cách xếp "Lần đến gần nhất", đảo chiều: nhiều ngày nhất = đến cũ nhất (tang). Lần đầu bấm: nhiều → ít.
  const tieuDeSoNgay = () => {
    const dang = xep === "gan_nhat", nhieuTruoc = tang;
    return (
      <th scope="col" aria-sort={dang ? (nhieuTruoc ? "descending" : "ascending") : "none"} className="whitespace-nowrap px-3 py-2.5 text-right font-medium">
        <Link href={ganX(1, "gan_nhat", dang ? !tang : true)} className={`inline-flex items-center gap-1 hover:text-nhan-dam ${dang ? "font-semibold text-nhan-dam" : "text-muc-2"}`}>
          Số ngày chưa tới<span aria-hidden className="text-[11px]">{muiXep(dang, !nhieuTruoc)}</span>
        </Link>
      </th>
    );
  };
  return (
    <div className="space-y-4">
      <TieuDeNoi gon tieuDe="Khách gần đây" icon={History} quayLai={{ href: "/khach-hang", nhan: "Danh sách khách" }} quayLaiDienThoai>
        {coQuyen(nd, "khach.xuat") && <NutXuatExcel loai="khach-gan-day" ten="khách gần đây" tham={{ cn: cn ?? undefined }} />}
      </TieuDeNoi>
      <form method="get" className="the-noi the-noi-thap flex flex-wrap items-end gap-3 px-4 pb-3.5 pt-4 text-[13px]">
        {!khoa && (
          <label className="block"><span className="mb-1 block font-medium text-muc-2">Chi nhánh</span>
            <div className="w-56"><Chon ten="cn" ariaLabel="Chi nhánh" giaTriMacDinh={cn ?? ""} luaChon={[{ gia_tri: "", nhan: "Tất cả các chi nhánh" }, ...dsCn.map((c) => ({ gia_tri: c.id, nhan: c.ten }))]} /></div></label>
        )}
        <div className="block"><span className="mb-1 block font-medium text-muc-2">Ngày đến</span>
          <div className="flex items-center gap-1.5"><NgayChon ten="tu" giaTriMacDinh={tu} tuNam={2015} ariaLabel="Từ ngày" className="w-36" /><span aria-hidden className="text-muc-3">–</span><NgayChon ten="den" giaTriMacDinh={den} tuNam={2015} ariaLabel="Đến ngày" className="w-36" /></div></div>
        <div className="block"><span className="mb-1 block font-medium text-muc-2">Chưa tới (ngày)</span>
          <div className="flex items-center gap-1.5"><input type="number" name="chua_tu" min={0} max={99999} inputMode="numeric" defaultValue={ct} placeholder="Từ" aria-label="Chưa tới từ số ngày" className={`${O_NHAP} !h-10 w-20 !text-[13px]`} /><span aria-hidden className="text-muc-3">–</span><input type="number" name="chua_den" min={0} max={99999} inputMode="numeric" defaultValue={cd} placeholder="Đến" aria-label="Chưa tới đến số ngày" className={`${O_NHAP} !h-10 w-20 !text-[13px]`} /></div></div>
        <div className="block"><span className="mb-1 block font-medium text-muc-2" title={NGUON_TT}>Chưa tương tác (ngày)</span>
          <div className="flex items-center gap-1.5"><input type="number" name="tt_tu" min={0} max={99999} inputMode="numeric" defaultValue={tt} placeholder="Từ" aria-label="Chưa tương tác từ số ngày" className={`${O_NHAP} !h-10 w-20 !text-[13px]`} /><span aria-hidden className="text-muc-3">–</span><input type="number" name="tt_den" min={0} max={99999} inputMode="numeric" defaultValue={td} placeholder="Đến" aria-label="Chưa tương tác đến số ngày" className={`${O_NHAP} !h-10 w-20 !text-[13px]`} /></div></div>
        <label className="block"><span className="mb-1 block font-medium text-muc-2">Tìm khách</span>
          <input name="q" defaultValue={q} placeholder="Tên, SĐT hoặc mã khách" aria-label="Tìm khách" className={`${O_NHAP} !h-10 w-56 !text-[13px]`} /></label>
        {xep !== "gan_nhat" && <input type="hidden" name="xep" value={xep} />}
        {tang && <input type="hidden" name="chieu" value="tang" />}
        <button type="submit" className={NUT_PHU}>Lọc</button>
      </form>
      <div className="grid gap-4">
        <section className="the-noi">
          <h2 className="border-b border-vien px-4 py-3 text-[15px] font-semibold text-muc">Khách đến {tu || den ? `(${tu ? ngayVN(tu) : "…"} – ${den ? ngayVN(den) : "hôm nay"})` : "(toàn bộ)"} {tong != null && <span className="font-normal text-muc-3">· {soVN(tong)} khách{ct || cd ? ` · chưa tới ${ct || "0"}–${cd || "…"} ngày` : ""}{tt || td ? ` · chưa tương tác ${tt || "0"}–${td || "…"} ngày` : ""} · số liệu cộng dồn trong khoảng ngày đang lọc</span>}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-[13px]">
              <thead className="border-b border-vien bg-nen-2/40">
                <tr>
                  <th scope="col" className="px-3 py-2.5 text-left font-medium text-muc-2">Khách</th>
                  {tieuDeCot("gan_nhat", "Lần đến gần nhất")}
                  {tieuDeSoNgay()}
                  {tieuDeCot("chua_tt", "Số ngày chưa tương tác", true, NGUON_TT)}
                  {tieuDeCot("so_lan", "Số lần đến", true)}
                  {tieuDeCot("doanh_so", "Doanh số", true)}
                  {tieuDeCot("da_tra", "Đã trả", true)}
                  {tieuDeCot("con_no", "Còn nợ", true)}
                </tr>
              </thead>
              <tbody>
                {ds.map((d) => {
                  const k = khach.get(d.khach_id);
                  if (!k) return null;
                  return (
                    <tr key={d.khach_id} className="border-b border-vien last:border-b-0">
                      <td className="max-w-[260px] px-3 py-2.5"><Link href={`/khach-hang/${k.id}`} className="hover:text-nhan-dam"><span className="block truncate font-medium text-muc">{k.ho_ten}</span><span className="tabular-nums text-muc-3">{[sdt(k.dien_thoai), k.ma].filter(Boolean).join(" – ")}</span></Link></td>
                      <td className="whitespace-nowrap px-3 py-2.5"><span className="block tabular-nums text-muc">{ngayVN(d.lan_cuoi)}</span>{d.hd_id ? <Link href={`/hoa-don/${d.hd_id}`} className="tabular-nums text-nhan-dam hover:underline">{d.hd_ma}</Link> : <span className="text-muc-3">Buổi thẻ</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muc">{d.so_ngay == null ? "" : `${soVN(Number(d.so_ngay))} ngày`}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muc">{d.so_ngay_tt == null ? <span className="text-muc-3" title="Chưa có tương tác ghi nhận">—</span> : <span title={d.tt_luc ? `Lần tương tác gần nhất: ${ngayGioVN(d.tt_luc)}` : undefined}>{soVN(Number(d.so_ngay_tt))} ngày</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muc">{soVN(Number(d.so_lan))}{Number(d.so_hd) > Number(d.so_lan) && <span className="block text-muc-3">{soVN(Number(d.so_hd))} hoá đơn</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium tabular-nums text-muc">{tienVN(Number(d.doanh_so))}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-muc">{tienVN(Number(d.da_tra))}</td>
                      <td className={`whitespace-nowrap px-3 py-2.5 text-right tabular-nums ${Number(d.con_no) > 0 ? "font-medium text-loi" : "text-muc-3"}`}>{tienVN(Number(d.con_no))}</td>
                    </tr>
                  );
                })}
                {ds.length === 0 && <tr><td colSpan={8} role={loiHd ? "alert" : undefined} className="px-4 py-6 text-center text-muc-3">{loiHd ? "Chưa tải được (hệ thống đang chậm). Tải lại trang để thử lại." : "Chưa có hoá đơn nào."}</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="px-4 pb-3">
            {tong != null ? <ThanhTrang trang={trang} tong={tong} moi={MOI_TRANG} gan={gan} don="khách" /> : (
              <nav aria-label="Phân trang" className="mt-4 flex items-center justify-between gap-3 text-[13px] text-muc-3">
                {trang > 1 ? <Link href={gan(trang - 1)} className="font-medium text-nhan-dam hover:underline">← Trang trước</Link> : <span />}
                <span className="tabular-nums">Trang {trang}</span>
                {coTrangSau ? <Link href={gan(trang + 1)} className="font-medium text-nhan-dam hover:underline">Trang sau →</Link> : <span />}
              </nav>
            )}
          </div>
        </section>
        <section className="the-noi">
          <h2 className="border-b border-vien px-4 py-3 text-[15px] font-semibold text-muc">Vừa tạo hồ sơ <span className="font-normal text-muc-3">· {MOI_TRANG} khách mới nhất</span></h2>
          <ul>
            {(moi ?? []).map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-3 border-b border-vien px-4 py-2.5 text-[13px] last:border-b-0">
                <Link href={`/khach-hang/${k.id}`} className="min-w-0 hover:text-nhan-dam"><span className="block truncate font-medium text-muc">{k.ho_ten}</span><span className="tabular-nums text-muc-3">{[sdt(k.dien_thoai), k.ma].filter(Boolean).join(" – ")}</span></Link>
                <span className="shrink-0 tabular-nums text-muc-3">{ngayGioVN(k.tao_luc)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

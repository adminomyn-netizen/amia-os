import Link from "next/link";
import { coQuyen } from "@/lib/quyen";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { docKhoang } from "@/lib/api-msc-tinh";
import { laUuid, type DongTongHop } from "@/lib/cong-no-the";
import { kyNhanh } from "@/lib/cong-no-phai-thu-ky";
import { congDongCoc, docTongHopCocDem, locDongCoc } from "@/lib/dat-coc-ky";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TOI_DA = 500;
type Dong = Pick<DongTongHop, "khach_id" | "ma" | "ho_ten" | "coc_dau" | "coc_dat" | "coc_tru" | "coc_dc" | "coc_con"> & { _tong?: true };

/**
 * Đặt cọc theo kỳ (chị Dung Kế toán, 29/12/2026): Cọc đầu kỳ / Đặt cọc / Trừ cọc / Điều chỉnh / Cọc cuối kỳ từng khách.
 * Gọi ĐÚNG hàm của màn Đặt cọc tổng hợp (RPC cong_no_tong_hop, cột coc_*) nên số khớp hệt màn cũ. Chỉ đọc.
 * Quyền như màn Công nợ khách › Tổng hợp (baocao.tien + baocao.tong); tài khoản gắn chi nhánh chỉ xem chi nhánh của mình.
 */
export default async function TrangDatCocKy({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; q?: string; cn?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  const sp = await searchParams;
  const db = sb();
  const hom = homNayHCM();
  const nhanh = kyNhanh(hom);
  const coKy = !!(sp.tu || sp.den);
  const kh = docKhoang(coKy ? sp.tu || null : nhanh[0].tu, coKy ? sp.den || null : nhanh[0].den, hom);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const cn = nd.chiNhanhId ?? (laUuid(sp.cn) ? sp.cn : null);
  const { data: dsCn } = nd.chiNhanhId ? { data: [] as { id: string; ten: string }[] } : await db.from("chi_nhanh").select("id, ten").order("thu_tu").order("ma");
  const tenCn = nd.chiNhanhId ? "chi nhánh của bạn" : cn ? (dsCn ?? []).find((c) => c.id === cn)?.ten ?? "chi nhánh đã chọn" : "toàn bộ chi nhánh";

  const thamKy = (tu: string, den: string) => { const u = new URLSearchParams({ tu, den }); if (cn && !nd.chiNhanhId) u.set("cn", cn); return `/tai-chinh/dat-coc-ky?${u}`; };
  const oChonKy = (tu?: string, den?: string) => (
    <form action="/tai-chinh/dat-coc-ky" className="mb-5 flex flex-wrap items-end gap-2.5">
      <label className="text-[12.5px] text-muc-3">Từ ngày<input type="date" name="tu" defaultValue={tu} max={hom} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
      <label className="text-[12.5px] text-muc-3">Đến ngày<input type="date" name="den" defaultValue={den} max={hom} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
      <input name="q" defaultValue={q} placeholder="Tìm tên hoặc mã khách" className="h-11 w-full max-w-xs rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] outline-none focus:border-nhan" />
      {!nd.chiNhanhId && (
        <select name="cn" defaultValue={cn ?? ""} aria-label="Chi nhánh" className="h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px]">
          <option value="">Tất cả chi nhánh</option>
          {(dsCn ?? []).map((c) => <option key={c.id} value={c.id}>{c.ten}</option>)}
        </select>
      )}
      <button className="h-11 rounded-nho border border-vien-dam px-4 text-[14px] text-muc-2 hover:bg-giay-tram">Xem</button>
      <div className="flex flex-wrap gap-1.5">
        {nhanh.map((k) => {
          const dang = k.tu === tu && k.den === den;
          return <Link key={k.ma} href={thamKy(k.tu, k.den)} aria-current={dang ? "true" : undefined}
            className={`h-11 rounded-nho border px-3.5 text-[13.5px] leading-[42px] ${dang ? "border-nhan bg-nhan/10 font-medium text-nhan-dam" : "border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>{k.nhan}</Link>;
        })}
      </div>
    </form>
  );
  const tieuDe = (phu: string, xuat?: React.ReactNode) => <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe="Đặt cọc theo kỳ" phu={phu}>{xuat}</TieuDeNoi>;

  if (!kh.ok) return <div>{tieuDe("Chọn kỳ để xem cọc đầu kỳ, đặt cọc, trừ cọc, điều chỉnh, cọc cuối kỳ.")}{oChonKy(sp.tu, sp.den)}<p className="text-[14px] text-canh-bao">Kỳ chưa hợp lệ: từ ngày phải trước hoặc bằng đến ngày, đến ngày không quá hôm nay, tối đa 92 ngày.</p></div>;

  const kq = await docTongHopCocDem(cn ?? "", kh.tu, kh.den, hom);
  const tatCa = locDongCoc(kq.dong, "");
  const loc = q ? locDongCoc(kq.dong, q) : tatCa;
  const hien: Dong[] = loc.slice(0, TOI_DA);

  const lienKet = (khach: string) => {
    const u = new URLSearchParams({ khach, xem: "coc", tu: kh.tu, den: kh.den });
    if (cn) u.set("cn", cn);
    return `/tai-chinh/cong-no-khach/chi-tiet?${u}`;
  };

  const t = kq.tong, c = congDongCoc(loc);
  const muc = [
    { nhan: "Cọc đầu kỳ", so: tienVN(t.coc_dau), ghiChu: `số dư cuối ngày ${ngayVN(congNgay(kh.tu, -1))}` },
    { nhan: "Đặt cọc", so: tienVN(t.coc_dat), ghiChu: "khách đặt cọc trong kỳ" },
    { nhan: "Trừ cọc", so: tienVN(t.coc_tru), ghiChu: "trừ cọc vào hoá đơn trong kỳ" },
    { nhan: "Điều chỉnh", so: tienVN(t.coc_dc), ghiChu: "điều chỉnh cọc trong kỳ" },
    { nhan: "Cọc cuối kỳ", so: tienVN(t.coc_con), ghiChu: `số dư cuối ngày ${ngayVN(kh.den)}` },
    { nhan: "Khách còn cọc", so: soVN(tatCa.filter((r) => r.coc_con > 0).length), ghiChu: "cọc cuối kỳ dương" },
  ];
  const tienO = (v: number, dam = false) => <span className={`tabular-nums ${v === 0 ? "text-muc-3" : ""} ${dam ? "font-semibold" : ""}`}>{tienVN(v)}</span>;
  const dongTong: Dong = { _tong: true, khach_id: "_tong", ma: null, ho_ten: q ? `TỔNG (${soVN(loc.length)} khách khớp tìm)` : "TỔNG", ...c };

  return (
    <div>
      {tieuDe(`Từ ${ngayVN(kh.tu)} đến ${ngayVN(kh.den)}, ${tenCn}. Mỗi khách có cọc một dòng; bấm tên khách để xem chi tiết đặt cọc của khách đó.`,
        <NutXuatExcel loai="dat-coc-ky" ten="đặt cọc theo kỳ" tham={{ tu: kh.tu, den: kh.den, q: q || undefined, cn: cn ?? undefined }} />)}
      {oChonKy(kh.tu, kh.den)}

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-6">
        {muc.map((m, i) => (
          <div key={m.nhan} className="the-noi the-noi-nang vao px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6" style={{ animationDelay: `${i * 70}ms` }}>
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className={`mt-2 font-medium leading-none tabular-nums text-muc ${m.so.length > 14 ? "text-[19px]" : "text-[23px]"} max-sm:text-[18px]`}>{m.so}</dd>
            <dd className="mt-2 text-[12px] text-muc-3">{m.ghiChu}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 space-y-1 text-[13px] leading-relaxed text-muc-3">
        <p><b className="text-muc-2">Cọc cuối kỳ = Cọc đầu kỳ + Đặt cọc − Trừ cọc + Điều chỉnh.</b> Cùng số với màn Đặt cọc tổng hợp tất cả khách khi chọn cùng kỳ (cột &ldquo;Cọc còn lại&rdquo;).</p>
        <p>Cọc đầu kỳ gồm số dư cọc chuyển từ SalonHero. Khách không có số cọc nào trong kỳ (mọi số bằng 0) không hiện.</p>
      </div>

      <div className="mt-6" />
      <Bang<Dong> noi duLieu={[...hien, ...(loc.length ? [dongTong] : [])]} khoa={(r) => r.khach_id} trong={q ? "Không có khách nào khớp tìm." : "Kỳ này không có khách nào có tiền cọc."}
        cot={[
          { nhan: "Khách", chinh: true, hienThi: (r) => (r._tong ? <b>{r.ho_ten}</b> : <div><Link href={lienKet(r.khach_id)} className="text-nhan-dam hover:underline">{r.ho_ten || r.ma}</Link><div className="text-[12.5px] text-muc-3">{r.ma}</div></div>) },
          { nhan: "Cọc đầu kỳ", phai: true, hienThi: (r) => tienO(r.coc_dau, r._tong) },
          { nhan: "Đặt cọc", phai: true, hienThi: (r) => tienO(r.coc_dat, r._tong) },
          { nhan: "Trừ cọc", phai: true, hienThi: (r) => tienO(r.coc_tru, r._tong) },
          { nhan: "Điều chỉnh", phai: true, hienThi: (r) => tienO(r.coc_dc, r._tong) },
          { nhan: "Cọc cuối kỳ", phai: true, hienThi: (r) => <span className={`tabular-nums font-semibold ${r.coc_con === 0 ? "text-muc-3" : ""}`}>{tienVN(r.coc_con)}</span> },
        ]} />
      {loc.length > TOI_DA && <p className="mt-3 text-[13px] text-muc-3">Đang hiện {soVN(TOI_DA)}/{soVN(loc.length)} khách (xếp theo cọc cuối kỳ giảm dần). Dòng TỔNG và thẻ phía trên tính đủ; tìm theo tên hoặc xuất Excel để xem hết.</p>}
    </div>
  );
}

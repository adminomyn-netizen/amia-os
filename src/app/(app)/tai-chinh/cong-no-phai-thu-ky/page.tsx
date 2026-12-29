import Link from "next/link";
import { coQuyen } from "@/lib/quyen";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { docKhoang } from "@/lib/api-msc-tinh";
import { docCongNoKhachDem } from "@/lib/api-msc-cong-no-doc";
import { truNgay, type DongCongNo } from "@/lib/api-msc-cong-no";
import { congDongKy, kyNhanh, locDongKy } from "@/lib/cong-no-phai-thu-ky";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TOI_DA = 500;
type Dong = DongCongNo & { _tong?: true };

/**
 * Công nợ phải thu theo kỳ (chị Dung Kế toán, 29/12/2026): Đầu kỳ / Tăng / Giảm / Cuối kỳ từng khách.
 * Gọi ĐÚNG hàm của cổng /api/msc/cong-no-khach (docCongNoKhach) phía máy chủ, nên số khớp hệt số bot MSC gửi. Toàn bộ chi nhánh, chỉ đọc.
 * Quyền như màn Công nợ khách › Tổng hợp (baocao.tien + baocao.tong). Không có giá vốn / lãi.
 */
export default async function TrangCongNoPhaiThuKy({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; q?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  if (nd.chiNhanhId) return <p className="text-[14px] text-muc-3">Báo cáo này tính trên toàn bộ chi nhánh, tài khoản gắn một chi nhánh không xem được.</p>;
  const sp = await searchParams;
  const hom = homNayHCM();
  const nhanh = kyNhanh(hom);
  const coKy = !!(sp.tu || sp.den);
  const kh = docKhoang(coKy ? sp.tu || null : nhanh[0].tu, coKy ? sp.den || null : nhanh[0].den, hom);
  const q = (sp.q ?? "").trim().slice(0, 80);

  const oChonKy = (tu?: string, den?: string) => (
    <form action="/tai-chinh/cong-no-phai-thu-ky" className="mb-5 flex flex-wrap items-end gap-2.5">
      <label className="text-[12.5px] text-muc-3">Từ ngày<input type="date" name="tu" defaultValue={tu} max={hom} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
      <label className="text-[12.5px] text-muc-3">Đến ngày<input type="date" name="den" defaultValue={den} max={hom} className="mt-1 block h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] text-muc-1" /></label>
      <input name="q" defaultValue={q} placeholder="Tìm tên hoặc mã khách" className="h-11 w-full max-w-xs rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] outline-none focus:border-nhan" />
      <button className="h-11 rounded-nho border border-vien-dam px-4 text-[14px] text-muc-2 hover:bg-giay-tram">Xem</button>
      <div className="flex flex-wrap gap-1.5">
        {nhanh.map((k) => {
          const dang = k.tu === tu && k.den === den;
          return <Link key={k.ma} href={`/tai-chinh/cong-no-phai-thu-ky?tu=${k.tu}&den=${k.den}`} aria-current={dang ? "true" : undefined}
            className={`h-11 rounded-nho border px-3.5 text-[13.5px] leading-[42px] ${dang ? "border-nhan bg-nhan/10 font-medium text-nhan-dam" : "border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>{k.nhan}</Link>;
        })}
      </div>
    </form>
  );
  const tieuDe = (phu: string, xuat?: React.ReactNode) => <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe="Công nợ phải thu theo kỳ" phu={phu}>{xuat}</TieuDeNoi>;

  if (!kh.ok) return <div>{tieuDe("Chọn kỳ để xem nợ khách đầu kỳ, tăng, giảm, cuối kỳ.")}{oChonKy(sp.tu, sp.den)}<p className="text-[14px] text-canh-bao">Kỳ chưa hợp lệ: từ ngày phải trước hoặc bằng đến ngày, đến ngày không quá hôm nay, tối đa 92 ngày.</p></div>;

  const db = sb();
  const kq = await docCongNoKhachDem(kh.tu, kh.den, hom);
  const loc = locDongKy(kq.dong, q);
  const hien = loc.slice(0, TOI_DA);

  // Mã khách → id để mở màn Chi tiết công nợ có sẵn (hàm gốc chỉ trả mã + tên). Chỉ đọc.
  const ma = [...new Set(hien.map((r) => r.ma_kh).filter((m): m is string => !!m))];
  const idTheoMa = new Map<string, string>();
  for (let i = 0; i < ma.length; i += 200) {
    const { data } = await db.from("khach_hang").select("id, ma").in("ma", ma.slice(i, i + 200));
    for (const k of data ?? []) if (k.ma) idTheoMa.set(k.ma, k.id);
  }
  const lienKet = (r: DongCongNo) => {
    const id = r.ma_kh ? idTheoMa.get(r.ma_kh) : undefined;
    const u = new URLSearchParams(id ? { khach: id, xem: "cong-no", tu: kh.tu, den: kh.den } : { q: r.ma_kh || r.ten, xem: "cong-no" });
    return `/tai-chinh/cong-no-khach/chi-tiet?${u}`;
  };

  const t = kq.tong, c = congDongKy(loc);
  const muc = [
    { nhan: "Đầu kỳ", so: tienVN(t.dau_ky), ghiChu: `nợ cuối ngày ${ngayVN(truNgay(kh.tu, 1))}` },
    { nhan: "Tăng", so: tienVN(t.tang), ghiChu: "nợ mới phát sinh trong kỳ" },
    { nhan: "Giảm", so: tienVN(t.giam), ghiChu: "thu nợ, xoá nợ trong kỳ" },
    { nhan: "Cuối kỳ", so: tienVN(t.cuoi_ky), ghiChu: `nợ cuối ngày ${ngayVN(kh.den)}` },
    { nhan: "Khách còn nợ", so: soVN(t.so_khach_no), ghiChu: "cuối kỳ còn nợ dương" },
  ];
  const tienO = (v: number, dam = false) => <span className={`tabular-nums ${v === 0 ? "text-muc-3" : ""} ${dam ? "font-semibold" : ""}`}>{tienVN(v)}</span>;
  const dongTong: Dong = { _tong: true, ma_kh: null, ten: q ? `TỔNG (${soVN(loc.length)} khách khớp tìm)` : "TỔNG", ...c, no_tu_ngay: null, so_ngay: null };

  return (
    <div>
      {tieuDe(`Từ ${ngayVN(kh.tu)} đến ${ngayVN(kh.den)}, toàn bộ chi nhánh. Mỗi khách một dòng; bấm tên khách để xem chi tiết công nợ của khách đó.`,
        <NutXuatExcel loai="cong-no-phai-thu-ky" ten="công nợ phải thu theo kỳ" tham={{ tu: kh.tu, den: kh.den, q: q || undefined }} />)}
      {oChonKy(kh.tu, kh.den)}

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
        {muc.map((m, i) => (
          <div key={m.nhan} className="the-noi the-noi-nang vao px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6" style={{ animationDelay: `${i * 70}ms` }}>
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className={`mt-2 font-medium leading-none tabular-nums text-muc ${m.so.length > 14 ? "text-[21px]" : "text-[25px]"} max-sm:text-[18px]`}>{m.so}</dd>
            <dd className="mt-2 text-[12px] text-muc-3">{m.ghiChu}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 space-y-1 text-[13px] leading-relaxed text-muc-3">
        <p><b className="text-muc-2">Cuối kỳ = Đầu kỳ + Tăng − Giảm.</b> Đầu kỳ và Cuối kỳ là cột &ldquo;Tổng nợ&rdquo; của Công nợ tổng hợp (không trừ tiền cọc).</p>
        <p><b className="text-muc-2">Tăng:</b> {kq.dinh_nghia.tang}</p>
        <p><b className="text-muc-2">Giảm:</b> {kq.dinh_nghia.giam}</p>
        {t.lech ? <p className="text-canh-bao">Lệch {tienVN(t.lech)}: {kq.dinh_nghia.lech}</p> : null}
      </div>

      <div className="mt-6" />
      <Bang<Dong> noi duLieu={[...hien, ...(loc.length ? [dongTong] : [])]} khoa={(r) => (r._tong ? "_tong" : `${r.ma_kh ?? ""}|${r.ten}`)} trong={q ? "Không có khách nào khớp tìm." : "Kỳ này không có khách nào có công nợ."}
        cot={[
          { nhan: "Khách", chinh: true, hienThi: (r) => (r._tong ? <b>{r.ten}</b> : <div><Link href={lienKet(r)} className="text-nhan-dam hover:underline">{r.ten || r.ma_kh}</Link><div className="text-[12.5px] text-muc-3">{r.ma_kh}{r.lech ? <span className="text-canh-bao"> · lệch {tienVN(r.lech)}</span> : null}</div></div>) },
          { nhan: "Đầu kỳ", phai: true, hienThi: (r) => tienO(r.dau_ky, r._tong) },
          { nhan: "Tăng", phai: true, hienThi: (r) => tienO(r.tang, r._tong) },
          { nhan: "Giảm", phai: true, hienThi: (r) => tienO(r.giam, r._tong) },
          { nhan: "Cuối kỳ", phai: true, hienThi: (r) => <span className={`tabular-nums font-semibold ${r.cuoi_ky > 0 && !r._tong ? "text-canh-bao" : r.cuoi_ky === 0 ? "text-muc-3" : ""}`}>{tienVN(r.cuoi_ky)}</span> },
        ]} />
      {loc.length > TOI_DA && <p className="mt-3 text-[13px] text-muc-3">Đang hiện {soVN(TOI_DA)}/{soVN(loc.length)} khách (xếp theo cuối kỳ giảm dần). Dòng TỔNG và thẻ phía trên tính đủ; tìm theo tên hoặc xuất Excel để xem hết.</p>}
    </div>
  );
}

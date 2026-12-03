import Link from "next/link";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { layChiTietCa, LOAI_CA } from "@/lib/bao-cao-gap";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { Chon } from "@/components/ui/Chon";
import { ThanhTrang } from "@/components/ui/ThanhTrang";
import { ChonSoDong } from "@/components/bao-cao/ChonSoDong";
import { NUT_PHU, O_NHAP } from "@/components/ui/dinh-dang";

const Trong = () => <span className="text-muc-3">—</span>;

/** Mỗi dòng = một dòng hoá đơn hoặc một ca đã làm: ngày nào, khách nào, dịch vụ gì, ai bán, ai tư vấn, ai trị liệu (chị Dung 3/12/2026). */
export async function BaoCaoChiTietCa({ loc, cnUrl }: { loc: { tu: string; den: string; cn?: string; nv?: string; loai?: string; q?: string; trang: number; so: number }; cnUrl?: string }) {
  const db = sb();
  const loai = loc.loai && LOAI_CA[loc.loai] ? loc.loai : undefined;
  const nvId = loc.nv && /^[0-9a-f-]{36}$/i.test(loc.nv) ? loc.nv : undefined;
  const [dau, { data: dsNv }] = await Promise.all([
    layChiTietCa(db, { ...loc, nv: nvId, loai }),
    db.from("nhan_vien").select("id, ho_ten").order("ho_ten"),
  ]);
  // Đổi bộ lọc ngày khi đang ở trang sau có thể vượt số trang: quay về trang 1.
  const quaTrang = loc.trang > 1 && dau.rows.length === 0;
  const kq = quaTrang ? await layChiTietCa(db, { ...loc, nv: nvId, loai, trang: 1 }) : dau;
  const trang = quaTrang ? 1 : loc.trang;
  const tenNv = (dsNv ?? []).find((n) => n.id === nvId)?.ho_ten;
  const goc = { tab: "chi-tiet-ca", tu: loc.tu, den: loc.den, cn: cnUrl, nv: nvId, loai, q: loc.q, so: loc.so === 20 ? undefined : String(loc.so) };
  return (
    <>
      <form method="get" action="/bao-cao" className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_auto]">
        <input type="hidden" name="tab" value="chi-tiet-ca" /><input type="hidden" name="tu" value={loc.tu} /><input type="hidden" name="den" value={loc.den} />
        {cnUrl && <input type="hidden" name="cn" value={cnUrl} />}{goc.so && <input type="hidden" name="so" value={goc.so} />}
        <Chon key={`nv-${nvId ?? ""}`} ten="nv" ariaLabel="Nhân viên" giaTriMacDinh={nvId ?? ""} luaChon={[{ gia_tri: "", nhan: "Tất cả nhân viên" }, ...(dsNv ?? []).filter((n) => !n.ho_ten.startsWith("[THỬ]")).map((n) => ({ gia_tri: n.id, nhan: n.ho_ten }))]} />
        <Chon key={`loai-${loai ?? ""}`} ten="loai" ariaLabel="Loại" giaTriMacDinh={loai ?? ""} luaChon={[{ gia_tri: "", nhan: "Mọi loại" }, ...Object.entries(LOAI_CA).map(([gia_tri, nhan]) => ({ gia_tri, nhan }))]} />
        <input name="q" defaultValue={loc.q ?? ""} placeholder="Tìm khách, dịch vụ, mã hoá đơn, mã thẻ" aria-label="Tìm khách, dịch vụ, mã hoá đơn hoặc mã thẻ" className={O_NHAP} />
        <button type="submit" className={`${NUT_PHU} h-10`}>Lọc</button>
      </form>
      <HangChiSo muc={[
        { nhan: "Số dòng", so: soVN(kq.tong), ghiChu: "dòng hoá đơn và ca đã làm theo bộ lọc" },
        ...(nvId ? [{ nhan: `Tổng ghi công · ${tenNv ?? "nhân viên"}`, so: tienVN(kq.tongGhiCong ?? 0), ghiChu: loai || loc.q ? "chỉ trong các dòng đang lọc" : "khớp báo cáo Theo nhân viên (lệch vài đồng do làm tròn)" }] : []),
      ]} />
      <div className="mb-3 mt-5 flex justify-end"><ChonSoDong so={loc.so} /></div>
      <Bang noi duLieu={kq.rows} khoa={(r) => r.khoa} trong="Không có dòng nào theo bộ lọc này."
        cot={[
          { nhan: "Ngày", hienThi: (r) => <span className="tabular-nums">{ngayVN(r.ngay)}</span> },
          { nhan: "Khách · dịch vụ", chinh: true, hienThi: (r) => (
            <span className="block">
              {r.khachId ? <Link href={`/khach-hang/${r.khachId}`} className="text-muc hover:underline">{r.khach}</Link> : <span className="text-muc">{r.khach}</span>}
              <span className="block text-[13px] text-muc-2">{r.ten}{r.soLuong > 1 ? ` × ${soVN(r.soLuong)}` : ""}</span>
              <span className="block text-[12px] text-muc-3">{r.tenLoai}{r.maThe ? ` · thẻ ${r.maThe}` : ""}{r.hoaDonId ? <> · <Link href={`/hoa-don/${r.hoaDonId}`} className="text-nhan-dam hover:underline">{r.maHd}</Link></> : null}</span>
            </span>) },
          { nhan: "Ai bán", hienThi: (r) => r.nguoiBan ?? (r.nguoiBanThe ? <span>{r.nguoiBanThe}<span className="block text-[12px] text-muc-3">bán thẻ</span></span> : <Trong />) },
          { nhan: "Tư vấn", hienThi: (r) => r.tuVan ?? <Trong /> },
          { nhan: "Trị liệu", hienThi: (r) => (r.triLieu || r.bacSi ? <span>{r.triLieu ?? "—"}{r.bacSi && <span className="block text-[12px] text-muc-3">Bác sĩ: {r.bacSi}</span>}</span> : <Trong />) },
          { nhan: "Tiền hoá đơn", hienThi: (r) => (r.tienHd === null ? <Trong /> : <span className="whitespace-nowrap">{tienVN(r.tienHd)}</span>), phai: true },
          { nhan: "Giá trị ca", hienThi: (r) => (r.giaTriCa === null ? <Trong /> : <span className="whitespace-nowrap">{tienVN(r.giaTriCa)}</span>), phai: true },
          ...(nvId ? [{ nhan: "Ghi công", hienThi: (r: (typeof kq.rows)[number]) => <span className="block"><span className="whitespace-nowrap font-medium text-muc">{tienVN(r.ghiCong ?? 0)}</span><span className="block text-[12px] text-muc-3">{r.vaiNv ?? "Bác sĩ"}</span></span>, phai: true }] : []),
        ]} />
      <ThanhTrang trang={trang} tong={kq.tong} moi={loc.so} don="dòng" gan={(t) => `/bao-cao?${new URLSearchParams(Object.entries({ ...goc, trang: t ? String(t) : undefined }).filter((e): e is [string, string] => !!e[1])).toString()}`} />
      <p className="mt-3 text-[12px] leading-relaxed text-muc-3">Từ 17/11, ca dùng thẻ ghi trực tiếp trên AMIA OS; trước đó là dòng dùng thẻ chuyển từ SalonHero. “Ai bán” ở ca dùng thẻ là người bán chiếc thẻ đó; thẻ không nối được với đơn bán trong app thì để trống. Bác sĩ của ca chỉ ghi để tra cứu, không tính vào tổng ghi công. Nút Xuất Excel tải đủ mọi dòng theo bộ lọc.</p>
    </>
  );
}

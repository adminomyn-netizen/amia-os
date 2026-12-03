import Link from "next/link";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { CHUA_GHI, gomBanChia, layBanChia, layNhomNv, locBan, LOAI_BAN, mocTrongKy, phanChia, trongDienHhBan, type CotSo, type DongBan, type TongNguoi } from "@/lib/chia-doanh-so";
import { GHI_CHU_LOC, NGOAI_NHOM, gomNguoiLam, layCaTriLieu, locCa, type CaTriLieu, type NguoiCa } from "@/lib/ca-tri-lieu";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { Chon } from "@/components/ui/Chon";
import { ThanhTrang } from "@/components/ui/ThanhTrang";
import { ChonSoDong } from "@/components/bao-cao/ChonSoDong";
import { NUT_PHU, O_NHAP } from "@/components/ui/dinh-dang";

type Loc = { tu: string; den: string; cn?: string; kieu: "ban" | "tri-lieu"; nv?: string; q?: string; trang: number; so: number };

const Trong = () => <span className="text-muc-3">—</span>;
const TieuDeMuc = ({ children, id }: { children: React.ReactNode; id?: string }) => <h2 id={id} className="mb-3 mt-8 scroll-mt-20 text-[15px] font-medium text-muc">{children}</h2>;
const GhiChu = ({ children }: { children: React.ReactNode }) => <p className="mt-3 text-[12px] leading-relaxed text-muc-3">{children}</p>;
const Tien = ({ so }: { so: number }) => (so ? <span className="whitespace-nowrap tabular-nums">{tienVN(so)}</span> : <Trong />);

/** Báo cáo "Theo nhân viên" dùng để tính lương: doanh số bán đã chia cho từng người, và từng ca trị liệu kèm phí (chị Lâm / chị Dung 3/12/2026). */
export async function BaoCaoNhanVien({ loc, cnUrl, xemPhi }: { loc: Loc; cnUrl?: string; xemPhi: boolean }) {
  const goc = { tab: "nhan-vien", kieu: loc.kieu === "ban" ? undefined : loc.kieu, tu: loc.tu, den: loc.den, cn: cnUrl, nv: loc.nv, q: loc.q, so: loc.so === 20 ? undefined : String(loc.so) };
  const duong = (them: Partial<Record<keyof typeof goc, string | undefined>>, neo = "") => `/bao-cao?${new URLSearchParams(Object.entries({ ...goc, ...them }).filter((e): e is [string, string] => !!e[1])).toString()}${neo}`;
  const chuyen = (
    <nav aria-label="Loại báo cáo nhân viên" className="mb-4 flex gap-2 overflow-x-auto pb-1">
      {([["ban", "Doanh số bán chia theo người"], ["tri-lieu", "Trị liệu và phí trị liệu"]] as const).map(([k, t]) => (
        <Link key={k} href={duong({ kieu: k === "ban" ? undefined : k, nv: undefined })} scroll={false} aria-current={loc.kieu === k ? "page" : undefined} className={`shrink-0 rounded-nho px-3 py-1.5 text-[13px] ${loc.kieu === k ? "bg-nhan text-white" : "border border-vien-dam text-muc-2"}`}>{t}</Link>
      ))}
    </nav>
  );
  const boLoc = (dsNv: { id: string; ten: string }[], them: { gia_tri: string; nhan: string }, goiY: string) => (
    <form method="get" action="/bao-cao" className="mb-4 grid gap-3 sm:grid-cols-[1fr_1.4fr_auto_auto]">
      <input type="hidden" name="tab" value="nhan-vien" /><input type="hidden" name="tu" value={loc.tu} /><input type="hidden" name="den" value={loc.den} />
      {goc.kieu && <input type="hidden" name="kieu" value={goc.kieu} />}{cnUrl && <input type="hidden" name="cn" value={cnUrl} />}{goc.so && <input type="hidden" name="so" value={goc.so} />}
      <Chon key={`nv-${loc.nv ?? ""}`} ten="nv" ariaLabel="Nhân viên" giaTriMacDinh={loc.nv ?? ""} luaChon={[{ gia_tri: "", nhan: "Tất cả nhân viên" }, them, ...[...dsNv].sort((a, b) => a.ten.localeCompare(b.ten, "vi")).map((n) => ({ gia_tri: n.id, nhan: n.ten }))]} />
      <input name="q" defaultValue={loc.q ?? ""} placeholder={goiY} aria-label={goiY} className={O_NHAP} />
      <button type="submit" className={`${NUT_PHU} h-10`}>Lọc</button>
      <ChonSoDong so={loc.so} />
    </form>
  );
  const catTrang = <T,>(ds: T[]) => { const trang = (loc.trang - 1) * loc.so < ds.length ? loc.trang : 1; return { trang, ds: ds.slice((trang - 1) * loc.so, trang * loc.so) }; };
  const phanTrang = (trang: number, tong: number) => <ThanhTrang trang={trang} tong={tong} moi={loc.so} don="dòng" gan={(t) => duong({ trang: t ? String(t) : undefined } as never, "#chi-tiet")} />;

  if (loc.kieu === "tri-lieu") {
    const tatCa = await layCaTriLieu(sb(), loc);
    const nguoi = gomNguoiLam(tatCa), ds = locCa(tatCa, loc), kq = catTrang(ds);
    const canRa = tatCa.filter((c) => c.ghiChu && !c.ghiChu.startsWith("Không tính phí"));
    const canRaSau = canRa.filter((c) => !c.truocMoc);
    const phiSau = nguoi.reduce((s, r) => s + r.phiTuMoc, 0), phiTruoc = nguoi.reduce((s, r) => s + r.phiTruocMoc, 0);
    const oNguoi = (x: NguoiCa[]) => (x.length ? x.map((p) => <span key={p.nv} className="block">{p.ten}{xemPhi && p.phi !== null && <span className="block text-[12px] text-muc-3">phí {tienVN(p.phi)}{p.phu ? " (phụ bác sĩ)" : ""}</span>}</span>) : <Trong />);
    return (
      <>
        {chuyen}
        <HangChiSo muc={[
          { nhan: "Số ca trong kỳ", so: soVN(tatCa.length), ghiChu: "dịch vụ trên hoá đơn và ca dùng thẻ đã làm" },
          ...(xemPhi ? [{ nhan: "Phí trị liệu theo đơn giá", so: tienVN(phiSau), ghiChu: phiTruoc ? `chưa gồm ${tienVN(phiTruoc)} trước 17/11 (đã trả tính tay, chỉ tham khảo)` : "chưa nhân hệ số trần" }] : []),
          { nhan: "Ca chưa tính được phí", so: soVN(canRaSau.length), ghiChu: canRa.length > canRaSau.length ? `kể cả trước 17/11 là ${soVN(canRa.length)} ca` : "thiếu người làm hoặc đơn giá" },
        ]} />
        <TieuDeMuc>Tổng theo người (bấm tên để xem từng ca)</TieuDeMuc>
        <Bang noi duLieu={nguoi} khoa={(r) => r.id} trong="Chưa có ca nào ghi người làm trong khoảng này."
          cot={[
            { nhan: "Nhân viên", chinh: true, hienThi: (r) => <Link href={duong({ nv: r.id }, "#chi-tiet")} className="text-nhan-dam underline-offset-4 hover:underline">{r.ten}</Link> },
            { nhan: "Vai", hienThi: (r) => (r.vai === NGOAI_NHOM ? <span className="text-loi">{r.vai}</span> : r.vai) }, { nhan: "Số ca tham gia", hienThi: (r) => soVN(r.soCa), phai: true }, { nhan: "Số ca được tính phí", hienThi: (r) => soVN(r.soCaCoPhi), phai: true },
            ...(xemPhi ? [...(phiTruoc ? [{ nhan: "Phí trước 17/11 (tham khảo, đã trả tính tay)", hienThi: (r: (typeof nguoi)[number]) => <Tien so={r.phiTruocMoc} />, phai: true }] : []), { nhan: "Phí trị liệu", hienThi: (r: (typeof nguoi)[number]) => <span className="font-medium text-muc"><Tien so={r.phiTuMoc} /></span>, phai: true }] : []),
          ]} />
        <TieuDeMuc id="chi-tiet">Chi tiết từng ca ({soVN(ds.length)} ca)</TieuDeMuc>
        {boLoc(nguoi.map((r) => ({ id: r.id, ten: r.ten })), { gia_tri: GHI_CHU_LOC, nhan: "Chỉ ca chưa tính được phí" }, "Tìm khách, dịch vụ, mã hoá đơn hoặc mã thẻ")}
        <Bang<CaTriLieu> noi duLieu={kq.ds} khoa={(r) => r.id} trong="Không có ca nào theo bộ lọc này."
          cot={[
            { nhan: "Ngày", hienThi: (r) => <span className="tabular-nums">{ngayVN(r.ngay)}</span> },
            { nhan: "Khách · dịch vụ", chinh: true, hienThi: (r) => <span className="block"><span className="text-muc">{r.khach}</span><span className="block text-[13px] text-muc-2">{r.ten}{r.soLuong > 1 ? ` × ${soVN(r.soLuong)}` : ""}</span><span className="block text-[12px] text-muc-3">{r.hoaDonId ? <Link href={`/hoa-don/${r.hoaDonId}`} className="text-nhan-dam hover:underline">{r.maHd}</Link> : r.maHd}</span></span> },
            { nhan: "Bác sĩ", hienThi: (r) => oNguoi(r.bacSi) }, { nhan: "Trị liệu viên", hienThi: (r) => oNguoi(r.triLieu) },
            ...(xemPhi ? [{ nhan: "Phí cả ca", hienThi: (r: CaTriLieu) => <Tien so={r.phi} />, phai: true }] : []),
            { nhan: "Ghi chú", hienThi: (r) => (r.ghiChu || r.truocMoc ? <span className="block text-[12px]">{r.ghiChu && <span className="block text-loi">{r.ghiChu}</span>}{r.truocMoc && <span className="block text-muc-3">Trước 17/11: đã trả tính tay</span>}</span> : <Trong />) },
          ]} />
        {phanTrang(kq.trang, ds.length)}
        <GhiChu>Phí tính từ tháng 11/2026 theo bảng đơn giá PL01 / PL02, cùng cách với Hoa hồng → Bảng tính tháng; chưa nhân hệ số trần (nếu cả tháng vượt trần, xem số được nhận ở Bảng tính tháng). Ca có bác sĩ thì trị liệu viên đi cùng nhận mức phụ bác sĩ. Nhiều trị liệu viên cùng một ca thì phí về người làm chính. Người ghi “Chưa xếp nhóm hưởng phí” không được tính phí; nếu đúng ra được hưởng thì xếp ở Hoa hồng → Chính sách → Cài đặt → Nhóm hưởng rồi xem lại. Nút Xuất Excel tải đủ mọi ca theo bộ lọc.</GhiChu>
      </>
    );
  }

  const [tatCa, nhom] = await Promise.all([layBanChia(sb(), loc), layNhomNv(sb())]);
  const moc = mocTrongKy(loc.tu, loc.den), ngayMoc = moc ? `${moc.slice(8)}/${moc.slice(5, 7)}` : "";
  const g = gomBanChia(tatCa, moc), ds = locBan(tatCa, loc), kq = catTrang(ds);
  const nvLoc = loc.nv && loc.nv !== CHUA_GHI ? g.nguoi.find((r) => r.id === loc.nv) : undefined;
  const coChua = g.chuaGhi.dsBan !== 0 || g.chuaGhi.ttBan !== 0;
  const cong = (k: CotSo) => [...g.nguoi, g.chuaGhi].reduce((s, r) => s + r[k], 0);
  const hang: TongNguoi[] = g.nguoi.length || coChua ? [...g.nguoi, ...(coChua ? [g.chuaGhi] : []), { id: "cong", ten: "Cộng", the: cong("the"), dvLe: cong("dvLe"), sanPham: cong("sanPham"), dsBan: cong("dsBan"), ttBan: cong("ttBan"), dsTuVan: cong("dsTuVan"), ttHh: cong("ttHh"), ttHhMoc: cong("ttHhMoc") }] : [];
  const cotSo = (nhan: string, k: CotSo, dam = false) => ({ nhan, hienThi: (r: TongNguoi) => <span className={dam || r.id === "cong" ? "font-medium text-muc" : ""}><Tien so={r[k]} /></span>, phai: true });
  const oChia = (d: DongBan, vai: "ban" | "tu_van") => {
    const p = phanChia(d).filter((x) => x.vai === vai);
    if (!p.length) return vai === "ban" ? <span className="text-[13px] text-loi">Chưa ghi người bán</span> : <Trong />;
    return p.map((x) => <span key={x.nv} className={`block ${x.nv === loc.nv ? "font-medium text-muc" : ""}`}>{x.ten}<span className="block whitespace-nowrap text-[12px] tabular-nums text-muc-3">{x.tl.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}% · {tienVN(Math.round(x.doanhSo))}</span></span>);
  };
  return (
    <>
      {chuyen}
      <HangChiSo muc={[
        { nhan: "Tiền hàng trên các hoá đơn", so: tienVN(g.tienDong), ghiChu: "bằng tổng cột Doanh số bán được chia" },
        { nhan: "Trả bằng thẻ / tiền cọc", so: tienVN(g.truThe), ghiChu: "đã thu từ trước, trừ ra khỏi doanh số" },
        { nhan: "Doanh số hoá đơn", so: tienVN(g.doanhSo), ghiChu: "doanh thu chi nhánh trong kỳ" },
        { nhan: "Thực thu", so: tienVN(g.thucThu), ghiChu: "tiền khách đã trả trong kỳ" },
      ]} />
      <TieuDeMuc>Tổng theo người (bấm tên để xem từng dịch vụ)</TieuDeMuc>
      <Bang noi duLieu={hang} khoa={(r) => r.id} trong="Chưa có đơn bán nào trong khoảng này."
        cot={[
          { nhan: "Nhân viên", chinh: true, hienThi: (r) => (r.id === "cong" ? <span className="font-medium text-muc">{r.ten}</span> : <span className="block"><Link href={duong({ nv: r.id }, "#chi-tiet")} className={`underline-offset-4 hover:underline ${r.id === CHUA_GHI ? "text-loi" : "text-nhan-dam"}`}>{r.ten}</Link>{r.id !== CHUA_GHI && !trongDienHhBan(nhom.get(r.id)) && <span className="block text-[12px] text-loi">ngoài diện hoa hồng bán</span>}</span>) },
          cotSo("Bán thẻ / liệu trình", "the"), cotSo("Dịch vụ lẻ", "dvLe"), cotSo("Sản phẩm", "sanPham"), cotSo("Doanh số bán được chia", "dsBan", true), cotSo("Thực thu phần bán", "ttBan"), cotSo("Doanh số tư vấn", "dsTuVan"), cotSo("Thực thu tính hoa hồng", "ttHh", true), ...(moc ? [cotSo(`Trong đó hoá đơn lập từ ${ngayMoc}`, "ttHhMoc", true)] : []),
        ]} />
      <TieuDeMuc id="chi-tiet">Chi tiết từng dịch vụ đã bán ({soVN(ds.length)} dòng){nvLoc ? ` · ${nvLoc.ten}` : ""}</TieuDeMuc>
      {boLoc(g.nguoi.map((r) => ({ id: r.id, ten: r.ten })), { gia_tri: CHUA_GHI, nhan: "Chỉ dòng chưa ghi người bán" }, "Tìm khách, dịch vụ hoặc mã hoá đơn")}
      <Bang<DongBan> noi duLieu={kq.ds} khoa={(r) => r.dongId} trong="Không có dòng nào theo bộ lọc này."
        cot={[
          { nhan: "Ngày bán", hienThi: (r) => <span className="tabular-nums">{ngayVN(r.ngay)}</span> },
          { nhan: "Dịch vụ · khách", chinh: true, hienThi: (r) => <span className="block"><span className="text-muc">{r.ten}{r.soLuong > 1 ? ` × ${soVN(r.soLuong)}` : ""}</span><span className="block text-[13px] text-muc-2">{r.khach}</span><span className="block text-[12px] text-muc-3">{LOAI_BAN[r.loai] ?? r.loai} · <Link href={`/hoa-don/${r.hoaDonId}`} className="text-nhan-dam hover:underline">{r.maHd}</Link>{r.truTheHd ? ` · hoá đơn trả bằng thẻ/cọc ${tienVN(r.truTheHd)}` : ""}</span></span> },
          { nhan: "Doanh số cả dòng", hienThi: (r) => <Tien so={Math.round(r.doanhSo)} />, phai: true },
          { nhan: "Người bán được chia", hienThi: (r) => <span className="block">{oChia(r, "ban")}</span> },
          { nhan: "Tư vấn", hienThi: (r) => <span className="block">{oChia(r, "tu_van")}</span> },
          { nhan: "Thực thu trong kỳ", hienThi: (r) => <Tien so={Math.round(r.thucThu)} />, phai: true },
          ...(nvLoc ? [{ nhan: "Tính hoa hồng cho người đang lọc", hienThi: (r: DongBan) => <Tien so={Math.round(phanChia(r).filter((x) => x.nv === nvLoc.id && x.huongHh).reduce((s, x) => s + x.thucThu, 0))} />, phai: true }] : []),
        ]} />
      {phanTrang(kq.trang, ds.length)}
      <GhiChu><b>Doanh số bán được chia</b> = tiền của dòng (sau giảm giá cả đơn) × tỉ lệ của người bán. <b>Thực thu tính hoa hồng</b> = phần tiền khách đã trả trong kỳ; dòng có ghi tư vấn thì tính cho người tư vấn, không thì tính cho người bán, đúng như Hoa hồng → Bảng tính tháng. Tháng 11/2026 hoa hồng trả qua phần mềm cho hoá đơn lập từ 17/11: chọn đủ 01/11 – 30/11 rồi xem cột “Trong đó hoá đơn lập từ 17/11”. Người ghi “ngoài diện hoa hồng bán” không được trả khoản này. Số tiền hoa hồng thực trả xem ở Hoa hồng → Bảng tính tháng. Dòng cũ trong kỳ trước mà kỳ này mới thu tiền vẫn hiện, doanh số bằng trống. Nút Xuất Excel tải đủ: tổng theo người, chia từng người, từng dòng.</GhiChu>
    </>
  );
}

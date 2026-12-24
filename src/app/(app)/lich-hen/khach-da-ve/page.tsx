import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang, type Cot } from "@/components/ui/Table";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { congNgay, gioVN, homNayHCM, ngayCuaIso, ngayVN, tienVN } from "@/lib/dinh-dang";
import { tenGonNv } from "@/lib/lua-chon-nhan-vien";
import { theoLo } from "@/lib/theo-lo";
import { dongThieu, gopKhachDaVe, xemTienKhachVe, type DongKhachVe } from "@/lib/khach-da-ve";

const DAT = /^\d{4}-\d{2}-\d{2}$/;
const TOI_DA = 400;
type Sp = { ngay?: string; cn?: string; thieu?: string };

/** Khách đã về (Seoul Spa 24/12/2026): khách trong ngày đã hoàn thành (lịch Hoàn thành hoặc buổi Đã làm xong) để soát cuối ngày.
 *  CHỈ ĐỌC: hoá đơn trong ngày, còn nợ, đã hẹn lần sau chưa, buổi đã ghi chú chưa. Cột tiền chỉ cho người có quyền xem tiền. Màn con của Lịch hẹn, không có mục menu riêng. */
export default async function TrangKhachDaVe({ searchParams }: { searchParams: Promise<Sp> }) {
  const nd = await yeuCauQuyen("lich.xem");
  const sp = await searchParams;
  const homNay = homNayHCM();
  const ngay = DAT.test(sp.ngay ?? "") && sp.ngay! <= homNay ? sp.ngay! : homNay;
  const chiThieu = sp.thieu === "1";
  const db = sb();
  const { data: dsCn } = await dsChiNhanhRutGon();
  const cnId = nd.chiNhanhId ?? sp.cn ?? dsCn?.[0]?.id ?? "";
  const xemTien = xemTienKhachVe(nd);
  const url = (doi: Record<string, string> = {}) => `/lich-hen/khach-da-ve?${new URLSearchParams(Object.entries({ ngay, cn: cnId, thieu: chiThieu ? "1" : "", ...doi }).filter(([, v]) => v))}`;
  const dau = new Date(`${ngay}T00:00:00+07:00`).toISOString(), cuoi = new Date(`${congNgay(ngay, 1)}T00:00:00+07:00`).toISOString();

  const [{ data: lichTho, error: e1 }, { data: buoiTho, error: e2 }] = await Promise.all([
    db.from("lich_hen").select("id, khach_id, hoan_thanh_luc, nhan_vien_id, dich_vu_ten").eq("chi_nhanh_id", cnId).eq("trang_thai", "hoan_thanh").gte("bat_dau", dau).lt("bat_dau", cuoi).limit(TOI_DA),
    db.from("buoi_cho_lam").select("id, khach_id, xong_luc, dich_vu_id, nv_ids, ghi_chu, ke_tiep_ngay").eq("chi_nhanh_id", cnId).eq("trang_thai", "xong").gte("xong_luc", dau).lt("xong_luc", cuoi).limit(TOI_DA),
  ]);
  if (e1 || e2) console.error("khach-da-ve:", (e1 ?? e2)?.message);
  const lich = lichTho ?? [], buoi = buoiTho ?? [];
  const idsK = [...new Set([...lich.map((l) => l.khach_id), ...buoi.map((b) => b.khach_id)])];
  const idsL = lich.map((l) => l.id);
  // Mọi `.in()` theo lô 100 mã (địa chỉ PostgREST không quá dài). Lịch kế tiếp: giới hạn theo số khách của lô (60 lịch / khách, lịch lặp tối đa 52 buổi) để lịch lặp của một khách không đẩy khách khác ra ngoài.
  const [kh, ldv, dv, nv, hd, no, hen] = await Promise.all([
    theoLo(idsK, (lo) => db.from("khach_hang").select("id, ho_ten").in("id", lo)),
    theoLo(idsL, (lo) => db.from("lich_hen_dich_vu").select("lich_id, dich_vu(ten)").in("lich_id", lo)),
    theoLo([...new Set(buoi.map((b) => b.dich_vu_id))], (lo) => db.from("dich_vu").select("id, ten").in("id", lo)),
    theoLo([...new Set([...buoi.flatMap((b) => b.nv_ids), ...lich.map((l) => l.nhan_vien_id).filter((x): x is string => !!x)])], (lo) => db.from("nhan_vien").select("id, ho_ten").in("id", lo)),
    theoLo(idsK, (lo) => db.from("hoa_don").select("khach_id, trang_thai, tong_phai_thu").eq("chi_nhanh_id", cnId).eq("ngay_hd", ngay).in("trang_thai", ["nhap", "hoan_thanh"]).in("khach_id", lo)),
    theoLo(idsK, (lo) => db.from("hoa_don").select("khach_id, con_no").eq("trang_thai", "hoan_thanh").gt("con_no", 0).in("khach_id", lo)),
    theoLo(idsK, (lo) => db.from("lich_hen").select("khach_id, bat_dau").in("khach_id", lo).gte("bat_dau", cuoi).not("trang_thai", "in", "(huy,khong_den)").order("bat_dau").limit(lo.length * 60)),
  ]);

  const tenDv = new Map((dv ?? []).map((d) => [d.id, d.ten])), tenNv = new Map((nv ?? []).map((n) => [n.id, tenGonNv(n.ho_ten)]));
  const dvLich = new Map<string, string[]>();
  for (const x of (ldv ?? []) as { lich_id: string; dich_vu: { ten: string } | null }[]) if (x.dich_vu?.ten) dvLich.set(x.lich_id, [...(dvLich.get(x.lich_id) ?? []), x.dich_vu.ten]);
  const noTheoKhach = new Map<string, number>();
  for (const h of (no ?? []) as { khach_id: string | null; con_no: number }[]) if (h.khach_id) noTheoKhach.set(h.khach_id, (noTheoKhach.get(h.khach_id) ?? 0) + Number(h.con_no));
  const henTheoKhach = new Map<string, string>();
  for (const h of (hen ?? []) as { khach_id: string; bat_dau: string }[]) if (!henTheoKhach.has(h.khach_id)) henTheoKhach.set(h.khach_id, ngayCuaIso(h.bat_dau));

  const tatCa = gopKhachDaVe({
    lich: lich.map((l) => ({ khachId: l.khach_id, xongLuc: l.hoan_thanh_luc, dichVu: dvLich.get(l.id) ?? (l.dich_vu_ten ? [l.dich_vu_ten] : []), nv: l.nhan_vien_id ? [tenNv.get(l.nhan_vien_id) ?? ""] : [] })),
    buoi: buoi.map((b) => ({ khachId: b.khach_id, xongLuc: b.xong_luc, dichVu: tenDv.get(b.dich_vu_id) ?? "", nv: b.nv_ids.map((x) => tenNv.get(x) ?? ""), ghiChu: b.ghi_chu, keTiepNgay: b.ke_tiep_ngay })),
    hoaDon: ((hd ?? []) as { khach_id: string | null; trang_thai: string; tong_phai_thu: number }[]).filter((h) => h.khach_id).map((h) => ({ khachId: h.khach_id!, trangThai: h.trang_thai, tong: Number(h.tong_phai_thu) })),
    noTheoKhach, henTheoKhach, tenKhach: new Map((kh ?? []).map((k) => [k.id, k.ho_ten])),
  });
  const ds = chiThieu ? tatCa.filter(dongThieu) : tatCa;
  const dem = { thieu: tatCa.filter(dongThieu).length, chuaHen: tatCa.filter((d) => d.co.chuaHen).length, ghiChu: tatCa.filter((d) => d.co.thieuGhiChu).length, no: tatCa.filter((d) => d.co.conNo).length, chuaHd: tatCa.filter((d) => d.co.chuaHoaDon).length };

  const coDo = (on: boolean, chu: string) => (on ? <span className="rounded-tag bg-loi-nen px-2 py-0.5 text-[12px] font-medium text-loi">{chu}</span> : null);
  const cot: Cot<DongKhachVe>[] = [
    { nhan: "Khách", chinh: true, hienThi: (d) => <span className="flex flex-wrap items-center gap-1.5"><Link href={`/khach-hang/${d.khachId}`} className={`font-semibold uppercase hover:underline ${dongThieu(d) ? "text-loi" : "text-nhan-dam"}`}>{d.khachTen}</Link>{coDo(d.co.chuaHen, "Chưa hẹn lại")}{coDo(d.co.thieuGhiChu, "Thiếu ghi chú")}{coDo(d.co.conNo, "Còn nợ")}</span> },
    { nhan: "Giờ xong", hienThi: (d) => (d.gioXong ? <span className="tabular-nums">{gioVN(d.gioXong)}</span> : "—") },
    { nhan: "Dịch vụ", hienThi: (d) => d.dichVu.join(", ") || "—" },
    { nhan: "Chuyên viên", hienThi: (d) => d.nv.filter(Boolean).join(", ") || "—" },
    { nhan: "Hoá đơn trong ngày", hienThi: (d) => (d.soHoaDon ? <span>{xemTien ? <b className="font-medium tabular-nums text-muc">{tienVN(d.tongHoaDon)}</b> : "Đã có"}{d.soHoaDon > 1 ? ` (${d.soHoaDon} đơn)` : ""}{d.coNhap ? <span className="ml-1 text-canh-bao">· còn đơn nháp</span> : null}</span>
      : <span className="text-canh-bao">{d.coNhap ? "Đơn nháp chưa chốt" : "Chưa có"}</span>) },
    { nhan: "Còn nợ", hienThi: (d) => (d.conNo > 0 ? <span className="font-medium text-loi tabular-nums">{xemTien ? tienVN(d.conNo) : "Còn nợ"}</span> : "Không") },
    { nhan: "Hẹn lần sau", hienThi: (d) => (d.henLai ? <span className="tabular-nums">{ngayVN(d.henLai)}</span> : <span className="text-loi">Chưa hẹn{d.keTiepGhi ? <span className="text-muc-3"> (chuyên viên ghi lần tới {ngayVN(d.keTiepGhi)})</span> : null}</span>) },
    { nhan: "Ghi chú buổi", hienThi: (d) => (d.soBuoi === 0 ? <span className="text-muc-3">Không có buổi</span> : d.buoiThieuGhiChu ? <span className="text-loi">Thiếu {d.buoiThieuGhiChu}/{d.soBuoi} buổi</span> : "Đủ") },
  ];
  const nut = "inline-flex items-center gap-1 rounded-nho border border-vien-dam px-2.5 py-1.5 text-muc-2 hover:bg-giay-tram";

  return (
    <>
      <TieuDeNoi tieuDe="Khách đã về" quayLai={{ href: `/lich-hen?cn=${cnId}`, nhan: "Lưới lịch hẹn" }}
        phu={`Khách ngày ${ngayVN(ngay)} đã hoàn thành (lịch Hoàn thành hoặc buổi Đã làm xong). Soát cuối ngày: đã có hoá đơn, còn nợ, đã hẹn lần sau, buổi đã ghi chú chưa. Chỉ xem, không sửa ở đây.`} />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
        {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && (dsCn ?? []).map((c) => <Link key={c.id} href={url({ cn: c.id })} className={`rounded-nho px-3 py-1.5 ${c.id === cnId ? "bg-nhan-nhat font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}`}>{c.ten}</Link>)}
        <Link href={url({ ngay: congNgay(ngay, -1) })} className={nut}><ChevronLeft size={14} aria-hidden />Hôm trước</Link>
        <form action="/lich-hen/khach-da-ve" className="inline-flex items-center gap-2">
          <input type="date" name="ngay" defaultValue={ngay} max={homNay} className="rounded-nho border border-vien-dam bg-transparent px-2.5 py-1.5" aria-label="Chọn ngày" />
          <input type="hidden" name="cn" value={cnId} />
          {chiThieu && <input type="hidden" name="thieu" value="1" />}
          <button className={nut}>Xem</button>
        </form>
        {ngay < homNay && <Link href={url({ ngay: congNgay(ngay, 1) })} className={nut}>Hôm sau<ChevronRight size={14} aria-hidden /></Link>}
        {ngay !== homNay && <Link href={url({ ngay: homNay })} className={nut}>Hôm nay</Link>}
        <Link href={url({ thieu: chiThieu ? "" : "1" })} aria-pressed={chiThieu} className={`rounded-nho border px-2.5 py-1.5 ${chiThieu ? "border-loi bg-loi-nen font-medium text-loi" : "border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>Chỉ khách còn thiếu ({dem.thieu})</Link>
      </div>
      <p className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-muc-3 tabular-nums" aria-live="polite">
        <span>Đã về <b className="font-semibold text-muc">{tatCa.length}</b> khách</span>
        <span>Chưa hẹn lại <b className="font-semibold text-loi">{dem.chuaHen}</b></span>
        <span>Thiếu ghi chú <b className="font-semibold text-loi">{dem.ghiChu}</b></span>
        <span>Còn nợ <b className="font-semibold text-loi">{dem.no}</b></span>
        <span>Chưa có hoá đơn trong ngày <b className="font-semibold text-canh-bao">{dem.chuaHd}</b></span>
      </p>
      <Bang noi cot={cot} duLieu={ds} khoa={(d) => d.khachId} trong={chiThieu ? "Không còn khách nào thiếu trong ngày." : "Chưa có khách nào hoàn thành trong ngày."} />
    </>
  );
}

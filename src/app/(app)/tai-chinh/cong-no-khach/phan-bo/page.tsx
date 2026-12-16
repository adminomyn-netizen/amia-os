import { coQuyen } from "@/lib/quyen";
import Link from "next/link";
import { redirect } from "next/navigation";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { NHAN_TINH_TRANG_THE } from "@/lib/the-loc";
import { docDanhGiaNo, NHAN_DANH_GIA, type DanhGiaNo } from "@/lib/cong-no-danh-gia";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { TabCongNo, TIEU_DE_CONG_NO } from "../TabCongNo";
import { docCongNoPhanBo, docLocPhanBo, LOC_PHAN_BO, type DongPhanBo } from "@/lib/cong-no-phan-bo";

/** Báo cáo công nợ phải thu & phân bổ doanh thu theo khách (yêu cầu chị Dung 08/12/2026).
 *  Mỗi khách: tổng đơn, đã thu, còn nợ, buổi đã làm, doanh thu đã phân bổ cho buổi đã làm, doanh thu chưa phân bổ (buổi khách đã mua chưa làm).
 *  Bấm tên khách để xem chi tiết từng thẻ liệu trình và từng hoá đơn còn nợ. */
export default async function TrangCongNoPhanBo({ searchParams }: { searchParams: Promise<{ q?: string; loc?: string; cn?: string; kh?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  const sp = await searchParams;
  const db = sb();
  const loc = docLocPhanBo(sp.loc), q = (sp.q ?? "").trim().slice(0, 80);
  const cn = nd.chiNhanhId ?? (sp.cn || null);
  const [kq, { data: dsCn }] = await Promise.all([
    docCongNoPhanBo(db, { cn, q, loc }),
    nd.chiNhanhId ? Promise.resolve({ data: [] as { id: string; ten: string }[] }) : db.from("chi_nhanh").select("id, ten").order("thu_tu").order("ma"),
  ]);
  // Chị Dung 16/12: tìm ra đúng 1 khách thì mở thẳng Báo cáo 1 (mẫu kế toán), không phải bấm chọn khách.
  if (q && !sp.kh && kq.dong.length === 1) redirect(`/tai-chinh/cong-no-khach/chi-tiet?khach=${kq.dong[0].khach_id}&q=${encodeURIComponent(q)}${sp.cn ? `&cn=${encodeURIComponent(sp.cn)}` : ""}`);
  const t = kq.tong;
  const tham = (them: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ q: q || undefined, loc: loc === "no_hoac_pb" ? undefined : loc, cn: sp.cn || undefined, ...them })) if (v) u.set(k, v);
    const s = u.toString();
    return `/tai-chinh/cong-no-khach/phan-bo${s ? `?${s}` : ""}`;
  };
  const chiTiet = sp.kh && /^[0-9a-f-]{36}$/i.test(sp.kh) ? await docChiTiet(db, sp.kh, cn) : null;

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe={TIEU_DE_CONG_NO}
        phu="Mỗi khách: tổng đơn đã mua, đã thu, còn nợ, số buổi đã làm, doanh thu đã phân bổ cho các buổi đã làm và doanh thu chưa phân bổ (buổi khách đã mua nhưng chưa làm).">
        <NutXuatExcel loai="cong-no-phan-bo" ten="công nợ và phân bổ doanh thu" tham={{ q: q || undefined, loc, cn: sp.cn || undefined }} />
      </TieuDeNoi>
      <TabCongNo dang="khach" />

      <form action="/tai-chinh/cong-no-khach/phan-bo" className="mb-5 flex flex-wrap gap-2.5">
        <input name="q" defaultValue={q} placeholder="Tìm tên, mã khách, số điện thoại" className="h-11 w-full max-w-xs rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px] outline-none focus:border-nhan" />
        <select name="loc" defaultValue={loc} aria-label="Lọc khách" className="h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px]">
          {LOC_PHAN_BO.map((l) => <option key={l.ma} value={l.ma}>{l.ten}</option>)}
        </select>
        {!nd.chiNhanhId && (
          <select name="cn" defaultValue={sp.cn ?? ""} aria-label="Chi nhánh" className="h-11 rounded-nho border border-vien-dam bg-giay-sang px-3 text-[14px]">
            <option value="">Tất cả chi nhánh</option>
            {(dsCn ?? []).map((c) => <option key={c.id} value={c.id}>{c.ten}</option>)}
          </select>
        )}
        <button className="h-11 rounded-nho border border-vien-dam px-4 text-[14px] text-muc-2 hover:bg-giay-tram">Xem</button>
      </form>

      <HangChiSo muc={[
        { nhan: "Tổng đơn", so: tienVN(t.tong_don), ghiChu: `${soVN(kq.so_khach)} khách` },
        { nhan: "Đã thu", so: tienVN(t.da_thu), ghiChu: t.xoa_no ? `đã xoá nợ ${tienVN(t.xoa_no)}` : "không kể trả bằng thẻ tiền" },
        { nhan: "Còn nợ", so: tienVN(t.con_no), ghiChu: "khách còn nợ AMIA" },
        { nhan: "Buổi đã làm", so: soVN(t.buoi_da_lam), ghiChu: `còn ${soVN(t.buoi_con)} buổi chưa làm` },
      ]} />
      <div className="mt-3" />
      <HangChiSo muc={[
        { nhan: "Doanh thu đã phân bổ", so: tienVN(t.da_phan_bo), ghiChu: "buổi đã làm × giá 1 buổi" },
        { nhan: "Doanh thu chưa phân bổ", so: tienVN(t.chua_phan_bo), ghiChu: "buổi còn × giá 1 buổi (thẻ còn dùng)" },
        { nhan: "Thẻ hết hạn / khoá còn buổi", so: tienVN(t.het_han), ghiChu: "không cộng vào chưa phân bổ" },
        { nhan: "Số dư thẻ tiền", so: tienVN(t.du_the_tien), ghiChu: t.the_khong_gh ? `+ ${soVN(t.the_khong_gh)} thẻ không giới hạn buổi` : "thẻ còn dùng" },
      ]} />

      {chiTiet && <ChiTietKhach ct={chiTiet} dongRa={tham({ kh: undefined })} />}

      <div className="mt-6" />
      <Bang<DongPhanBo> noi duLieu={kq.dong} khoa={(r) => r.khach_id} trong="Không có khách nào khớp bộ lọc."
        cot={[
          { nhan: "Khách", chinh: true, hienThi: (r) => <div><Link href={`/tai-chinh/cong-no-khach/chi-tiet?khach=${r.khach_id}${cn ? `&cn=${cn}` : ""}`} className="text-nhan-dam hover:underline">{r.ho_ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma} · {soVN(r.so_hd)} hoá đơn · <Link href={tham({ kh: r.khach_id })} scroll={false} className="hover:underline">phân bổ</Link></div></div> },
          { nhan: "Tổng đơn", phai: true, hienThi: (r) => tienVN(r.tong_don) },
          { nhan: "Đã thu", phai: true, hienThi: (r) => <div>{tienVN(r.da_thu)}{r.xoa_no > 0 && <div className="text-[12.5px] text-muc-3">xoá nợ {tienVN(r.xoa_no)}</div>}</div> },
          { nhan: "Còn nợ", phai: true, hienThi: (r) => <span className={r.con_no > 0 ? "font-semibold text-canh-bao" : "text-muc-3"}>{tienVN(r.con_no)}</span> },
          { nhan: "Buổi đã làm / còn", phai: true, hienThi: (r) => `${soVN(r.buoi_da_lam)} / ${soVN(r.buoi_con)}` },
          { nhan: "Đã phân bổ", phai: true, hienThi: (r) => tienVN(r.da_phan_bo) },
          { nhan: "Chưa phân bổ", phai: true, hienThi: (r) => <div>{tienVN(r.chua_phan_bo)}{r.het_han > 0 && <div className="text-[12.5px] text-muc-3">hết hạn/khoá {tienVN(r.het_han)}</div>}</div> },
          { nhan: "Thẻ tiền", phai: true, hienThi: (r) => <div>{r.du_the_tien ? tienVN(r.du_the_tien) : "—"}{r.the_khong_gh > 0 && <div className="text-[12.5px] text-muc-3">{r.the_khong_gh} thẻ không giới hạn</div>}</div> },
        ]} />
      {kq.so_khach > kq.dong.length && <p className="mt-3 text-[13px] text-muc-3">Đang hiện {soVN(kq.dong.length)}/{soVN(kq.so_khach)} khách (xếp theo còn nợ, rồi chưa phân bổ). Số tổng phía trên tính đủ mọi khách; tìm theo tên hoặc xuất Excel để xem hết.</p>}

      <div className="mt-6 rounded-nho border border-vien bg-giay-sang p-4 text-[13px] leading-relaxed text-muc-2">
        <p className="mb-1 font-semibold text-muc-1">Cách tính</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Tổng đơn</b>: tổng phải thu của các hoá đơn đã hoàn thành, trừ phần khách trả bằng thẻ tiền (tiền nạp thẻ đã tính khi mua thẻ, không tính 2 lần).</li>
          <li><b>Đã thu</b>: tiền mặt, chuyển khoản, quẹt thẻ đã thu (trừ tiền hoàn), không kể thẻ tiền. <b>Còn nợ</b> = Tổng đơn − Đã thu − Đã xoá nợ.</li>
          <li><b>Buổi đã làm</b>: buổi đã trừ trên thẻ liệu trình (gồm cả buổi đã dùng trước khi chuyển từ SalonHero), thẻ đã thu hồi không tính.</li>
          <li><b>Đã phân bổ</b> = buổi đã làm × giá 1 buổi của thẻ. <b>Chưa phân bổ</b> = buổi còn lại × giá 1 buổi, chỉ thẻ còn dùng được; thẻ hết hạn hoặc đang khoá ghi riêng.</li>
          <li>Mỹ phẩm và dịch vụ lẻ ghi nhận ngay khi bán, không phân bổ theo buổi. Thẻ không giới hạn buổi không có giá 1 buổi nên chỉ đếm số thẻ.</li>
        </ul>
      </div>
    </div>
  );
}

type TheCT = { id: string; ma: string | null; ten: string; hd: { id: string; ma: string; ngay: string } | null; tong: number; con: number; gia: number; tinh_trang: string; han: string | null };
type NoCT = { id: string; ma: string; ngay_hd: string; tong_phai_thu: number; da_thu: number; con_no: number; dg?: DanhGiaNo; gc?: { thuc_te: string | null; phuong_an: string | null } };

async function docChiTiet(db: ReturnType<typeof sb>, kh: string, cn: string | null) {
  let qt = db.from("v_the_khach").select("id, ma, goi_id, hoa_don_dong_id, so_buoi_tong, so_buoi_con, gia_tri_buoi, tinh_trang, trang_thai, han_dung, ngay_cap").eq("khach_id", kh).eq("loai", "lan").neq("trang_thai", "thu_hoi").order("ngay_cap", { ascending: false }).limit(300);
  let qn = db.from("hoa_don").select("id, ma, ngay_hd, tong_phai_thu, da_thu, con_no").eq("khach_id", kh).eq("trang_thai", "hoan_thanh").gt("con_no", 0).order("ngay_hd").limit(200);
  if (cn) { qt = qt.eq("chi_nhanh_id", cn); qn = qn.eq("chi_nhanh_id", cn); }
  const [{ data: the }, { data: no }, { data: khach }] = await Promise.all([qt, qn, db.from("khach_hang").select("ho_ten, ma").eq("id", kh).maybeSingle()]);
  const dongIds = [...new Set((the ?? []).map((t) => t.hoa_don_dong_id).filter(Boolean))] as string[];
  const goiIds = [...new Set((the ?? []).map((t) => t.goi_id).filter(Boolean))] as string[];
  const [{ data: dong }, { data: goi }] = await Promise.all([
    dongIds.length ? db.from("hoa_don_dong").select("id, ten, hoa_don_id").in("id", dongIds) : Promise.resolve({ data: [] as { id: string; ten: string; hoa_don_id: string }[] }),
    goiIds.length ? db.from("goi_the").select("id, ten").in("id", goiIds) : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
  ]);
  const hdIds = [...new Set((dong ?? []).map((d) => d.hoa_don_id))];
  const { data: hd } = hdIds.length ? await db.from("hoa_don").select("id, ma, ngay_hd").in("id", hdIds) : { data: [] as { id: string; ma: string; ngay_hd: string }[] };
  const mDong = new Map((dong ?? []).map((d) => [d.id, d])), mGoi = new Map((goi ?? []).map((g) => [g.id, g.ten])), mHd = new Map((hd ?? []).map((h) => [h.id, h]));
  const dsThe: TheCT[] = (the ?? []).map((t) => {
    const d = t.hoa_don_dong_id ? mDong.get(t.hoa_don_dong_id) : undefined, h = d ? mHd.get(d.hoa_don_id) : undefined;
    return { id: t.id ?? "", ma: t.ma, ten: (t.goi_id && mGoi.get(t.goi_id)) || d?.ten || "Thẻ liệu trình", hd: h ? { id: h.id, ma: h.ma, ngay: h.ngay_hd } : null, tong: Number(t.so_buoi_tong ?? 0), con: Number(t.so_buoi_con ?? 0), gia: Number(t.gia_tri_buoi ?? 0), tinh_trang: t.tinh_trang ?? "", han: t.han_dung };
  });
  const dsNo = (no ?? []) as NoCT[];
  if (dsNo.length) {
    const [dg, { data: gc }] = await Promise.all([docDanhGiaNo(db, dsNo), db.from("cong_no_ghi_chu_kt").select("hoa_don_id, thuc_te, phuong_an").in("hoa_don_id", dsNo.map((n) => n.id))]);
    const mGc = new Map((gc ?? []).map((g) => [g.hoa_don_id, g]));
    for (const n of dsNo) { n.dg = dg.get(n.id); n.gc = mGc.get(n.id); }
  }
  return { kh, ten: khach?.ho_ten ?? "khách", maKh: khach?.ma ?? "", the: dsThe, no: dsNo };
}

function ChiTietKhach({ ct, dongRa }: { ct: Awaited<ReturnType<typeof docChiTiet>>; dongRa: string }) {
  const conDung = (s: string) => s === "hoat_dong" || s === "sap_het";
  const coGioiHan = (t: TheCT) => t.tong < 999999;
  return (
    <section className="mt-6 rounded-nho border border-vien-dam bg-giay-sang p-4" aria-label="Chi tiết khách">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-muc-1">Chi tiết: {ct.ten} {ct.maKh && <span className="font-normal text-muc-3">· {ct.maKh}</span>}</h2>
        <div className="flex gap-4 text-[13px]"><Link href={`/tai-chinh/cong-no-khach/chi-tiet?khach=${ct.kh}`} className="text-nhan-dam hover:underline">Xem theo mẫu kế toán</Link><Link href={`/khach-hang/${ct.kh}`} className="text-nhan-dam hover:underline">Hồ sơ khách</Link><Link href={dongRa} scroll={false} className="text-muc-3 hover:underline">Đóng</Link></div>
      </div>
      <p className="mb-2 text-[13px] font-semibold text-muc-2">Thẻ liệu trình ({ct.the.length})</p>
      <Bang<TheCT> duLieu={ct.the} khoa={(r) => r.id} trong="Khách chưa có thẻ liệu trình."
        cot={[
          { nhan: "Thẻ / gói", chinh: true, hienThi: (r) => <div><Link href={`/the/${r.id}`} className="text-nhan-dam hover:underline">{r.ten}</Link><div className="text-[12.5px] text-muc-3">{r.ma}{r.hd && <> · <Link href={`/hoa-don/${r.hd.id}`} className="hover:underline">{r.hd.ma}</Link> ngày {ngayVN(r.hd.ngay)}</>}</div></div> },
          { nhan: "Buổi đã làm / tổng", phai: true, hienThi: (r) => (coGioiHan(r) ? `${soVN(r.tong - r.con)} / ${soVN(r.tong)}` : "Không giới hạn") },
          { nhan: "Giá 1 buổi", phai: true, hienThi: (r) => (coGioiHan(r) ? tienVN(r.gia) : "—") },
          { nhan: "Đã phân bổ", phai: true, hienThi: (r) => (coGioiHan(r) ? tienVN((r.tong - r.con) * r.gia) : "—") },
          { nhan: "Chưa phân bổ", phai: true, hienThi: (r) => (!coGioiHan(r) ? "—" : conDung(r.tinh_trang) ? tienVN(r.con * r.gia) : r.con > 0 ? <span className="text-muc-3">{tienVN(r.con * r.gia)} (không tính)</span> : tienVN(0)) },
          { nhan: "Tình trạng", hienThi: (r) => <span className="text-[13px]">{NHAN_TINH_TRANG_THE[r.tinh_trang] ?? r.tinh_trang}{r.han && <span className="text-muc-3"> · hạn {ngayVN(r.han)}</span>}</span> },
        ]} />
      <p className="mb-2 mt-5 text-[13px] font-semibold text-muc-2">Hoá đơn còn nợ ({ct.no.length})</p>
      <Bang<NoCT> duLieu={ct.no} khoa={(r) => r.id} trong="Khách không còn nợ hoá đơn nào."
        cot={[
          { nhan: "Hoá đơn", chinh: true, hienThi: (r) => <Link href={`/hoa-don/${r.id}`} className="text-nhan-dam hover:underline">{r.ma}</Link> },
          { nhan: "Ngày", hienThi: (r) => ngayVN(r.ngay_hd) },
          { nhan: "Tổng phải thu", phai: true, hienThi: (r) => tienVN(r.tong_phai_thu) },
          { nhan: "Còn nợ", phai: true, hienThi: (r) => <span className="font-semibold text-canh-bao">{tienVN(r.con_no)}</span> },
          { nhan: "Đánh giá (dùng so với đã trả)", hienThi: (r) => (r.dg ? <div className="max-w-[360px]"><NhanTrangThai kieu={NHAN_DANH_GIA[r.dg.kieu].kieu}>{NHAN_DANH_GIA[r.dg.kieu].ten}</NhanTrangThai><div className="mt-1 text-[12.5px] text-muc-2">{r.dg.nhan}</div>{r.dg.chiTiet && <div className="text-[12.5px] text-muc-3">{r.dg.chiTiet}</div>}</div> : null) },
          { nhan: "Ghi chú kế toán", hienThi: (r) => (r.gc ? <div className="max-w-[320px] text-[12.5px]">{r.gc.thuc_te && <div className="whitespace-pre-line text-muc-2"><b>Thực tế:</b> {r.gc.thuc_te}</div>}{r.gc.phuong_an && <div className="whitespace-pre-line text-muc-2"><b>Phương án:</b> {r.gc.phuong_an}</div>}</div> : <span className="text-[12.5px] text-muc-3">—</span>) },
        ]} />
    </section>
  );
}

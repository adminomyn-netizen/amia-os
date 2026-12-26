import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { chiDoanhSoCuaMinh } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { congNgay, homNayHCM, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { gomPheu, tiLe, tongPheu, type DongPheu, type NhomPheu } from "@/lib/pheu-lead";
import { choDep, tomTatVanHanh, tinhTraLoi, type TinGon } from "@/lib/social-hub";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { MucTrang } from "@/components/ui/MucTrang";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { Bang, type Cot } from "@/components/ui/Table";
import { ChonKhoangNgay } from "@/components/trang-chu/ChonKhoangNgay";
import { CanhBaoDongBo } from "@/components/marketing/CanhBaoDongBo";
import { ThanhSocial } from "@/components/social/ThanhSocial";

const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const TRANG = 1000;
const CHUA = "Chưa có dữ liệu";
const pt = (a: number, b: number) => { const t = tiLe(a, b); return t == null ? "–" : `${Math.round(t * 100)}%`; };
const oBuoc = (so: number, lead: number) => <>{soVN(so)} <span className="text-muc-3">· {pt(so, lead)}</span></>;
/** Đầu ngày giờ VN (UTC+7) của ngày YYYY-MM-DD, dạng ISO. */
const dauNgayVN = (d: string) => new Date(`${d}T00:00:00+07:00`).toISOString();

/** Hiệu quả theo nguồn (Social Hub đợt 1, CHỈ ĐỌC). Hai góc:
 *  - Vận hành: hội thoại fanpage mới trong kỳ, có SĐT, thành lead, phản hồi đầu, đang chờ trả lời (hop_thu_*).
 *  - Kinh doanh: lead → đặt lịch → đến → mua → thực thu theo nguồn, cùng nguồn số với Phễu Lead (bc_pheu_lead, tính theo ngày lead phát sinh).
 *  Chi phí, CPL, ROAS không làm lại ở đây: xem ở Phễu Lead (đã chia chi phí theo chi nhánh). Quyền xem thực thu y như Phễu Lead. */
export default async function TrangHieuQuaNguon({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; cn?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, hom = homNayHCM();
  let tu = NGAY.test(sp.tu ?? "") ? sp.tu! : `${hom.slice(0, 8)}01`;
  let den = NGAY.test(sp.den ?? "") ? sp.den! : hom;
  if (tu > den) [tu, den] = [den, tu];
  const dsCn = nd.chiNhanhId ? [] : await chiNhanhHoatDong().catch(() => []);
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : null);
  const db = sb();
  // Tư vấn chỉ thấy lead mình phụ trách; vai không xem số tổng (Marketing…) ẩn thực thu — giống hệt Phễu Lead.
  const chiMinh = chiDoanhSoCuaMinh(nd) && nd.vaiTro === "tu_van";
  const anThu = chiDoanhSoCuaMinh(nd) && !chiMinh;

  const layHet = async <T,>(q: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => {
    const ra: T[] = [];
    for (let i = 0; ; i += TRANG) { const { data, error } = await q(i, i + TRANG - 1); if (error) throw new Error(error.message); ra.push(...(data ?? [])); if ((data ?? []).length < TRANG) return ra; }
  };
  const tuIso = dauNgayVN(tu), denIso = dauNgayVN(congNgay(den, 1));
  const qht = () => { const q = db.from("hop_thu_hoi_thoai").select("id, sdt, lead_id, khach_id, chi_nhanh_id"); return cn ? q.or(`chi_nhanh_id.is.null,chi_nhanh_id.eq.${cn}`) : q; };
  const [dongTatCa, { data: nguon }, hts, tin] = await Promise.all([
    layHet((a, b) => db.rpc("bc_pheu_lead", { p_tu: tu, p_den: den, p_cn: cn ?? undefined }).order("lead_id").range(a, b)),
    db.from("nguon_lead").select("id, ten").order("thu_tu"),
    layHet((a, b) => qht().order("id").range(a, b)),
    layHet((a, b) => db.from("hop_thu_tin").select("hoi_thoai_id, huong, tao_luc").lt("tao_luc", denIso).order("id").range(a, b)) as Promise<TinGon[]>,
  ]);
  const idHt = new Set(hts.map((h) => h.id));
  const tinPham = tin.filter((t) => idHt.has(t.hoi_thoai_id));
  const vh = tomTatVanHanh(tinPham, tuIso, denIso);
  const htTheo = new Map(hts.map((h) => [h.id, h]));
  const moi = vh.hoiThoaiMoi.map((id) => htTheo.get(id)!).filter(Boolean);
  const coSdt = moi.filter((h) => h.sdt).length, thanhLead = moi.filter((h) => h.lead_id).length;
  const dangCho = [...tinhTraLoi(tinPham).values()].filter((t) => t.chuaTraLoi).length;
  const coTin = tinPham.length > 0;

  const leadMoi = dongTatCa.filter((d) => !d.la_khach_cu);
  const ds: DongPheu[] = chiMinh ? (leadMoi as DongPheu[]).filter((d) => d.owner_id === nd.nhanVienId) : leadMoi;
  const tong = tongPheu(ds, 0);
  const theoNguon = gomPheu(ds, (d) => d.nguon_id);
  const tenNguon = new Map((nguon ?? []).map((n) => [n.id, n.ten]));
  const cot: Cot<NhomPheu>[] = [
    { nhan: "Nguồn", chinh: true, hienThi: (r) => (r.khoa ? tenNguon.get(r.khoa) ?? "?" : <span className="text-muc-3">Chưa gắn</span>) },
    { nhan: "Lead", hienThi: (r) => soVN(r.lead), phai: true },
    { nhan: "Đặt lịch", hienThi: (r) => oBuoc(r.datLich, r.lead), phai: true },
    { nhan: "Đã đến", hienThi: (r) => oBuoc(r.daDen, r.lead), phai: true },
    { nhan: "Mua", hienThi: (r) => oBuoc(r.mua, r.lead), phai: true },
    ...(anThu ? [] : [{ nhan: "Thực thu", hienThi: (r: NhomPheu) => tienVN(r.doanhThu), phai: true }]),
    { nhan: "Phản hồi đầu (trung vị)", hienThi: (r) => (r.phanHoiTrungVi == null ? CHUA : choDep(r.phanHoiTrungVi)), phai: true },
  ];
  const goc = `/marketing/hop-thu/hieu-qua?cn=${cn ?? ""}`;

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing", nhan: "Marketing" }} tieuDe="Hiệu quả theo nguồn" phu="Từ tin nhắn tới tiền thật: hội thoại → lead → hẹn → đến → mua → thực thu. Chỉ đọc." />
      <ThanhSocial dang="hieu-qua" />
      {dsCn.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2 text-[13px]">
          {[{ id: "", ten: "Mọi chi nhánh" }, ...dsCn].map((c) => (
            <Link key={c.id} href={`/marketing/hop-thu/hieu-qua?tu=${tu}&den=${den}${c.id ? `&cn=${c.id}` : ""}`} aria-current={(cn ?? "") === c.id ? "true" : undefined}
              className={`inline-flex h-8 items-center rounded-tag border px-3 ${(cn ?? "") === c.id ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>
          ))}
        </div>
      )}
      <div className="mt-2"><ChonKhoangNgay goc={goc} tu={tu} den={den} /></div>
      <p className="-mt-3 mb-4 text-[12.5px] text-muc-3">Từ {ngayVN(tu)} đến {ngayVN(den)}. Lead tính theo ngày phát sinh, chỉ lead mới (cơ hội khách cũ xem ở Phễu Lead). Số chưa có nguồn ghi &quot;{CHUA}&quot;, không ghi 0.</p>
      <CanhBaoDongBo />

      <div className="space-y-6">
        <MucTrang noi tieuDe="Vận hành tin nhắn fanpage" phai={<span className="text-muc-3">Messenger qua Pancake</span>}>
          <HangChiSo muc={[
            { nhan: "Hội thoại mới", so: coTin ? soVN(moi.length) : CHUA, ghiChu: "tin đầu tiên nằm trong kỳ" },
            { nhan: "Có SĐT", so: coTin ? `${soVN(coSdt)} · ${pt(coSdt, moi.length)}` : CHUA },
            { nhan: "Thành lead", so: coTin ? `${soVN(thanhLead)} · ${pt(thanhLead, moi.length)}` : CHUA },
            { nhan: "Trang phản hồi đầu (gồm tin tự động)", so: vh.phanHoiTrungViPhut == null ? CHUA : choDep(vh.phanHoiTrungViPhut), ghiChu: `trung vị, ${soVN(vh.daTraLoi)} hội thoại; chưa tách được tin người trả lời` },
          ]} />
          <p className="mt-3 text-[13px] text-muc-2">Đang chờ trả lời (tin cuối là của khách, mọi thời điểm; Hộp thư lọc 30 ngày): <b className="tabular-nums">{soVN(dangCho)}</b> · <Link href="/marketing/hop-thu?loc=chua_tra_loi" className="text-nhan-dam underline-offset-4 hover:underline">mở danh sách</Link></p>
          <p className="mt-1 text-[12px] text-muc-3">Bình luận, Zalo OA, TikTok, Instagram: {CHUA} (chưa đồng bộ). Lượt xem, tiếp cận bài viết: {CHUA}.</p>
        </MucTrang>

        <MucTrang noi tieuDe="Lead → hẹn → đến → mua → thực thu">
          <HangChiSo muc={[
            { nhan: "Lead mới", so: soVN(tong.lead) },
            { nhan: "Đặt lịch", so: `${soVN(tong.datLich)} · ${pt(tong.datLich, tong.lead)}` },
            { nhan: "Đã đến", so: `${soVN(tong.daDen)} · ${pt(tong.daDen, tong.lead)}` },
            { nhan: "Mua", so: `${soVN(tong.mua)} · ${pt(tong.mua, tong.lead)}` },
          ]} />
          {!anThu && <p className="mt-3 text-[13px] text-muc-2">Thực thu từ các lead này: <b className="tabular-nums">{tienVN(tong.doanhThu)}</b> <span className="text-muc-3">(tiền đã thu thật, trừ hoàn; không phải doanh số hoá đơn)</span></p>}
          {chiMinh && <p className="mt-2 text-[12.5px] text-muc-3">Bạn đang xem lead mình phụ trách.</p>}
        </MucTrang>

        <MucTrang noi tieuDe="Theo nguồn" phai={<Link href={`/marketing/pheu?tu=${tu}&den=${den}${cn ? `&cn=${cn}` : ""}`} className="text-nhan-dam underline-offset-4 hover:underline">Chi phí, CPL, ROAS ở Phễu Lead →</Link>}>
          <Bang noi cot={cot} duLieu={theoNguon} khoa={(r) => r.khoa || "chua-gan"} trong="Chưa có lead nào trong kỳ." />
        </MucTrang>
      </div>
    </div>
  );
}

import Link from "next/link";
import { CalendarClock, ExternalLink, Lightbulb, MessageSquareText, Package, Receipt, Search, SlidersHorizontal, UserRound } from "lucide-react";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { boDau, buoiConLai, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { NHAN_TRANG_THAI_LICH } from "@/lib/khach";
import { coCot0442, coNoiKhachTay } from "@/lib/hop-thu";
import { anSdt, bayGioMs, cheSdtTrongChu, choDep, chuCaiDau, gioNgan, goiYViecTiep, laMaLoc, locHopThu, LOC_HOP_THU, soMau, tinhTraLoi, type DongHopThu, type TinGon } from "@/lib/social-hub";
import { CanhBaoDongBo } from "@/components/marketing/CanhBaoDongBo";
import { OTraLoi } from "@/components/hop-thu/OTraLoi";
import { HopThuTrucTiep } from "@/components/hop-thu/HopThuTrucTiep";
import { NutNhanh } from "@/components/lich-hen/NutNhanh";
import { ThanhSocial } from "@/components/social/ThanhSocial";
import { NoiKhachTay } from "@/components/social/NoiKhachTay";
import { danhDauDaDoc, goKhachTay, noiKhachTay, taoLeadTuHoiThoai, traLoiKhach } from "./actions";

const PANCAKE_PAGE = "125397971450402";
const linkPancake = (ma: string) => `https://pancake.vn/${PANCAKE_PAGE}?c_id=${encodeURIComponent(ma)}`;
const LO = 150;
const NGAY_XET = 30;
/** Màu ảnh đại diện (chữ cái) theo bảng sắc AMIA. */
const MAU_ANH = ["bg-sac-luc-nen text-sac-luc", "bg-sac-xanh-nen text-sac-xanh", "bg-sac-tim-nen text-sac-tim", "bg-sac-cam-nen text-sac-cam", "bg-sac-hong-nen text-sac-hong", "bg-nhan-nhat text-nhan-dam"];
const NHAN_NHANH = ["tat_ca", "chua_tra_loi", "chua_doc"] as const;
const COT_LEAD = "id, ma, owner_id, giai_doan_id, nguon_id, nhu_cau, dich_vu_quan_tam, ket_qua, chi_nhanh_id, the_nguon, ad_id, ma_ngoai";

type The = { ten: string; mau?: string | null };
type HT = DongHopThu & {
  ma_ngoai: string; nguon: string | null; tin_cuoi_luc: string | null; chi_nhanh_id: string | null; khachChoTu: string | null; khach_tay?: boolean;
  the_ngoai?: The[] | null; nguoi_phan_cong?: string[] | null; bai_viet?: string | null; quang_cao_id?: string | null;
  /** Lead tìm được: lead_id đã nối, hoặc lead có ma_ngoai = mã hội thoại Pancake (máy đồng bộ lead ghi). */
  leadId: string | null;
  /** Tin cuối (trong 30 ngày) là của trang. Không có tin 30 ngày thì false (không ghi "Trang:" sai cho tin khách cũ). */
  trangTraCuoi: boolean;
};
type LeadNho = { id: string; ma: string; owner_id: string | null; giai_doan_id: string; nguon_id: string; nhu_cau: string | null; dich_vu_quan_tam: string | null; ket_qua: string; chi_nhanh_id: string; the_nguon: string[] | null; ad_id: string | null; ma_ngoai: string | null };
type Tin = { id: string; huong: string; noi_dung: string; trang_thai: string; tao_luc: string; nguoi_gui_ngoai?: string | null; tu_dong?: boolean | null; tep?: { loai: string; url: string }[] | null };
type SP = { c?: string; loc?: string; loai?: string; nguoi?: string; q?: string };

async function theoLo<T>(ids: string[], lay: (lo: string[]) => PromiseLike<{ data: T[] | null }>): Promise<T[]> {
  const ra: T[] = [];
  for (let i = 0; i < ids.length; i += LO) ra.push(...(((await lay(ids.slice(i, i + LO))).data) ?? []));
  return ra;
}

/** Hộp thư kiểu app chat (Social Hub, CHỈ ĐỌC Pancake): danh sách hội thoại · khung tin · thẻ hồ sơ khách + gợi ý việc tiếp.
 *  Dữ liệu do máy đồng bộ Pancake (máy chủ, giữ token) ghi vào hop_thu_*; trang không gọi Pancake. Cập nhật tức thì qua kênh Realtime 'hop-thu'.
 *  Người phụ trách = người tư vấn của lead (CRM AMIA). Cột của 0441/0442 dùng khi đã chạy, chưa chạy thì trang vẫn chạy bằng cột cũ. */
export default async function TrangHopThu({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const traLoiDuoc = coQuyen(nd, "mkt.sua");
  const sp = await searchParams;
  const chon = sp.c ?? "", loc = laMaLoc(sp.loc) ? sp.loc : "tat_ca", nguoi = sp.nguoi || null, q = (sp.q ?? "").slice(0, 60);
  const loai = sp.loai === "tin_rieng" || sp.loai === "binh_luan" ? sp.loai : null;
  const db = sb();
  const [co41, co42] = await Promise.all([coNoiKhachTay(), coCot0442()]);
  const cot = `id, kenh, ma_ngoai, nguon, ten_khach, tin_cuoi, tin_cuoi_luc, chua_doc, khach_id, lead_id, chi_nhanh_id, sdt${co41 ? ", khach_tay" : ""}${co42 ? ", loai, the_ngoai, nguoi_phan_cong, bai_viet, quang_cao_id" : ""}`;
  let qh = db.from("hop_thu_hoi_thoai").select(cot).order("tin_cuoi_luc", { ascending: false, nullsFirst: false }).limit(300);
  // Hội thoại đã gắn chi nhánh thì chỉ người chi nhánh đó (và người toàn công ty) thấy.
  if (nd.chiNhanhId) qh = qh.or(`chi_nhanh_id.is.null,chi_nhanh_id.eq.${nd.chiNhanhId}`);
  const { data: hts } = await qh;
  const goc = (hts ?? []) as unknown as Omit<HT, "owner_id" | "chuaTraLoi" | "khachChoTu" | "leadId" | "trangTraCuoi">[];

  if (goc.length === 0) {
    return (
      <div>
        <ThanhSocial dang="hop-thu" />
        <p className="chu-tieu-de py-12 text-center text-[22px] text-muc-3">Chưa có khách nào nhắn tới.</p>
        <p className="text-center text-[13px]"><Link href="/cai-dat/zalo-sms?tab=ket-noi" className="text-nhan-dam hover:underline">Kiểm tra kết nối kênh</Link></p>
      </div>
    );
  }

  // Chưa trả lời = tin cuối (trong 30 ngày) là của khách. Chỉ đọc cột gọn, theo lô id.
  const moc30 = new Date(bayGioMs() - NGAY_XET * 86400000).toISOString();
  const ids = goc.map((h) => h.id), tinGon: TinGon[] = [];
  for (let i = 0; i < ids.length; i += LO) {
    for (let t = 0; ; t += 1000) {
      const { data } = await db.from("hop_thu_tin").select("hoi_thoai_id, huong, tao_luc").in("hoi_thoai_id", ids.slice(i, i + LO)).gte("tao_luc", moc30).order("id").range(t, t + 999);
      tinGon.push(...(data ?? []));
      if ((data ?? []).length < 1000) break;
    }
  }
  const tl = tinhTraLoi(tinGon);
  // Nối CRM: lead đã nối (lead_id) + lead do máy đồng bộ tạo từ chính hội thoại này (lead.ma_ngoai = mã hội thoại Pancake, chứa PSID khách).
  // Hội thoại đã nối/gỡ bằng tay (0441) thì không đoán thêm.
  const idsLead = [...new Set(goc.map((h) => h.lead_id).filter((x): x is string => !!x))];
  const maChuaNoi = goc.filter((h) => !h.lead_id && !h.khach_tay).map((h) => h.ma_ngoai);
  const [l1, l2, { data: gds }] = await Promise.all([
    theoLo<LeadNho>(idsLead, (lo) => db.from("lead").select(COT_LEAD).in("id", lo) as unknown as PromiseLike<{ data: LeadNho[] | null }>),
    theoLo<LeadNho>(maChuaNoi, (lo) => db.from("lead").select(COT_LEAD).in("ma_ngoai", lo).order("thoi_diem_phat_sinh", { ascending: false }) as unknown as PromiseLike<{ data: LeadNho[] | null }>),
    db.from("lead_giai_doan").select("id, ten"),
  ]);
  const leadTheo = new Map<string, LeadNho>([...l1, ...l2].map((l) => [l.id, l]));
  const leadTheoMa = new Map<string, string>();
  for (const l of l2) if (l.ma_ngoai && !leadTheoMa.has(l.ma_ngoai)) leadTheoMa.set(l.ma_ngoai, l.id);
  const tenGd = new Map((gds ?? []).map((g) => [g.id, g.ten]));
  const ds: HT[] = goc.map((h) => {
    const t = tl.get(h.id), leadId = h.lead_id ?? leadTheoMa.get(h.ma_ngoai) ?? null;
    return { ...h, leadId, owner_id: leadId ? leadTheo.get(leadId)?.owner_id ?? null : null, chuaTraLoi: !!t?.chuaTraLoi, khachChoTu: t?.khachChoTu ?? null, trangTraCuoi: t?.tinCuoiHuong === "di" };
  });
  const idsNv = [...new Set(ds.map((h) => h.owner_id).filter((x): x is string => !!x))];
  const { data: nvs } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] };
  const tenNv = new Map((nvs ?? []).map((n) => [n.id, n.ho_ten]));
  // Lọc "chưa nối" theo lead tìm được (kể cả lead nối qua mã hội thoại).
  const dsLoc = ds.map((h) => ({ ...h, lead_id: h.leadId }));
  const loc1 = locHopThu(dsLoc, { loc, loai, nguoi, toi: nd.nhanVienId, q, boDau });
  const dang = ds.find((h) => h.id === chon) ?? null;
  const bayGio = bayGioMs();
  const dem = Object.fromEntries(LOC_HOP_THU.map((l) => [l.ma, locHopThu(dsLoc, { loc: l.ma, loai, nguoi, toi: nd.nhanVienId, q: null, boDau }).length]));
  const coBinhLuan = co42 && ds.some((h) => h.loai === "binh_luan");
  const giuLai = (them: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const v = { loc: loc === "tat_ca" ? null : loc, loai, nguoi, q: q || null, c: dang?.id ?? null, ...them };
    for (const [k, x] of Object.entries(v)) if (x) p.set(k, x);
    const s = p.toString();
    return `/marketing/hop-thu${s ? `?${s}` : ""}`;
  };
  const laNhanh = (m: string) => (NHAN_NHANH as readonly string[]).includes(m);
  const soLocPhu = (loc !== "tat_ca" && !laNhanh(loc) ? 1 : 0) + (loai ? 1 : 0) + (nguoi ? 1 : 0);

  let tin: Tin[] = [];
  if (dang) {
    const { data } = await db.from("hop_thu_tin").select(`id, huong, noi_dung, trang_thai, tao_luc${co42 ? ", nguoi_gui_ngoai, tu_dong, tep" : ""}`).eq("hoi_thoai_id", dang.id).order("tao_luc", { ascending: false }).limit(100);
    tin = ((data ?? []) as unknown as Tin[]).reverse();
  }
  const theCua = (h: HT): The[] => (h.the_ngoai?.length ? h.the_ngoai : (h.leadId ? leadTheo.get(h.leadId)?.the_nguon ?? [] : []).map((ten) => ({ ten })));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ThanhSocial dang="hop-thu" />
        <HopThuTrucTiep />
      </div>
      <CanhBaoDongBo ghiChuKhiChuaCo />

      <div className="the-noi grid overflow-hidden p-0 lg:h-[calc(100vh-190px)] lg:min-h-[560px] lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_300px] 2xl:grid-cols-[320px_minmax(0,1fr)_340px]">
        {/* ── Cột 1: danh sách hội thoại ── */}
        <nav aria-label="Danh sách hội thoại" className={`${dang ? "hidden lg:flex" : "flex"} min-h-0 flex-col border-vien lg:border-r`}>
          <div className="space-y-2 border-b border-vien p-3">
            <div className="flex items-center gap-2">
              <form method="get" action="/marketing/hop-thu" className="relative flex-1">
                {loc !== "tat_ca" && <input type="hidden" name="loc" value={loc} />}
                {loai && <input type="hidden" name="loai" value={loai} />}
                {nguoi && <input type="hidden" name="nguoi" value={nguoi} />}
                <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muc-3" />
                <input name="q" defaultValue={q} placeholder="Tìm tên, tin, 3 số cuối SĐT" aria-label="Tìm hội thoại" className="h-9 w-full rounded-nho border border-vien bg-giay pl-8 pr-2 text-[13.5px] text-muc" />
              </form>
              <details className="relative">
                <summary aria-label="Thêm bộ lọc" className={`flex h-9 cursor-pointer list-none items-center gap-1 rounded-nho border px-2.5 text-[13px] ${soLocPhu ? "border-nhan bg-nhan-nhat text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>
                  <SlidersHorizontal aria-hidden className="h-4 w-4" />{soLocPhu ? soLocPhu : ""}
                </summary>
                <div className="the-noi absolute right-0 z-20 mt-1 w-64 space-y-3 p-3 text-[13px]">
                  <MucLoc tieuDe="Trạng thái">
                    {LOC_HOP_THU.filter((l) => !laNhanh(l.ma)).map((l) => (
                      <LinkLoc key={l.ma} href={giuLai({ loc: loc === l.ma ? null : l.ma, c: null })} chon={loc === l.ma}>{l.nhan}<span className="text-muc-3">{dem[l.ma]}</span></LinkLoc>
                    ))}
                  </MucLoc>
                  {coBinhLuan && (
                    <MucLoc tieuDe="Loại">
                      <LinkLoc href={giuLai({ loai: loai === "tin_rieng" ? null : "tin_rieng", c: null })} chon={loai === "tin_rieng"}>Tin nhắn</LinkLoc>
                      <LinkLoc href={giuLai({ loai: loai === "binh_luan" ? null : "binh_luan", c: null })} chon={loai === "binh_luan"}>Bình luận</LinkLoc>
                    </MucLoc>
                  )}
                  {idsNv.length > 0 && (
                    <MucLoc tieuDe="Người tư vấn">
                      {idsNv.map((id) => <LinkLoc key={id} href={giuLai({ nguoi: nguoi === id ? null : id, c: null })} chon={nguoi === id}>{tenNv.get(id) ?? "?"}</LinkLoc>)}
                    </MucLoc>
                  )}
                  {soLocPhu > 0 && <Link href={giuLai({ loc: null, loai: null, nguoi: null, c: null })} className="block text-nhan-dam hover:underline">Bỏ lọc</Link>}
                </div>
              </details>
            </div>
            <div className="flex gap-1" role="group" aria-label="Lọc nhanh">
              {NHAN_NHANH.map((m) => (
                <Link key={m} href={giuLai({ loc: m === "tat_ca" ? null : m, c: null })} aria-current={loc === m ? "true" : undefined}
                  className={`inline-flex h-7 items-center gap-1 rounded-tag px-2.5 text-[12.5px] ${loc === m ? "bg-nhan font-medium text-giay" : "text-muc-2 hover:bg-giay-tram"}`}>
                  {LOC_HOP_THU.find((l) => l.ma === m)?.nhan}{m !== "tat_ca" && dem[m] > 0 && <span className={loc === m ? "" : "text-muc-3"}>{dem[m]}</span>}
                </Link>
              ))}
            </div>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {loc1.map((h) => {
              const lead = h.leadId ? leadTheo.get(h.leadId) : null, the1 = theCua(h)[0], chon1 = h.id === dang?.id;
              const choPhut = h.chuaTraLoi && h.khachChoTu ? (bayGio - Date.parse(h.khachChoTu)) / 60000 : null;
              const choLau = choPhut !== null && choPhut >= 10;
              return (
                <li key={h.id}>
                  <Link href={giuLai({ c: h.id })} aria-current={chon1 ? "page" : undefined} className={`flex gap-3 border-l-2 px-3 py-2.5 ${chon1 ? "border-nhan bg-nhan-nhat" : "border-transparent hover:bg-giay-tram"}`}>
                    <AnhDaiDien ten={h.ten_khach} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`truncate text-[14px] text-muc ${h.chua_doc > 0 ? "font-semibold" : "font-medium"}`}>{h.ten_khach ?? "Khách chưa rõ tên"}</span>
                        <span className={`shrink-0 text-[11.5px] ${h.chua_doc > 0 ? "font-semibold text-nhan-dam" : "text-muc-3"}`}>{gioNgan(h.tin_cuoi_luc, bayGio)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`min-w-0 flex-1 truncate text-[13px] ${h.chua_doc > 0 ? "text-muc" : "text-muc-3"}`}>
                          {h.loai === "binh_luan" && <MessageSquareText aria-label="Bình luận" className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />}
                          {h.trangTraCuoi && h.tin_cuoi ? "Trang: " : ""}{h.tin_cuoi ? cheSdtTrongChu(h.tin_cuoi) : "Chưa có tin"}
                        </span>
                        {h.chua_doc > 0 && <span className="h-2.5 w-2.5 shrink-0 rounded-tag bg-nhan" aria-label={`${h.chua_doc} tin chưa đọc`} />}
                      </div>
                      {(choLau || lead || h.khach_id || the1) && (
                        <div className="mt-1 flex items-center gap-1.5 overflow-hidden text-[11.5px]">
                          {choLau && <span className="shrink-0 rounded-tag bg-canh-bao-nen px-1.5 font-medium text-canh-bao">Chờ {choDep(choPhut)}</span>}
                          {lead ? <span className="shrink-0 rounded-tag bg-giay-tram px-1.5 text-muc-2">{tenGd.get(lead.giai_doan_id) ?? "Lead"}</span> : h.khach_id ? <span className="shrink-0 rounded-tag bg-giay-tram px-1.5 text-muc-2">Khách cũ</span> : null}
                          {the1 && <span className="truncate text-muc-3"><span aria-hidden className="mr-1 inline-block h-1.5 w-1.5 rounded-tag bg-muc-3 align-middle" style={the1.mau ? { background: the1.mau } : undefined} />{the1.ten}</span>}
                        </div>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
            {loc1.length === 0 && <li className="px-3 py-10 text-center text-[13px] text-muc-3">Không có hội thoại nào khớp.</li>}
          </ul>
        </nav>

        {/* ── Cột 2: khung chat ── */}
        <section className={`${dang ? "flex" : "hidden lg:flex"} min-h-[60vh] min-w-0 flex-col bg-giay-sang lg:min-h-0`}>
          {!dang ? <div className="m-auto text-center text-[14px] text-muc-3">Chọn một hội thoại để xem tin.</div> : (
            <>
              <header className="flex items-center gap-3 border-b border-vien bg-giay px-4 py-2.5">
                <Link href={giuLai({ c: null })} className="text-[13px] text-muc-3 hover:text-muc lg:hidden" aria-label="Về danh sách">←</Link>
                <AnhDaiDien ten={dang.ten_khach} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px] font-semibold text-muc">{dang.ten_khach ?? "Khách chưa rõ tên"}</div>
                  <div className="truncate text-[12px] text-muc-3">
                    {dang.loai === "binh_luan" ? "Bình luận Facebook" : "Messenger"} · {dang.owner_id ? `Tư vấn: ${tenNv.get(dang.owner_id) ?? "?"}` : "Chưa giao người tư vấn"}
                    {dang.nguoi_phan_cong?.length ? ` · Pancake giao: ${dang.nguoi_phan_cong.join(", ")}` : ""}
                  </div>
                </div>
                {dang.chuaTraLoi && <span className="rounded-tag bg-canh-bao-nen px-2 py-0.5 text-[12px] font-medium text-canh-bao">Chưa trả lời</span>}
                {dang.nguon === "pancake" && (
                  <a href={linkPancake(dang.ma_ngoai)} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-nho border border-vien px-2.5 text-[13px] text-muc-2 hover:bg-giay-tram">
                    Pancake<ExternalLink aria-hidden className="h-3.5 w-3.5" />
                  </a>
                )}
              </header>
              {dang.loai === "binh_luan" && dang.bai_viet && <div className="border-b border-vien bg-giay px-4 py-2 text-[12.5px] text-muc-3">Bình luận trên bài: <span className="text-muc-2">{dang.bai_viet}</span></div>}
              <KhungTin tin={tin} co42={co42} />
              <div className="border-t border-vien bg-giay px-4 py-3">
                <OTraLoi hoiThoaiId={dang.id} chuaDoc={dang.chua_doc} duocTraLoi={traLoiDuoc} traLoi={traLoiKhach} daDoc={danhDauDaDoc} traLoiNgoai={dang.nguon === "pancake" ? linkPancake(dang.ma_ngoai) : undefined} />
              </div>
            </>
          )}
        </section>

        {/* ── Cột 3: hồ sơ khách (CRM) ── */}
        {dang && (
          <HoSoCanhChat ht={dang} lead={dang.leadId ? leadTheo.get(dang.leadId) ?? null : null} tenGd={tenGd} tenNv={tenNv} nd={nd} sanSang={co41}
            the={theCua(dang)} tinKhach={tin.filter((t) => t.huong === "den").slice(-5).map((t) => boDau(t.noi_dung))} bayGio={bayGio} />
        )}
      </div>
    </div>
  );
}

function AnhDaiDien({ ten, lon = false }: { ten: string | null; lon?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-hop font-semibold ${lon ? "h-12 w-12 text-[15px]" : "h-10 w-10 text-[13px]"} ${MAU_ANH[soMau(ten ?? "?", MAU_ANH.length)]}`}>
      {chuCaiDau(ten)}
    </span>
  );
}

function MucLoc({ tieuDe, children }: { tieuDe: string; children: React.ReactNode }) {
  return <div><div className="mb-1 text-[11.5px] font-medium uppercase tracking-wide text-muc-3">{tieuDe}</div><div className="flex flex-col">{children}</div></div>;
}
function LinkLoc({ href, chon, children }: { href: string; chon: boolean; children: React.ReactNode }) {
  return <Link href={href} aria-current={chon ? "true" : undefined} className={`flex items-center justify-between rounded-tag px-2 py-1 ${chon ? "bg-nhan-nhat font-medium text-nhan-dam" : "text-muc-2 hover:bg-giay-tram"}`}>{children}</Link>;
}

const ngayCua = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
const gioCua = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

/** Bong bóng tin: tin liền nhau cùng phía, cùng người, trong 5 phút gộp một cụm, giờ ghi dưới cụm. Phía trang ghi người trả lời
 *  (0442: tên nhân viên trên Pancake, hoặc "Tự động" khi là tin bot/kịch bản; chưa chạy 0442 thì ghi "Trang"). */
function KhungTin({ tin, co42 }: { tin: Tin[]; co42: boolean }) {
  if (!tin.length) return <div className="m-auto text-[14px] text-muc-3">Chưa có tin nào.</div>;
  const nguoiGui = (t: Tin) => (t.huong === "den" ? "" : !co42 ? "Trang" : t.tu_dong ? "Tự động" : t.nguoi_gui_ngoai || "Trang");
  const cungCum = (a: Tin, b: Tin) => a.huong === b.huong && nguoiGui(a) === nguoiGui(b) && ngayCua(a.tao_luc) === ngayCua(b.tao_luc) && Math.abs(Date.parse(b.tao_luc) - Date.parse(a.tao_luc)) <= 300000;
  return (
    <ol className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-4 py-3" aria-label="Tin nhắn">
      {tin.map((t, i) => {
        const truoc = tin[i - 1], sau = tin[i + 1];
        const ngayMoi = !truoc || ngayCua(truoc.tao_luc) !== ngayCua(t.tao_luc);
        const dauCum = !truoc || !cungCum(truoc, t), cuoiCum = !sau || !cungCum(t, sau);
        const di = t.huong === "di", anh = (t.tep ?? []).filter((x) => x.loai === "anh" && /^https:\/\//.test(x.url));
        return (
          <li key={t.id} className={dauCum ? "pt-2" : ""}>
            {ngayMoi && <div className="my-3 text-center text-[11.5px] text-muc-3">{ngayVN(ngayCua(t.tao_luc))}</div>}
            <div className={`flex ${di ? "justify-end" : "justify-start"}`}>
              <div className={`flex max-w-[75%] flex-col ${di ? "items-end" : "items-start"}`}>
                {anh.length > 0 && (
                  <div className="mb-1 flex flex-wrap gap-1">
                    {anh.slice(0, 4).map((a) => (
                      <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element -- ảnh khách gửi, URL Facebook CDN (không chứa token) */}
                        <img src={a.url} alt="Ảnh khách gửi" loading="lazy" referrerPolicy="no-referrer" className="h-28 w-28 rounded-vua border border-vien object-cover" />
                      </a>
                    ))}
                  </div>
                )}
                {!(anh.length && /^\[Ảnh\]$/.test(t.noi_dung)) && (
                  <div className={`whitespace-pre-wrap break-words rounded-vua px-3 py-2 text-[14px] leading-snug ${di ? (t.tu_dong ? "bg-giay-tram text-muc-2" : "bg-nhan text-giay") : "border border-vien bg-giay text-muc"}`}>{cheSdtTrongChu(t.noi_dung)}</div>
                )}
                {cuoiCum && (
                  <div className="mt-0.5 px-1 text-[11px] text-muc-3">
                    {di ? `${nguoiGui(t)} · ` : ""}{gioCua(t.tao_luc)}{di && t.trang_thai === "cho_gui" ? " · Chờ gửi" : di && t.trang_thai === "loi" ? " · Gửi lỗi" : ""}
                  </div>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TheHoSo({ icon: Icon, tieuDe, children }: { icon: typeof Package; tieuDe: string; children: React.ReactNode }) {
  return (
    <section className="rounded-vua border border-vien bg-giay p-3">
      <h3 className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-muc-2"><Icon aria-hidden className="h-4 w-4 text-muc-3" />{tieuDe}</h3>
      <div className="text-[13px] text-muc">{children}</div>
    </section>
  );
}
function Dong({ nhan, children }: { nhan: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-3 py-0.5"><dt className="shrink-0 text-muc-3">{nhan}</dt><dd className="min-w-0 text-right">{children}</dd></div>;
}

const KET_QUA: Record<string, string> = { open: "Đang chăm", won: "Đã mua", lost: "Mất" };

/** Hồ sơ cạnh chat (CRM): khách · gợi ý việc tiếp · lead · lịch hẹn · gói còn buổi · mua gần đây. Chỉ đọc khi mở một hội thoại.
 *  SĐT luôn che; số tiền chỉ người có quyền xem tiền; không hiện ghi chú khám/bệnh án. */
async function HoSoCanhChat({ ht, lead, tenGd, tenNv, nd, sanSang, the, tinKhach, bayGio }: {
  ht: HT; lead: LeadNho | null; tenGd: Map<string, string>; tenNv: Map<string, string>; nd: Awaited<ReturnType<typeof yeuCauQuyen>>; sanSang: boolean; the: The[]; tinKhach: string[]; bayGio: number;
}) {
  const db = sb();
  const xemTien = coQuyen(nd, "baocao.tien"), xemKhach = coQuyen(nd, "khach.xem");
  const taoLeadDuoc = coQuyen(nd, "lead.xu_ly") && nd.vaiTro !== "chi_xem";
  const bayGioIso = new Date(bayGio).toISOString();
  const theoKhach = [ht.khach_id ? `khach_id.eq.${ht.khach_id}` : "", ht.leadId ? `lead_id.eq.${ht.leadId}` : ""].filter(Boolean).join(",");
  const [{ data: kh }, { data: henToi }, { data: henCu }, { data: goi }, { data: hds }, { data: ng }, { data: lichSu }] = await Promise.all([
    ht.khach_id ? db.from("v_khach_hang").select("id, ma, ho_ten, dien_thoai, nguon, lan_den_cuoi, chi_12_thang, hang").eq("id", ht.khach_id).maybeSingle() : Promise.resolve({ data: null }),
    theoKhach ? db.from("lich_hen").select("bat_dau, trang_thai").or(theoKhach).eq("la_lich_su", false).gte("bat_dau", bayGioIso).not("trang_thai", "in", "(huy,khong_den)").order("bat_dau").limit(1).maybeSingle() : Promise.resolve({ data: null }),
    theoKhach ? db.from("lich_hen").select("bat_dau, trang_thai").or(theoKhach).eq("la_lich_su", false).lt("bat_dau", bayGioIso).order("bat_dau", { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
    ht.khach_id ? db.from("v_the_khach").select("id, goi_id, so_buoi_con, so_buoi_tong").eq("khach_id", ht.khach_id).eq("loai", "lan").in("tinh_trang", ["hoat_dong", "sap_het"]).gt("so_buoi_con", 0).limit(5) : Promise.resolve({ data: [] }),
    ht.khach_id ? db.from("hoa_don").select("id, ma, ngay_hd, tong_phai_thu").eq("khach_id", ht.khach_id).eq("trang_thai", "hoan_thanh").eq("la_so_du_dau", false).order("ngay_hd", { ascending: false }).limit(3) : Promise.resolve({ data: [] }),
    lead ? db.from("nguon_lead").select("ten").eq("id", lead.nguon_id).maybeSingle() : Promise.resolve({ data: null }),
    sanSang ? db.from("hop_thu_lien_ket" as never).select("hanh_dong, ly_do, luc").eq("hoi_thoai_id", ht.id).order("luc", { ascending: false }).limit(3) as unknown as Promise<{ data: { hanh_dong: string; ly_do: string; luc: string }[] | null }> : Promise.resolve({ data: null }),
  ]);
  const idsGoi = [...new Set((goi ?? []).map((g) => g.goi_id).filter(Boolean))] as string[];
  const idsHd = (hds ?? []).map((h) => h.id);
  const [{ data: goiTen }, { data: dongHd }] = await Promise.all([
    idsGoi.length ? db.from("goi_the").select("id, ten").in("id", idsGoi) : Promise.resolve({ data: [] }),
    idsHd.length ? db.from("hoa_don_dong").select("hoa_don_id, ten").in("hoa_don_id", idsHd).in("loai", ["dich_vu", "san_pham", "goi"]).limit(30) : Promise.resolve({ data: [] }),
  ]);
  const tenGoi = new Map((goiTen ?? []).map((g) => [g.id as string, g.ten as string]));
  const goiCon = (goi ?? []).map((g) => ({ ten: tenGoi.get(g.goi_id ?? "") ?? "Thẻ liệu trình", con: Number(g.so_buoi_con ?? 0), tong: g.so_buoi_tong == null ? null : Number(g.so_buoi_tong) }));
  const ngayChuaDen = kh?.lan_den_cuoi ? Math.floor((bayGio - Date.parse(kh.lan_den_cuoi)) / 86400000) : null;
  const goiY = goiYViecTiep({
    chuaTraLoi: ht.chuaTraLoi, phutCho: ht.khachChoTu ? (bayGio - Date.parse(ht.khachChoTu)) / 60000 : null,
    coSdt: !!(ht.sdt || kh?.dien_thoai), coKhach: !!kh, lead: lead ? { ketQua: lead.ket_qua, daDatLich: !!henToi || !!henCu } : null,
    henSapToi: henToi?.bat_dau ?? null, goiConBuoi: goiCon, ngayTuLanDenCuoi: ngayChuaDen, tinKhachGanDay: tinKhach,
  });
  const loai = kh ? "Khách cũ" : lead ? "Lead mới" : "Chưa xác định";

  return (
    <aside aria-label="Hồ sơ khách" className="min-h-0 space-y-2.5 overflow-y-auto border-vien bg-giay-tram p-3 lg:col-span-2 lg:border-t xl:col-span-1 xl:border-l xl:border-t-0">
      <section className="flex items-center gap-3 rounded-vua border border-vien bg-giay p-3">
        <AnhDaiDien ten={kh?.ho_ten ?? ht.ten_khach} lon />
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold text-muc">{kh?.ho_ten ?? ht.ten_khach ?? "Khách chưa rõ tên"}</div>
          <div className="text-[12.5px] text-muc-3">{loai}{kh ? ` · ${kh.ma}` : ""}{kh?.hang ? ` · ${kh.hang}` : ""}</div>
          <div className="text-[12.5px] text-muc-2">{anSdt(kh?.dien_thoai ?? ht.sdt) ?? "Chưa có SĐT"}</div>
        </div>
      </section>

      {goiY.length > 0 && (
        <section className="rounded-vua border border-vien bg-nhan-nhat p-3" aria-label="Gợi ý việc tiếp theo">
          <h3 className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-nhan-dam"><Lightbulb aria-hidden className="h-4 w-4" />Gợi ý việc tiếp</h3>
          <ul className="space-y-1 text-[13px] text-muc">
            {goiY.map((g) => <li key={g.ma} className="flex gap-1.5"><span aria-hidden className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-tag ${g.muc === "gap" ? "bg-canh-bao" : "bg-nhan"}`} />{g.chu}</li>)}
          </ul>
        </section>
      )}

      <TheHoSo icon={UserRound} tieuDe={lead ? `Lead ${lead.ma}` : "Lead"}>
        {lead ? (
          <dl>
            <Dong nhan="Giai đoạn">{tenGd.get(lead.giai_doan_id) ?? "?"} · {KET_QUA[lead.ket_qua] ?? lead.ket_qua}</Dong>
            <Dong nhan="Tư vấn">{lead.owner_id ? tenNv.get(lead.owner_id) ?? "?" : "Chưa giao"}</Dong>
            <Dong nhan="Nguồn">{ng?.ten ?? "?"}{lead.ad_id || ht.quang_cao_id ? " · từ quảng cáo" : ""}</Dong>
            {lead.dich_vu_quan_tam && <Dong nhan="Quan tâm">{lead.dich_vu_quan_tam}</Dong>}
          </dl>
        ) : <p className="text-muc-3">{ht.sdt ? "Có SĐT, chưa có lead." : "Chưa có SĐT, chưa có lead."}</p>}
        {the.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{the.slice(0, 4).map((t) => <span key={t.ten} className="inline-flex items-center gap-1 rounded-tag border border-vien px-1.5 text-[11.5px] text-muc-2"><span aria-hidden className="h-1.5 w-1.5 rounded-tag bg-muc-3" style={t.mau ? { background: t.mau } : undefined} />{t.ten}</span>)}</div>}
      </TheHoSo>

      <TheHoSo icon={CalendarClock} tieuDe="Lịch hẹn">
        {henToi ? <p><b className="font-medium">Sắp tới:</b> {ngayGioVN(henToi.bat_dau)} · {NHAN_TRANG_THAI_LICH[henToi.trang_thai] ?? henToi.trang_thai}</p> : <p className="text-muc-3">Chưa có hẹn sắp tới.</p>}
        {henCu && <p className="text-muc-3">Gần nhất: {ngayGioVN(henCu.bat_dau)} · {NHAN_TRANG_THAI_LICH[henCu.trang_thai] ?? henCu.trang_thai}</p>}
      </TheHoSo>

      {kh && (
        <TheHoSo icon={Package} tieuDe="Gói còn buổi">
          {goiCon.length ? <ul className="space-y-0.5">{goiCon.map((g, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{g.ten}</span><span className="shrink-0 font-medium">{buoiConLai(g.con, g.tong)}</span></li>)}</ul>
            : <p className="text-muc-3">Không còn gói đang dùng.</p>}
        </TheHoSo>
      )}

      {kh && (
        <TheHoSo icon={Receipt} tieuDe="Mua gần đây">
          {(hds ?? []).length ? (
            <ul className="space-y-1">
              {(hds ?? []).map((h) => {
                const mon = [...new Set((dongHd ?? []).filter((d) => d.hoa_don_id === h.id).map((d) => d.ten))];
                return (
                  <li key={h.id}>
                    <div className="flex justify-between gap-2"><span className="text-muc-3">{ngayVN(h.ngay_hd)}</span>{xemTien && <span className="font-medium">{tienVN(h.tong_phai_thu)}</span>}</div>
                    <div className="truncate text-[12.5px]">{mon.slice(0, 2).join(", ") || h.ma}{mon.length > 2 ? ` +${mon.length - 2}` : ""}</div>
                  </li>
                );
              })}
            </ul>
          ) : <p className="text-muc-3">Chưa có hoá đơn.</p>}
          <dl className="mt-1.5 border-t border-vien pt-1.5">
            <Dong nhan="Lần đến cuối">{kh.lan_den_cuoi ? ngayVN(kh.lan_den_cuoi) : "Chưa có"}</Dong>
            {xemTien && <Dong nhan="Chi 12 tháng">{tienVN(kh.chi_12_thang)}</Dong>}
          </dl>
        </TheHoSo>
      )}

      <div className="flex flex-col gap-2 px-1 text-[13px]">
        {kh && xemKhach && <Link href={`/khach-hang/${kh.id}`} className="text-nhan-dam hover:underline">Mở hồ sơ khách →</Link>}
        {lead && <Link href={`/marketing/lead/${lead.id}`} className="text-nhan-dam hover:underline">Mở lead {lead.ma} để đặt hẹn, nhắc việc →</Link>}
        {!lead && ht.sdt && !ht.khach_id && taoLeadDuoc && <NutNhanh chinh nhan="Tạo lead từ hội thoại" action={taoLeadTuHoiThoai} du={{ hoi_thoai_id: ht.id }} />}
        {taoLeadDuoc && <NoiKhachTay hoiThoaiId={ht.id} daCoKhach={!!ht.khach_id} sanSang={sanSang} noi={noiKhachTay} go={goKhachTay} />}
      </div>
      {lichSu && lichSu.length > 0 && (
        <div className="px-1 text-[12px] text-muc-3">
          <div className="mb-0.5 font-medium text-muc-2">Nhật ký nối / gỡ</div>
          <ul className="space-y-0.5">{lichSu.map((l) => <li key={l.luc}>{ngayGioVN(l.luc)} · {l.hanh_dong === "noi" ? "Nối" : "Gỡ"} · {l.ly_do}</li>)}</ul>
        </div>
      )}
    </aside>
  );
}

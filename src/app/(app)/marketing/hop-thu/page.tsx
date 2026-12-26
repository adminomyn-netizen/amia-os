import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { boDau, ngayGioVN, ngayVN, tienVN } from "@/lib/dinh-dang";
import { tenKenh } from "@/lib/tin-nhan";
import { NHAN_TRANG_THAI_LICH } from "@/lib/khach";
import { coNoiKhachTay } from "@/lib/hop-thu";
import { anSdt, bayGioMs, choDep, laMaLoc, locHopThu, LOC_HOP_THU, tinhTraLoi, type DongHopThu, type TinGon } from "@/lib/social-hub";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Chon } from "@/components/ui/Chon";
import { CanhBaoDongBo } from "@/components/marketing/CanhBaoDongBo";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { OTraLoi } from "@/components/hop-thu/OTraLoi";
import { TuLamMoi } from "@/components/hop-thu/TuLamMoi";
import { NutNhanh } from "@/components/lich-hen/NutNhanh";
import { ThanhSocial } from "@/components/social/ThanhSocial";
import { NoiKhachTay } from "@/components/social/NoiKhachTay";
import { danhDauDaDoc, goKhachTay, noiKhachTay, taoLeadTuHoiThoai, traLoiKhach } from "./actions";

const PANCAKE_PAGE = "125397971450402";
const linkPancake = (ma: string) => `https://pancake.vn/${PANCAKE_PAGE}?c_id=${encodeURIComponent(ma)}`;
const TEN_TRANG = "Fanpage AMIA";
const BUOC = ["Nối Zalo OA hoặc Messenger ở Cài đặt, Zalo OA và SMS.", "Khách nhắn vào trang, tin hiện ở danh sách bên trái.", "Bấm vào một hội thoại để xem và trả lời."];
const TT_TIN = { da_nhan: "", cho_gui: "Chờ gửi", da_gui: "Đã gửi", loi: "Gửi lỗi" } as const;
const LO = 150;
const NGAY_XET = 30;

type HT = DongHopThu & { ma_ngoai: string; nguon: string | null; tin_cuoi_luc: string | null; chi_nhanh_id: string | null; khachChoTu: string | null; khach_tay?: boolean };
type SP = { c?: string; loc?: string; kenh?: string; nguoi?: string; q?: string };

/** Hộp thư 3 cột (Social Hub đợt 1, CHỈ ĐỌC): danh sách hội thoại + lọc · khung tin · hồ sơ khách bên phải.
 *  Dữ liệu: hop_thu_hoi_thoai / hop_thu_tin do máy đồng bộ Pancake ghi (web không gọi Pancake, không có token ở trình duyệt).
 *  Người phụ trách = owner của lead đã nối (CRM AMIA); người được Pancake phân công chưa đồng bộ về. Gửi / phân công từ AMIA: đợt 2, chờ Sếp duyệt. */
export default async function TrangHopThu({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const traLoiDuoc = coQuyen(nd, "mkt.sua");
  const sp = await searchParams;
  const chon = sp.c ?? "", loc = laMaLoc(sp.loc) ? sp.loc : "tat_ca", kenh = sp.kenh || null, nguoi = sp.nguoi || null, q = (sp.q ?? "").slice(0, 60);
  const db = sb();
  let qh = db.from("hop_thu_hoi_thoai").select("*").order("tin_cuoi_luc", { ascending: false, nullsFirst: false }).limit(300);
  // Hội thoại đã gắn chi nhánh thì chỉ người chi nhánh đó (và người toàn công ty) thấy.
  if (nd.chiNhanhId) qh = qh.or(`chi_nhanh_id.is.null,chi_nhanh_id.eq.${nd.chiNhanhId}`);
  const [{ data: hts }, { data: kn }] = await Promise.all([qh, db.from("ket_noi_ben_thu_ba").select("kenh, trang_thai").in("kenh", ["zalo_oa", "messenger"])]);
  const goc = (hts ?? []) as unknown as Omit<HT, "owner_id" | "chuaTraLoi" | "khachChoTu">[];
  const daNoi = new Set((kn ?? []).filter((k) => k.trang_thai === "da_noi").map((k) => k.kenh));

  if (goc.length === 0) {
    return (
      <div>
        <TieuDeNoi tieuDe="Hộp thư" phu="Trả lời khách nhắn qua Zalo OA và Messenger ở một chỗ." />
        <ThanhSocial dang="hop-thu" />
        {daNoi.size === 0 ? (
          <section className="the-noi max-w-[560px] p-5 pt-6">
            <h2 className="nhan-muc">Bắt đầu trong 3 bước</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px] text-muc-2">{BUOC.map((b) => <li key={b}>{b}</li>)}</ol>
            <Link href="/cai-dat/zalo-sms?tab=ket-noi" className="nut-vang mt-5 inline-flex h-10 items-center rounded-nho px-4 text-[14px]">Tới phần kết nối</Link>
          </section>
        ) : <p className="chu-tieu-de py-12 text-center text-[24px] text-muc-3">Chưa có khách nào nhắn tới.</p>}
      </div>
    );
  }

  // Chưa trả lời = tin cuối là của khách (khác "chưa đọc"). Đọc tin theo lô id, mỗi lô tối đa 1000 dòng một trang.
  // Chỉ xét tin 30 ngày gần nhất (trang tự tải lại 15 giây/lần, Supabase gói nhỏ): khách chờ quá 30 ngày không tính "chưa trả lời".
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
  const idsLead = [...new Set(goc.map((h) => h.lead_id).filter((x): x is string => !!x))];
  const { data: leads } = idsLead.length ? await db.from("lead").select("id, ma, owner_id, giai_doan_id, nguon_id, nhu_cau, dich_vu_quan_tam, ket_qua, chi_nhanh_id").in("id", idsLead) : { data: [] };
  const leadTheo = new Map((leads ?? []).map((l) => [l.id, l]));
  const ds: HT[] = goc.map((h) => {
    const t = tl.get(h.id);
    return { ...h, owner_id: h.lead_id ? leadTheo.get(h.lead_id)?.owner_id ?? null : null, chuaTraLoi: !!t?.chuaTraLoi, khachChoTu: t?.khachChoTu ?? null };
  });
  const idsNv = [...new Set(ds.map((h) => h.owner_id).filter((x): x is string => !!x))];
  const { data: nvs } = idsNv.length ? await db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : { data: [] };
  const tenNv = new Map((nvs ?? []).map((n) => [n.id, n.ho_ten]));
  const loc1 = locHopThu(ds, { loc, kenh, nguoi, toi: nd.nhanVienId, q, boDau });
  const dang = ds.find((h) => h.id === chon) ?? null;
  const bayGio = bayGioMs();
  const dem = Object.fromEntries(LOC_HOP_THU.map((l) => [l.ma, locHopThu(ds, { loc: l.ma, kenh, nguoi, toi: nd.nhanVienId, q: null, boDau }).length]));
  const kenhCo = [...new Set(ds.map((h) => h.kenh))];
  const giuLai = (them: Record<string, string | null>) => {
    const p = new URLSearchParams();
    const v = { loc: loc === "tat_ca" ? null : loc, kenh, nguoi, q: q || null, c: dang?.id ?? null, ...them };
    for (const [k, x] of Object.entries(v)) if (x) p.set(k, x);
    const s = p.toString();
    return `/marketing/hop-thu${s ? `?${s}` : ""}`;
  };

  let tin: { id: string; huong: string; noi_dung: string; trang_thai: string; tao_luc: string }[] = [];
  if (dang) {
    const { data } = await db.from("hop_thu_tin").select("id, huong, noi_dung, trang_thai, tao_luc").eq("hoi_thoai_id", dang.id).order("tao_luc", { ascending: false }).limit(100);
    tin = (data ?? []).reverse();
  }

  return (
    <div>
      <TieuDeNoi tieuDe="Hộp thư" phu="Tin khách nhắn fanpage (Messenger qua Pancake) ở một chỗ, kèm hồ sơ khách. Chỉ đọc: trả lời trên Pancake. Trang tự cập nhật." />
      <ThanhSocial dang="hop-thu" />
      <CanhBaoDongBo ghiChuKhiChuaCo />
      <TuLamMoi />
      {/* Bộ lọc: nút lọc nhanh + kênh + người phụ trách + tìm. Lọc nằm trên địa chỉ trang (gửi link cho nhau được). */}
      <div className="mb-4 space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc nhanh">
          {LOC_HOP_THU.map((l) => (
            <Link key={l.ma} href={giuLai({ loc: l.ma === "tat_ca" ? null : l.ma, c: null })} aria-current={loc === l.ma ? "true" : undefined}
              className={`inline-flex h-8 items-center gap-1.5 rounded-tag border px-3 text-[13px] ${loc === l.ma ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>
              {l.nhan}<span className="tabular-nums text-muc-3">{dem[l.ma]}</span>
            </Link>
          ))}
        </div>
        <form method="get" action="/marketing/hop-thu" className="flex flex-wrap items-end gap-2 text-[13px]">
          {loc !== "tat_ca" && <input type="hidden" name="loc" value={loc} />}
          <label className="flex flex-col gap-1 text-muc-3">Kênh
            <Chon nho ten="kenh" giaTriMacDinh={kenh ?? ""} trong="Tất cả kênh" ariaLabel="Kênh" luaChon={kenhCo.map((k) => ({ gia_tri: k, nhan: `${tenKenh(k)} · ${TEN_TRANG}` }))} /></label>
          <label className="flex flex-col gap-1 text-muc-3">Người phụ trách
            <Chon nho ten="nguoi" giaTriMacDinh={nguoi ?? ""} trong="Mọi người" ariaLabel="Người phụ trách" luaChon={idsNv.map((id) => ({ gia_tri: id, nhan: tenNv.get(id) ?? "?" }))} /></label>
          <label className="flex min-w-[180px] flex-1 flex-col gap-1 text-muc-3">Tìm
            <input name="q" defaultValue={q} placeholder="Tên, nội dung, 3 số cuối SĐT" className="h-9 rounded-nho border border-vien bg-giay px-2 text-muc" /></label>
          <button type="submit" className="h-9 rounded-nho border border-vien px-3 text-muc-2 hover:bg-giay-tram">Lọc</button>
        </form>
        <p className="text-[12px] text-muc-3">Bình luận bài viết, Zalo OA, Instagram, TikTok: chưa đồng bộ về (đợt sau). Người phụ trách lấy theo lead đã nối; hội thoại chưa nối lead là &quot;chưa giao&quot;.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,1fr)_320px]">
        <nav aria-label="Danh sách hội thoại" className={`${dang ? "hidden lg:block" : ""} max-h-[72vh] overflow-y-auto border-vien lg:row-span-2 lg:border-r lg:pr-3 xl:row-span-1`}>
          <p className="mb-1 px-2 text-[12px] text-muc-3">{loc1.length} hội thoại</p>
          <ul className="divide-y divide-vien">
            {loc1.map((h) => (
              <li key={h.id}>
                <Link href={giuLai({ c: h.id })} aria-current={h.id === dang?.id ? "page" : undefined} className={`block px-2 py-3 hover:bg-giay-tram ${h.id === dang?.id ? "bg-nhan-nhat" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[14px] font-medium text-muc">{h.ten_khach ?? "Khách chưa rõ tên"}</span>
                    <span className="shrink-0 text-[11.5px] text-muc-3">{h.tin_cuoi_luc ? ngayGioVN(h.tin_cuoi_luc) : ""}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[13px] text-muc-3">{h.tin_cuoi ?? "Chưa có tin"}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11.5px] text-muc-3">
                    <span>{tenKenh(h.kenh)}</span>
                    <span className="rounded-tag bg-giay-tram px-1.5 py-0.5 font-medium text-muc-2">Tin riêng</span>
                    {h.chua_doc > 0 && <NhanTrangThai kieu="cho">{h.chua_doc} mới</NhanTrangThai>}
                    {h.chuaTraLoi && h.khachChoTu && <span className="rounded-tag bg-canh-bao-nen px-1.5 py-0.5 font-medium text-canh-bao">Chờ {choDep((bayGio - Date.parse(h.khachChoTu)) / 60000)}</span>}
                    {h.lead_id ? <span className="rounded-tag bg-nhan-nhat px-1.5 py-0.5 font-medium text-nhan-dam">Lead {leadTheo.get(h.lead_id)?.ma ?? ""}</span>
                      : h.khach_id ? <span className="rounded-tag bg-giay-tram px-1.5 py-0.5 font-medium text-muc-2">Khách</span> : null}
                    <span>{h.owner_id ? tenNv.get(h.owner_id) ?? "" : "Chưa giao"}</span>
                  </div>
                </Link>
              </li>
            ))}
            {loc1.length === 0 && <li className="px-2 py-8 text-center text-[13px] text-muc-3">Không có hội thoại nào khớp bộ lọc.</li>}
          </ul>
        </nav>

        <section className={`${dang ? "" : "hidden lg:block"} min-w-0`}>
          {!dang ? <p className="py-12 text-center text-[14px] text-muc-3">Chọn một hội thoại ở bên trái.</p> : (
            <div className="flex min-h-[50vh] flex-col">
              <div className="mb-3 border-b border-vien pb-3">
                <Link href={giuLai({ c: null })} className="text-[13px] text-muc-3 hover:text-muc lg:hidden">← Danh sách</Link>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[16px] font-medium text-muc">{dang.ten_khach ?? "Khách chưa rõ tên"}</span>
                  {dang.chuaTraLoi ? <NhanTrangThai kieu="cho">Chưa trả lời</NhanTrangThai> : <span className="text-[12px] text-muc-3">Đã trả lời</span>}
                </div>
                <div className="text-[12.5px] text-muc-3">{tenKenh(dang.kenh)} · {TEN_TRANG} · Tin riêng{dang.nguon === "pancake" ? " · qua Pancake" : daNoi.has(dang.kenh) ? "" : " · kênh chưa nối"}
                  {" · "}Phụ trách: {dang.owner_id ? tenNv.get(dang.owner_id) ?? "?" : "chưa giao"}</div>
              </div>
              <ul className="mb-3 max-h-[52vh] flex-1 space-y-2 overflow-y-auto">
                {tin.map((t, i) => {
                  const ngay = ngayVN(new Date(t.tao_luc).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }));
                  const ngayTruoc = i > 0 ? ngayVN(new Date(tin[i - 1].tao_luc).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })) : "";
                  return (
                    <li key={t.id}>
                      {ngay !== ngayTruoc && <div className="my-2 text-center text-[11.5px] text-muc-3">{ngay}</div>}
                      <div className={`flex ${t.huong === "di" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] rounded-nho px-3 py-2 text-[14px] ${t.huong === "di" ? "bg-nhan-nhat text-nhan-dam" : "bg-giay-tram text-muc"}`}>
                          <div className="whitespace-pre-wrap break-words">{t.noi_dung}</div>
                          <div className="mt-1 text-[11.5px] text-muc-3">{t.huong === "di" ? "Trang" : "Khách"} · {tenKenh(dang.kenh)} · {ngayGioVN(t.tao_luc)}{t.huong === "di" && t.trang_thai !== "da_gui" ? ` · ${TT_TIN[t.trang_thai as keyof typeof TT_TIN] || ""}` : ""}</div>
                        </div>
                      </div>
                    </li>
                  );
                })}
                {tin.length === 0 && <li className="py-8 text-center text-[14px] text-muc-3">Chưa có tin nào.</li>}
              </ul>
              {dang.nguon === "pancake" && (
                <div className="mb-3 rounded-nho border border-dashed border-vien p-3 text-[13px] text-muc-3" aria-label="Soạn tin từ AMIA (chưa bật)">
                  <div className="mb-2 text-muc-2">Đích: <b>{tenKenh(dang.kenh)} · {TEN_TRANG} · tin riêng</b></div>
                  <textarea disabled rows={2} placeholder="Gửi tin từ AMIA: chờ Sếp duyệt đợt 2" aria-label="Soạn tin (chưa bật)" className="w-full cursor-not-allowed rounded-nho border border-vien bg-giay-tram px-3 py-2" />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" disabled title="Chờ Sếp duyệt đợt 2" className="h-9 cursor-not-allowed rounded-nho border border-vien px-3 opacity-60">Gửi</button>
                    <button type="button" disabled title="Chờ Sếp duyệt đợt 2" className="h-9 cursor-not-allowed rounded-nho border border-vien px-3 opacity-60">Phân công</button>
                    <span>Gửi, phân công, gắn thẻ từ AMIA: chờ Sếp duyệt đợt 2. Hiện trả lời trên Pancake.</span>
                  </div>
                </div>
              )}
              <OTraLoi hoiThoaiId={dang.id} chuaDoc={dang.chua_doc} duocTraLoi={traLoiDuoc} traLoi={traLoiKhach} daDoc={danhDauDaDoc} traLoiNgoai={dang.nguon === "pancake" ? linkPancake(dang.ma_ngoai) : undefined} />
            </div>
          )}
        </section>

        {dang && <HoSoCanhChat ht={dang} lead={dang.lead_id ? leadTheo.get(dang.lead_id) ?? null : null} tenNv={tenNv} nd={nd} />}
      </div>
    </div>
  );
}

function Dong({ nhan, children }: { nhan: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-3 py-1.5 text-[13px]"><dt className="shrink-0 text-muc-3">{nhan}</dt><dd className="min-w-0 text-right text-muc">{children}</dd></div>;
}

type LeadNho = { id: string; ma: string; owner_id: string | null; giai_doan_id: string; nguon_id: string; nhu_cau: string | null; dich_vu_quan_tam: string | null; ket_qua: string; chi_nhanh_id: string };
const KET_QUA: Record<string, string> = { open: "Đang chăm", won: "Đã mua", lost: "Mất" };

/** Hồ sơ cạnh chat: chỉ dữ liệu CRM tối thiểu (không ghi chú khám/bệnh án). SĐT luôn che. Chi tiêu chỉ hiện với người xem được số tiền. */
async function HoSoCanhChat({ ht, lead, tenNv, nd }: { ht: HT; lead: LeadNho | null; tenNv: Map<string, string>; nd: Awaited<ReturnType<typeof yeuCauQuyen>> }) {
  const db = sb();
  const xemTien = coQuyen(nd, "baocao.tien"), xemKhach = coQuyen(nd, "khach.xem");
  const taoLeadDuoc = coQuyen(nd, "lead.xu_ly") && nd.vaiTro !== "chi_xem";
  const [{ data: kh }, { data: lich }, { data: gd }, { data: ng }, sanSang] = await Promise.all([
    ht.khach_id ? db.from("v_khach_hang").select("id, ma, ho_ten, dien_thoai, nguon, tao_luc, lan_den_cuoi, chi_12_thang, hang").eq("id", ht.khach_id).maybeSingle() : Promise.resolve({ data: null }),
    ht.khach_id || ht.lead_id
      ? db.from("lich_hen").select("bat_dau, trang_thai").or([ht.khach_id ? `khach_id.eq.${ht.khach_id}` : "", ht.lead_id ? `lead_id.eq.${ht.lead_id}` : ""].filter(Boolean).join(",")).eq("la_lich_su", false).order("bat_dau", { ascending: false }).limit(1).maybeSingle()
      : Promise.resolve({ data: null }),
    lead ? db.from("lead_giai_doan").select("ten").eq("id", lead.giai_doan_id).maybeSingle() : Promise.resolve({ data: null }),
    lead ? db.from("nguon_lead").select("ten").eq("id", lead.nguon_id).maybeSingle() : Promise.resolve({ data: null }),
    coNoiKhachTay(),
  ]);
  const { data: lichSu } = sanSang
    ? await db.from("hop_thu_lien_ket" as never).select("hanh_dong, ly_do, luc, nguoi_id").eq("hoi_thoai_id", ht.id).order("luc", { ascending: false }).limit(5) as unknown as { data: { hanh_dong: string; ly_do: string; luc: string; nguoi_id: string | null }[] | null }
    : { data: null };
  const loai = kh ? "Khách cũ (đã có hồ sơ)" : lead ? "Lead, chưa thành khách" : "Chưa xác định";
  return (
    <aside aria-label="Hồ sơ khách" className="the-noi h-fit p-4 lg:col-start-2 xl:col-start-3 xl:row-start-1">
      <h2 className="nhan-muc mb-2">Hồ sơ khách</h2>
      <dl className="divide-y divide-vien">
        <Dong nhan="Loại">{loai}</Dong>
        {kh && <Dong nhan="Khách">{kh.ho_ten} · {kh.ma}</Dong>}
        <Dong nhan="SĐT">{anSdt(kh?.dien_thoai ?? ht.sdt) ?? "Chưa có"}</Dong>
        <Dong nhan="Nguồn đầu">{kh?.nguon ?? "Chưa có dữ liệu"}</Dong>
        {lead && <Dong nhan="Lead">{lead.ma} · {KET_QUA[lead.ket_qua] ?? lead.ket_qua}</Dong>}
        {lead && <Dong nhan="Giai đoạn">{gd?.ten ?? "?"}</Dong>}
        {lead && <Dong nhan="Nguồn lead">{ng?.ten ?? "?"}</Dong>}
        <Dong nhan="Người tư vấn">{lead?.owner_id ? tenNv.get(lead.owner_id) ?? "?" : "Chưa giao"}</Dong>
        <Dong nhan="Nhu cầu">{lead?.dich_vu_quan_tam || lead?.nhu_cau?.slice(0, 80) || "Chưa ghi"}</Dong>
        <Dong nhan="Lịch hẹn gần nhất">{lich ? `${ngayGioVN(lich.bat_dau)} · ${NHAN_TRANG_THAI_LICH[lich.trang_thai] ?? lich.trang_thai}` : "Chưa có"}</Dong>
        {kh && <Dong nhan="Lần đến cuối">{kh.lan_den_cuoi ? ngayVN(kh.lan_den_cuoi) : "Chưa có"}</Dong>}
        {kh && <Dong nhan="Chi 12 tháng">{xemTien ? tienVN(kh.chi_12_thang) : "Không có quyền xem"}</Dong>}
      </dl>
      <div className="mt-3 flex flex-col gap-2 text-[13px]">
        {kh && xemKhach && <Link href={`/khach-hang/${kh.id}`} className="text-nhan-dam underline-offset-4 hover:underline">Xem hồ sơ khách →</Link>}
        {lead && <Link href={`/marketing/lead/${lead.id}`} className="text-nhan-dam underline-offset-4 hover:underline">Mở lead {lead.ma} (đặt hẹn, nhắc việc) →</Link>}
        {!lead && ht.sdt && !ht.khach_id && taoLeadDuoc && <NutNhanh chinh nhan="Tạo lead từ hội thoại" action={taoLeadTuHoiThoai} du={{ hoi_thoai_id: ht.id }} />}
        {!lead && !ht.sdt && <p className="text-muc-3">Chưa có SĐT: hỏi số trên Pancake rồi tạo lead.</p>}
        {taoLeadDuoc && <NoiKhachTay hoiThoaiId={ht.id} daCoKhach={!!ht.khach_id} sanSang={sanSang} noi={noiKhachTay} go={goKhachTay} />}
      </div>
      {lichSu && lichSu.length > 0 && (
        <div className="mt-3 border-t border-vien pt-2 text-[12px] text-muc-3">
          <div className="mb-1 font-medium text-muc-2">Nhật ký nối / gỡ</div>
          <ul className="space-y-1">{lichSu.map((l) => <li key={l.luc}>{ngayGioVN(l.luc)} · {l.hanh_dong === "noi" ? "Nối" : "Gỡ"} · {l.ly_do}</li>)}</ul>
        </div>
      )}
      <p className="mt-3 text-[11.5px] text-muc-3">Không tự gộp khách theo tên hay ảnh. Ghi chú khám, bệnh án không hiện ở đây.</p>
    </aside>
  );
}

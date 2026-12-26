import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { apDungLoc } from "@/lib/lead-loc";
import { ngayGioVN, soVN } from "@/lib/dinh-dang";
import { anSdt, bayGioMs, choDep, HANG_DOI, hangCuaLead, tinhTraLoi, type LeadHangDoi, type MaHangDoi, type TinGon } from "@/lib/social-hub";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang, type Cot } from "@/components/ui/Table";
import { ThanhSocial } from "@/components/social/ThanhSocial";

const NGAY_DONG = 30;
type Dong = LeadHangDoi & { ma: string; ho_ten: string; sdt: string; nguon_id: string; giai_doan_id: string; cap_nhat_luc: string; thoi_diem_phat_sinh: string; hoiThoaiId: string | null; hang: MaHangDoi[] };

/** Khách cần xử lý (Social Hub đợt 1, CHỈ ĐỌC): một cách nhìn khác trên lead CRM sẵn có (v_lead_ds), không phải pipeline mới.
 *  Tab = việc cần làm tiếp; giai đoạn vẫn lấy từ CRM. Bấm một dòng mở lead (đặt hẹn, nhắc việc, tác vụ làm ở đó) hoặc mở hội thoại. */
export default async function TrangKhachCanXuLy({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams;
  const tab: MaHangDoi = HANG_DOI.some((h) => h.ma === sp.tab) ? sp.tab as MaHangDoi : "can_tra_loi";
  const db = sb();
  const bayMs = bayGioMs(), bayGio = new Date(bayMs).toISOString(), moc = new Date(bayMs - NGAY_DONG * 86400000).toISOString();
  const COT = "id, ma, ho_ten, sdt, nguon_id, giai_doan_id, owner_id, ket_qua, trang_thai_phan_bo, nhac_som_nhat, cap_nhat_luc, thoi_diem_phat_sinh";
  const [{ data: mo }, { data: dong }] = await Promise.all([
    apDungLoc(db.from("v_lead_ds").select(COT), {}, nd).eq("ket_qua", "open").order("cap_nhat_luc", { ascending: false }).limit(1000),
    apDungLoc(db.from("v_lead_ds").select(COT), {}, nd).neq("ket_qua", "open").gte("cap_nhat_luc", moc).order("cap_nhat_luc", { ascending: false }).limit(300),
  ]);
  const leads = [...(mo ?? []), ...(dong ?? [])].filter((l) => l.id);
  const ids = leads.map((l) => l.id!);
  const theoLo = async <T,>(f: (lo: string[]) => PromiseLike<{ data: T[] | null }>) => {
    const ra: T[] = [];
    for (let i = 0; i < ids.length; i += 150) ra.push(...((await f(ids.slice(i, i + 150))).data ?? []));
    return ra;
  };
  const [lich, tacVu, hts, nguon, gd, nv] = await Promise.all([
    theoLo((lo) => db.from("lich_hen").select("lead_id, bat_dau, trang_thai").in("lead_id", lo).eq("la_lich_su", false).neq("trang_thai", "huy")),
    theoLo((lo) => db.from("lead_tac_vu").select("lead_id, han").in("lead_id", lo).is("dong_luc", null).not("han", "is", null)),
    theoLo((lo) => db.from("hop_thu_hoi_thoai").select("id, lead_id").in("lead_id", lo)),
    db.from("nguon_lead").select("id, ten").then((r) => r.data ?? []),
    db.from("lead_giai_doan").select("id, ten").then((r) => r.data ?? []),
    db.from("nhan_vien").select("id, ho_ten").eq("hoat_dong", true).then((r) => r.data ?? []),
  ]);
  const idHt = hts.map((h) => h.id), tinGon: TinGon[] = [];
  for (let i = 0; i < idHt.length; i += 150) {
    for (let t = 0; ; t += 1000) {
      const { data } = await db.from("hop_thu_tin").select("hoi_thoai_id, huong, tao_luc").in("hoi_thoai_id", idHt.slice(i, i + 150)).order("id").range(t, t + 999);
      tinGon.push(...(data ?? []));
      if ((data ?? []).length < 1000) break;
    }
  }
  const tl = tinhTraLoi(tinGon);
  const htCuaLead = new Map<string, string>(), choCuaLead = new Map<string, string>();
  for (const h of hts) if (h.lead_id) { htCuaLead.set(h.lead_id, h.id); const t = tl.get(h.id); if (t?.chuaTraLoi && t.khachChoTu) choCuaLead.set(h.lead_id, t.khachChoTu); }
  const datLich = new Set(lich.map((l) => l.lead_id)), henToi = new Map<string, string>();
  for (const l of lich) if (l.lead_id && l.bat_dau >= bayGio && l.trang_thai !== "hoan_thanh") { const c = henToi.get(l.lead_id); if (!c || l.bat_dau < c) henToi.set(l.lead_id, l.bat_dau); }
  const hanTv = new Map<string, string>();
  for (const t of tacVu) if (t.han) { const c = hanTv.get(t.lead_id); if (!c || t.han < c) hanTv.set(t.lead_id, t.han); }

  const ds: Dong[] = leads.map((l) => {
    const id = l.id!;
    const x: LeadHangDoi = {
      id, ket_qua: l.ket_qua, owner_id: l.owner_id, trang_thai_phan_bo: l.trang_thai_phan_bo, nhac_som_nhat: l.nhac_som_nhat,
      han_tac_vu: hanTv.get(id) ?? null, hen_sap_toi: henToi.get(id) ?? null, da_dat_lich: datLich.has(id), chua_tra_loi: choCuaLead.has(id),
    };
    return { ...x, ma: l.ma ?? "", ho_ten: l.ho_ten ?? "", sdt: l.sdt ?? "", nguon_id: l.nguon_id ?? "", giai_doan_id: l.giai_doan_id ?? "", cap_nhat_luc: l.cap_nhat_luc ?? "", thoi_diem_phat_sinh: l.thoi_diem_phat_sinh ?? "", hoiThoaiId: htCuaLead.get(id) ?? null, hang: hangCuaLead(x, bayGio) };
  });
  const dem = Object.fromEntries(HANG_DOI.map((h) => [h.ma, ds.filter((d) => d.hang.includes(h.ma)).length])) as Record<MaHangDoi, number>;
  const hien = ds.filter((d) => d.hang.includes(tab));
  if (tab === "can_tra_loi") hien.sort((a, b) => (choCuaLead.get(a.id) ?? "").localeCompare(choCuaLead.get(b.id) ?? ""));
  if (tab === "khach_hen") hien.sort((a, b) => (a.hen_sap_toi ?? "").localeCompare(b.hen_sap_toi ?? ""));
  const tenNguon = new Map(nguon.map((n) => [n.id, n.ten])), tenGd = new Map(gd.map((g) => [g.id, g.ten])), tenNv = new Map(nv.map((n) => [n.id, n.ho_ten]));
  const tuoi = (iso: string) => choDep((bayMs - Date.parse(iso)) / 60000);

  const cot: Cot<Dong>[] = [
    { nhan: "Lead", chinh: true, hienThi: (d) => <Link href={`/marketing/lead/${d.id}`} className="font-medium text-muc hover:underline">{d.ho_ten} <span className="text-muc-3">· {d.ma}</span></Link> },
    { nhan: "SĐT", hienThi: (d) => anSdt(d.sdt) ?? "–" },
    { nhan: "Nguồn", hienThi: (d) => tenNguon.get(d.nguon_id) ?? "?" },
    { nhan: "Giai đoạn", hienThi: (d) => tenGd.get(d.giai_doan_id) ?? "?" },
    { nhan: "Phụ trách", hienThi: (d) => (d.owner_id ? tenNv.get(d.owner_id) ?? "?" : <span className="text-canh-bao">Chưa phân</span>) },
    { nhan: "Tuổi lead", hienThi: (d) => (d.thoi_diem_phat_sinh ? tuoi(d.thoi_diem_phat_sinh) : "–"), phai: true },
    {
      nhan: "Việc tiếp", hienThi: (d) => {
        const cho = choCuaLead.get(d.id);
        if (tab === "can_tra_loi" && cho) return <span className="text-canh-bao">Khách chờ {tuoi(cho)}</span>;
        if (d.hen_sap_toi) return <>Hẹn {ngayGioVN(d.hen_sap_toi)}</>;
        const han = [d.nhac_som_nhat, d.han_tac_vu].filter(Boolean).sort()[0];
        if (han) return <span className={han <= bayGio ? "text-loi" : ""}>Hạn {ngayGioVN(han)}</span>;
        return d.ket_qua === "won" ? "Đã mua" : d.ket_qua === "lost" ? "Đã đóng" : "Gọi / đặt hẹn";
      },
    },
    { nhan: "", hienThi: (d) => (d.hoiThoaiId ? <Link href={`/marketing/hop-thu?c=${d.hoiThoaiId}`} className="text-[13px] text-nhan-dam hover:underline">Mở chat</Link> : <span className="text-[12px] text-muc-3">Chưa nối chat</span>) },
  ];

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing", nhan: "Marketing" }} tieuDe="Khách cần xử lý" phu="Lead trong CRM cần làm gì tiếp: trả lời, gọi, hẹn, đến hạn. Đặt hẹn và nhắc việc làm ở trang lead." />
      <ThanhSocial dang="can-xu-ly" />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Hàng đợi">
        {HANG_DOI.map((h) => (
          <Link key={h.ma} href={`/marketing/hop-thu/can-xu-ly?tab=${h.ma}`} aria-current={tab === h.ma ? "true" : undefined}
            className={`inline-flex h-8 items-center gap-1.5 rounded-tag border px-3 text-[13px] ${tab === h.ma ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>
            {h.nhan}<span className="tabular-nums text-muc-3">{soVN(dem[h.ma])}</span>
          </Link>
        ))}
      </div>
      <Bang noi cot={cot} duLieu={hien} khoa={(d) => d.id} trong="Không có lead nào ở hàng này." />
      <p className="mt-3 text-[12px] text-muc-3">
        Chỉ lead đang mở, cộng lead đã đóng trong {NGAY_DONG} ngày. &quot;Cần trả lời&quot; = hội thoại đã nối lead có tin cuối của khách.
        Hội thoại chưa thành lead xem ở <Link href="/marketing/hop-thu?loc=chua_noi" className="text-nhan-dam hover:underline">Hộp thư · Chưa nối</Link>; không tự tạo lead từ tin nhắn.
      </p>
    </div>
  );
}

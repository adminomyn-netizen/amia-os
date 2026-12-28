import Link from "next/link";
import { ChevronLeft, ChevronRight, Phone } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { congNgay, homNayHCM, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { chonChiNhanhCl } from "@/lib/checklist";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { duocXemChecklistNguoi } from "@/lib/jd-checklist-tinh";
import { layBaoCaoGoiNgay } from "@/lib/bao-cao-goi-ngay";
import { sapGoiNgay, tongGoiNgay, type DongGoiNgay } from "@/lib/bao-cao-goi-ngay-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { Bang, type Cot } from "@/components/ui/Table";
import { ChiTieuDot1 } from "@/components/marketing/ChiTieuDot1";
import { dauTuanVN } from "@/lib/pheu-lead";
import { docHet } from "@/lib/kpi-muc-tieu";

const NHOM_GOI = new Set(["tu_van", "tri_lieu", "telesale"]);
// Không đưa vào báo cáo (nhóm AVI 23/12): Bác sĩ, Bác sĩ CTV, Hành chính Nhân sự, Kế toán viên, Tạp vụ. Giữ Quản lý chi nhánh (chị Thuý).
const NHOM_BO = new Set(["bac_si"]);
// 28/12 trưởng phòng KD: thêm kế toán vào báo cáo; bỏ giám đốc, thủ quỹ online và 1 chuyên viên trị liệu (theo id).
const CHUC_DANH_BO = new Set(["hành chính nhân sự", "nhân viên tạp vụ", "giám đốc", "thủ quỹ online"]);
const NV_BO = new Set(["84b6c2c4-91fd-4dd4-a071-1bbf7942bc8d"]);
const boKhoiBaoCao = (x: { id: string; nhom_hh: string | null; chuc_danh: string | null }) => NV_BO.has(x.id) || NHOM_BO.has(x.nhom_hh ?? "") || CHUC_DANH_BO.has((x.chuc_danh ?? "").trim().toLowerCase());
const tenGon = (t: string) => t.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");
const so = (x: number) => (x ? soVN(x) : "–");

/**
 * Báo cáo gọi / thăm hỏi và đặt lịch TRONG NGÀY, từng nhân sự: khách gọi (đếm "Ghi kết quả"), lead liên lạc, kết quả, lịch đặt, khách đến, thực thu.
 * Mọi người vào được; mỗi người chỉ thấy các dòng mình được quyền xem (cấp trên thấy đội, nhân viên thấy chính mình). Chỉ ĐỌC, không gửi tin ra ngoài.
 */
export default async function TrangGoiDien({ searchParams }: { searchParams: Promise<{ ngay?: string; cn?: string; tatca?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM();
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay ?? "") && sp.ngay! <= hom ? sp.ngay! : hom;
  const [{ cn, ds: dsCn }, v] = await Promise.all([chonChiNhanhCl(nd, sp.cn), nguoiGiaoMoi(nd)]);
  const tieuDe = (phu: string) => <TieuDeNoi tieuDe="Gọi điện, thăm hỏi và đặt lịch trong ngày" icon={Phone} quayLai={{ href: "/bao-cao", nhan: "Báo cáo" }} phu={phu} />;
  if (!cn) return <div>{tieuDe("Chưa có chi nhánh.")}</div>;

  const { data: nv } = await sb().from("nhan_vien").select("id, ho_ten, chuc_danh, phong_ban_id, nhom_hh").eq("chi_nhanh_id", cn).eq("hoat_dong", true).limit(2000);
  const thay = (nv ?? []).filter((x) => !boKhoiBaoCao(x) && duocXemChecklistNguoi(v, { nvId: x.id, pbId: x.phong_ban_id, cnId: cn }));
  const hoSo = new Map(thay.map((x) => [x.id, x]));
  const tatCa = sp.tatca !== "0"; // mặc định hiện TOÀN BỘ nhân sự (chị Thúy 29/11)
  // Chỉ tiêu Đợt 1 CRM (câu 10): 3 số theo tuần của chi nhánh, 8 tuần gần nhất tính tới ngày đang xem (chỉ số đếm lead, không tiền).
  const tuTuan = congNgay(dauTuanVN(`${ngay}T12:00:00+07:00`), -7 * 7);
  const [dongGoi, pheu] = await Promise.all([
    layBaoCaoGoiNgay(cn, ngay, thay.map((x) => x.id)),
    docHet((a, b) => sb().rpc("bc_pheu_lead", { p_tu: tuTuan, p_den: ngay, p_cn: cn }).order("lead_id").range(a, b)).catch(() => []),
  ]);
  const dong = sapGoiNgay(dongGoi);
  // Mặc định hiện toàn bộ nhân sự trong phạm vi được xem; nút lọc chỉ giữ người làm gọi/tư vấn hoặc có số trong ngày.
  const coSo = (d: DongGoiNgay) => d.tongGhi + d.ghiChu + d.tuVan + d.lichDat + d.khachDen + d.thucThu + d.nhapTay > 0;
  const hien = dong.filter((d) => hoSo.has(d.nv) && (tatCa || coSo(d) || NHOM_GOI.has(hoSo.get(d.nv)?.nhom_hh ?? "")));
  const t = tongGoiNgay(hien);

  const lien = (o: { ngay?: string; cn?: string; tatca?: boolean }) => {
    const q = new URLSearchParams();
    q.set("ngay", o.ngay ?? ngay); if (dsCn.length > 1 || o.cn) q.set("cn", o.cn ?? cn); if (!(o.tatca ?? tatCa)) q.set("tatca", "0");
    return `/bao-cao/goi-dien?${q}`;
  };
  const cot: Cot<DongGoiNgay>[] = [
    { nhan: "Nhân sự", chinh: true, hienThi: (d) => <span><b className="font-medium">{tenGon(hoSo.get(d.nv)?.ho_ten ?? "—")}</b>{hoSo.get(d.nv)?.chuc_danh && <span className="block text-[12px] text-muc-3">{hoSo.get(d.nv)?.chuc_danh}</span>}</span> },
    { nhan: "Khách được chăm sóc", phai: true, hienThi: (d) => <b className="font-medium">{so(d.khachCs)}</b> },
    { nhan: "Khách gọi / thăm hỏi", phai: true, hienThi: (d) => so(d.khachGoi) },
    { nhan: "Ghi chú", phai: true, hienThi: (d) => so(d.ghiChu) },
    { nhan: "Tư vấn", phai: true, hienThi: (d) => so(d.tuVan) },
    { nhan: "Lead liên lạc", phai: true, hienThi: (d) => so(d.leadLienLac) },
    { nhan: "Liên lạc được", phai: true, hienThi: (d) => so(d.daLienLac + d.daDatLich + d.henGoiLai) },
    { nhan: "Không nghe máy", phai: true, hienThi: (d) => so(d.khongNgheMay) },
    { nhan: "Từ chối", phai: true, hienThi: (d) => so(d.tuChoi) },
    { nhan: "Lịch hẹn đặt", phai: true, hienThi: (d) => so(d.lichDat) },
    { nhan: "Khách đến", phai: true, hienThi: (d) => so(d.khachDen) },
    { nhan: "Thực thu", phai: true, hienThi: (d) => (d.thucThu ? tienVN(d.thucThu) : "–") },
    { nhan: "Gọi nhập tay", phai: true, hienThi: (d) => so(d.nhapTay) },
  ];
  const chua = hien.filter((d) => NHOM_GOI.has(hoSo.get(d.nv)?.nhom_hh ?? "") && d.tongGhi === 0);

  return (
    <div>
      {tieuDe(`Ngày ${ngayVN(ngay)}${ngay === hom ? " (hôm nay, số cập nhật theo từng lần ghi)" : ""}. Chỉ hiện những người bạn được quyền xem.`)}
      <div className="mb-4 flex flex-wrap items-center gap-2 text-[13px]">
        <Link href={lien({ ngay: congNgay(ngay, -1) })} className="inline-flex items-center gap-1 rounded-nho border border-vien-dam px-2.5 py-1.5 text-muc-2 hover:bg-giay-tram"><ChevronLeft size={14} aria-hidden />Hôm trước</Link>
        <form action="/bao-cao/goi-dien" className="inline-flex items-center gap-2">
          <input type="date" name="ngay" defaultValue={ngay} max={hom} className="rounded-nho border border-vien-dam bg-transparent px-2.5 py-1.5" aria-label="Chọn ngày" />
          {dsCn.length > 1 && <input type="hidden" name="cn" value={cn} />}
          {!tatCa && <input type="hidden" name="tatca" value="0" />}
          <button className="rounded-nho border border-vien-dam px-2.5 py-1.5 text-muc-2 hover:bg-giay-tram">Xem</button>
        </form>
        {ngay < hom && <Link href={lien({ ngay: congNgay(ngay, 1) })} className="inline-flex items-center gap-1 rounded-nho border border-vien-dam px-2.5 py-1.5 text-muc-2 hover:bg-giay-tram">Hôm sau<ChevronRight size={14} aria-hidden /></Link>}
        {ngay !== hom && <Link href={lien({ ngay: hom })} className="rounded-nho border border-vien-dam px-2.5 py-1.5 text-muc-2 hover:bg-giay-tram">Hôm nay</Link>}
        <Link href={lien({ tatca: !tatCa })} className="rounded-nho border border-vien-dam px-2.5 py-1.5 text-muc-2 hover:bg-giay-tram">{tatCa ? "Chỉ người có số / làm gọi" : "Hiện toàn bộ nhân sự"}</Link>
        {dsCn.length > 1 && dsCn.map((c) => <Link key={c.id} href={lien({ cn: c.id })} className={`rounded-nho border px-2.5 py-1.5 ${c.id === cn ? "border-nhan bg-nhan-nhat font-medium" : "border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>)}
      </div>

      <HangChiSo muc={[
        { nhan: "Khách được chăm sóc", so: soVN(t.khachCs), ghiChu: "Gọi, ghi chú, tư vấn hoặc đặt lịch (cộng theo người)" },
        { nhan: "Khách gọi / thăm hỏi", so: soVN(t.khachGoi), ghiChu: `Lead liên lạc thêm ${soVN(t.leadLienLac)}` },
        { nhan: "Ghi chú · Tư vấn", so: `${soVN(t.ghiChu)} · ${soVN(t.tuVan)}`, ghiChu: "Khách có ghi chú · khách có phiếu tư vấn" },
        { nhan: "Lịch hẹn đặt trong ngày", so: soVN(t.lichDat), ghiChu: t.khachGoi ? `${Math.round((t.lichDat / t.khachGoi) * 100)}% so với khách gọi` : undefined },
        { nhan: "Khách đến", so: soVN(t.khachDen) },
        { nhan: "Thực thu", so: tienVN(t.thucThu) },
      ]} />

      {chua.length > 0 && <p className="mt-4 rounded-nho border border-vien bg-giay-tram px-3 py-2 text-[13px] text-muc-2">Chưa ghi kết quả gọi nào trong ngày: {chua.map((d) => tenGon(hoSo.get(d.nv)?.ho_ten ?? "")).join(", ")}.</p>}

      <div className="mt-4">
        <Bang cot={cot} duLieu={hien} khoa={(d) => d.nv} trong="Không có nhân sự nào trong phạm vi bạn được xem." noi />
      </div>
      {/* CRM Đợt 2: chỉ tiêu đo trên LEAD MỚI (cơ hội khách cũ tách riêng ở Phễu lead, không thổi phồng khách mới). */}
      <div className="mt-4"><ChiTieuDot1 ds={pheu.filter((d) => !d.la_khach_cu)} /></div>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-[12px] text-muc-3">
        <li>Khách gọi / thăm hỏi: số khách khác nhau mà người đó bấm “Ghi kết quả” trong ngày (Chăm sóc khách). Kết quả tính theo lần ghi mới nhất của từng khách. Lead liên lạc: số lead khác nhau người đó ghi liên hệ gọi, Zalo hoặc SMS (Hộp Lead).</li>
        <li>Ghi chú: số khách khác nhau người đó viết ghi chú trong ngày (bỏ ghi chú nạp từ SalonHero). Tư vấn: số khách khác nhau có phiếu tư vấn người đó ghi trong ngày. Khách được chăm sóc: số khách khác nhau mỗi người đã gọi, ghi chú, tư vấn hoặc đặt lịch; dòng tổng cộng theo người nên một khách do hai người cùng chăm sóc được đếm hai lần.</li>
        <li>Lịch hẹn đặt: lịch hẹn người đó tạo trong ngày (trừ lịch huỷ và lịch import SalonHero). Khách đến: lịch người đó tạo, giờ hẹn hôm nay, đã hoàn thành.</li>
        <li>Thực thu: tiền thu thật trong ngày chia cho người chốt theo luật hoa hồng (cùng nguồn với KPI mục tiêu). Gọi nhập tay: số gọi ngoài phần mềm do nhân viên nhập, chỉ hiện riêng, không cộng vào cột khác.</li>
      </ul>
    </div>
  );
}

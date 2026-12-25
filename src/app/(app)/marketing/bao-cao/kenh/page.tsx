import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { chiDoanhSoCuaMinh, coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { homNayHCM, ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { theoLo } from "@/lib/theo-lo";
import { chiPhiTheo } from "@/lib/pheu-lead";
import { gomKenh, tienTheoLead, tongKenh, type HangKenh } from "@/lib/bc-mkt-kenh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { MucTrang } from "@/components/ui/MucTrang";
import { Bang, type Cot } from "@/components/ui/Table";
import { ChonKhoangNgay } from "@/components/trang-chu/ChonKhoangNgay";
import { chiPhiCuaChiNhanh, phanBoChiPhiQc } from "@/lib/phan-bo-chi-phi-qc";

/** Báo cáo Marketing theo kênh / chiến dịch. CHỈ ĐỌC. Cùng nguồn số với /marketing/pheu (bc_pheu_lead + chi_phi_qc_ngay),
 *  thêm giá mỗi khách mua (CAC), tỉ lệ từng bước và doanh số. Tiền chỉ hiện khi có "baocao.tien". */
const LOAI = [{ ma: "lead_moi", nhan: "Lead mới" }, { ma: "khach_cu", nhan: "Cơ hội khách cũ" }, { ma: "tat_ca", nhan: "Tất cả" }] as const;
const NGAY = /^\d{4}-\d{2}-\d{2}$/;
const TRANG = 1000;

async function layHet<T>(q: (tu: number, den: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, ten: string): Promise<T[]> {
  const ra: T[] = [];
  for (let i = 0; ; i += TRANG) {
    const { data, error } = await q(i, i + TRANG - 1);
    if (error) throw new Error(`${ten}: ${error.message}`);
    ra.push(...(data ?? []));
    if ((data ?? []).length < TRANG) return ra;
  }
}
/** Số tiền thiếu một lô là sai số, nên lô lỗi thì báo lỗi cả màn (theoLo mặc định chỉ ghi log). */
const chac = async <T,>(q: PromiseLike<{ data: T[] | null; error: { message: string } | null }>, ten: string) => {
  const r = await q;
  if (r.error) throw new Error(`${ten}: ${r.error.message}`);
  return r;
};

const pt = (t: number | null) => (t == null ? "—" : `${Math.round(t * 100)}%`);
const tienHoac = (n: number | null) => (n == null ? "—" : tienVN(n));

export default async function TrangBaoCaoKenh({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; cn?: string; loai?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, hom = homNayHCM();
  let tu = NGAY.test(sp.tu ?? "") ? sp.tu! : `${hom.slice(0, 8)}01`;
  let den = NGAY.test(sp.den ?? "") ? sp.den! : hom;
  if (tu > den) [tu, den] = [den, tu];
  const dsCn = nd.chiNhanhId ? [] : await chiNhanhHoatDong().catch(() => []);
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : null);
  const loai = LOAI.some((l) => l.ma === sp.loai) ? sp.loai as (typeof LOAI)[number]["ma"] : "lead_moi";

  // Tư vấn chỉ có số cá nhân: chỉ lead mình phụ trách, không tiền. Doanh số / thực thu là số tổng nên cần thêm quyền số tổng.
  const chiMinh = chiDoanhSoCuaMinh(nd) && nd.vaiTro === "tu_van";
  const xemTien = !chiMinh && coQuyen(nd, "baocao.tien");
  const xemDoanhSo = xemTien && !chiDoanhSoCuaMinh(nd);
  const coChi = xemTien && loai !== "khach_cu";
  const db = sb();

  const [dongTatCa, cp, { data: cd, error: loiCd }, { data: nguon }] = await Promise.all([
    layHet((a, b) => db.rpc("bc_pheu_lead", { p_tu: tu, p_den: den, p_cn: cn ?? undefined }).order("lead_id").range(a, b), "bc_pheu_lead"),
    coChi ? layHet((a, b) => db.from("chi_phi_qc_ngay").select("id, chien_dich_id, chi_phi").gte("ngay", tu).lte("ngay", den).order("id").range(a, b), "chi_phi_qc_ngay") : Promise.resolve([]),
    db.from("chien_dich").select("id, ma, ten, nguon_id, chi_nhanh_id"),
    db.from("nguon_lead").select("id, ten").order("thu_tu"),
  ]);
  if (loiCd) throw new Error(`chien_dich: ${loiCd.message}`);
  const dong = dongTatCa.filter((d) => (loai === "tat_ca" || !!d.la_khach_cu === (loai === "khach_cu")) && (!chiMinh || d.owner_id === nd.nhanVienId));

  // Chi phí theo chi nhánh (P0-B 25/12/2026, như /marketing/pheu): chiến dịch gắn chi nhánh tính 100%, chiến dịch dùng chung chia theo
  // lead mới từng chi nhánh (lib/phan-bo-chi-phi-qc.ts) → tổng các chi nhánh bằng tổng thật, không cộng trùng.
  const cdTheoId = new Map((cd ?? []).map((c) => [c.id, c]));
  const idPancake = (cd ?? []).find((c) => c.ma === "pancake-hoi-thoai")?.id;
  const [dongMoiMoiCn, cnHd] = !coChi || !cn ? [dongTatCa, [] as string[]] : await Promise.all([
    layHet((a, b) => db.rpc("bc_pheu_lead", { p_tu: tu, p_den: den }).order("lead_id").range(a, b), "bc_pheu_lead"),
    chiNhanhHoatDong().then((x) => x.map((c) => c.id)).catch(() => [] as string[]),
  ]);
  const cpKy = chiPhiCuaChiNhanh(phanBoChiPhiQc(cp.filter((r) => r.chien_dich_id !== idPancake),
    (id) => cdTheoId.get(id)?.chi_nhanh_id, dongMoiMoiCn.filter((d) => !d.la_khach_cu), cnHd), cn);

  const idsMua = xemDoanhSo ? dong.filter((d) => d.da_mua).map((d) => d.lead_id) : [];
  const hds = await theoLo(idsMua, (lo) => chac(db.from("hoa_don").select("id, lead_id").in("lead_id", lo).eq("trang_thai", "hoan_thanh"), "hoa_don"));
  const idsHd = hds.map((h) => h.id);
  const [dt, tt] = await Promise.all([
    theoLo(idsHd, (lo) => chac(db.from("v_hd_doanh_thu").select("hoa_don_id, tong_don, tru_the").in("hoa_don_id", lo), "v_hd_doanh_thu")),
    theoLo(idsHd, (lo) => chac(db.from("thanh_toan").select("hoa_don_id, loai, so_tien, phuong_thuc").in("hoa_don_id", lo), "thanh_toan")),
  ]);
  const tien = tienTheoLead(hds, dt, tt);

  const tongChi = cpKy.reduce((s, r) => s + Number(r.chi_phi), 0);
  const tong = tongKenh(dong, tien, coChi ? tongChi : null);
  const theoNguon = gomKenh(dong, (d) => d.nguon_id, tien, coChi ? chiPhiTheo(cpKy, (id) => cdTheoId.get(id)?.nguon_id) : undefined);
  const theoCd = gomKenh(dong, (d) => d.chien_dich_id, tien, coChi ? chiPhiTheo(cpKy, (id) => id) : undefined);
  const coChienDich = theoCd.some((r) => r.khoa);
  const tenNguon = new Map((nguon ?? []).map((n) => [n.id, n.ten]));

  const cot = (nhanTen: string, ten: (k: string) => string): Cot<HangKenh>[] => [
    { nhan: nhanTen, chinh: true, hienThi: (r) => (r.khoa ? ten(r.khoa) : <span className="text-muc-3">Chưa gắn</span>) },
    { nhan: "Lead", phai: true, hienThi: (r) => soVN(r.lead) },
    { nhan: "Hẹn", phai: true, hienThi: (r) => soVN(r.hen) },
    { nhan: "Đến", phai: true, hienThi: (r) => soVN(r.den) },
    { nhan: "Mua", phai: true, hienThi: (r) => soVN(r.mua) },
    { nhan: "Lead → hẹn", phai: true, hienThi: (r) => pt(r.leadHen) },
    { nhan: "Hẹn → đến", phai: true, hienThi: (r) => pt(r.henDen) },
    { nhan: "Đến → mua", phai: true, hienThi: (r) => pt(r.denMua) },
    { nhan: "Lead → mua", phai: true, hienThi: (r) => pt(r.leadMua) },
    ...(xemDoanhSo ? [
      { nhan: "Doanh số", phai: true, hienThi: (r: HangKenh) => tienVN(r.doanhSo) },
      { nhan: "Thực thu", phai: true, hienThi: (r: HangKenh) => tienVN(r.thucThu) },
    ] : []),
    ...(coChi ? [
      { nhan: "Chi phí QC", phai: true, hienThi: (r: HangKenh) => tienHoac(r.chiPhi) },
      { nhan: "Giá / lead", phai: true, hienThi: (r: HangKenh) => tienHoac(r.cpl) },
      { nhan: "Giá / khách mua", phai: true, hienThi: (r: HangKenh) => tienHoac(r.cac) },
    ] : []),
  ];

  const o = [
    { nhan: "Lead", so: soVN(tong.lead), phu: `${soVN(tong.hen)} hẹn (${pt(tong.leadHen)})` },
    { nhan: "Khách đến", so: soVN(tong.den), phu: `hẹn → đến ${pt(tong.henDen)}` },
    { nhan: "Khách mua", so: soVN(tong.mua), phu: `lead → mua ${pt(tong.leadMua)}` },
    ...(xemDoanhSo ? [{ nhan: "Doanh số", so: tienVN(tong.doanhSo), phu: `thực thu ${tienVN(tong.thucThu)}` }] : []),
    ...(coChi ? [
      { nhan: "Chi phí quảng cáo", so: tienVN(tongChi), phu: "trong khoảng ngày đã chọn" },
      { nhan: "Giá / lead", so: tienHoac(tong.cpl), phu: "chi phí chia mọi lead" },
      { nhan: "Giá / khách mua", so: tienHoac(tong.cac), phu: "chi phí chia khách mua" },
    ] : []),
  ];

  const goc = `/marketing/bao-cao/kenh?tu=${tu}&den=${den}`;
  const nut = (chon: boolean) => `whitespace-nowrap rounded-nho px-3 py-1.5 text-[13.5px] font-medium ${chon ? "bg-giay-sang text-nhan-dam shadow-sm" : "text-muc-3 hover:text-muc"}`;
  const duoiLoai = loai === "lead_moi" ? "" : `&loai=${loai}`;

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing", nhan: "Marketing" }} tieuDe="Báo cáo Marketing theo kênh"
        phu="Mỗi kênh, chiến dịch mang về bao nhiêu lead, hẹn, khách đến, khách mua; giá mỗi lead và mỗi khách. Số lấy từ lead, lịch hẹn, hoá đơn trong phần mềm." />
      {chiMinh && <p className="mb-3 text-[13px] text-muc-3">Chỉ gồm lead bạn phụ trách.</p>}
      {dsCn.length > 0 && (
        <div role="group" aria-label="Chi nhánh" className="mb-3 inline-flex flex-wrap gap-1 rounded-vua bg-vien/40 p-1">
          {[{ id: "", ten: "Tất cả chi nhánh" }, ...dsCn].map((c) => (
            <Link key={c.id} href={`${goc}${c.id ? `&cn=${c.id}` : ""}${duoiLoai}`} scroll={false} aria-current={(cn ?? "") === c.id ? "true" : undefined} className={nut((cn ?? "") === c.id)}>{c.ten}</Link>
          ))}
        </div>
      )}
      <div className="mt-2"><ChonKhoangNgay goc={`/marketing/bao-cao/kenh?cn=${cn ?? ""}${duoiLoai}`} tu={tu} den={den} /></div>
      <p className="-mt-3 mb-4 text-[12.5px] text-muc-3">Từ {ngayVN(tu)} đến {ngayVN(den)} · tính theo ngày lead phát sinh · bỏ lead trùng / không hợp lệ.</p>
      <div role="group" aria-label="Loại lead" className="mb-4 inline-flex flex-wrap gap-1 rounded-vua bg-vien/40 p-1">
        {LOAI.map((l) => (
          <Link key={l.ma} href={`${goc}${cn ? `&cn=${cn}` : ""}${l.ma === "lead_moi" ? "" : `&loai=${l.ma}`}`} scroll={false} aria-current={loai === l.ma ? "true" : undefined} className={nut(loai === l.ma)}>{l.nhan}</Link>
        ))}
      </div>
      <dl className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {o.map((m) => (
          <div key={m.nhan} className="the-noi min-w-0 px-4 pb-4 pt-5">
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className="mt-2 truncate text-[24px] font-medium leading-none tabular-nums text-muc max-sm:text-[19px]" title={m.so}>{m.so}</dd>
            <dd className="mt-2 text-[12px] leading-snug text-muc-3">{m.phu}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-6">
        <MucTrang noi tieuDe="Theo kênh">
          <Bang cot={cot("Kênh", (k) => tenNguon.get(k) ?? "Nguồn đã xoá")} duLieu={theoNguon} khoa={(r) => r.khoa || "-"} trong="Chưa có lead trong khoảng này." />
        </MucTrang>
        <MucTrang noi tieuDe="Theo chiến dịch">
          {coChienDich
            ? <Bang cot={cot("Chiến dịch", (k) => cdTheoId.get(k)?.ten ?? "Chiến dịch đã xoá")} duLieu={theoCd} khoa={(r) => r.khoa || "-"} trong="Chưa có dữ liệu." />
            : <p className="text-[13.5px] text-muc-3">Chưa có lead hay chi phí nào gắn chiến dịch trong khoảng này.</p>}
        </MucTrang>
      </div>
      <p className="mt-4 text-[12px] text-muc-3">
        Dấu — nghĩa là chưa tính được (không có chi phí hoặc chưa có người ở bước đó). Khách mua, {xemDoanhSo ? "doanh số, thực thu " : ""}tính cho lead phát sinh trong kỳ, kể cả khi mua sau kỳ.
        {coChi ? " Giá mỗi lead thấp hơn thực tế nếu còn ngày chưa nhập chi phí: xem cảnh báo ở Phễu Lead → Doanh thu." : ""}
      </p>
    </div>
  );
}

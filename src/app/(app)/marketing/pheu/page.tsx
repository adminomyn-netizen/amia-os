import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { chiDoanhSoCuaMinh, coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { chiNhanhHoatDong } from "@/lib/chi-nhanh";
import { ngayCuaIso, ngayGioVN, ngayVN, homNayHCM, soVN, tienGon, tienVN } from "@/lib/dinh-dang";
import { chiPhiTheo, gomPheu, tiLe, tongPheu, type DongPheu, type NhomPheu } from "@/lib/pheu-lead";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { MucTrang } from "@/components/ui/MucTrang";
import { Bang, type Cot } from "@/components/ui/Table";
import { ChonKhoangNgay } from "@/components/trang-chu/ChonKhoangNgay";
import { ChiTieuDot1 } from "@/components/marketing/ChiTieuDot1";

/** Phễu Lead → Doanh thu (0381, chị Lâm 08/12/2026: "đấu nối đến tận cuối cùng"). CHỈ ĐỌC.
 *  - Mỗi lead phát sinh trong kỳ một dòng (bc_pheu_lead): liên hệ được, đặt lịch, đã đến, mua, thực thu (lịch/hoá đơn gắn lead bằng trigger).
 *  - Chi phí QC: chi_phi_qc_ngay trong kỳ theo chiến dịch (bỏ chiến dịch giả pancake-hoi-thoai); theo nguồn = nguồn của chiến dịch.
 *    Chi phí không có cột chi nhánh: khi lọc chi nhánh chỉ cộng chiến dịch của chi nhánh đó + chiến dịch dùng chung (không gắn chi nhánh).
 *  - Kiểm soát dữ liệu: ds_ngoai_le_mkt (7 ngày) để quản lý dọn mỗi ngày. */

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

const pt = (a: number, b: number) => { const t = tiLe(a, b); return t == null ? "–" : `${Math.round(t * 100)}%`; };
const oBuoc = (so: number, lead: number) => <>{soVN(so)} <span className="text-muc-3">· {pt(so, lead)}</span></>;
const phutDep = (p: number | null) => (p == null ? "–" : p < 60 ? `${Math.round(p)} phút` : p < 1440 ? `${(p / 60).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giờ` : `${(p / 1440).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ngày`);
const tienHoac = (n: number | null) => (n == null ? "–" : tienVN(n));

type Ngoai = {
  lich_thieu_nguon: { id: string; bat_dau: string; khach_id: string | null; khach: string | null; nguon: string | null; khach_moi: boolean | null }[];
  khach_moi_thieu_nguon: { id: string; ho_ten: string; tao_luc: string; nguon_chi_tiet: string | null }[];
  hoi_thoai_chua_lead: { id: string; ten: string | null; sdt: string; tin_cuoi_luc: string | null; khach_id: string | null }[];
  lead_qua_han: { id: string; ma: string; ho_ten: string; owner_id: string | null; giai_doan: string; qua_phut: number }[];
  lead_chua_nguoi: number; hoa_don_khach_moi_khong_lead: number;
};

export default async function TrangPheuLead({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; cn?: string }> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, hom = homNayHCM();
  let tu = NGAY.test(sp.tu ?? "") ? sp.tu! : `${hom.slice(0, 8)}01`;
  let den = NGAY.test(sp.den ?? "") ? sp.den! : hom;
  if (tu > den) [tu, den] = [den, tu];
  const dsCn = nd.chiNhanhId ? [] : await chiNhanhHoatDong().catch(() => []);
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : null);
  const db = sb();

  const [dong, cp, { data: cd }, { data: nguon }, { data: ngoaiJson, error: loiNgoai }] = await Promise.all([
    layHet((a, b) => db.rpc("bc_pheu_lead", { p_tu: tu, p_den: den, p_cn: cn ?? undefined }).order("lead_id").range(a, b), "bc_pheu_lead"),
    layHet((a, b) => db.from("chi_phi_qc_ngay").select("id, chien_dich_id, chi_phi").gte("ngay", tu).lte("ngay", den).order("id").range(a, b), "chi_phi_qc_ngay"),
    db.from("chien_dich").select("id, ma, ten, nguon_id, chi_nhanh_id"),
    db.from("nguon_lead").select("id, ten").order("thu_tu"),
    db.rpc("ds_ngoai_le_mkt", { p_cn: cn ?? undefined, p_ngay: 7 }),
  ]);
  const ngoai = (ngoaiJson ?? {}) as Partial<Ngoai>;
  const lichThieu = ngoai.lich_thieu_nguon ?? [], khachThieu = ngoai.khach_moi_thieu_nguon ?? [], htChuaLead = ngoai.hoi_thoai_chua_lead ?? [], quaHan = ngoai.lead_qua_han ?? [];

  const cdTheoId = new Map((cd ?? []).map((c) => [c.id, c]));
  const idPancake = (cd ?? []).find((c) => c.ma === "pancake-hoi-thoai")?.id;
  // Tư vấn chỉ thấy lead mình phụ trách nên không có chi phí quảng cáo (chi phí chung chia cho lead của một người thì sai).
  // Vai khác không có số tổng (Marketing… — chủ phòng khám 12/12/2026) vẫn thấy mọi lead và chi phí quảng cáo, chỉ ẩn thực thu / ROAS (là doanh thu chung).
  const chiMinh = chiDoanhSoCuaMinh(nd) && nd.vaiTro === "tu_van";
  const anThu = chiDoanhSoCuaMinh(nd) && !chiMinh;
  const cpKy = chiMinh ? [] : cp.filter((r) => {
    if (r.chien_dich_id === idPancake) return false;
    const c = cdTheoId.get(r.chien_dich_id);
    return !cn || !c?.chi_nhanh_id || c.chi_nhanh_id === cn;
  });
  const tongChi = cpKy.reduce((s, r) => s + Number(r.chi_phi), 0);
  const ds: DongPheu[] = chiMinh ? (dong as DongPheu[]).filter((d) => d.owner_id === nd.nhanVienId) : dong;
  const tong = tongPheu(ds, tongChi);
  const theoNguon = gomPheu(ds, (d) => d.nguon_id, chiPhiTheo(cpKy, (id) => cdTheoId.get(id)?.nguon_id));
  const theoCd = gomPheu(ds, (d) => d.chien_dich_id, chiPhiTheo(cpKy, (id) => id));
  const theoNguoi = gomPheu(ds, (d) => d.owner_id);

  const idsNv = [...new Set([...theoNguoi.map((x) => x.khoa), ...quaHan.map((l) => l.owner_id ?? "")].filter(Boolean))];
  const idsLich = lichThieu.map((l) => l.id);
  const [{ data: nv }, { data: cnLich }] = await Promise.all([
    idsNv.length ? db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
    idsLich.length ? db.from("lich_hen").select("id, chi_nhanh_id").in("id", idsLich) : Promise.resolve({ data: [] as { id: string; chi_nhanh_id: string }[] }),
  ]);
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten])), tenNguon = new Map((nguon ?? []).map((n) => [n.id, n.ten]));
  const cnCuaLich = new Map((cnLich ?? []).map((l) => [l.id, l.chi_nhanh_id]));
  const xemKhach = coQuyen(nd, "khach.xem"), xemLich = coQuyen(nd, "lich.xem");

  const cotChung = (coChi: boolean): Cot<NhomPheu>[] => [
    { nhan: "Lead", hienThi: (r) => soVN(r.lead), phai: true },
    { nhan: "Liên hệ được", hienThi: (r) => oBuoc(r.lienHe, r.lead), phai: true },
    { nhan: "Đặt lịch", hienThi: (r) => oBuoc(r.datLich, r.lead), phai: true },
    { nhan: "Đã đến", hienThi: (r) => oBuoc(r.daDen, r.lead), phai: true },
    { nhan: "Mua", hienThi: (r) => oBuoc(r.mua, r.lead), phai: true },
    ...(anThu ? [] : [{ nhan: "Doanh thu thực thu", hienThi: (r: NhomPheu) => tienVN(r.doanhThu), phai: true }]),
    ...(coChi ? [
      { nhan: "Chi phí QC", hienThi: (r: NhomPheu) => tienHoac(r.chiPhi), phai: true },
      { nhan: "CPL", hienThi: (r: NhomPheu) => tienHoac(r.cpl), phai: true },
      { nhan: "Chi phí/khách đến", hienThi: (r: NhomPheu) => tienHoac(r.cpDen), phai: true },
      ...(anThu ? [] : [{ nhan: "ROAS", hienThi: (r: NhomPheu) => (r.roas == null ? "–" : `${r.roas.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}x`), phai: true }]),
    ] : []),
    { nhan: "Phản hồi đầu (trung vị)", hienThi: (r) => phutDep(r.phanHoiTrungVi), phai: true },
  ];
  const cotTen = (nhan: string, ten: (k: string) => string): Cot<NhomPheu> => ({ nhan, chinh: true, hienThi: (r) => (r.khoa ? ten(r.khoa) : <span className="text-muc-3">Chưa gắn</span>) });

  const goc = `/marketing/pheu?tu=${tu}&den=${den}`;
  const o = [
    { nhan: "Lead", so: soVN(tong.lead), phu: `liên hệ được ${pt(tong.lienHe, tong.lead)}` },
    { nhan: "Đặt lịch", so: soVN(tong.datLich), phu: `${pt(tong.datLich, tong.lead)} số lead` },
    { nhan: "Đã đến", so: soVN(tong.daDen), phu: `${pt(tong.daDen, tong.lead)} số lead` },
    { nhan: "Mua", so: soVN(tong.mua), phu: `${pt(tong.mua, tong.lead)} số lead` },
    { nhan: "Thực thu", so: tienGon(tong.doanhThu), phu: tienVN(tong.doanhThu) },
    { nhan: "Chi phí QC", so: tienGon(tongChi), phu: `CPL ${tienHoac(tong.cpl)}` },
    { nhan: "Chi phí/khách đến", so: tong.cpDen == null ? "–" : tienGon(tong.cpDen), phu: anThu ? "" : tong.roas == null ? "ROAS –" : `ROAS ${tong.roas.toLocaleString("vi-VN", { maximumFractionDigits: 2 })}x` },
    { nhan: "Phản hồi đầu", so: phutDep(tong.phanHoiTrungVi), phu: "trung vị từ lúc lead vào" },
  ].filter((x) => (!chiMinh || !x.nhan.startsWith("Chi phí")) && (!anThu || x.nhan !== "Thực thu"));

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing", nhan: "Marketing" }} tieuDe="Phễu Lead → Doanh thu"
        phu="Mỗi lead phát sinh trong kỳ đi tới đâu: liên hệ, đặt lịch, đến, mua và thực thu. Lịch hẹn, hoá đơn tự gắn với lead nên số liệu lấy thẳng từ phần mềm." />
      {chiMinh && <p className="mb-3 text-[13px] text-muc-3">Chỉ gồm lead bạn phụ trách.</p>}
      {dsCn.length > 0 && (
        <div role="group" aria-label="Chi nhánh" className="mb-3 inline-flex flex-wrap gap-1 rounded-vua bg-vien/40 p-1">
          {[{ id: "", ten: "Tất cả chi nhánh" }, ...dsCn].map((c) => (
            <Link key={c.id} href={`${goc}${c.id ? `&cn=${c.id}` : ""}`} scroll={false} aria-current={(cn ?? "") === c.id ? "true" : undefined}
              className={`whitespace-nowrap rounded-nho px-3 py-1.5 text-[13.5px] font-medium ${(cn ?? "") === c.id ? "bg-giay-sang text-nhan-dam shadow-sm" : "text-muc-3 hover:text-muc"}`}>{c.ten}</Link>
          ))}
        </div>
      )}
      <div className="mt-2"><ChonKhoangNgay goc={`/marketing/pheu?cn=${cn ?? ""}`} tu={tu} den={den} /></div>
      <p className="-mt-3 mb-4 text-[12.5px] text-muc-3">Từ {ngayVN(tu)} đến {ngayVN(den)} · tính theo ngày lead phát sinh · bỏ lead trùng / không hợp lệ.</p>

      <div className="mb-6"><ChiTieuDot1 ds={chiMinh ? dong.filter((d) => d.owner_id === nd.nhanVienId) : dong} /></div>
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
        <MucTrang noi tieuDe="Theo nguồn">
          <Bang cot={[cotTen("Nguồn", (k) => tenNguon.get(k) ?? "Nguồn đã xoá"), ...cotChung(!chiMinh)]} duLieu={theoNguon} khoa={(r) => r.khoa || "-"} trong="Chưa có lead trong khoảng này." />
          <p className="mt-2 text-[12px] text-muc-3">Chi phí theo nguồn = chi phí các chiến dịch gắn nguồn đó; chiến dịch chưa gắn nguồn nằm ở dòng Chưa gắn.</p>
        </MucTrang>
        <MucTrang noi tieuDe="Theo chiến dịch">
          <Bang cot={[cotTen("Chiến dịch", (k) => cdTheoId.get(k)?.ten ?? "Chiến dịch đã xoá"), ...cotChung(!chiMinh)]} duLieu={theoCd} khoa={(r) => r.khoa || "-"} trong="Chưa có lead hay chi phí trong khoảng này." />
        </MucTrang>
        <MucTrang noi tieuDe="Theo người phụ trách">
          <Bang cot={[cotTen("Người phụ trách", (k) => tenNv.get(k) ?? "?"), ...cotChung(false)]} duLieu={theoNguoi} khoa={(r) => r.khoa || "-"} trong="Chưa có lead trong khoảng này." />
        </MucTrang>

        <MucTrang noi tieuDe="Kiểm soát dữ liệu" phai={<span className="text-muc-3">7 ngày qua</span>}>
          <div className="mb-4 flex flex-wrap gap-x-6 gap-y-1 text-[13.5px] text-muc-2">
            <span>Lead đang mở chưa có người phụ trách: <b className={`tabular-nums ${ngoai.lead_chua_nguoi ? "text-canh-bao" : "text-muc"}`}>{soVN(ngoai.lead_chua_nguoi ?? 0)}</b> · <Link href="/marketing/lead" className="font-medium text-nhan-dam hover:underline">Hộp Lead</Link></span>
            <span>Hoá đơn khách mới không gắn lead: <b className={`tabular-nums ${ngoai.hoa_don_khach_moi_khong_lead ? "text-canh-bao" : "text-muc"}`}>{soVN(ngoai.hoa_don_khach_moi_khong_lead ?? 0)}</b></span>
          </div>
          {loiNgoai ? <p role="alert" className="text-[13.5px] text-loi">Chưa tải được danh sách kiểm soát dữ liệu. Tải lại trang sau vài giây.</p> : <div className="grid gap-5 lg:grid-cols-2">
            <DsNgoaiLe tieuDe="Lịch hẹn thiếu nguồn" so={lichThieu.length} trong="Lịch mới đều đã ghi nguồn.">
              {lichThieu.map((l) => {
                const cnL = cnCuaLich.get(l.id);
                const href = xemLich ? `/lich-hen?ngay=${ngayCuaIso(l.bat_dau)}${cnL ? `&cn=${cnL}` : ""}&lich=${l.id}` : xemKhach && l.khach_id ? `/khach-hang/${l.khach_id}` : null;
                return <DongNgoaiLe key={l.id} href={href} ten={l.khach ?? "Khách chưa rõ"} phu={`${ngayGioVN(l.bat_dau)}${l.khach_moi ? " · khách mới" : ""}${l.nguon ? ` · mã nguồn cũ ${l.nguon}` : ""}`} />;
              })}
            </DsNgoaiLe>
            <DsNgoaiLe tieuDe="Khách mới thiếu nguồn" so={khachThieu.length} trong="Khách mới đều có nguồn.">
              {khachThieu.map((k) => <DongNgoaiLe key={k.id} href={xemKhach ? `/khach-hang/${k.id}` : null} ten={k.ho_ten} phu={`Tạo ${ngayGioVN(k.tao_luc)}${k.nguon_chi_tiet ? ` · ${k.nguon_chi_tiet}` : ""}`} />)}
            </DsNgoaiLe>
            <DsNgoaiLe tieuDe="Hội thoại có SĐT chưa thành lead" so={htChuaLead.length} trong="Hội thoại có số điện thoại đều đã thành lead.">
              {htChuaLead.map((h) => <DongNgoaiLe key={h.id} href={`/marketing/hop-thu?c=${h.id}`} ten={h.ten ?? h.sdt} phu={`${h.sdt}${h.tin_cuoi_luc ? ` · tin cuối ${ngayGioVN(h.tin_cuoi_luc)}` : ""}${h.khach_id ? " · đã là khách" : ""}`} />)}
            </DsNgoaiLe>
            <DsNgoaiLe tieuDe="Lead quá hạn xử lý" so={quaHan.length} trong="Không có lead quá hạn.">
              {quaHan.map((l) => <DongNgoaiLe key={l.id} href={`/marketing/lead/${l.id}`} ten={`${l.ma} · ${l.ho_ten}`} phu={`${l.giai_doan} · quá ${phutDep(Number(l.qua_phut))} · ${l.owner_id ? tenNv.get(l.owner_id) ?? "?" : "chưa ai nhận"}`} />)}
            </DsNgoaiLe>
          </div>}
        </MucTrang>
      </div>
    </div>
  );
}

function DsNgoaiLe({ tieuDe, so, trong, children }: { tieuDe: string; so: number; trong: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-muc">{tieuDe}<span className={`rounded-tag px-2 py-0.5 text-[12px] tabular-nums ${so ? "bg-canh-bao-nen text-canh-bao" : "bg-giay-tram text-muc-3"}`}>{so >= 100 ? "100+" : so}</span></h3>
      {so === 0 ? <p className="text-[13px] text-muc-3">{trong}</p> : <ul className="max-h-72 divide-y divide-vien overflow-y-auto">{children}</ul>}
    </section>
  );
}

function DongNgoaiLe({ href, ten, phu }: { href: string | null; ten: string; phu: string }) {
  return (
    <li className="py-2">
      {href ? <Link href={href} className="text-[14px] font-medium text-nhan-dam hover:underline">{ten}</Link> : <span className="text-[14px] text-muc">{ten}</span>}
      <div className="text-[12.5px] text-muc-3">{phu}</div>
    </li>
  );
}

import Link from "next/link";
import { sb } from "@/lib/db";
import { gioVN, ngayCuaIso, ngayVN } from "@/lib/dinh-dang";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { tenGonNv } from "@/lib/lua-chon-nhan-vien";
import { Bang, type Cot } from "@/components/ui/Table";
import { chuanKhoangGhiChu, demThieuTheoKtv, thieuGhiChu, TOI_DA_NGAY_GHI_CHU } from "@/lib/ghi-chu-ktv";
import { congNgay } from "@/lib/dinh-dang";

const TOI_DA = 1000;
const UUID = /^[0-9a-f-]{36}$/i;
type Loc = { tu?: string; den?: string; nv?: string; cn?: string; thieu?: string };

/** Tab "Ghi chú KTV" của Khách chờ làm (Seoul Spa 24/12/2026): buổi Đã làm xong trong khoảng ngày, kèm ghi chú và lần tới; đếm buổi thiếu ghi chú theo chuyên viên. Chỉ đọc. */
export async function BaoCaoGhiChuKtv({ loc, chiNhanhCoDinh, homNay }: { loc: Loc; chiNhanhCoDinh: string | null; homNay: string }) {
  const { tu, den } = chuanKhoangGhiChu(loc.tu, loc.den, homNay);
  const nvLoc = UUID.test(loc.nv ?? "") ? loc.nv! : "";
  const chiThieu = loc.thieu === "1";
  const db = sb();
  const { data: dsCn } = await dsChiNhanhRutGon();
  const cn = chiNhanhCoDinh ?? (UUID.test(loc.cn ?? "") ? loc.cn! : "");
  let q = db.from("buoi_cho_lam").select("id, khach_id, dich_vu_id, nv_ids, xong_luc, ghi_chu, ke_tiep_ngay, ke_tiep_noi_dung, chi_nhanh_id").eq("trang_thai", "xong")
    .gte("xong_luc", new Date(`${tu}T00:00:00+07:00`).toISOString()).lt("xong_luc", new Date(`${congNgay(den, 1)}T00:00:00+07:00`).toISOString())
    .order("xong_luc", { ascending: false }).limit(TOI_DA);
  if (cn) q = q.eq("chi_nhanh_id", cn);
  if (nvLoc) q = q.contains("nv_ids", [nvLoc]);
  const [{ data, error }, { data: nvDm }] = await Promise.all([q, db.from("nhan_vien").select("id, ho_ten, vai_tro, chi_nhanh_id").eq("hoat_dong", true).in("vai_tro", ["ktv", "bac_si"]).order("ho_ten")]);
  if (error) console.error("BaoCaoGhiChuKtv:", error.message);
  const rows = data ?? [];
  const idsNv = [...new Set(rows.flatMap((r) => r.nv_ids))];
  const [{ data: kh }, { data: dv }, { data: nvTen }] = rows.length ? await Promise.all([
    db.from("khach_hang").select("id, ho_ten").in("id", [...new Set(rows.map((r) => r.khach_id))]),
    db.from("dich_vu").select("id, ten").in("id", [...new Set(rows.map((r) => r.dich_vu_id))]),
    idsNv.length ? db.from("nhan_vien").select("id, ho_ten").in("id", idsNv) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
  ]) : [{ data: [] }, { data: [] }, { data: [] }];
  const mK = new Map((kh ?? []).map((k) => [k.id, k.ho_ten])), mD = new Map((dv ?? []).map((d) => [d.id, d.ten]));
  const mN = new Map([...(nvDm ?? []), ...(nvTen ?? [])].map((n) => [n.id, tenGonNv(n.ho_ten)]));
  const demKtv = demThieuTheoKtv(rows);
  const tongThieu = rows.filter(thieuGhiChu).length;
  const ds = chiThieu ? rows.filter(thieuGhiChu) : rows;

  const url = (doi: Record<string, string>) => `/the/cho-lam?${new URLSearchParams(Object.entries({ tab: "ghi_chu", tu, den, nv: nvLoc, cn: chiNhanhCoDinh ? "" : cn, thieu: chiThieu ? "1" : "", ...doi }).filter(([, v]) => v))}`;
  type Dong = (typeof rows)[number];
  const cot: Cot<Dong>[] = [
    { nhan: "Xong lúc", hienThi: (r) => (r.xong_luc ? <span className="tabular-nums">{gioVN(r.xong_luc)} {ngayVN(ngayCuaIso(r.xong_luc))}</span> : "—") },
    { nhan: "Khách", chinh: true, hienThi: (r) => <Link href={`/khach-hang/${r.khach_id}`} className="font-semibold uppercase text-nhan-dam hover:underline">{mK.get(r.khach_id) ?? "Khách"}</Link> },
    { nhan: "Dịch vụ", hienThi: (r) => mD.get(r.dich_vu_id) ?? "—" },
    { nhan: "Chuyên viên", hienThi: (r) => r.nv_ids.map((x) => mN.get(x) ?? "?").join(", ") || "—" },
    { nhan: "Ghi chú", hienThi: (r) => (thieuGhiChu(r) ? <span className="rounded-tag bg-loi-nen px-2 py-0.5 text-[12px] font-medium text-loi">Thiếu ghi chú</span> : <span className="whitespace-pre-line text-muc">{r.ghi_chu}</span>) },
    { nhan: "Lần tới", hienThi: (r) => (r.ke_tiep_ngay || r.ke_tiep_noi_dung ? <span>{r.ke_tiep_ngay ? <b className="font-medium tabular-nums">{ngayVN(r.ke_tiep_ngay)}</b> : null}{r.ke_tiep_ngay && r.ke_tiep_noi_dung ? " · " : ""}{r.ke_tiep_noi_dung}</span> : <span className="text-muc-3">—</span>) },
  ];
  const o = "rounded-nho border border-vien-dam bg-transparent px-2.5 py-1.5";

  return (
    <section aria-label="Báo cáo ghi chú chuyên viên" className="space-y-4">
      <form action="/the/cho-lam" className="flex flex-wrap items-end gap-3 text-[13px] text-muc-3">
        <input type="hidden" name="tab" value="ghi_chu" />
        <label className="flex flex-col gap-1">Từ ngày<input type="date" name="tu" defaultValue={tu} max={homNay} className={o} /></label>
        <label className="flex flex-col gap-1">Đến ngày<input type="date" name="den" defaultValue={den} max={homNay} className={o} /></label>
        <label className="flex flex-col gap-1">Chuyên viên
          <select name="nv" defaultValue={nvLoc} className={o}>
            <option value="">Tất cả</option>
            {(nvDm ?? []).filter((n) => !cn || n.chi_nhanh_id === cn || n.id === nvLoc).map((n) => <option key={n.id} value={n.id}>{n.ho_ten}</option>)}
          </select>
        </label>
        {!chiNhanhCoDinh && (dsCn?.length ?? 0) > 1 && (
          <label className="flex flex-col gap-1">Chi nhánh
            <select name="cn" defaultValue={cn} className={o}>
              <option value="">Tất cả</option>
              {(dsCn ?? []).map((c) => <option key={c.id} value={c.id}>{c.ten}</option>)}
            </select>
          </label>
        )}
        <label className="flex items-center gap-2 pb-1.5"><input type="checkbox" name="thieu" value="1" defaultChecked={chiThieu} />Buổi thiếu ghi chú</label>
        <button className="rounded-nho border border-vien-dam px-3 py-1.5 text-muc-2 hover:bg-giay-tram">Xem</button>
      </form>
      <p className="text-[13.5px] text-muc-3 tabular-nums" aria-live="polite">
        {ngayVN(tu)} – {ngayVN(den)} (tối đa {TOI_DA_NGAY_GHI_CHU} ngày): <b className="font-semibold text-muc">{rows.length}</b> buổi đã làm xong{rows.length >= TOI_DA ? ` (chỉ hiện ${TOI_DA} buổi mới nhất, thu hẹp khoảng ngày để xem đủ)` : ""} · thiếu ghi chú <b className="font-semibold text-loi">{tongThieu}</b>
      </p>
      {demKtv.length > 0 && (
        <div>
          <h2 className="mb-2 text-[15px] font-semibold text-muc">Buổi thiếu ghi chú theo chuyên viên</h2>
          <ul className="flex flex-wrap gap-2 text-[13px]">
            {demKtv.map((d) => (
              <li key={d.nvId}>
                <Link href={url({ nv: d.nvId, thieu: d.thieu ? "1" : "" })} className={`inline-flex items-center gap-1.5 rounded-tag border px-2.5 py-1 hover:bg-giay-tram ${d.nvId === nvLoc ? "border-nhan" : "border-vien"}`}>
                  <span className="text-muc">{mN.get(d.nvId) ?? "?"}</span>
                  <span className={`tabular-nums ${d.thieu ? "font-semibold text-loi" : "text-muc-3"}`}>{d.thieu}/{d.tong}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[12px] text-muc-3">Số buổi thiếu ghi chú / số buổi đã làm xong. Buổi nhiều người làm thì tính cho mỗi người.</p>
        </div>
      )}
      <Bang noi cot={cot} duLieu={ds} khoa={(r) => r.id} trong={chiThieu ? "Không có buổi nào thiếu ghi chú trong khoảng này." : "Chưa có buổi nào làm xong trong khoảng này."} />
    </section>
  );
}

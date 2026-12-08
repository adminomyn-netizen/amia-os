import Link from "next/link";
import { sb } from "@/lib/db";
import { ngayVN } from "@/lib/dinh-dang";
import { idNguoiLam } from "@/lib/nguoi-lam";
import { docNguoiLam } from "@/lib/doc-nguoi-lam";
import { Bang } from "@/components/ui/Table";

type Dong = { khoa: string; ngay: string; dv: string; nguoi: string; ghiChu: string; nguon: "buoi" | "lich" | "hd"; the?: string | null };

/** Tab "Lịch sử làm dịch vụ" trong hồ sơ khách: mọi buổi khách ĐÃ làm (ngày, dịch vụ, ai làm, ghi chú) để chuyên viên chăm đúng liệu trình.
 *  Gộp 2 nguồn: buổi đã làm trên AMIA OS (trừ thẻ/ghi nhận) và lịch hẹn đã hoàn thành (kể cả lịch chuyển từ SalonHero). Lịch đã có buổi thì chỉ hiện buổi, không trùng. Chỉ đọc. */
export async function LichSuLamDichVu({ khachId, tatCa }: { khachId: string; tatCa: boolean }) {
  const db = sb();
  const [{ data: buoi }, { data: lich }] = await Promise.all([
    db.from("buoi_thuc_hien").select("id, ngay_lam, dich_vu_id, nv_thuc_hien_id, bac_si_id, ghi_chu, the_id, lich_hen_id").eq("khach_id", khachId).eq("trang_thai", "da_lam").order("ngay_lam", { ascending: false }).limit(1000),
    db.from("lich_hen").select("id, bat_dau, nhan_vien_id, nhan_vien_ten, dich_vu_ten, ghi_chu").eq("khach_id", khachId).eq("trang_thai", "hoan_thanh").order("bat_dau", { ascending: false }).limit(1000),
  ]);
  // Lịch chuyển từ SalonHero không mang tên dịch vụ, người làm (Hoài Thương 6/12/2026: "xem lại dịch vụ lần trước k xem được").
  // Hoá đơn cũ SalonHero (la_lich_su) có từng dòng dịch vụ khách làm + người phục vụ: lấy theo ngày để bù.
  const { data: hdCu } = await db.from("hoa_don").select("id, ngay_hd, ma").eq("khach_id", khachId).eq("la_lich_su", true).neq("trang_thai", "huy").limit(1000);
  const ngayHd = new Map((hdCu ?? []).map((h) => [h.id, h.ngay_hd as string]));
  const { data: dongCu } = ngayHd.size ? await db.from("hoa_don_dong").select("id, hoa_don_id, ten, so_luong").in("hoa_don_id", [...ngayHd.keys()]).eq("loai", "dich_vu").limit(5000) : { data: [] as { id: string; hoa_don_id: string; ten: string; so_luong: number }[] };
  const { data: nvCu } = dongCu?.length ? await db.from("dong_nhan_vien").select("dong_id, nhan_vien:nhan_vien_id(ho_ten)").in("dong_id", dongCu.map((d) => d.id)).eq("vai", "phuc_vu") : { data: [] as { dong_id: string; nhan_vien: { ho_ten: string } | { ho_ten: string }[] | null }[] };
  const nguoiDongCu = new Map<string, string[]>();
  for (const x of (nvCu ?? []) as { dong_id: string; nhan_vien: { ho_ten: string } | { ho_ten: string }[] | null }[]) {
    const t = Array.isArray(x.nhan_vien) ? x.nhan_vien[0]?.ho_ten : x.nhan_vien?.ho_ten;
    if (t) nguoiDongCu.set(x.dong_id, [...(nguoiDongCu.get(x.dong_id) ?? []), t]);
  }
  const shTheoNgay = new Map<string, { dv: string[]; nguoi: string[] }>();
  for (const d of dongCu ?? []) {
    const ng = ngayHd.get(d.hoa_don_id);
    if (!ng) continue;
    const o = shTheoNgay.get(ng) ?? { dv: [], nguoi: [] };
    o.dv.push(d.so_luong > 1 ? `${d.ten} ×${d.so_luong}` : d.ten);
    o.nguoi.push(...(nguoiDongCu.get(d.id) ?? []));
    shTheoNgay.set(ng, o);
  }
  // Dịch vụ LẺ bán trên hoá đơn AMIA OS (không qua thẻ, không tạo buổi) — Bích 8/12/2026: khách mua Ultherapy làm luôn mà lịch sử không có.
  // Bỏ dòng đã có buổi cùng dịch vụ cùng ngày để không trùng.
  const { data: hdMoi } = await db.from("hoa_don").select("id, ngay_hd, ma").eq("khach_id", khachId).eq("la_lich_su", false).eq("trang_thai", "hoan_thanh").limit(1000);
  const hdMoiMap = new Map((hdMoi ?? []).map((h) => [h.id, h]));
  const { data: dongLe } = hdMoiMap.size ? await db.from("hoa_don_dong").select("id, hoa_don_id, ten, so_luong, dich_vu_id").in("hoa_don_id", [...hdMoiMap.keys()]).eq("loai", "dich_vu").is("goi_id", null).limit(5000) : { data: [] as { id: string; hoa_don_id: string; ten: string; so_luong: number; dich_vu_id: string | null }[] };
  const { data: nvLe } = dongLe?.length ? await db.from("dong_nhan_vien").select("dong_id, nhan_vien:nhan_vien_id(ho_ten)").in("dong_id", dongLe.map((d) => d.id)).eq("vai", "phuc_vu") : { data: [] as { dong_id: string; nhan_vien: { ho_ten: string } | { ho_ten: string }[] | null }[] };
  const nguoiLe = new Map<string, string[]>();
  for (const x of (nvLe ?? []) as { dong_id: string; nhan_vien: { ho_ten: string } | { ho_ten: string }[] | null }[]) {
    const t = Array.isArray(x.nhan_vien) ? x.nhan_vien[0]?.ho_ten : x.nhan_vien?.ho_ten;
    if (t) nguoiLe.set(x.dong_id, [...(nguoiLe.get(x.dong_id) ?? []), t]);
  }
  const buoiNgayDv = new Set((buoi ?? []).map((b) => `${b.ngay_lam}|${b.dich_vu_id}`));
  const dongMuaLe: Dong[] = (dongLe ?? []).flatMap((d) => {
    const h = hdMoiMap.get(d.hoa_don_id);
    if (!h || (d.dich_vu_id && buoiNgayDv.has(`${h.ngay_hd}|${d.dich_vu_id}`))) return [];
    return [{ khoa: `d${d.id}`, ngay: h.ngay_hd as string, nguon: "hd" as const, dv: d.so_luong > 1 ? `${d.ten} ×${d.so_luong}` : d.ten, nguoi: (nguoiLe.get(d.id) ?? []).join(", "), ghiChu: `Mua lẻ, hoá đơn ${h.ma}` }];
  });
  const lichCoBuoi = new Set((buoi ?? []).map((b) => b.lich_hen_id).filter((x): x is string => !!x));
  const lichRieng = (lich ?? []).filter((l) => !lichCoBuoi.has(l.id));
  const idLich = lichRieng.map((l) => l.id);
  const idDv = [...new Set((buoi ?? []).map((b) => b.dich_vu_id))];
  const dongLam = await docNguoiLam((buoi ?? []).map((b) => b.id));
  const idNv = [...new Set([...(buoi ?? []).flatMap((b) => [...idNguoiLam(b, dongLam), b.bac_si_id]), ...lichRieng.map((l) => l.nhan_vien_id)].filter((x): x is string => !!x))];
  const idThe = [...new Set((buoi ?? []).map((b) => b.the_id).filter((x): x is string => !!x))];
  const [{ data: dvs }, { data: nvs }, { data: ldv }, { data: the }] = await Promise.all([
    idDv.length ? db.from("dich_vu").select("id, ten").in("id", idDv) : Promise.resolve({ data: [] as { id: string; ten: string }[] }),
    idNv.length ? db.from("nhan_vien").select("id, ho_ten").in("id", idNv) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
    idLich.length ? db.from("lich_hen_dich_vu").select("lich_id, dich_vu:dich_vu_id(ten)").in("lich_id", idLich) : Promise.resolve({ data: [] as { lich_id: string; dich_vu: { ten: string } | { ten: string }[] | null }[] }),
    idThe.length ? db.from("v_the_khach").select("id, ma").in("id", idThe) : Promise.resolve({ data: [] as { id: string; ma: string }[] }),
  ]);
  const tenDv = new Map((dvs ?? []).map((d) => [d.id, d.ten])), tenNv = new Map((nvs ?? []).map((n) => [n.id, n.ho_ten])), maThe = new Map((the ?? []).map((t) => [t.id, t.ma]));
  const dvLich = new Map<string, string[]>();
  for (const x of (ldv ?? []) as { lich_id: string; dich_vu: { ten: string } | { ten: string }[] | null }[]) {
    const t = Array.isArray(x.dich_vu) ? x.dich_vu[0]?.ten : x.dich_vu?.ten;
    if (t) dvLich.set(x.lich_id, [...(dvLich.get(x.lich_id) ?? []), t]);
  }
  const homNay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const daBu = new Set<string>();
  const tatCaDong: Dong[] = [
    ...(buoi ?? []).map((b): Dong => ({
      khoa: `b${b.id}`, ngay: b.ngay_lam, dv: tenDv.get(b.dich_vu_id) ?? "", nguon: "buoi", the: b.the_id ? maThe.get(b.the_id) ?? null : null,
      nguoi: [...new Set([...idNguoiLam(b, dongLam), b.bac_si_id ?? ""].map((id) => tenNv.get(id)).filter(Boolean))].join(", "), ghiChu: b.ghi_chu ?? "",
    })),
    ...lichRieng.map((l): Dong => {
      const ngay = homNay(l.bat_dau), dv = (dvLich.get(l.id) ?? []).join(", ") || l.dich_vu_ten || "", nguoi = tenNv.get(l.nhan_vien_id ?? "") ?? l.nhan_vien_ten ?? "";
      const sh = !dv || !nguoi ? shTheoNgay.get(ngay) : undefined;
      if (sh && !dv) daBu.add(ngay);
      return { khoa: `l${l.id}`, ngay, nguon: "lich", dv: dv || (sh ? [...new Set(sh.dv)].join(", ") : ""), nguoi: nguoi || (sh ? [...new Set(sh.nguoi)].join(", ") : ""), ghiChu: l.ghi_chu ?? "" };
    }),
  ];
  tatCaDong.push(...dongMuaLe);
  // Ngày có hoá đơn SalonHero làm dịch vụ mà không có lịch hẹn nào: vẫn hiện một dòng.
  const ngayDaCo = new Set(tatCaDong.map((d) => d.ngay));
  for (const [ngay, sh] of shTheoNgay) if (!daBu.has(ngay) && !ngayDaCo.has(ngay)) tatCaDong.push({ khoa: `h${ngay}`, ngay, nguon: "hd", dv: [...new Set(sh.dv)].join(", "), nguoi: [...new Set(sh.nguoi)].join(", "), ghiChu: "" });
  tatCaDong.sort((a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : 0));
  const dong = tatCa ? tatCaDong : tatCaDong.slice(0, 100);
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[14px] font-medium text-muc">Lịch sử làm dịch vụ · {tatCaDong.length} lần</h3>
        {tatCaDong.length > 100 && <Link href={`/khach-hang/${khachId}?tab=lich-su-lam${tatCa ? "" : "&ls=tat-ca"}`} scroll={false} className="text-[13px] font-medium text-nhan-dam hover:underline">{tatCa ? "Chỉ 100 lần gần nhất" : `Xem đủ ${tatCaDong.length} lần`}</Link>}
      </div>
      <p className="mb-3 text-[13px] text-muc-3">Những lần khách đã làm dịch vụ, mới nhất ở trên. Lịch cũ chuyển từ SalonHero lấy dịch vụ, người làm theo hoá đơn SalonHero cùng ngày.</p>
      <Bang noi duLieu={dong} khoa={(r) => r.khoa} trong="Khách chưa có lần làm dịch vụ nào."
        cot={[
          { nhan: "Ngày", chinh: true, hienThi: (r) => <span className="tabular-nums text-muc">{ngayVN(r.ngay)}</span> },
          { nhan: "Dịch vụ", hienThi: (r) => <div>{r.dv}{r.the && <div className="text-[12px] text-muc-3">Trừ thẻ {r.the}</div>}</div> },
          { nhan: "Người làm", hienThi: (r) => r.nguoi },
          { nhan: "Ghi chú", hienThi: (r) => <span className="text-[13px]">{r.ghiChu}</span> },
        ]} />
    </>
  );
}

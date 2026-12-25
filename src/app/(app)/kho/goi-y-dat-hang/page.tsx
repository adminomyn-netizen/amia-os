import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { sb } from "@/lib/db";
import { soVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { goiYDatHang } from "@/lib/goi-y-dat-hang";

async function docHet<T>(lay: (tu: number, den: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const ra: T[] = [];
  for (let tu = 0; ; tu += 1000) {
    const { data, error } = await lay(tu, tu + 999);
    if (error) throw new Error(error.message);
    ra.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return ra;
  }
}

/** Gợi ý đặt hàng, gom theo nhà cung cấp của đơn mua gần nhất. Chỉ xem, không có giá. */
export default async function TrangGoiYDatHang({ searchParams }: { searchParams: Promise<{ cn?: string }> }) {
  const nd = await yeuCauQuyen("kho.xem");
  const sp = await searchParams;
  const { data: dsCn } = await dsChiNhanhRutGon();
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : dsCn[0]?.id ?? "");
  const db = sb();
  const [dsSp, ton] = await Promise.all([
    docHet((tu, den) => db.from("san_pham").select("id, ten, don_vi, don_vi_mua, he_so_quy_doi, ngay_giao_hang_ncc").eq("hoat_dong", true).eq("theo_doi_kho", true).order("id").range(tu, den)),
    docHet((tu, den) => db.from("v_ton_hien_tai").select("san_pham_id, ton, ton_toi_thieu, ton_toi_da, xuat_bq_14n").eq("chi_nhanh_id", cn).order("san_pham_id").range(tu, den)),
  ]);
  const mSp = new Map(dsSp.map((s) => [s.id, s]));
  const goiY = goiYDatHang(ton.flatMap((t) => {
    const s = t.san_pham_id ? mSp.get(t.san_pham_id) : undefined;
    return s ? [{ san_pham_id: s.id, ton: Number(t.ton ?? 0), toiThieu: Number(t.ton_toi_thieu ?? 0), toiDa: t.ton_toi_da == null ? null : Number(t.ton_toi_da), xuatBq: Number(t.xuat_bq_14n ?? 0), ngayGiao: s.ngay_giao_hang_ncc }] : [];
  }));

  // Nhà cung cấp thường mua: đơn mua gần nhất (chưa bị từ chối / huỷ) có mặt hàng đó.
  const ids = goiY.map((g) => g.san_pham_id);
  const dong: { san_pham_id: string; don_mua_id: string }[] = [];
  for (let i = 0; i < ids.length; i += 100) dong.push(...await docHet((tu, den) => db.from("don_mua_dong").select("san_pham_id, don_mua_id").in("san_pham_id", ids.slice(i, i + 100)).order("id").range(tu, den)));
  const don = dong.length ? await docHet((tu, den) => db.from("don_mua").select("id, ncc_id, ngay_dat").not("trang_thai", "in", "(tu_choi,huy)").order("ngay_dat", { ascending: false }).order("id").range(tu, den)) : [];
  const { data: dsNcc } = await db.from("nha_cung_cap").select("id, ten");
  const tenNcc = new Map((dsNcc ?? []).map((n) => [n.id, n.ten]));
  const thuTu = new Map(don.map((d, i) => [d.id, { i, ncc: d.ncc_id }]));
  const nccCua = new Map<string, { i: number; ncc: string }>();
  for (const d of dong) {
    const x = thuTu.get(d.don_mua_id);
    if (x && (nccCua.get(d.san_pham_id)?.i ?? Infinity) > x.i) nccCua.set(d.san_pham_id, x);
  }
  const nhom = new Map<string, typeof goiY>();
  for (const g of goiY) {
    const ten = tenNcc.get(nccCua.get(g.san_pham_id)?.ncc ?? "") ?? "Chưa từng đặt mua";
    nhom.set(ten, [...(nhom.get(ten) ?? []), g]);
  }
  return (
    <>
      <TieuDeNoi quayLai={{ href: `/kho?cn=${cn}`, nhan: "Kho" }} tieuDe="Gợi ý đặt hàng" phu="Mặt hàng dưới mức tối thiểu hoặc sắp hết, gom theo nhà cung cấp của đơn gần nhất. Chỉ gợi ý, không tự tạo hay gửi đơn." />
      {!nd.chiNhanhId && dsCn.length > 1 && <div className="mb-4 flex flex-wrap gap-2 text-[14px]">{dsCn.map((c) => <Link key={c.id} href={`/kho/goi-y-dat-hang?cn=${c.id}`} className={`rounded-nho px-3 py-2 ${c.id === cn ? "bg-nhan-nhat font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}`}>{c.ten}</Link>)}</div>}
      {nhom.size === 0 && <p className="rounded-the border border-vien bg-giay-sang px-4 py-3 text-[14px] text-muc-2">Chưa có mặt hàng nào cần đặt. Mặt hàng chỉ được gợi ý khi đã có mức tồn tối thiểu hoặc đang xuất đều trong 14 ngày.</p>}
      {[...nhom].sort((a, b) => a[0].localeCompare(b[0], "vi")).map(([ncc, ds]) => (
        <section key={ncc} className="mb-8">
          <h2 className="mb-2 text-[15px] font-semibold text-muc">{ncc} ({soVN(ds.length)})</h2>
          <Bang noi duLieu={ds} khoa={(r) => r.san_pham_id} cot={[
            { nhan: "Vật tư / sản phẩm", chinh: true, hienThi: (r) => <span className="text-muc">{mSp.get(r.san_pham_id)?.ten}</span> },
            { nhan: "Vì sao", hienThi: (r) => (r.lyDo === "sap_het" ? <span className="text-loi">Sắp hết</span> : "Dưới mức tối thiểu") },
            { nhan: "Tồn", phai: true, hienThi: (r) => `${soVN(r.ton)} ${mSp.get(r.san_pham_id)?.don_vi ?? ""}` },
            { nhan: "Tối thiểu / tối đa", phai: true, hienThi: (r) => `${soVN(r.toiThieu)} / ${r.toiDa == null ? "chưa đặt" : soVN(r.toiDa)}` },
            { nhan: "Gợi ý đặt", phai: true, hienThi: (r) => {
              const s = mSp.get(r.san_pham_id)!, heSo = Number(s.he_so_quy_doi);
              return <span className="font-medium text-muc">{soVN(r.soLuong)} {s.don_vi}{s.don_vi_mua && heSo > 1 ? ` (${soVN(Math.ceil(r.soLuong / heSo))} ${s.don_vi_mua})` : ""}</span>;
            } },
          ]} />
        </section>
      ))}
    </>
  );
}

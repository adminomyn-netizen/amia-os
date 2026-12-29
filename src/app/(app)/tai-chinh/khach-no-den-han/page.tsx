import Link from "next/link";
import { coQuyen } from "@/lib/quyen";
import { yeuCauQuyen } from "@/lib/auth";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { sdtTheoQuyen } from "@/lib/che-sdt";
import { laUuid } from "@/lib/cong-no-the";
import { docNoCanNhac } from "@/lib/khach-no-den-han";
import { gomTheoNguoi, MOC_DEN_HAN_NGAY } from "@/lib/khach-no-den-han-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { NutXuatExcel } from "@/components/ui/NutXuatExcel";
import { BangNoCanNhac } from "@/components/cong-no/BangNoCanNhac";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const CHUA = "chua";

/**
 * Khách nợ đến hạn theo tư vấn (Kế toán duyệt 29/12/2026): mỗi người phụ trách một dòng (số khách, tổng tiền đến hạn, đã gọi tuần này, ngày hẹn),
 * bấm vào xem danh sách; người có quyền Thu nợ giao / đổi người phụ trách. Quyền như Công nợ tổng hợp (baocao.tien + baocao.tong);
 * tài khoản gắn chi nhánh chỉ thấy chi nhánh mình. Không có giá vốn / lãi.
 */
export default async function TrangKhachNoDenHan({ searchParams }: { searchParams: Promise<{ cn?: string; nv?: string }> }) {
  const nd = await yeuCauQuyen("baocao.tien");
  if (!coQuyen(nd, "baocao.tong")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem doanh số tổng.</p>;
  const sp = await searchParams;
  const db = sb();
  const cn = nd.chiNhanhId ?? (laUuid(sp.cn) ? sp.cn! : null);
  const nvChon = sp.nv === CHUA ? CHUA : laUuid(sp.nv) ? sp.nv! : null;
  const [{ ds, daGoiTuanNay, tuTuan }, { data: nv }, { data: dsCn }] = await Promise.all([
    docNoCanNhac(db, cn),
    db.from("nhan_vien").select("id, ho_ten, vai_tro, hoat_dong").order("ho_ten"),
    nd.chiNhanhId ? Promise.resolve({ data: [] as { id: string; ten: string }[] }) : db.from("chi_nhanh").select("id, ten").order("thu_tu").order("ma"),
  ]);
  const tenNv = new Map((nv ?? []).map((n) => [n.id, n.ho_ten as string]));
  const nhom = gomTheoNguoi(ds, daGoiTuanNay);
  const denHan = ds.filter((d) => d.den_han);
  const giao = coQuyen(nd, "no.thu") ? [{ gia_tri: "", nhan: "— Theo hoá đơn / khách —" }, ...(nv ?? []).filter((n) => n.hoat_dong).map((n) => ({ gia_tri: n.id, nhan: n.ho_ten as string }))] : undefined;
  const qs = (o: Record<string, string | null | undefined>) => { const u = new URLSearchParams(); for (const [k, v] of Object.entries(o)) if (v) u.set(k, v); const s = u.toString(); return `/tai-chinh/khach-no-den-han${s ? `?${s}` : ""}`; };
  const tenNguoi = (id: string | null) => (id ? tenNv.get(id) ?? "—" : "Chưa có người phụ trách");

  const muc = [
    { nhan: "Khách nợ đến hạn", so: soVN(new Set(denHan.map((d) => d.khach_id ?? d.hoa_don_id)).size), ghiChu: `${soVN(denHan.length)} hoá đơn` },
    { nhan: "Tổng tiền đến hạn", so: tienVN(denHan.reduce((s, d) => s + d.con_no, 0)), ghiChu: `trên tổng còn nợ ${tienVN(ds.reduce((s, d) => s + d.con_no, 0))}` },
    { nhan: "Người phụ trách", so: soVN(nhom.filter((g) => g.phu_trach_id && g.so_hd > 0).length), ghiChu: "có khách đến hạn" },
    { nhan: "Chưa có người phụ trách", so: soVN(nhom.find((g) => !g.phu_trach_id)?.so_hd ?? 0), ghiChu: "hoá đơn đến hạn cần giao" },
  ];
  const chiTiet = nvChon ? ds.filter((d) => (nvChon === CHUA ? !d.phu_trach_id : d.phu_trach_id === nvChon) && (d.den_han || d.hen_tra)).map((d) => ({ ...d, sdt: sdtTheoQuyen(nd, d.khach?.dien_thoai) })) : [];

  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/tai-chinh", nhan: "Tài chính" }} tieuDe="Khách nợ đến hạn theo tư vấn"
        phu={`Đến hạn = khách hẹn trả tới ngày, hoặc chưa hẹn mà đã quá ${MOC_DEN_HAN_NGAY} ngày kể từ ngày mua. Phụ trách: người kế toán giao → tư vấn trên hoá đơn → người phụ trách khách. 08:00 thứ 2 mỗi người tự nhận thông báo trên chuông.`}>
        <NutXuatExcel loai="khach-no-den-han" ten="khách nợ đến hạn" tham={{ cn: cn ?? undefined, nv: nvChon ?? undefined }} />
      </TieuDeNoi>
      {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && (
        <div className="mb-5 flex flex-wrap gap-1.5">
          {[{ id: "", ten: "Tất cả chi nhánh" }, ...(dsCn ?? [])].map((c) => {
            const dang = (c.id || null) === cn;
            return <Link key={c.id || "all"} href={qs({ cn: c.id, nv: nvChon })} aria-current={dang ? "true" : undefined} className={`h-10 rounded-nho border px-3.5 text-[13.5px] leading-[38px] ${dang ? "border-nhan bg-nhan/10 font-medium text-nhan-dam" : "border-vien-dam text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>;
          })}
        </div>
      )}
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {muc.map((m, i) => (
          <div key={m.nhan} className="the-noi the-noi-nang vao px-4 pb-4 pt-5 sm:px-5 sm:pb-5 sm:pt-6" style={{ animationDelay: `${i * 70}ms` }}>
            <dt className="text-[13px] text-muc-3">{m.nhan}</dt>
            <dd className={`mt-2 font-medium leading-none tabular-nums text-muc ${m.so.length > 14 ? "text-[21px]" : "text-[25px]"} max-sm:text-[18px]`}>{m.so}</dd>
            <dd className="mt-2 text-[12px] text-muc-3">{m.ghiChu}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6" />
      <Bang noi duLieu={nhom} khoa={(g) => g.phu_trach_id ?? CHUA} trong="Không có khách nợ nào đến hạn." hrefDong={(g) => qs({ cn: nd.chiNhanhId ? null : cn, nv: g.phu_trach_id ?? CHUA })}
        cot={[
          { nhan: "Người phụ trách", chinh: true, hienThi: (g) => <span className={`font-medium ${g.phu_trach_id ? "text-nhan-dam" : "text-canh-bao"}`}>{tenNguoi(g.phu_trach_id)}</span> },
          { nhan: "Số khách", phai: true, hienThi: (g) => <span className="tabular-nums">{soVN(g.so_khach)}</span> },
          { nhan: "Tiền đến hạn", phai: true, hienThi: (g) => <span className="font-semibold tabular-nums">{tienVN(g.tong)}</span> },
          { nhan: "Đã gọi tuần này", hienThi: (g) => (g.so_khach === 0 ? <span className="text-muc-3">—</span> : <span className={g.khach_da_goi >= g.so_khach ? "text-nhan-dam" : g.khach_da_goi === 0 ? "text-canh-bao" : ""}>{g.khach_da_goi >= g.so_khach ? "Đã gọi hết" : g.khach_da_goi === 0 ? "Chưa gọi" : `${soVN(g.khach_da_goi)}/${soVN(g.so_khach)} khách`}</span>) },
          { nhan: "Ngày hẹn trả", hienThi: (g) => (g.ngay_hen.length ? <span className="text-[13px]">{g.ngay_hen.slice(0, 5).map(ngayVN).join(", ")}{g.ngay_hen.length > 5 ? ` +${g.ngay_hen.length - 5}` : ""}</span> : <span className="text-muc-3">—</span>) },
        ]} />
      <p className="mt-2 text-[12.5px] text-muc-3">Đã gọi tuần này: tính từ thứ 2 {ngayVN(tuTuan)}. Ngày hẹn trả gồm cả khoản đã hẹn nhưng chưa tới ngày.</p>

      {nvChon && <>
        <h2 className="mb-3 mt-8 text-[15px] font-semibold text-muc-1">{tenNguoi(nvChon === CHUA ? null : nvChon)}: khoản đến hạn và đã hẹn ({soVN(chiTiet.length)})</h2>
        <BangNoCanNhac ds={chiTiet} tenNv={tenNv} luaChonNv={giao} hienNguoi choGhi={() => coQuyen(nd, "no.thu")} trong="Không có khoản nào." />
      </>}
    </div>
  );
}

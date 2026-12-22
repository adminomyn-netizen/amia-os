import Link from "next/link";
import { ChevronLeft, ChevronRight, Target } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { duocSuaNut } from "@/lib/kpi-giao-tinh";
import { chonThangKpi, nhanNgay } from "@/lib/kpi-muc-tieu-tinh";
import { layMucTieuThang } from "@/lib/khen-thuong";
import { tenGon } from "@/lib/chia-doanh-so";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { O_NHAP } from "@/components/ui/dinh-dang";
import { FormLuu } from "@/components/khen-thuong/FormLuu";
import { luuMucTieuThang } from "../actions";
import { luuMucTieuNgay } from "./actions";

const so = (x: number) => Math.round(x).toLocaleString("vi-VN");
const NHOM_BAN = ["tu_van", "telesale", "tri_lieu"];

/** Quản lý nhập mục tiêu tháng từng người (chung bảng với KPI mục tiêu), hệ thống chia ra từng ngày, sửa tay được từng ngày. */
export default async function TrangMucTieuNgay({ searchParams }: { searchParams: Promise<{ thang?: string; cn?: string; nv?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const v = await nguoiGiaoMoi(nd);
  const db = sb();
  const { data: dsCn } = await db.from("chi_nhanh").select("id, ten").order("ten");
  const cn = nd.chiNhanhId && dsCn?.some((c) => c.id === nd.chiNhanhId) ? nd.chiNhanhId : (dsCn?.find((c) => c.id === sp.cn) ?? dsCn?.[0])?.id;
  if (!cn) return <p className="text-[14px] text-muc-3">Chưa có chi nhánh.</p>;
  const duocSua = coQuyen(nd, "baocao.xem") && (v.nhomHh === "gd_chi_nhanh" || duocSuaNut(v, "chi_nhanh", { cnId: cn })) && duocSuaNut(v, "nhan_vien", { cnId: cn });
  if (!duocSua) return <p className="text-[14px] text-muc-3">Chỉ Giám đốc chi nhánh hoặc Chủ / Kỹ thuật nhập mục tiêu ngày.</p>;

  const hom = homNayHCM(), { nam, thang, khoa } = chonThangKpi(sp.thang, hom);
  const [m, nvKq] = await Promise.all([
    layMucTieuThang(nam, thang),
    db.from("nhan_vien").select("id, ho_ten, chuc_danh, nhom_hh, hoat_dong, chi_nhanh_id").order("ho_ten"),
  ]);
  if (nvKq.error) throw new Error(nvKq.error.message);
  const ds = (nvKq.data ?? []).filter((x) => m.theoCn.has(`${cn}|${x.id}`) || (x.hoat_dong && x.chi_nhanh_id === cn && NHOM_BAN.includes(x.nhom_hh ?? "")));
  const chon = ds.find((x) => x.id === sp.nv) ?? ds[0];
  const cua = chon ? m.theoCn.get(`${cn}|${chon.id}`) : undefined;
  const ngayThang = Array.from({ length: m.soNgay }, (_, i) => `${khoa}-${String(i + 1).padStart(2, "0")}`);
  const tongNgay = cua?.ngay.reduce((s, x) => s + x, 0) ?? 0;
  const lech = cua?.thang != null ? tongNgay - cua.thang : 0;
  const tr = thang === 1 ? `${nam - 1}-12` : `${nam}-${String(thang - 1).padStart(2, "0")}`, sau = thang === 12 ? `${nam + 1}-01` : `${nam}-${String(thang + 1).padStart(2, "0")}`;
  const qs = (o: Record<string, string>) => `?${new URLSearchParams({ thang: khoa, cn, ...(chon ? { nv: chon.id } : {}), ...o })}`;
  const an = <><input type="hidden" name="chi_nhanh_id" value={cn} /><input type="hidden" name="nam" value={nam} /><input type="hidden" name="thang" value={thang} /></>;
  const nut = "rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram";

  return (
    <div>
      <TieuDeNoi tieuDe="Mục tiêu từng ngày" icon={Target} quayLai={{ href: "/bao-cao/kpi", nhan: "KPI mục tiêu" }}
        phu="Nhập mục tiêu tháng cho từng người, hệ thống chia đều cho các ngày. Ô ngày để trống là tự chia; nhập số để sửa tay; nhập 0 là ngày nghỉ.">
        <div className="flex flex-wrap items-center gap-2">
          {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && dsCn!.map((c) => <Link key={c.id} href={`?thang=${khoa}&cn=${c.id}`} className={`rounded-nho border px-2.5 py-1 text-[13px] ${c.id === cn ? "border-nhan bg-nhan-nhat text-nhan-dam" : "border-vien text-muc-2"}`}>{c.ten}</Link>)}
          <Link href={qs({ thang: tr })} className={nut} aria-label="Tháng trước"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="min-w-[72px] text-center text-[14px] font-semibold tabular-nums text-muc">{thang}/{nam}</span>
          <Link href={qs({ thang: sau })} className={nut} aria-label="Tháng sau"><ChevronRight className="h-4 w-4" /></Link>
        </div>
      </TieuDeNoi>
      {!chon ? <p className="text-[14px] text-muc-3">Chi nhánh chưa có nhân viên tư vấn / bán hàng.</p> : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section>
            <h2 className="pb-2 text-[15px] font-semibold text-muc">Mục tiêu tháng (đồng)</h2>
            <FormLuu key={`thang-${cn}-${khoa}`} action={luuMucTieuThang} nhan="Lưu mục tiêu tháng">
              {an}
              <ul className="divide-y divide-vien border-y border-vien">
                {ds.map((x) => (
                  <li key={x.id} className={`flex items-center gap-2 px-1 py-2 ${x.id === chon.id ? "bg-nhan-nhat" : ""}`}>
                    <Link href={qs({ nv: x.id })} className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-muc">{tenGon(x.ho_ten)}</span>
                      <span className="block truncate text-[12.5px] text-muc-3">{x.chuc_danh}</span>
                    </Link>
                    <input name={`mt_${x.id}`} inputMode="numeric" defaultValue={m.theoCn.get(`${cn}|${x.id}`)?.thang ?? ""} aria-label={`Mục tiêu tháng của ${tenGon(x.ho_ten)}`} className={`${O_NHAP} w-36 text-right tabular-nums`} />
                  </li>
                ))}
              </ul>
            </FormLuu>
          </section>
          <section>
            <h2 className="pb-1 text-[15px] font-semibold text-muc">Từng ngày của {tenGon(chon.ho_ten)}</h2>
            <p className="pb-2 text-[13px] text-muc-2">Tổng các ngày {so(tongNgay)} đ{cua?.thang != null ? `, mục tiêu tháng ${so(cua.thang)} đ` : ", chưa có mục tiêu tháng"}.{lech !== 0 && <span className="text-loi"> Sửa tay đang lệch {lech > 0 ? "cao hơn" : "thấp hơn"} {so(Math.abs(lech))} đ.</span>}</p>
            <FormLuu key={`ngay-${cn}-${chon.id}-${khoa}-${cua?.thang}-${[...(cua?.sua ?? [])].join()}`} action={luuMucTieuNgay} nhan="Lưu từng ngày">
              {an}<input type="hidden" name="nhan_vien_id" value={chon.id} /><input type="hidden" name="khoa" value={khoa} />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                {ngayThang.map((d, i) => (
                  <label key={d} className="block">
                    <span className={`block text-[12.5px] ${d === hom ? "font-semibold text-nhan-dam" : "text-muc-3"}`}>{nhanNgay(d)}{cua?.sua.has(i) ? (cua.sua.get(i) === 0 ? " · nghỉ" : " · sửa tay") : ""}</span>
                    <input name={`n_${d}`} inputMode="numeric" defaultValue={cua?.sua.get(i) ?? ""} placeholder={so(cua?.ngay[i] ?? 0)} className={`${O_NHAP} w-full text-right tabular-nums`} />
                  </label>
                ))}
              </div>
            </FormLuu>
          </section>
        </div>
      )}
    </div>
  );
}

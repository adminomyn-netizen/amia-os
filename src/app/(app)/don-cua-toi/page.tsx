import Link from "next/link";
import { Info, ListChecks, Receipt } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { chonThang } from "@/lib/cs-hoa-hong-tai";
import { chiNhanhCoChiTieu } from "@/lib/kpi-chi-tieu";
import { layDongKpi } from "@/lib/don-cua-toi";
import { phanDoanhSoCuaToi } from "@/lib/don-cua-toi-tinh";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { OSo, The } from "@/components/hoa-hong/cs/KhoiCs";

const VAI: Record<string, string> = { ban: "Bán", tu_van: "Tư vấn" };
const tenGon = (s: string) => s.replace(/^MSC[.\-A-Z0-9]*\.\s*/, "");

/** "Đơn của tôi" (Nguyễn Hoài Thương / chị Lâm 5/12/2026): từng dòng tiền đang tính vào doanh số KPI của CHÍNH MÌNH trong tháng, để mỗi người tự đối chiếu
 *  và báo thiếu sót trong ngày. Tổng trang này = ô "Doanh số tháng này" ở Việc của tôi = tháng ở "Số liệu của tôi" (cùng nguồn bc_cs_hh_dong + người chốt).
 *  Chỉ đọc, chỉ dòng của người đang đăng nhập (không nhận tham số nhân viên). */
export default async function TrangDonCuaToi({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  const hom = homNayHCM(), { nam, thang, khoa } = chonThang(sp.thang, hom);
  const tu = `${khoa}-01`, cuoiThang = new Date(Date.UTC(nam, thang, 0)).toISOString().slice(0, 10), den = cuoiThang < hom ? cuoiThang : hom;
  const cn = (await chiNhanhCoChiTieu(nd.nhanVienId, `${khoa}-01`)) ?? nd.chiNhanhId ?? null;
  const db = sb();

  const [dsKpi, { data: cuaToi }] = await Promise.all([
    layDongKpi(tu, den, cn),
    // Mọi dòng có tên tôi (bán / tư vấn) trên hoá đơn lập trong tháng — để chỉ ra dòng nào CHƯA tính cho tôi và vì sao.
    db.from("dong_nhan_vien").select("dong_id, vai, ti_le, hoa_don_dong!inner(id, ten, thanh_tien, hoa_don!inner(id, ma, ngay_hd, trang_thai, khach_id, chi_nhanh_id, con_no))")
      .eq("nhan_vien_id", nd.nhanVienId).in("vai", ["ban", "tu_van"])
      .gte("hoa_don_dong.hoa_don.ngay_hd", tu).lte("hoa_don_dong.hoa_don.ngay_hd", den).eq("hoa_don_dong.hoa_don.trang_thai", "hoan_thanh").limit(2000),
  ]);
  const kq = phanDoanhSoCuaToi(dsKpi, nd.nhanVienId, tu);
  const daTinh = new Set(kq.dong.map((d) => d.dongId));
  const kpiTheoDong = new Map(dsKpi.map((d) => [d.dongId, d]));
  const chuaTinh = (cuaToi ?? []).filter((r) => !daTinh.has(r.dong_id) && (!cn || r.hoa_don_dong.hoa_don.chi_nhanh_id === cn));

  // Tên dịch vụ, mã hoá đơn, khách, người cùng chia cho các dòng cần hiện.
  const dongIds = [...new Set([...kq.dong.map((d) => d.dongId), ...chuaTinh.map((r) => r.dong_id)])];
  const ctKq = dongIds.length ? await db.from("hoa_don_dong").select("id, ten, hoa_don!inner(ma, khach_id)").in("id", dongIds) : { data: [] };
  const ct = new Map((ctKq.data ?? []).map((x) => [x.id, x]));
  const nvIds = [...new Set([...dsKpi.filter((d) => daTinh.has(d.dongId)).flatMap((d) => d.nguoi.map((p) => p.nv)), ...chuaTinh.flatMap((r) => kpiTheoDong.get(r.dong_id)?.nguoi.map((p) => p.nv) ?? [])])];
  const khIds = [...new Set((ctKq.data ?? []).map((x) => x.hoa_don.khach_id).filter((x): x is string => !!x))];
  const [{ data: nvs }, { data: khs }] = await Promise.all([
    nvIds.length ? db.from("nhan_vien").select("id, ho_ten").in("id", nvIds) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
    khIds.length ? db.from("khach_hang").select("id, ho_ten").in("id", khIds) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
  ]);
  const tenNv = new Map((nvs ?? []).map((x) => [x.id, tenGon(x.ho_ten)])), tenKh = new Map((khs ?? []).map((x) => [x.id, x.ho_ten]));
  const khach = (id: string) => { const k = ct.get(id)?.hoa_don.khach_id; return k ? tenKh.get(k) ?? "Khách" : "Khách lẻ"; };
  const cung = (nguoi: { nv: string; vai: string; tl: number }[]) => nguoi.filter((p) => p.nv !== nd.nhanVienId).map((p) => `${tenNv.get(p.nv) ?? "?"} (${VAI[p.vai] ?? p.vai} ${Number(p.tl.toFixed(2))}%)`).join(", ");

  const dong = [...kq.dong].sort((a, b) => (a.ngayHd < b.ngayHd ? 1 : a.ngayHd > b.ngayHd ? -1 : 0));
  const lyDo = (r: (typeof chuaTinh)[number]) => {
    const k = kpiTheoDong.get(r.dong_id);
    if (k) { const tv = k.nguoi.filter((p) => p.vai === "tu_van"); return tv.length ? `Dòng có người tư vấn nên tính cho tư vấn: ${tv.map((p) => tenNv.get(p.nv) ?? "?").join(", ")}` : "Không thuộc phần của bạn"; }
    if (Number(r.hoa_don_dong.thanh_tien) === 0) return "Dòng 0 đ (tặng / đi kèm), không có tiền";
    return Number(r.hoa_don_dong.hoa_don.con_no) > 0 ? "Chưa thu tiền trong tháng (khách còn nợ); thu đến đâu tính đến đó" : "Không có tiền mặt / chuyển khoản trong tháng (trả bằng thẻ tiền hoặc chưa thu)";
  };
  const thangTruoc = thang === 1 ? `${nam - 1}-12` : `${nam}-${String(thang - 1).padStart(2, "0")}`;

  return (
    <div>
      <TieuDeNoi icon={ListChecks} tieuDe="Đơn của tôi" so={`${String(thang).padStart(2, "0")}/${nam}`} quayLai={{ href: "/trang-chu", nhan: "Việc của tôi" }}
        phu={<>Từng khoản tiền đang tính vào doanh số KPI của bạn, đến {ngayVN(den)}. Tổng ở đây đúng bằng ô &ldquo;Doanh số tháng này&rdquo; ở Việc của tôi và tháng ở Số liệu của tôi. Thiếu đơn nào thì báo thu ngân hoặc quản lý ngay trong ngày.</>}>
        <div className="flex gap-1">
          {thangTruoc >= "2026-11" && <Link href={`/don-cua-toi?thang=${thangTruoc}`} className="flex h-10 items-center rounded-nho border border-vien-dam px-3 text-[13.5px] hover:bg-giay-tram">Tháng trước</Link>}
          {khoa < hom.slice(0, 7) && <Link href="/don-cua-toi" className="flex h-10 items-center rounded-nho border border-vien-dam px-3 text-[13.5px] hover:bg-giay-tram">Tháng này</Link>}
        </div>
      </TieuDeNoi>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <OSo toi nhan="Doanh số tính KPI của bạn" so={tienVN(kq.tong)} phu={`${kq.dong.length} dòng tiền`} />
        <OSo nhan="Từ đơn lập trong tháng" so={tienVN(kq.tong - kq.thuNo)} phu="tiền thu trong tháng của đơn mới" />
        <OSo nhan="Thu nợ đơn cũ" so={tienVN(kq.thuNo)} phu="đơn lập tháng trước, khách trả trong tháng này" />
      </div>

      <The icon={Receipt} mau="xanh" tieuDe={`Đang tính cho bạn (${dong.length})`} moTa="Tiền = tiền khách trả thật trong tháng (tiền mặt, chuyển khoản, quẹt thẻ, ví), không gồm phần trả bằng thẻ tiền; nhân với phần % của bạn trên dòng đó.">
        {dong.length === 0 ? <p className="text-[13.5px] text-muc-3">Tháng này chưa có khoản nào tính cho bạn.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead><tr className="border-b border-vien text-left text-[12px] text-muc-3">
                <th className="py-2 pr-3 font-medium">Ngày HĐ</th><th className="py-2 pr-3 font-medium">Đơn · khách</th><th className="py-2 pr-3 font-medium">Dịch vụ / gói / sản phẩm</th>
                <th className="py-2 pr-3 font-medium">Phần của bạn</th><th className="py-2 pr-3 text-right font-medium">Tiền thu cả dòng</th><th className="py-2 text-right font-medium">Tính cho bạn</th>
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {dong.map((d) => {
                  const c = cung(d.nguoi);
                  return (
                    <tr key={d.dongId} className="align-top">
                      <td className="py-2 pr-3 tabular-nums">{ngayVN(d.ngayHd)}{d.thuNo && <span className="mt-0.5 block text-[11.5px] font-medium text-sac-cam">Thu nợ đơn cũ</span>}</td>
                      <td className="py-2 pr-3">{ct.get(d.dongId)?.hoa_don.ma ?? ""}<span className="block text-[11.5px] text-muc-3">{khach(d.dongId)}</span></td>
                      <td className="py-2 pr-3">{ct.get(d.dongId)?.ten ?? ""}</td>
                      <td className="py-2 pr-3">{VAI[d.vai] ?? d.vai} {Number(d.tl.toFixed(2))}%{c && <span className="block text-[11.5px] text-muc-3">cùng: {c}</span>}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{tienVN(Math.round(d.tt))}</td>
                      <td className="py-2 text-right font-medium tabular-nums">{tienVN(Math.round(d.phan))}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot><tr className="border-t border-vien-dam font-semibold"><td colSpan={5} className="py-2 pr-3 text-right">Tổng</td><td className="py-2 text-right tabular-nums">{tienVN(kq.tong)}</td></tr></tfoot>
            </table>
          </div>
        )}
      </The>

      {chuaTinh.length > 0 && (
        <div className="mt-4">
          <The icon={Info} mau="cam" tieuDe={`Có tên bạn nhưng chưa tính cho bạn tháng này (${chuaTinh.length})`} moTa="Các dòng trên hoá đơn lập trong tháng có ghi tên bạn (bán hoặc tư vấn) nhưng không cộng vào số trên. Thấy sai thì báo thu ngân / quản lý.">
            <ul className="divide-y divide-vien text-[13px]">
              {chuaTinh.map((r) => (
                <li key={r.dong_id + r.vai} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="min-w-0">{ngayVN(r.hoa_don_dong.hoa_don.ngay_hd)} · {r.hoa_don_dong.hoa_don.ma} · {khach(r.dong_id)} · {r.hoa_don_dong.ten}<span className="block text-[11.5px] text-muc-3">{VAI[r.vai] ?? r.vai} {Number(Number(r.ti_le).toFixed(2))}% · {lyDo(r)}</span></span>
                  <span className="tabular-nums text-muc-3">{tienVN(Number(r.hoa_don_dong.thanh_tien))}</span>
                </li>
              ))}
            </ul>
          </The>
        </div>
      )}

      <div className="mt-4">
        <The icon={Info} mau="dat" tieuDe="Cách tính">
          <ul className="space-y-1.5 text-[13px] leading-relaxed text-muc-2">
            <li>· Doanh số KPI tính theo <b>ngày khách trả tiền</b>, không theo ngày lập đơn: đơn trả góp / còn nợ thì trả đến đâu tính đến đó, phần trả tháng sau tính vào tháng sau (dòng &ldquo;Thu nợ đơn cũ&rdquo;).</li>
            <li>· Dòng có người <b>tư vấn</b> thì tính cho tư vấn; không có tư vấn thì tính cho người <b>bán</b>. Nhiều người cùng ghi thì chia theo % đã ghi trên đơn.</li>
            <li>· Phần khách trả bằng <b>thẻ tiền</b> (tiền đã nạp trước) không tính lại, vì đã tính lúc nạp thẻ.</li>
            <li>· Hoa hồng xem ở <Link href="/thu-nhap-cua-toi" className="text-nhan-dam underline">Thu nhập tạm tính của tôi</Link> (tiền cọc chỉ tính hoa hồng khi khách dùng, nên số tính hoa hồng có thể thấp hơn số ở đây).</li>
          </ul>
        </The>
      </div>
    </div>
  );
}

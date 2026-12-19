import Link from "next/link";
import { yeuCauMotTrong } from "@/lib/auth";
import { dsChiNhanhRutGon } from "@/lib/chi-nhanh";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { ngayVN, soVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { HangChiSo } from "@/components/ui/HangChiSo";
import { congGiaTri, layLoCanHan, layTonKho } from "@/lib/kho-phan-tich";
import { demPhieuChuaChot } from "@/lib/phieu-chua-chot";

/** Tổng quan kho cho chủ (chị Lâm 19/12/2026): vài con số gọn để biết kho đang ở đâu. Chỉ đọc.
 *  Vào được khi có "baocao.tong" hoặc "kho.duyet"; số TIỀN chỉ hiện cho "baocao.tong" (người chỉ có kho.duyet thấy số lượng / số đếm). */
export default async function TongQuanKho({ searchParams }: { searchParams: Promise<{ cn?: string }> }) {
  const nd = await yeuCauMotTrong(["baocao.tong", "kho.duyet"]);
  const sp = await searchParams;
  const xemTien = coQuyen(nd, "baocao.tong");
  const { data: dsCn } = await dsChiNhanhRutGon();
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : dsCn[0]?.id ?? "");
  const db = sb();
  const [ds, lo, treo, { data: kk }] = await Promise.all([
    layTonKho(cn), layLoCanHan(cn), demPhieuChuaChot(cn).catch(() => null),
    db.from("phieu_kiem_ke").select("id, ma, ngay").eq("chi_nhanh_id", cn).eq("trang_thai", "da_duyet").neq("loai", "ton_dau").order("ngay", { ascending: false }).limit(50),
  ]);
  const spMap = new Map(ds.map((s) => [s.id, s]));
  const conTon = ds.filter((s) => s.ton > 0), tonAm = ds.filter((s) => s.ton < 0), thieuGia = ds.filter((s) => s.gia == null);
  const gtTon = congGiaTri(conTon, (s) => s.ton);
  const canHan = lo.filter((l) => l.nhom > 0).map((l) => ({ ...l, gia: spMap.get(l.san_pham_id)?.gia ?? null })), daHet = lo.filter((l) => l.nhom === 0);
  const gtCanHan = congGiaTri(canHan, (l) => l.con_lai);

  // Lệch kiểm kê: các phiếu đã duyệt trong THÁNG của phiếu đã duyệt gần nhất (thực đếm − sổ). Bỏ phiếu tồn đầu (nhập số đầu kỳ, không phải lệch).
  const thangKk = kk?.[0]?.ngay?.slice(0, 7) ?? null;
  const phieuThang = (kk ?? []).filter((p) => p.ngay.slice(0, 7) === thangKk);
  const { data: dongKk } = phieuThang.length ? await db.from("phieu_kiem_ke_dong").select("san_pham_id, ton_so, ton_thuc").in("phieu_id", phieuThang.map((p) => p.id)) : { data: [] };
  const lechKk = (dongKk ?? []).map((d) => ({ lech: Number(d.ton_thuc ?? 0) - Number(d.ton_so ?? 0), gia: spMap.get(d.san_pham_id)?.gia ?? null })).filter((d) => d.lech !== 0);
  const tienLech = lechKk.reduce((t, d) => t + (d.gia == null ? 0 : d.lech * d.gia), 0), lechThieuGia = lechKk.filter((d) => d.gia == null).length;

  const tien = (g: { tien: number; coGia: number; thieuGia: number }, rong: string) => (!xemTien ? "—" : g.coGia === 0 ? rong : tienVN(g.tien));
  const muc = [
    { nhan: "Tổng tiền tồn (giá nhập)", so: tien(gtTon, "chưa có giá nhập"), ghiChu: `${soVN(conTon.length)} mặt hàng còn tồn, ${soVN(gtTon.coGia)} có giá nhập${gtTon.thieuGia ? `, ${soVN(gtTon.thieuGia)} chưa có giá (không cộng)` : ""}` },
    { nhan: "Tiền hàng cận hạn (≤ 90 ngày)", so: canHan.length ? tien(gtCanHan, "chưa có giá nhập") : xemTien ? "chưa có lô/hạn" : "—", ghiChu: lo.length ? `${soVN(canHan.length)} lô cận hạn${daHet.length ? ` · ${soVN(daHet.length)} lô ĐÃ HẾT HẠN` : ""}` : "phiếu nhập chưa ghi số lô / hạn dùng" },
    { nhan: "Mặt hàng tồn âm", so: soVN(tonAm.length), ghiChu: tonAm.length ? "sổ kho sai: kiểm kê hoặc điều chỉnh" : "không có" },
    { nhan: "Mặt hàng thiếu giá nhập", so: `${soVN(thieuGia.length)}/${soVN(ds.length)}`, ghiChu: `${soVN(conTon.filter((s) => s.gia == null).length)} trong số đó đang còn tồn` },
    { nhan: "Phiếu vật tư chưa chốt", so: treo ? soVN(treo.tong) : "không đọc được", ghiChu: treo?.tong ? `từ hôm qua trở về trước, ${treo.theoNgay.length} ngày${treo.chuaXacNhan ? ` · ${treo.chuaXacNhan} chưa xác nhận` : ""}` : "đã chốt hết" },
    { nhan: "Lệch kiểm kê tháng gần nhất", so: !thangKk ? "chưa kiểm kê" : !xemTien ? `${soVN(lechKk.length)} mặt hàng` : lechKk.length === 0 ? "không lệch" : lechThieuGia === lechKk.length ? "chưa có giá nhập" : tienVN(Math.round(tienLech)),
      ghiChu: thangKk ? `tháng ${thangKk.slice(5)}/${thangKk.slice(0, 4)} · ${soVN(phieuThang.length)} phiếu đã duyệt · ${soVN(lechKk.length)} mặt hàng lệch${lechThieuGia && xemTien ? ` (${lechThieuGia} chưa có giá)` : ""}` : "chưa có phiếu kiểm kê nào được duyệt" },
  ];
  return (
    <>
      <TieuDeNoi quayLai={{ href: `/kho?cn=${cn}`, nhan: "Kho" }} tieuDe="Tổng quan kho" phu={`Số liệu sổ kho của chi nhánh đang chọn${xemTien ? ", giá trị theo giá nhập (mặt hàng chưa có giá không cộng)" : ""}. Chỉ xem, không sửa gì.`} />
      {!nd.chiNhanhId && dsCn.length > 1 && <div className="mb-4 flex gap-2 text-[14px]">{dsCn.map((c) => <Link key={c.id} href={`/kho/tong-quan?cn=${c.id}`} className={`rounded-nho px-3 py-2 ${c.id === cn ? "bg-nhan-nhat font-medium text-nhan-dam" : "text-muc-3 hover:text-muc"}`}>{c.ten}</Link>)}</div>}
      <HangChiSo muc={muc} />
      <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
        <Link href={`/kho?tab=can-han&cn=${cn}`} className="font-medium text-nhan-dam hover:underline">Cận hạn &amp; tồn lâu</Link>
        <Link href="/danh-muc?tab=ra-soat&loai=ton_am" className="font-medium text-nhan-dam hover:underline">Mặt hàng tồn âm</Link>
        <Link href={treo?.theoNgay[0] ? `/phieu-cap?tab=chot&ngay=${treo.theoNgay[0].ngay}` : "/phieu-cap?tab=chot"} className="font-medium text-nhan-dam hover:underline">Phiếu vật tư chưa chốt</Link>
        <Link href="/kho/kiem-ke" className="font-medium text-nhan-dam hover:underline">Kiểm kê{thangKk && kk?.[0] ? ` (gần nhất ${ngayVN(kk[0].ngay)})` : ""}</Link>
      </div>
    </>
  );
}

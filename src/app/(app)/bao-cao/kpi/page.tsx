import Link from "next/link";
import { AlertTriangle, CalendarDays, Gauge, ChevronLeft, ChevronRight, ClipboardList, Download, PieChart, Receipt, Target, Trophy, TrendingUp, Users } from "lucide-react";
import { yeuCauNoiBo } from "@/lib/auth";
import { coDoanhSoTong, coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN } from "@/lib/dinh-dang";
import { layKhachTrongNgay, layKpiThang } from "@/lib/kpi-muc-tieu";
import { NHAN_MUC_CANH_BAO, baoCaoHangNgay, chonThangKpi, taoCanhBao, tinhTienDo, type TienDo } from "@/lib/kpi-muc-tieu-tinh";
import { layKhachMucTieuNgay, tomTatKhach, trungTrongThang } from "@/lib/kpi-khach-muc-tieu";
import { nguoiGiaoMoi } from "@/lib/kpi-giao";
import { GHI_CHU_PHONG_KHAC, duocSuaNut } from "@/lib/kpi-giao-tinh";
import { locBangKpi } from "@/lib/kpi-xem-nguoi";
import { demKhachMoi, layKhachMoi, layNguoiChonKhachMoi } from "@/lib/kpi-khach-moi";
import { hienKhachMoi, KENH_GOI_Y, quyenKhachMoi } from "@/lib/kpi-khach-moi-tinh";
import { KhoiKhachMoi } from "@/components/kpi/KhoiKhachMoi";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { NutHop } from "@/components/ui/BieuMau";
import { NUT_PHU } from "@/components/ui/dinh-dang";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { OSo, phanTram, The, tien, tyDong } from "@/components/hoa-hong/cs/KhoiCs";
import { luuMucTieuThang, saoChepThangTruoc } from "./actions";
import { KhoiKpiNhanVien } from "./KhoiKpiNhanVien";

const NHAN: Record<TienDo["trangThai"], { kieu: "tot" | "cho" | "loi" | "tram"; chu: string }> = {
  dat: { kieu: "tot", chu: "Đã đạt" }, dung: { kieu: "tot", chu: "Kịp tiến độ" }, sat: { kieu: "cho", chu: "Sát tiến độ" }, cham: { kieu: "loi", chu: "Chậm tiến độ" }, chua: { kieu: "tram", chu: "Chưa đặt mục tiêu" },
};
const gon = (x: number) => (x >= 1e6 ? `${(x / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr` : x >= 1e3 ? `${Math.round(x / 1e3)}k` : x ? String(Math.round(x)) : "");

/** KPI mục tiêu doanh số theo ngày: toàn chi nhánh → phòng ban → từng người, tự chạy từ hoá đơn. Phạm vi KINH DOANH (phòng khác làm riêng sau). Số chung chi nhánh ai có quyền xem báo cáo cũng thấy; bảng TỪNG NGƯỜI chỉ Chủ/Kỹ thuật, Giám đốc chi nhánh, Quản lý, Kế toán, Chỉ xem (trưởng phòng: phòng mình), còn lại chỉ thấy phần của mình (lọc ở máy chủ trong locBangKpi). Giám đốc chi nhánh lập mục tiêu từng người; số chung chi nhánh do Chủ giao. */
export default async function TrangKpi({ searchParams }: { searchParams: Promise<{ thang?: string; cn?: string; ngay?: string; nv?: string }> }) {
  const [nd, sp] = await Promise.all([yeuCauNoiBo(), searchParams]);
  if (!coQuyen(nd, "baocao.xem")) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem báo cáo.</p>;
  if (!coDoanhSoTong(nd)) return <p className="text-[14px] text-muc-3">Bạn không có quyền xem số tổng của chi nhánh. Số liệu của riêng bạn ở mục “Số liệu của tôi”.</p>;
  const db = sb();
  const hom = homNayHCM(), { nam, thang, khoa } = chonThangKpi(sp.thang, hom);
  const { data: dsCn } = await db.from("chi_nhanh").select("id, ten").order("ten");
  const cn = (nd.chiNhanhId && dsCn?.some((c) => c.id === nd.chiNhanhId) ? nd.chiNhanhId : dsCn?.find((c) => c.id === sp.cn)?.id ?? dsCn?.[0]?.id) as string | undefined;
  if (!cn) return <p className="text-[14px] text-muc-3">Chưa có chi nhánh.</p>;
  const [bGoc, v, khachHomGoc, kmGoc] = await Promise.all([layKpiThang(nam, thang, hom, cn), nguoiGiaoMoi(nd), layKhachMucTieuNgay(cn, hom), layKhachMoi(cn, nam, thang)]);
  const { b, kieu, idHien } = locBangKpi(bGoc, v);
  // Khách hàng mới theo kênh (email chỉ tiêu 11/2026): dòng chung của kênh ai vào trang cũng thấy, dòng từng người theo quyền xem từng người; quyền sửa theo cấp (cấp trên giao).
  const dsKm = kmGoc.filter((r) => hienKhachMoi(v, r)).map((r) => { const q = quyenKhachMoi(v, r); return { ...r, ghiChu: r.nvId == null && kieu !== "tat_ca" ? null : r.ghiChu, suaChiTieu: q.giao, suaThuc: q.thuc }; });   // ghi chú dòng chung có tên các thành viên nhóm: chỉ người xem được từng người
  // Thêm/sửa/xoá kênh: chỉ người có quyền giao (nhóm/chung: Chủ, Kỹ thuật, Giám đốc chi nhánh; từng người: thêm trưởng phòng của họ). Máy chủ kiểm lại ở từng thao tác.
  const coChungKm = quyenKhachMoi(v, { cnId: cn, nvId: null, pbId: null }).giao;
  const nguoiKm = coChungKm || v.truongPhongIds.length > 0 ? (await layNguoiChonKhachMoi(cn)).filter((x) => quyenKhachMoi(v, { cnId: cn, nvId: x.id, pbId: x.pbId }).giao) : [];
  const thangTrKm = { thang: thang === 1 ? 12 : thang - 1, nam: thang === 1 ? nam - 1 : nam };
  const quanLyKm = coChungKm || nguoiKm.length > 0
    ? { cn, nam, thang, nguoi: nguoiKm.map((x) => ({ id: x.id, ten: x.ten, phong: x.phong })), coChung: coChungKm, kenhGoiY: [...new Set([...KENH_GOI_Y, ...kmGoc.map((r) => r.kenh)])], saoChep: kmGoc.length === 0 && thangTrKm.nam >= 2024 && (await demKhachMoi(cn, thangTrKm.nam, thangTrKm.thang)) > 0 ? thangTrKm : null }
    : undefined;
  const khachHom = kieu === "tat_ca" ? khachHomGoc : khachHomGoc.filter((x) => idHien.has(x.nhanVienId));
  const trung = await trungTrongThang(cn, b.ngayThang[0], b.ngayThang[b.ngayThang.length - 1]);
  const duocLapChung = duocSuaNut(v, "chi_nhanh", { cnId: cn });   // số chung chi nhánh: từ trên xuống, chỉ Chủ / Kỹ thuật
  const duocLap = v.nhomHh === "gd_chi_nhanh" || duocLapChung;
  const tatCa = kieu === "tat_ca";
  const tr = thang === 1 ? `${nam - 1}-12` : `${nam}-${String(thang - 1).padStart(2, "0")}`, sau = thang === 12 ? `${nam + 1}-01` : `${nam}-${String(thang + 1).padStart(2, "0")}`;
  const qs = (o: Record<string, string>) => `?${new URLSearchParams({ thang: khoa, cn, ...o }).toString()}`;
  const lienKetNv = (id: string) => `${qs({ nv: id })}#kpi-nhan-vien`;
  const ngayXem = sp.ngay && b.ngayThang.includes(sp.ngay) ? sp.ngay : null;
  const khachGoc = ngayXem ? await layKhachTrongNgay(cn, ngayXem) : null;
  // Người không xem được từng người: chỉ hoá đơn có người xem được là người chốt (kèm tên người xem được), không hoá đơn chưa gắn người.
  const tenHien = new Set(b.phong.flatMap((p) => p.nguoi.map((x) => x.ten)));
  const khach = khachGoc && !tatCa
    ? (() => { const ds = khachGoc.ds.map((x) => ({ ...x, nguoi: x.nguoi.filter((t) => tenHien.has(t)) })).filter((x) => x.nguoi.length > 0); return { ds, tong: ds.reduce((s, x) => s + x.tien, 0) }; })()
    : khachGoc;

  const td = tinhTienDo(b.toanCn.mucTieu, b.toanCn.tong, b);
  const iHom = b.ngayThang.indexOf(hom);
  const homNayCn = iHom >= 0 ? b.toanCn.ngay[iHom] : 0;
  const nguoiTatCa = b.phong.flatMap((p) => p.nguoi);
  const gioVN = Number(new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false }).slice(0, 2)) || 0;
  const tomKhachHom = tomTatKhach(khachHom);
  const canhBao = taoCanhBao({ khoa, hom, gioVN, mucTieuCn: b.toanCn.mucTieu, mucTieuCnRieng: b.mucTieuCnRieng, tongMucTieuNguoi: b.tongMucTieuNguoi, soDongMucTieu: b.soDongMucTieu, soNgayLamDat: b.soNgayLamDat, choXacNhan: b.choXacNhan,
    chuaGanNguoi: b.toanCn.chuaGanNguoi, ngayLam: b.ngayLam, ngayQua: b.ngayQua, ngayLich: b.ngayLich, nguoi: nguoiTatCa.map((x) => ({ ten: x.ten, mucTieu: x.mucTieu, tong: x.tong })),
    chuaDatCanDat: nguoiTatCa.filter((x) => x.tong > 0 && !b.canDatNv[x.id]).map((x) => x.ten), khachHomNay: tomKhachHom.so, soCapTrung: trung.soDong, ngayTrungGanNhat: trung.ngayGanNhat });
  const bcNgay = baoCaoHangNgay({ ngayThang: b.ngayThang, homNay: hom, mucTieu: b.toanCn.mucTieu, ngayLam: b.ngayLam, thu: b.toanCn.ngay, soDon: b.toanCn.soDon });
  const top = nguoiTatCa.filter((x) => x.tong > 0).sort((a, b) => b.tong - a.tong).slice(0, 5);
  const tongHd = (tatCa ? bGoc.phong.flatMap((p) => p.nguoi) : nguoiTatCa).reduce((a, x) => ({ lich: a.lich + x.lich, den: a.den + x.den, lead: a.lead + x.lead, chot: a.chot + x.chot }), { lich: 0, den: 0, lead: 0, chot: 0 });
  const coHd = tatCa && (tongHd.lich > 0 || tongHd.lead > 0);
  const cc = b.toanCn.coCau, ccTong = cc.my + cc.dv + cc.the;
  const tyLe = (a: number, t: number) => (t > 0 ? phanTram(a / t, 0) : "");
  const tenCn = (dsCn ?? []).find((c) => c.id === cn)?.ten ?? "";

  return (
    <div>
      <TieuDeNoi tieuDe="KPI mục tiêu theo ngày" icon={Target} quayLai={{ href: "/bao-cao", nhan: "Báo cáo" }}
        phu={`${tenCn} · tháng ${thang}/${nam} · ${b.ngayLam} ngày làm việc${b.soNgayLamDat ? "" : " (chưa đặt, đang dùng ngày lịch)"}, đã qua ${b.ngayQua}, còn ${Math.max(0, b.ngayLam - b.ngayQua)}. Doanh số lấy tự động từ hoá đơn, chia cho người chốt đúng như tính hoa hồng.${b.ghiChu ? ` Ghi chú: ${b.ghiChu}.` : ""}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={qs({ thang: tr })} className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram" aria-label="Tháng trước"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="min-w-[88px] text-center text-[14px] font-semibold tabular-nums text-muc">{thang}/{nam}</span>
          <Link href={qs({ thang: sau })} className="rounded-nho border border-vien p-1.5 text-muc-2 hover:bg-giay-tram" aria-label="Tháng sau"><ChevronRight className="h-4 w-4" /></Link>
          <form className="flex items-center gap-1.5" action="/bao-cao/kpi">
            <input type="month" name="thang" defaultValue={khoa} min="2024-01" aria-label="Chọn tháng" className="h-10 rounded-nho border border-vien-dam bg-giay-sang px-2 text-[14px] text-muc" />
            {!nd.chiNhanhId && <input type="hidden" name="cn" value={cn} />}
            <button type="submit" className={`${NUT_PHU} !px-3`}>Xem</button>
          </form>
          <Link href={`/bao-cao/kpi/khach-muc-tieu?ngay=${hom}${!nd.chiNhanhId ? `&cn=${cn}` : ""}`} className={`${NUT_PHU} inline-flex h-10 items-center gap-1.5`}><Users className="h-4 w-4" />Khách mục tiêu</Link>
          {!nd.chiNhanhId && (dsCn?.length ?? 0) > 1 && (dsCn ?? []).map((c) => (
            <Link key={c.id} href={`?thang=${khoa}&cn=${c.id}`} className={`rounded-nho border px-2.5 py-1 text-[13px] ${c.id === cn ? "border-nhan bg-nhan-nhat font-medium text-nhan-dam" : "border-vien text-muc-2 hover:bg-giay-tram"}`}>{c.ten}</Link>
          ))}
          <Link href={`/bao-cao/kpi/theo-doi${!nd.chiNhanhId ? `?cn=${cn}` : ""}`} className={`${NUT_PHU} inline-flex h-10 items-center gap-1.5`}><Gauge className="h-4 w-4" />Năm · Quý · Ngày · Giờ</Link>
          {coQuyen(nd, "baocao.tong") && <a href={`/api/xuat/kpi-muc-tieu?thang=${khoa}&cn=${cn}`} className={`${NUT_PHU} inline-flex h-10 items-center gap-1.5`}><Download className="h-4 w-4" />Tải Excel</a>}
          {duocLap && (
            <NutHop nhan="Lập mục tiêu tháng" kieu="chinh" tieuDe={`Mục tiêu doanh số tháng ${thang}/${nam}`} moTa="Để trống ô nào thì người đó không có mục tiêu. Mục tiêu ngày = mục tiêu tháng chia đều số ngày làm việc (không trừ ngày lễ, spa mở cả tuần). Lưu = xác nhận mục tiêu tháng."
              an={{ chi_nhanh_id: cn, nam: String(nam), thang: String(thang) }} action={luuMucTieuThang} nutPhu={b.soDongMucTieu === 0 ? { nhan: "Sao chép từ tháng trước", action: saoChepThangTruoc } : undefined}
              giaTri={{ chung: b.mucTieuCnRieng ?? "", so_ngay_lam: b.soNgayLamDat ? b.ngayLam : "", ...Object.fromEntries(nguoiTatCa.map((x) => [`mt_${x.id}`, x.mucTieu ?? ""])) }}
              truong={[duocLapChung ? { ten: "chung", nhan: `Mục tiêu chung cả chi nhánh (để trống = cộng mục tiêu từng người, hiện ${tien(b.tongMucTieuNguoi)})`, loai: "tien" as const }
                  : { ten: "chung", nhan: "Mục tiêu chung cả chi nhánh", loai: "tien" as const, voHieu: true, ghiChu: "Chủ giao. Giám đốc chi nhánh giao tiếp cho từng người ở các ô bên dưới." },
                { ten: "so_ngay_lam", nhan: "Số ngày làm việc của tháng", loai: "so" as const, goiY: `Để trống = dùng ${b.ngayLich} ngày lịch`, ghiChu: duocLapChung ? "Chị Thuý tháng 10 đặt 26. Cần nhập mục tiêu chung ở ô trên thì mới lưu được số ngày." : "Lưu trên mục tiêu chung đã được Chủ giao; chưa có mục tiêu chung thì chưa lưu được số ngày." },
                ...nguoiTatCa.map((x) => ({ ten: `mt_${x.id}`, nhan: `${x.ten} · ${x.pb}`, loai: "tien" as const }))]} />
          )}
        </div>
      </TieuDeNoi>

      {tatCa && <div className="mb-5">
        <The icon={AlertTriangle} mau="cam" tieuDe="Cần kiểm soát" moTa="Cảnh báo tự động theo số liệu thật. Hệ thống không nhắn tin cho ai; việc nhắc nhân viên do chị duyệt.">
          {canhBao.length === 0 ? <p className="text-[13.5px] text-muc-3">Không có gì cần kiểm soát ở tháng này.</p> : (
            <ul className="space-y-2 text-[13.5px]">
              {canhBao.map((c) => (
                <li key={c.ma} className="flex items-start gap-2.5">
                  <NhanTrangThai kieu={c.muc}>{NHAN_MUC_CANH_BAO[c.muc]}</NhanTrangThai>
                  <span className="min-w-0 flex-1 text-muc-2">{c.chu}{c.href && <> <Link href={c.href} className="text-nhan-dam underline">Mở</Link></>}</span>
                </li>
              ))}
            </ul>
          )}
        </The>
      </div>}

      <div className="mb-5">
        <The icon={Users} mau="xanh" tieuDe={`Khách mục tiêu hôm nay (${ngayVN(hom)})`} phai={<Link href={`/bao-cao/kpi/khach-muc-tieu?ngay=${hom}${!nd.chiNhanhId ? `&cn=${cn}` : ""}`} className="text-[13px] text-nhan-dam underline">Xem và thêm khách</Link>}
          moTa="Mỗi nhân viên ghi khách tiềm năng sẽ chốt trong ngày. Đã chốt = khách có thu tiền thật từ hôm nay đến hết tháng.">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <OSo nhan="Số khách mục tiêu" so={String(tomKhachHom.so)} />
            <OSo nhan="Doanh thu mục tiêu" so={tien(tomKhachHom.mucTieu)} />
            <OSo nhan="Đã chốt" so={String(tomKhachHom.chot)} phu={tomKhachHom.thucDat ? `thực đạt ${tien(tomKhachHom.thucDat)}` : undefined} />
            <OSo nhan="Tỉ lệ chốt" so={tomKhachHom.so ? phanTram(tomKhachHom.chot / tomKhachHom.so, 0) : "—"} />
          </div>
        </The>
      </div>

      <div className="mb-5"><KhoiKhachMoi ds={dsKm} thang={thang} nam={nam} quanLy={quanLyKm} /></div>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OSo nhan="Mục tiêu tháng" so={b.toanCn.mucTieu == null ? "—" : tyDong(b.toanCn.mucTieu)} phu={td.mucTieuNgay ? `${tien(td.mucTieuNgay)} / ngày · còn ${Math.max(0, b.ngayLam - b.ngayQua)} ngày làm việc` : undefined} />
        <OSo nhan="Thực đạt" so={tyDong(b.toanCn.tong)} phu={b.toanCn.mucTieu ? `${phanTram(td.pct, 1)} mục tiêu · còn thiếu ${tien(Math.max(0, td.canDat))}` : undefined} toi />
        <OSo nhan="Hôm nay" so={iHom >= 0 ? tyDong(homNayCn) : "—"} phu={iHom >= 0 && td.mucTieuNgay ? `${phanTram(homNayCn / td.mucTieuNgay, 0)} của mục tiêu ngày` : undefined} />
        <OSo nhan="Dự báo cuối tháng" so={b.ngayQua > 0 ? tyDong(td.duBao) : "—"} phu={b.toanCn.mucTieu ? `${b.ngayLam > b.ngayQua ? `Cần ${tien(td.canMoiNgay)} / ngày còn lại · ` : ""}${NHAN[td.trangThai].chu}` : undefined} />
      </div>
      {b.toanCn.chuaGanNguoi > 0 && <p className="mb-4 text-[12.5px] text-muc-3">Có {tien(b.toanCn.chuaGanNguoi)} doanh số chưa gắn người bán (tính vào cả chi nhánh, không tính cho ai).</p>}

      {kieu !== "minh" && top.length > 0 && (
        <div className="mb-5">
          <The icon={Trophy} mau="cam" tieuDe="Top 5 doanh số tháng" moTa="Xếp theo doanh số thực đạt trong tháng, tính cho người chốt như hoa hồng.">
            <ol className="divide-y divide-vien text-[13.5px]">
              {top.map((x, i) => {
                const tx = tinhTienDo(x.mucTieu, x.tong, b);
                return (
                  <li key={x.id} className="flex items-center gap-3 py-2">
                    <span className="w-6 text-center text-[15px] font-bold tabular-nums text-nhan-dam">{i + 1}</span>
                    <span className="min-w-0 flex-1 text-muc">{x.ten}<span className="block text-[11.5px] text-muc-3">{x.pb}{x.chucDanh ? ` · ${x.chucDanh}` : ""}</span></span>
                    <span className="text-right tabular-nums"><span className="font-semibold">{tien(x.tong)}</span>{x.mucTieu ? <span className="block text-[11.5px] text-muc-3">{phanTram(tx.pct, 0)} mục tiêu</span> : null}</span>
                  </li>
                );
              })}
            </ol>
          </The>
        </div>
      )}

      <The icon={TrendingUp} tieuDe="Theo phòng ban và từng người" moTa="Đã đạt so với mục tiêu tháng. Kịp tiến độ = thực đạt ≥ mục tiêu × số ngày đã qua / số ngày làm việc. Doanh số tính theo người chốt đơn (tư vấn; không có thì người bán) nên có thể chồng giữa các người (bác sĩ, giám đốc, tư vấn cùng một đơn); tổng chi nhánh không cộng chồng.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-[13.5px]">
            <thead><tr className="nhan-muc border-b border-vien text-left">
              <th className="py-2.5 pr-3 font-medium">Phòng ban / Người</th><th className="py-2.5 pr-3 text-right font-medium">Mục tiêu</th><th className="py-2.5 pr-3 text-right font-medium">Thực đạt</th>
              <th className="py-2.5 pr-3 text-right font-medium">% đạt</th><th className="py-2.5 pr-3 text-right font-medium">Cần đạt</th><th className="py-2.5 pr-3 text-right font-medium">Hôm nay</th><th className="py-2.5 pr-3 text-right font-medium">Dự báo</th><th className="py-2.5 font-medium">Tiến độ</th>
            </tr></thead>
            <tbody className="divide-y divide-vien">
              {b.phong.map((p) => {
                const t = tinhTienDo(p.mucTieu, p.tong, b);
                return [
                  kieu === "minh" ? null : <tr key={`p${p.id}`} className="bg-giay-sang align-top font-semibold">
                    <td className="py-2.5 pr-3 text-muc">{p.ten}</td><td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu == null ? "" : tien(p.mucTieu)}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(p.tong)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu ? phanTram(t.pct, 1) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu ? tien(t.canDat) : ""}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{iHom >= 0 ? tien(p.ngay[iHom]) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{p.mucTieu && b.ngayQua ? tien(t.duBao) : ""}</td>
                    <td className="py-2.5"><NhanTrangThai kieu={NHAN[t.trangThai].kieu}>{NHAN[t.trangThai].chu}</NhanTrangThai></td>
                  </tr>,
                  ...p.nguoi.map((x) => {
                    const tx = tinhTienDo(x.mucTieu, x.tong, b);
                    return (
                      <tr key={x.id} className="align-top">
                        <td className="py-2 pr-3 pl-4 text-muc">{x.ten}{x.chucDanh && <span className="block text-[11.5px] text-muc-3">{x.chucDanh}</span>}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{x.mucTieu == null ? "" : tien(x.mucTieu)}</td><td className="py-2 pr-3 text-right tabular-nums">{tien(x.tong)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">{x.mucTieu ? phanTram(tx.pct, 1) : ""}</td><td className={`py-2 pr-3 text-right tabular-nums ${tx.canDat < 0 ? "text-nhan-dam" : ""}`}>{x.mucTieu ? tien(tx.canDat) : ""}</td>
                        <td className="py-2 pr-3 text-right tabular-nums text-muc-2">{iHom >= 0 ? tien(x.ngay[iHom]) : ""}</td><td className="py-2 pr-3 text-right tabular-nums text-muc-2">{x.mucTieu && b.ngayQua ? tien(tx.duBao) : ""}</td>
                        <td className="py-2"><NhanTrangThai kieu={NHAN[tx.trangThai].kieu}>{NHAN[tx.trangThai].chu}</NhanTrangThai></td>
                      </tr>
                    );
                  }),
                ];
              })}
              <tr className="border-t-2 border-vien-dam font-bold">
                <td className="py-2.5 pr-3 text-muc">Toàn chi nhánh</td><td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu == null ? "" : tien(b.toanCn.mucTieu)}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(b.toanCn.tong)}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu ? phanTram(td.pct, 1) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu ? tien(td.canDat) : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{iHom >= 0 ? tien(homNayCn) : ""}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{b.toanCn.mucTieu && b.ngayQua ? tien(td.duBao) : ""}</td><td className="py-2.5"><NhanTrangThai kieu={NHAN[td.trangThai].kieu}>{NHAN[td.trangThai].chu}</NhanTrangThai></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] text-muc-3">{kieu === "tat_ca" ? GHI_CHU_PHONG_KHAC : kieu === "phong" ? `Bạn xem phòng mình phụ trách và số chung chi nhánh. ${GHI_CHU_PHONG_KHAC}` : `Bạn xem phần của mình và số chung chi nhánh. ${GHI_CHU_PHONG_KHAC}`}</p>
      </The>

      <div className="mt-5">
        <KhoiKpiNhanVien b={b} cn={cn} nam={nam} thang={thang} duocLap={duocLap} nvChon={sp.nv ?? null} lienKet={lienKetNv} kieu={kieu} />
      </div>

      <div className="mt-5">
        <The icon={ClipboardList} mau="dat" tieuDe="Báo cáo hằng ngày" moTa={`Theo mẫu báo cáo của chị Thuý. Thực thu = đúng số làm doanh số KPI (tiền thu thật theo ngày thu, không tính thẻ tiền). Số đơn = số hoá đơn có thu tiền trong ngày. Chỉ tiêu ngày = mục tiêu tháng / ${b.ngayLam} ngày làm việc; lũy kế chỉ tiêu chia tỉ lệ theo ngày lịch để cuối tháng đúng bằng mục tiêu. Ngày chưa đến để trống.`}>
          <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-6">
            <OSo nhan="Chỉ tiêu tháng" so={b.toanCn.mucTieu == null ? "—" : tien(b.toanCn.mucTieu)} />
            <OSo nhan="Đã đạt (lũy kế)" so={tien(b.toanCn.tong)} />
            <OSo nhan="% hoàn thành" so={b.toanCn.mucTieu ? phanTram(td.pct, 1) : "—"} />
            <OSo nhan="Còn thiếu" so={b.toanCn.mucTieu ? tien(Math.max(0, td.canDat)) : "—"} />
            <OSo nhan="Ngày làm việc còn lại" so={String(Math.max(0, b.ngayLam - b.ngayQua))} />
            <OSo nhan="Cần mỗi ngày còn lại" so={b.toanCn.mucTieu && b.ngayLam > b.ngayQua ? tien(td.canMoiNgay) : "—"} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-[13px]">
              <thead><tr className="nhan-muc border-b border-vien text-left">
                <th className="py-2 pr-3 font-medium">Ngày</th><th className="py-2 pr-3 text-right font-medium">Số đơn</th><th className="py-2 pr-3 text-right font-medium">Thực thu</th><th className="py-2 pr-3 text-right font-medium">Chỉ tiêu ngày</th>
                <th className="py-2 pr-3 text-right font-medium">Lũy kế doanh thu</th><th className="py-2 pr-3 text-right font-medium">Lũy kế chỉ tiêu</th><th className="py-2 pr-3 text-right font-medium">% lũy kế</th><th className="py-2 text-right font-medium">Chênh lệch lũy kế</th>
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {bcNgay.map((r) => (
                  <tr key={r.ngay} className={r.ngay === hom ? "bg-nhan-nhat/40" : ""}>
                    <td className="py-1.5 pr-3 text-muc">{r.nhan}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{r.denNgay ? r.soDon : ""}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{r.denNgay ? tien(r.thucThu) : ""}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums text-muc-2">{r.denNgay && b.toanCn.mucTieu ? tien(r.chiTieuNgay) : ""}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{r.denNgay ? tien(r.luyKeThu) : ""}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums text-muc-2">{r.denNgay && b.toanCn.mucTieu ? tien(r.luyKeChiTieu) : ""}</td>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{r.denNgay && b.toanCn.mucTieu ? phanTram(r.pct, 0) : ""}</td>
                    <td className={`py-1.5 text-right tabular-nums ${r.chenh < 0 ? "text-loi" : "text-nhan-dam"}`}>{r.denNgay && b.toanCn.mucTieu ? tien(r.chenh) : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </The>
      </div>

      {kieu !== "minh" && <div className="mt-5">
        <The icon={PieChart} mau="tim" tieuDe="Cơ cấu doanh thu và hoạt động theo người" moTa="Doanh thu tháng tách theo loại dòng hoá đơn (mỹ phẩm / dịch vụ / thẻ - gói), cùng người chốt như trên. Lịch hẹn tính theo người tạo lịch (trừ lịch đã huỷ và lịch import từ SalonHero); lead tính theo người phụ trách, tháng phát sinh lead.">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-[13.5px]">
              <thead><tr className="nhan-muc border-b border-vien text-left">
                <th className="py-2.5 pr-3 font-medium">Phòng ban / Người</th><th className="py-2.5 pr-3 text-right font-medium">Mỹ phẩm</th><th className="py-2.5 pr-3 text-right font-medium">Dịch vụ</th><th className="py-2.5 pr-3 text-right font-medium">Thẻ / gói</th><th className="py-2.5 pr-3 text-right font-medium">Tổng</th>
                <th className="py-2.5 pr-3 text-right font-medium">Lịch hẹn</th><th className="py-2.5 pr-3 text-right font-medium">Đã đến</th><th className="py-2.5 pr-3 text-right font-medium">Lead</th><th className="py-2.5 pr-3 text-right font-medium">Lead thắng</th><th className="py-2.5 text-right font-medium">% chốt</th>
              </tr></thead>
              <tbody className="divide-y divide-vien">
                {b.phong.map((p) => {
                  const ds = p.nguoi.filter((x) => x.tong > 0 || x.lich > 0 || x.lead > 0);
                  if (!ds.length) return null;
                  const s = ds.reduce((a, x) => ({ my: a.my + x.my, dv: a.dv + x.dv, the: a.the + x.the, tong: a.tong + x.tong, lich: a.lich + x.lich, den: a.den + x.den, lead: a.lead + x.lead, chot: a.chot + x.chot }), { my: 0, dv: 0, the: 0, tong: 0, lich: 0, den: 0, lead: 0, chot: 0 });
                  const dong = (k: string, ten: React.ReactNode, v: typeof s, dam: boolean) => (
                    <tr key={k} className={`align-top ${dam ? "bg-giay-sang font-semibold" : ""}`}>
                      <td className={`py-2 pr-3 text-muc ${dam ? "" : "pl-4"}`}>{ten}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{v.my ? tien(v.my) : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.dv ? tien(v.dv) : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.the ? tien(v.the) : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.tong ? tien(v.tong) : ""}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{v.lich || ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.lich ? `${v.den} (${tyLe(v.den, v.lich)})` : ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.lead || ""}</td><td className="py-2 pr-3 text-right tabular-nums">{v.lead ? v.chot : ""}</td><td className="py-2 text-right tabular-nums">{tyLe(v.chot, v.lead)}</td>
                    </tr>
                  );
                  return [dong(`p${p.id}`, p.ten, s, true), ...ds.map((x) => dong(x.id, x.ten, x, false))];
                })}
                <tr className="border-t-2 border-vien-dam font-bold">
                  <td className="py-2.5 pr-3 text-muc">Toàn chi nhánh</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{tien(cc.my)}<span className="block text-[11.5px] font-normal text-muc-3">{tyLe(cc.my, ccTong)}</span></td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(cc.dv)}<span className="block text-[11.5px] font-normal text-muc-3">{tyLe(cc.dv, ccTong)}</span></td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(cc.the)}<span className="block text-[11.5px] font-normal text-muc-3">{tyLe(cc.the, ccTong)}</span></td><td className="py-2.5 pr-3 text-right tabular-nums">{tien(b.toanCn.tong)}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{coHd ? tongHd.lich : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tatCa && tongHd.lich ? `${tongHd.den} (${tyLe(tongHd.den, tongHd.lich)})` : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tatCa ? tongHd.lead || "" : ""}</td><td className="py-2.5 pr-3 text-right tabular-nums">{tatCa && tongHd.lead ? tongHd.chot : ""}</td><td className="py-2.5 text-right tabular-nums">{tatCa ? tyLe(tongHd.chot, tongHd.lead) : ""}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </The>
      </div>}

      <div className="mt-5">
        <The icon={CalendarDays} mau="xanh" tieuDe="Doanh số từng ngày" moTa="Xanh = đạt mục tiêu ngày, vàng = có doanh số nhưng thấp hơn mục tiêu ngày, xám = chưa có. Mục tiêu ngày = mục tiêu tháng / số ngày làm việc, áp cho mọi ngày lịch (spa mở cả tuần). Bấm số ngày để xem khách phát sinh doanh thu hôm đó.">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-[11.5px]">
              <thead><tr>
                <th className="sticky left-0 z-10 min-w-[130px] bg-giay-sang py-1.5 pr-2 text-left font-medium">Người</th>
                {b.ngayThang.map((d) => {
                  const tuongLai = d > hom;
                  return <th key={d} className={`min-w-[46px] px-0.5 py-1.5 text-center font-medium ${tuongLai ? "text-muc-3" : "text-muc"}`}><Link href={qs({ ngay: d })} className={`block rounded-nho py-0.5 hover:bg-giay-tram ${ngayXem === d ? "bg-nhan-nhat text-nhan-dam" : ""}`}>{Number(d.slice(8))}</Link></th>;
                })}
              </tr></thead>
              <tbody>
                {[{ id: "cn", ten: "Toàn chi nhánh", ngay: b.toanCn.ngay, mucTieu: b.toanCn.mucTieu } as { id: string; ten: string; ngay: number[]; mucTieu: number | null }, ...nguoiTatCa.filter((x) => x.tong > 0 || x.mucTieu != null)].map((x: { id: string; ten: string; ngay: number[]; mucTieu: number | null }) => {
                  const mtNgay = (x.mucTieu ?? 0) / Math.max(1, b.ngayLam);
                  return (
                    <tr key={x.id} className={x.id === "cn" ? "font-semibold" : ""}>
                      <td className="sticky left-0 z-10 bg-giay-sang py-1 pr-2 text-left text-muc">{x.ten}</td>
                      {b.ngayThang.map((d, i) => {
                        const v = x.ngay[i], tuongLai = d > hom;
                        const mau = tuongLai ? "" : v > 0 && mtNgay > 0 && v >= mtNgay ? "bg-nhan-nhat text-nhan-dam" : v > 0 ? "bg-canh-bao-nen text-canh-bao" : "bg-giay-tram text-muc-3";
                        return <td key={d} className={`border-t border-vien px-0.5 py-1 text-center tabular-nums ${mau}`}>{tuongLai ? "" : gon(v)}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </The>
      </div>

      {ngayXem && khach && (
        <div className="mt-5">
          <The icon={Receipt} mau="cam" tieuDe={`Khách phát sinh doanh thu ngày ${ngayVN(ngayXem)}`} moTa={`${khach.ds.length} hoá đơn · tổng ${tien(khach.tong)} (tiền thu thật trong ngày, không tính thẻ tiền)`}
            phai={<Link href={qs({})} className="text-[13px] text-nhan-dam underline">Đóng</Link>}>
            {khach.ds.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[13px]">
                  <thead><tr className="nhan-muc border-b border-vien text-left"><th className="py-2 pr-3 font-medium">Khách</th><th className="py-2 pr-3 font-medium">Dịch vụ / thẻ</th><th className="py-2 pr-3 font-medium">Người bán</th><th className="py-2 text-right font-medium">Thu trong ngày</th></tr></thead>
                  <tbody className="divide-y divide-vien">
                    {khach.ds.map((x) => (
                      <tr key={x.hoaDonId} className="align-top">
                        <td className="py-2 pr-3 text-muc">{x.khach}<span className="block text-[11.5px] text-muc-3">{x.ma}</span></td>
                        <td className="py-2 pr-3 text-muc-2">{x.dichVu.slice(0, 3).join(" · ")}{x.dichVu.length > 3 ? ` +${x.dichVu.length - 3}` : ""}</td>
                        <td className="py-2 pr-3 text-muc-2">{x.nguoi.join(", ") || <span className="text-muc-3">Chưa gắn người</span>}</td>
                        <td className="py-2 text-right font-medium tabular-nums">{tien(x.tien)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-[13.5px] text-muc-3">Ngày này chưa có khoản thu nào.</p>}
          </The>
        </div>
      )}
    </div>
  );
}



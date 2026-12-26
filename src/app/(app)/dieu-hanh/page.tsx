import Link from "next/link";
import { Suspense } from "react";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { bcDoanhThuNgayNho } from "@/lib/bao-cao-nho-dem";
import { congNgay, gioVN, homNayHCM, ngayVN, soVN, tienGon, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { MucTrang } from "@/components/ui/MucTrang";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { Tab } from "@/components/ui/Tab";
import { BanhTron, DuongThucThu, LichThangNho } from "@/components/dieu-hanh/BieuDo";
import { canGoiTaiKham, canXuLyBoPhan, doanhSoTheoNhom, khachDangLieuTrinh, lichHomNay, lichTheoNgayTrongThang, nguoiLamHomNay, phanTram, soLichVaCa, thongKeKhach, tinNhanPage, type DongLichHn } from "@/lib/dieu-hanh";

/** Màn Điều hành cho chủ (Sếp 26/12/2026): Tổng quan hôm nay + 3 bảng bộ phận Sale · Marketing · Kho.
 *  Màn MỚI, chỉ đọc; không đổi màn kế toán / Tổng quan đang có. Thiếu nguồn thì hiện "Chưa có dữ liệu", không hiện 0 giả. */

type Nd = Awaited<ReturnType<typeof yeuCauQuyen>>;
const THU = ["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];
const CHUA = <span className="text-[13px] text-muc-3">Chưa có dữ liệu</span>;
const khung = (cao: string) => <div aria-busy="true" className={`${cao} animate-pulse rounded-hop bg-vien/50`} />;

export default async function DieuHanh({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const nd = await yeuCauQuyen("tongquan.xem");
  const sp = await searchParams;
  const homNay = homNayHCM();
  const coTien = coQuyen(nd, "baocao.tien") && coQuyen(nd, "baocao.tong");
  const TAB = [
    { ma: "tong-quan", ten: "Tổng quan hôm nay" },
    { ma: "sale", ten: "Sale" },
    { ma: "marketing", ten: "Marketing" },
    { ma: "kho", ten: "Kho" },
  ];
  const tab = TAB.some((t) => t.ma === sp.tab) ? sp.tab! : "tong-quan";
  return (
    <>
      <TieuDeNoi tieuDe="Điều hành" phu={`Góc nhìn chủ · hôm nay ${THU[new Date(`${homNay}T00:00:00Z`).getUTCDay()]} ${ngayVN(homNay)}${nd.chiNhanhId ? "" : " · mọi chi nhánh"} · bản xem thử`} />
      <Tab muc={TAB} dang={tab} goc="/dieu-hanh" />
      <Suspense key={tab} fallback={khung("h-96")}>
        {tab === "tong-quan" ? <TongQuanHomNay nd={nd} homNay={homNay} coTien={coTien} /> : <BoPhan nd={nd} homNay={homNay} coTien={coTien} bp={tab as "sale" | "marketing" | "kho"} />}
      </Suspense>
    </>
  );
}

/** Thẻ số lớn có % so kỳ trước. pt = null thì ghi lý do thay cho %. */
function TheSo({ nhan, so, pt, so_sanh, href, ghiChu }: { nhan: string; so: React.ReactNode; pt?: number | null; so_sanh: string; href?: string; ghiChu?: string }) {
  const noi = (
    <>
      <div className="text-[13px] text-muc-3">{nhan}</div>
      <div className="mt-2 text-[28px] font-medium leading-none tabular-nums text-muc max-sm:text-[22px]">{so}</div>
      <div className="mt-2 text-[12px] text-muc-3">
        {pt != null && <span className={`mr-1 font-medium ${pt >= 0 ? "text-dat-dam" : "text-loi"}`}>{pt >= 0 ? "▲" : "▼"} {Math.abs(pt).toLocaleString("vi-VN")}%</span>}
        {so_sanh}
      </div>
      {ghiChu && <div className="mt-1 text-[12px] text-muc-3">{ghiChu}</div>}
    </>
  );
  return href ? <Link href={href} className="the-noi the-noi-nang block px-4 pb-4 pt-5 hover:border-nhan sm:px-5">{noi}</Link> : <div className="the-noi px-4 pb-4 pt-5 sm:px-5">{noi}</div>;
}

// ───────────────────────────── Tổng quan hôm nay ─────────────────────────────
async function TongQuanHomNay({ nd, homNay, coTien }: { nd: Nd; homNay: string; coTien: boolean }) {
  const cn = nd.chiNhanhId;
  const tu30 = congNgay(homNay, -29), tuanTruoc = congNgay(homNay, -7);
  const thuTruoc = THU[new Date(`${tuanTruoc}T00:00:00Z`).getUTCDay()];
  const pNgay = coTien ? bcDoanhThuNgayNho(congNgay(homNay, -36), homNay, cn ?? null) : Promise.resolve([]);
  const [lc, dangLt, ngay, lich] = await Promise.all([soLichVaCa(homNay, cn), khachDangLieuTrinh(cn), pNgay, lichHomNay(homNay, cn)]);
  const n = (d: string) => ngay.find((x) => x.ngay === d);
  const ds = Number(n(homNay)?.doanh_thu ?? 0), tt = Number(n(homNay)?.thuc_thu ?? 0);
  const dsTruoc = Number(n(tuanTruoc)?.doanh_thu ?? 0), ttTruoc = Number(n(tuanTruoc)?.thuc_thu ?? 0);
  const ssTuan = `so cả ngày ${thuTruoc} tuần trước`;
  // Tiền về dần trong ngày: trước 21h (giờ đóng cửa) so với cả ngày tuần trước sẽ luôn "giảm" giả, nên chưa hiện %.
  const hetNgay = Number(new Date().toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", hour12: false })) >= 21;
  const chuaXn = lich.filter((l) => l.trang_thai === "chua_xac_nhan").length;
  return (
    <div className="space-y-6">
      <Suspense fallback={khung("h-20")}><DaiChu nd={nd} homNay={homNay} coTien={coTien} ngay={ngay} /></Suspense>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <TheSo nhan="Lịch hẹn hôm nay" so={soVN(lc.lich)} pt={phanTram(lc.lich, lc.lichTruoc)} so_sanh={`${ssTuan} (${soVN(lc.lichTruoc)})`} href="/lich-hen" ghiChu={chuaXn ? `${chuaXn} lịch chưa xác nhận` : undefined} />
        <TheSo nhan="Khách đang liệu trình" so={dangLt == null ? CHUA : soVN(dangLt)} so_sanh="khách có thẻ còn buổi · chưa có kỳ để so" href="/the" />
        <TheSo nhan="Ca điều trị hôm nay" so={soVN(lc.ca)} pt={phanTram(lc.ca, lc.caTruoc)} so_sanh={`so ${thuTruoc} tuần trước đến cùng giờ (${soVN(lc.caTruoc)})`} ghiChu="buổi đã ghi, tăng dần trong ngày" />
        {coTien
          ? <TheSo nhan="Doanh số · Thực thu hôm nay" so={<span className="text-[22px] max-sm:text-[17px]">{tienGon(ds)} · {tienGon(tt)}</span>} pt={hetNgay ? phanTram(tt, ttTruoc) : null} so_sanh={hetNgay ? `Thực thu ${ssTuan} (${tienGon(ttTruoc)})` : `ngày đang chạy · ${thuTruoc} tuần trước thu cả ngày ${tienGon(ttTruoc)}`} href="/bao-cao" ghiChu={`Doanh số ${thuTruoc} tuần trước ${tienGon(dsTruoc)}${hetNgay ? "" : " · % so sánh hiện sau 21h"}`} />
          : <TheSo nhan="Doanh số · Thực thu" so={<span className="text-[15px]">Không hiện</span>} so_sanh="vai trò của bạn chưa được xem số tiền" />}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <MucTrang noi tieuDe="Thực thu 30 ngày qua" phai={coTien ? <Link href="/bao-cao" className="font-medium text-nhan-dam hover:underline">Xem báo cáo</Link> : undefined}>
            {coTien ? <ThucThu30 ngay={ngay} tu={tu30} homNay={homNay} /> : <p className="text-[14px] text-muc-3">Vai trò của bạn chưa được xem số tiền.</p>}
          </MucTrang>
        </div>
        <div className="lg:col-span-2">
          <MucTrang noi tieuDe="Doanh số theo nhóm dịch vụ · 30 ngày">
            {coTien ? <Suspense fallback={khung("h-40")}><NhomDichVu tu={tu30} den={homNay} cn={cn} /></Suspense> : <p className="text-[14px] text-muc-3">Vai trò của bạn chưa được xem số tiền.</p>}
          </MucTrang>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <MucTrang noi tieuDe={`Lịch hẹn hôm nay (${lich.filter((l) => l.trang_thai !== "khong_den").length})`} phai={<Link href={`/lich-hen?ngay=${homNay}`} className="font-medium text-nhan-dam hover:underline">Mở lịch hẹn</Link>}>
            <Suspense fallback={khung("h-40")}><DsLich lich={lich} /></Suspense>
          </MucTrang>
        </div>
        <div className="lg:col-span-2">
          <MucTrang noi tieuDe="Người làm hôm nay">
            <Suspense fallback={khung("h-40")}><NguoiLam homNay={homNay} cn={cn} lich={lich} /></Suspense>
          </MucTrang>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <MucTrang noi tieuDe="Thống kê khách · tháng này"><Suspense fallback={khung("h-40")}><ThongKeKhach homNay={homNay} cn={cn} dangLt={dangLt} /></Suspense></MucTrang>
        <MucTrang noi tieuDe="Nhắc việc hôm nay"><Suspense fallback={khung("h-40")}><NhacViec homNay={homNay} cn={cn} chuaXn={chuaXn} /></Suspense></MucTrang>
        <MucTrang noi tieuDe="Lịch tháng"><Suspense fallback={khung("h-40")}><LichThang homNay={homNay} cn={cn} /></Suspense></MucTrang>
      </div>
    </div>
  );
}

type DongNgay = Awaited<ReturnType<typeof bcDoanhThuNgayNho>>[number];

/** Dải trên cùng cho chủ (mục 4): Thực thu tháng so mục tiêu · Chi phí MKT/khách đến · Công nợ quá hạn · Mã kho sắp hết · Việc chờ chủ duyệt. */
async function DaiChu({ nd, homNay, coTien, ngay }: { nd: Nd; homNay: string; coTien: boolean; ngay: DongNgay[] }) {
  const cn = nd.chiNhanhId;
  const dauThang = `${homNay.slice(0, 8)}01`;
  const [x, { data: mt }] = await Promise.all([
    canXuLyBoPhan(homNay, cn),
    coTien ? sb().from("muc_tieu_cong_ty").select("muc_tieu").eq("nam", Number(homNay.slice(0, 4))).eq("thang", Number(homNay.slice(5, 7))).limit(1) : Promise.resolve({ data: null }),
  ]);
  const ttThang = ngay.filter((n) => n.ngay >= dauThang && n.ngay <= homNay).reduce((s, n) => s + Number(n.thuc_thu ?? 0), 0);
  const mucTieu = Number(mt?.[0]?.muc_tieu ?? 0);
  const soNgayThang = new Date(Date.UTC(Number(homNay.slice(0, 4)), Number(homNay.slice(5, 7)), 0)).getUTCDate();
  const nhip = mucTieu ? (mucTieu * Number(homNay.slice(8))) / soNgayThang : 0;
  const mau = !mucTieu ? "text-muc-3" : ttThang >= nhip ? "text-dat-dam" : ttThang >= nhip * 0.9 ? "text-canh-bao" : "text-loi";
  const o = (nhan: string, gt: React.ReactNode, phu: React.ReactNode, href?: string) => {
    const noi = <><div className="text-[12px] text-muc-3">{nhan}</div><div className="mt-1 text-[17px] font-medium tabular-nums">{gt}</div><div className="mt-0.5 text-[11px] text-muc-3">{phu}</div></>;
    return href ? <Link key={nhan} href={href} className="min-w-0 rounded-nho px-3 py-2 hover:bg-nhan-nhat">{noi}</Link> : <div key={nhan} className="min-w-0 px-3 py-2">{noi}</div>;
  };
  return (
    <div className="the-noi grid grid-cols-2 divide-vien p-2 sm:grid-cols-3 lg:grid-cols-6 lg:divide-x">
      {coTien ? o("Thực thu tháng", <span className={mau}>{tienGon(ttThang)}</span>, mucTieu ? `${Math.round((ttThang / mucTieu) * 100)}% mục tiêu ${tienGon(mucTieu)}` : "Mục tiêu: chưa chốt", "/bao-cao") : o("Thực thu tháng", "—", "chưa được xem số tiền")}
      {o("Chi phí MKT / khách đến", <span className="text-[13px] font-normal text-muc-3">Chưa có dữ liệu</span>, x.mkt.metaNgung ? "Meta mất quyền đọc số" : "chưa có số chi phí", "/dieu-hanh?tab=marketing")}
      {o("Tỷ lệ chốt", <span className="text-[13px] font-normal text-muc-3">Đang làm</span>, "khách mua / khách đến", "/dieu-hanh?tab=sale")}
      {coTien ? o("Nợ quá 30 ngày", soVN(x.sale.noQuaHan30), `hoá đơn · ${tienGon(x.sale.tienNoQuaHan30)}`, "/bao-cao?tab=no") : o("Nợ quá 30 ngày", soVN(x.sale.noQuaHan30), "hoá đơn còn nợ")}
      {o("Mặt hàng tồn âm", <span className={x.kho.khoThieu ? "text-loi" : ""}>{soVN(x.kho.khoThieu)}</span>, "mặt hàng", "/danh-muc?tab=ra-soat&loai=ton_am")}
      {o("Việc chờ chủ duyệt", soVN(x.chuDuyet), "đề xuất đang chờ")}
    </div>
  );
}

function ThucThu30({ ngay, tu, homNay }: { ngay: DongNgay[]; tu: string; homNay: string }) {
  const m = new Map(ngay.map((n) => [n.ngay, Number(n.thuc_thu ?? 0)]));
  const du = Array.from({ length: 30 }, (_, i) => congNgay(tu, i)).filter((d) => d <= homNay).map((d) => ({ ngay: d, tien: m.get(d) ?? 0 }));
  const tong = du.reduce((s, d) => s + d.tien, 0);
  const truoc = ngay.filter((n) => n.ngay < tu).reduce((s, n) => s + Number(n.thuc_thu ?? 0), 0);
  return (
    <>
      <p className="mb-3 text-[13px] text-muc-3"><span className="mr-2 text-[22px] font-medium tabular-nums text-muc">{tienVN(tong)}</span>tổng 30 ngày · trung bình {tienGon(tong / 30)}/ngày{truoc ? "" : ""}</p>
      <DuongThucThu du={du} />
    </>
  );
}

async function NhomDichVu({ tu, den, cn }: { tu: string; den: string; cn: string | null }) {
  const du = await doanhSoTheoNhom(tu, den, cn);
  if (!du || du.length === 0) return CHUA;
  const chua = du.find((d) => d.ten === "Chưa gắn nhóm");
  return (
    <>
      <BanhTron du={du} />
      {chua && <p className="mt-3 text-[12px] text-muc-3">&ldquo;Chưa gắn nhóm&rdquo; là gói/thẻ chưa khai dịch vụ trong danh mục gói, nên chưa biết thuộc nhóm nào.</p>}
    </>
  );
}

const TT_LICH: Record<string, { ten: string; kieu: "tot" | "cho" | "loi" | "tram" }> = {
  chua_xac_nhan: { ten: "Chưa xác nhận", kieu: "cho" }, da_xac_nhan: { ten: "Đã xác nhận", kieu: "tram" }, cho_phuc_vu: { ten: "Đã đến, chờ", kieu: "tot" },
  dang_phuc_vu: { ten: "Đang phục vụ", kieu: "tot" }, hoan_thanh: { ten: "Xong", kieu: "tram" }, khong_den: { ten: "Không đến", kieu: "loi" },
};

async function DsLich({ lich }: { lich: DongLichHn[] }) {
  if (lich.length === 0) return <p className="text-[14px] text-muc-3">Hôm nay chưa có lịch hẹn nào.</p>;
  const ten = new Map(((await sb().from("khach_hang").select("id, ho_ten").in("id", [...new Set(lich.map((l) => l.khach_id))].slice(0, 200))).data ?? []).map((k) => [k.id, k.ho_ten as string]));
  return (
    <ul className="max-h-[420px] divide-y divide-vien overflow-y-auto">
      {lich.slice(0, 40).map((l) => {
        const t = TT_LICH[l.trang_thai] ?? { ten: l.trang_thai, kieu: "tram" as const };
        return (
          <li key={l.id}>
            <Link href={`/lich-hen?ngay=${l.bat_dau.slice(0, 10)}&lich=${l.id}`} className="flex items-center gap-3 py-2.5 text-[14px] hover:text-nhan-dam">
              <span className="w-12 shrink-0 tabular-nums text-muc-3">{gioVN(l.bat_dau)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{ten.get(l.khach_id) ?? "Khách"}</span><span className="block truncate text-[12px] text-muc-3">{[l.dich_vu_ten, l.nhan_vien_ten].filter(Boolean).join(" · ") || "Chưa ghi dịch vụ"}</span></span>
              <NhanTrangThai kieu={t.kieu}>{t.ten}</NhanTrangThai>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

async function NguoiLam({ homNay, cn, lich }: { homNay: string; cn: string | null; lich: DongLichHn[] }) {
  const ds = await nguoiLamHomNay(homNay, cn, lich);
  return (
    <>
      {ds.length === 0 ? <p className="text-[14px] text-muc-3">Chưa có nhân viên nào được gắn lịch hay buổi hôm nay.</p> : (
        <ul className="max-h-[380px] divide-y divide-vien overflow-y-auto">
          {ds.map((n) => (
            <li key={n.id} className="flex items-center gap-3 py-2.5 text-[14px]">
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-nho bg-nhan-nhat text-[12px] font-medium text-nhan-dam">{n.ten.split(" ").pop()?.slice(0, 1)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{n.ten}</span><span className="block truncate text-[12px] text-muc-3">{n.chucDanh || "Nhân viên"}</span></span>
              <span className="text-right text-[12px] text-muc-3">{n.dau ? (n.dau === n.cuoi ? `từ ${gioVN(n.dau)}` : `${gioVN(n.dau)}–${gioVN(n.cuoi)}`) : ""}<span className="block">{n.lich} lịch · {n.buoi} buổi</span></span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[12px] text-muc-3">Theo lịch hẹn và buổi đã ghi hôm nay. Ca làm và chấm công chưa có trên AMIA OS (đang ở noibo).</p>
    </>
  );
}

async function ThongKeKhach({ homNay, cn, dangLt }: { homNay: string; cn: string | null; dangLt: number | null }) {
  const t = await thongKeKhach(homNay, cn, dangLt);
  const dong = [
    { ten: "Tổng hồ sơ khách", so: t.tong, href: "/khach-hang" },
    { ten: "Khách mới trong tháng", so: t.moi, href: "/khach-hang" },
    { ten: "Khách cũ quay lại trong tháng", so: t.taiKham },
    { ten: "Đang liệu trình", so: t.dangLieuTrinh, href: "/the" },
    { ten: "Thẻ đã hoàn thành (tổng)", so: t.hoanThanh, href: "/the" },
  ];
  return (
    <ul className="divide-y divide-vien text-[14px]">
      {dong.map((d) => {
        const noi = <><span>{d.ten}</span><span className="font-medium tabular-nums">{d.so == null ? CHUA : soVN(d.so)}</span></>;
        return <li key={d.ten}>{d.href ? <Link href={d.href} className="flex justify-between gap-3 py-2.5 hover:text-nhan-dam">{noi}</Link> : <div className="flex justify-between gap-3 py-2.5">{noi}</div>}</li>;
      })}
    </ul>
  );
}

async function NhacViec({ homNay, cn, chuaXn }: { homNay: string; cn: string | null; chuaXn: number }) {
  const [x, taiKham, tn] = await Promise.all([canXuLyBoPhan(homNay, cn), canGoiTaiKham(homNay, cn), tinNhanPage(homNay, cn)]);
  const dong: { ten: string; so: number | null; href?: string; ghi?: string }[] = [
    { ten: "Lịch hôm nay chưa xác nhận", so: chuaXn, href: `/lich-hen?ngay=${homNay}` },
    { ten: "Tin nhắn page chưa trả lời quá 10 phút", so: tn ? tn.cho.length : null, href: "/dieu-hanh?tab=marketing", ghi: tn?.dongBoNgung ? "đồng bộ Pancake đang ngừng, số có thể thiếu" : undefined },
    { ten: "Mặt hàng tồn âm", so: x.kho.khoThieu, href: "/danh-muc?tab=ra-soat&loai=ton_am" },
    { ten: "Khách đến hạn gọi tái khám", so: taiKham, ghi: taiKham == null ? "dịch vụ chưa khai ngày tái khám" : undefined },
    { ten: "Thẻ sắp hết buổi (mời mua tiếp)", so: x.sale.sapHet, href: "/the" },
    { ten: "Phiếu cấp vật tư đang chờ", so: x.kho.phieuCho, href: "/phieu-cap" },
  ];
  return (
    <>
      <ul className="divide-y divide-vien text-[14px]">
        {dong.map((d) => {
          const noi = <><span className="min-w-0">{d.ten}{d.ghi && <span className="block text-[12px] text-muc-3">{d.ghi}</span>}</span><span className={`font-medium tabular-nums ${d.so ? "text-canh-bao" : ""}`}>{d.so == null ? CHUA : soVN(d.so)}</span></>;
          return <li key={d.ten}>{d.href ? <Link href={d.href} className="flex items-center justify-between gap-3 py-2.5 hover:text-nhan-dam">{noi}</Link> : <div className="flex items-center justify-between gap-3 py-2.5">{noi}</div>}</li>;
        })}
      </ul>
      <p className="mt-3 text-[12px] text-muc-3">Chỉ hiển thị trên phần mềm, không tự gửi nhắc.</p>
    </>
  );
}

async function LichThang({ homNay, cn }: { homNay: string; cn: string | null }) {
  const { dau, dem } = await lichTheoNgayTrongThang(homNay, cn);
  return <LichThangNho dau={dau} dem={dem} homNay={homNay} />;
}

// ───────────────────────────── 3 bảng bộ phận (bản đầu) ─────────────────────────────
async function BoPhan({ nd, homNay, coTien, bp }: { nd: Nd; homNay: string; coTien: boolean; bp: "sale" | "marketing" | "kho" }) {
  const cn = nd.chiNhanhId;
  const [x, tn] = await Promise.all([canXuLyBoPhan(homNay, cn), bp === "marketing" ? tinNhanPage(homNay, cn) : Promise.resolve(null)]);
  const xemGiaVon = coQuyen(nd, "gia_von.xem");
  type Dong = { ten: string; so: React.ReactNode; nguong: string; ai: string; href?: string; do?: boolean };
  const so = (n: number) => <span className={n ? "text-loi" : ""}>{soVN(n)}</span>;
  const dong: Dong[] = bp === "sale" ? [
    { ten: "Lead mới quá 15 phút chưa gọi", so: so(x.sale.leadChuaGoi15), nguong: "15 phút", ai: "Tele", href: "/marketing/pheu" },
    { ten: "Lead gọi 3 lần chưa thành khách", so: so(x.sale.lead3Lan), nguong: "3 lần", ai: "Tele", href: "/marketing/pheu" },
    { ten: "Khách hẹn không đến (hôm qua, hôm nay)", so: so(x.sale.noShow), nguong: "quá 2 giờ chưa gọi lại", ai: "Tele / lễ tân", href: `/lich-hen?ngay=${homNay}` },
    { ten: "Thẻ sắp hết buổi (cơ hội bán tiếp)", so: soVN(x.sale.sapHet), nguong: "—", ai: "Tư vấn", href: "/the" },
    { ten: "Hoá đơn nợ quá 30 ngày", so: coTien ? <>{so(x.sale.noQuaHan30)} <span className="text-[12px] text-muc-3">· {tienGon(x.sale.tienNoQuaHan30)}</span></> : so(x.sale.noQuaHan30), nguong: "30 ngày", ai: "Thu ngân", href: "/bao-cao?tab=no" },
    { ten: "Khách tư vấn chưa mua quá 3 ngày", so: CHUA, nguong: "3 ngày", ai: "Tư vấn" },
    { ten: "Giảm giá vượt mức cho phép", so: CHUA, nguong: "dưới giá tối thiểu", ai: "Chủ duyệt" },
  ] : bp === "marketing" ? [
    { ten: "Chi phí quảng cáo Meta", so: x.mkt.metaNgung ? <span className="text-loi">Ngừng</span> : "Đang về", nguong: "0 số quá 36 giờ", ai: "Ads / IT", href: "/marketing/quang-cao", do: x.mkt.metaNgung },
    { ten: "Chi phí / khách đến · ROAS", so: CHUA, nguong: "cao hơn 30% TB 7 ngày, 3 ngày liền", ai: "Ads" },
    { ten: "Chi QC so ngân sách duyệt", so: CHUA, nguong: "vượt 10%", ai: "Chủ duyệt" },
    { ten: "Lead đang mở trên phễu", so: soVN(x.mkt.leadMo), nguong: "—", ai: "Tele", href: "/marketing/pheu" },
    { ten: "Việc MKT chờ duyệt / trễ", so: CHUA, nguong: "chờ quá 24 giờ", ai: "Trưởng MKT" },
    { ten: "Tin nhắn chưa trả lời quá 10 phút", so: tn ? so(tn.cho.length) : CHUA, nguong: "10 phút trong giờ làm", ai: "Trực page", do: !!tn?.cho.length },
  ] : [
    { ten: "Mặt hàng tồn âm", so: so(x.kho.khoThieu), nguong: "tồn dưới 0: kiểm kê hoặc điều chỉnh", ai: "Thủ kho", href: "/danh-muc?tab=ra-soat&loai=ton_am" },
    { ten: "Phiếu cấp vật tư đang chờ", so: soVN(x.kho.phieuCho), nguong: "—", ai: "Thủ kho", href: "/phieu-cap" },
    { ten: "Hàng cận date (60 ngày) / hết hạn", so: x.kho.coHanDung ? "Đang làm" : CHUA, nguong: "60 ngày", ai: "Thủ kho" },
    { ten: "Lệch kiểm kê", so: x.kho.coKiemKe ? "Đang làm" : CHUA, nguong: "trên 2%", ai: "Thủ kho / chủ" },
    { ten: "Xuất dùng lệch định mức", so: "Đang làm", nguong: "trên 10%", ai: "Thủ kho / chủ" },
    { ten: "Giá trị tồn kho", so: xemGiaVon ? "Đang làm" : <span className="text-[13px] text-muc-3">Chỉ Chủ và Kế toán trưởng xem</span>, nguong: "—", ai: "Chủ" },
  ];
  const ten = bp === "sale" ? "Sale" : bp === "marketing" ? "Marketing" : "Kho";
  return (
    <div className="space-y-6">
      {bp === "marketing" && x.mkt.metaNgung && <p role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">Chi phí quảng cáo Meta không tự về{x.mkt.qcNgayCuoi ? ` từ sau ngày ${ngayVN(x.mkt.qcNgayCuoi)}` : ""}: tài khoản quảng cáo chưa cấp quyền đọc số. Các chỉ số chi phí/lead, chi phí/khách đến, ROAS tạm hiện &ldquo;Chưa có dữ liệu&rdquo;.</p>}
      <MucTrang noi tieuDe={`${ten}: cần xử lý`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[14px]">
            <thead><tr className="text-left text-[12px] text-muc-3"><th className="py-2 font-normal">Việc</th><th className="py-2 text-right font-normal">Số</th><th className="py-2 pl-4 font-normal">Báo động khi (đề xuất)</th><th className="py-2 pl-4 font-normal">Ai xử lý</th></tr></thead>
            <tbody className="divide-y divide-vien">
              {dong.map((d) => (
                <tr key={d.ten}>
                  <td className="py-2.5">{d.href ? <Link href={d.href} className="hover:text-nhan-dam hover:underline">{d.ten}</Link> : d.ten}</td>
                  <td className="py-2.5 text-right font-medium tabular-nums">{d.so}</td>
                  <td className="py-2.5 pl-4 text-[13px] text-muc-3">{d.nguong}</td>
                  <td className="py-2.5 pl-4 text-[13px] text-muc-3">{d.ai}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] text-muc-3">Ngưỡng là số đề xuất, chạy thử 2 tuần rồi chủ chốt lại.</p>
      </MucTrang>
      {bp === "marketing" && <TinNhanPage tn={tn} />}
      <MucTrang noi tieuDe="Nhắn Zalo khi báo đỏ">
        <div className="flex items-center justify-between gap-4 text-[14px]">
          <span>Gửi Zalo cho người xử lý khi có báo đỏ, tóm tắt 17h gửi chủ<span className="block text-[12px] text-muc-3">Đang TẮT. Chờ Sếp gật mới bật; hiện chỉ báo trên phần mềm.</span></span>
          <span role="switch" aria-checked="false" aria-disabled="true" className="relative inline-block h-6 w-11 shrink-0 cursor-not-allowed rounded-nho bg-vien"><span className="absolute left-0.5 top-0.5 size-5 rounded-tag bg-giay-sang" /></span>
        </div>
      </MucTrang>
    </div>
  );
}

const linkPancake = (ma: string) => `https://pancake.vn/125397971450402?c_id=${encodeURIComponent(ma)}`;

/** Khối tin nhắn Fanpage của tab Marketing: hội thoại đang chờ trả lời + hội thoại mới / có SĐT 14 ngày. */
function TinNhanPage({ tn }: { tn: Awaited<ReturnType<typeof tinNhanPage>> }) {
  if (!tn) return <MucTrang noi tieuDe="Tin nhắn Fanpage">{CHUA}</MucTrang>;
  const gio = (g: number) => `${Math.floor(g)}:${String(Math.round((g % 1) * 60)).padStart(2, "0")}`;
  const phut = (p: number) => (p >= 60 ? `${Math.floor(p / 60)} giờ ${p % 60} phút` : `${p} phút`);
  const tong = tn.ngay.reduce((a, d) => ({ moi: a.moi + d.moi, sdt: a.sdt + d.coSdt }), { moi: 0, sdt: 0 });
  return (
    <>
      {tn.dongBoNgung && <p role="alert" className="rounded-nho bg-loi-nen px-3 py-2.5 text-[14px] text-loi">Đồng bộ tin nhắn Pancake ngừng quá 30 phút: các số dưới có thể thiếu.</p>}
      <MucTrang noi tieuDe={`Tin nhắn chờ trả lời quá 10 phút (${soVN(tn.cho.length)})`}>
        {tn.cho.length ? (
          <ul className="divide-y divide-vien text-[14px]">
            {tn.cho.slice(0, 20).map((c) => (
              <li key={c.id}><a href={linkPancake(c.ma)} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3 py-2.5 hover:text-nhan-dam">
                <span className="min-w-0 truncate">{c.ten ?? "Khách chưa rõ tên"}</span><span className="shrink-0 tabular-nums text-loi">chờ {phut(c.phut)}</span>
              </a></li>
            ))}
          </ul>
        ) : <p className="text-[14px] text-muc-3">Không có tin nào chờ quá 10 phút.</p>}
        <p className="mt-3 text-[12px] text-muc-3">Chỉ tính phút trong giờ làm {gio(tn.mo)}–{gio(tn.dong)}{tn.khaiGio ? "" : " (mặc định, chi nhánh chưa khai giờ mở cửa)"}; khách nhắn ngoài giờ thì tính từ lúc mở cửa. Bấm tên để mở hội thoại trên Pancake. Khách chỉ chào/cảm ơn cuối cũng tính là chờ.</p>
      </MucTrang>
      <MucTrang noi tieuDe="Hội thoại Fanpage 14 ngày">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-[14px]">
            <thead><tr className="text-left text-[12px] text-muc-3"><th className="py-2 font-normal">Ngày</th><th className="py-2 text-right font-normal">Hội thoại mới</th><th className="py-2 text-right font-normal">Có SĐT</th><th className="py-2 text-right font-normal">Khách nhắn</th></tr></thead>
            <tbody className="divide-y divide-vien tabular-nums">
              {[...tn.ngay].reverse().map((d) => (
                <tr key={d.ngay}><td className="py-2">{ngayVN(d.ngay)}</td><td className="py-2 text-right">{soVN(d.moi)}</td><td className="py-2 text-right">{soVN(d.coSdt)}</td><td className="py-2 text-right">{soVN(d.khachNhan)}</td></tr>
              ))}
              <tr className="font-medium"><td className="py-2">Cộng 14 ngày</td><td className="py-2 text-right">{soVN(tong.moi)}</td><td className="py-2 text-right">{soVN(tong.sdt)}{tong.moi ? <span className="text-[12px] font-normal text-muc-3"> · {Math.round((tong.sdt / tong.moi) * 100)}%</span> : null}</td><td className="py-2 text-right">—</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] text-muc-3">Chỉ tin nhắn Messenger (không tính bình luận). Hội thoại mới tính theo ngày có tin đầu tiên. Có SĐT = khách đã để số trong hội thoại (Pancake nhận ra).</p>
      </MucTrang>
    </>
  );
}

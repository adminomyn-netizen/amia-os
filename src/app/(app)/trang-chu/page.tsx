import Link from "next/link";
import { layNguoiDungDangNhap } from "@/lib/auth";
import { Suspense } from "react";
import { sb } from "@/lib/db";
import { chiNhanhHoatDong, tatCaChiNhanh } from "@/lib/chi-nhanh";
import { layCanhBao } from "@/lib/canh-bao";
import { cnXepHang, layXepHang } from "@/lib/xep-hang";
import { bcDoanhThuNgayNho, bcDoanhThuNgayViNho, bcNhanVienNho, topKhachNho } from "@/lib/bao-cao-nho-dem";
import { congNgay, gioVN, homNayHCM, ngayVN, soVN, tienGon, tienVN } from "@/lib/dinh-dang";
import { coQuyen, NHAN_VAI_TRO, type VaiTro } from "@/lib/quyen";
import { DongHo } from "@/components/layout/DongHo";
import { MucTrang } from "@/components/ui/MucTrang";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { BangHieuSuatApp } from "@/components/trang-chu/BangHieuSuatApp";
import { doHieuSuatApp, mocDo } from "@/lib/do-hieu-suat";
import { BangDieuHanh } from "@/components/trang-chu/BangDieuHanh";
import { BaoCaoNgayDangTai, BaoCaoSang } from "@/components/trang-chu/BaoCaoSang";
import { BangSoLieu, type SoLieu } from "@/components/trang-chu/BangSoLieu";
import type { CanhBao } from "@/lib/canh-bao";
import { docBuoiCho } from "@/lib/buoi-cho-lam";
import { KhoiKpiLon } from "@/components/kpi/KhoiKpiLon";
import { chiNhanhCoChiTieu } from "@/lib/kpi-chi-tieu";
import { layDongKpi } from "@/lib/don-cua-toi";
import { phanDoanhSoCuaToi } from "@/lib/don-cua-toi-tinh";

const LOI_TAT = [
  { href: "/lich-hen", nhan: "Đặt lịch hẹn", q: "lich.sua" as const }, { href: "/ban-hang", nhan: "Bán hàng", q: "ban.tao" as const },
  { href: "/khach-hang", nhan: "Tìm khách", q: "khach.xem" as const }, { href: "/hoa-don", nhan: "Thu nợ", q: "no.thu" as const },
  { href: "/the", nhan: "Thẻ liệu trình", q: "the.thuchien" as const }, { href: "/phieu-cap", nhan: "Phiếu cấp vật tư", q: "phieu.xem" as const },
];

/** Mỗi vai trò thấy một câu "việc chính của tôi" ngay dưới lời chào, để biết mình cần nhìn gì trước. */
const VIEC_CHINH: Partial<Record<VaiTro, string>> = {
  chu: "Toàn cảnh cửa hàng hôm nay, việc cần Chủ duyệt và các thiết lập hệ thống.",
  ky_thuat: "Tình trạng hệ thống, tài khoản và các thiết lập cần xử lý.",
  quan_ly: "Doanh thu, lịch hẹn và các việc cần duyệt của chi nhánh.",
  le_tan: "Lịch hẹn hôm nay, khách đến và khách cần nhắc.",
  thu_ngan: "Hoá đơn hôm nay, thu nợ và đối chiếu quỹ.",
  tu_van: "Khách đang tư vấn, lịch hẹn và gói liệu trình đề xuất.",
  bac_si: "Lịch khám hôm nay và hồ sơ khách sắp tới.",
  ktv: "Các buổi liệu trình hôm nay và phiếu cấp vật tư.",
  thu_kho: "Tồn kho, hàng sắp hết hạn và phiếu chờ xử lý.",
  ke_toan: "Phiếu chờ duyệt, công nợ và sổ quỹ.",
  marketing: "Chiến dịch, khách mới và hiệu quả kênh.",
  nha_dau_tu: "Chỉ số kinh doanh tổng quan, chỉ xem.",
  nhan_vien: "Chấm công, đề xuất, lịch làm việc và phiếu lương của tôi.",
};


/** Khung xương hiện ngay trong lúc từng khối của trang chủ nạp (không chữ, không số). */
const Xuong = ({ cao, nhan }: { cao: string; nhan: string }) => <div aria-busy="true" aria-label={nhan} className={`animate-pulse rounded-nho bg-giay-tram ${cao}`} />;
type Nd = NonNullable<Awaited<ReturnType<typeof layNguoiDungDangNhap>>>;
type BcNgay = { ngay: string; doanh_thu: number; thuc_thu: number; no_moi: number; so_don: number; so_buoi: number; tien_mat: number; chuyen_khoan: number; quet_the: number };
type Sp = { "khong-du-quyen"?: string; cn?: string };

/** Hai chữ cái đầu của tên (chữ đầu của hai từ cuối) cho ô đại diện. */
const chuCai = (ten: string) => ten.trim().split(/\s+/).slice(-2).map((t) => t[0] ?? "").join("").toUpperCase();

/** Trang chủ cá nhân của MỌI nhân viên (kể cả người không có dashboard): việc đang chờ, hiệu suất của tôi tháng này,
 *  lịch hôm nay, lối tắt theo quyền và toàn bộ chức năng. Dashboard điều hành nằm ở mục Tổng quan. */
export default async function TrangChu({ searchParams }: { searchParams: Promise<Sp> }) {
  const batDau = mocDo();
  const nd = await layNguoiDungDangNhap();
  const sp = await searchParams;
  const homNay = homNayHCM();
  const dieuHanh = nd.vaiTro === "chu" || nd.vaiTro === "ky_thuat" || nd.vaiTro === "quan_ly";
  // Chỉ lời chào cần dữ liệu đăng nhập → hiện NGAY; phần thân (truy vấn nặng) nạp ở khối riêng, hiện khung xương trong lúc chờ.
  return (
    <div className="space-y-8">
      {!nd.phaiDoiMatKhau && nd.vaiTro !== "nha_dau_tu" && <Suspense fallback={<Xuong cao="h-56" nhan="Đang tải số liệu KPI" />}><KhoiKpiLon nd={nd} /></Suspense>}
      <section className="the-noi the-noi-thap vao relative overflow-hidden px-5 py-6 sm:px-7 lg:py-7">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-[40%] bg-nhan-nhat opacity-60" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-52 w-72 rounded-[40%] bg-dat-nen opacity-70" />
        <div className="relative flex flex-wrap items-stretch justify-between gap-x-6 gap-y-5">
          <div className="flex min-w-0 items-start gap-4">
            <span aria-hidden className="mt-1 flex h-14 w-14 shrink-0 items-center justify-center rounded-hop bg-gradient-to-br from-nhan to-espresso text-[20px] font-semibold tracking-wide text-white shadow-md ring-2 ring-dat/60">{chuCai(nd.hoTen)}</span>
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-tag border border-dat/40 bg-dat-nen px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-dat-dam">
                <span aria-hidden className="h-1.5 w-1.5 rounded-tag bg-dat" />{nd.vaiTro === "chu" ? "CHỦ · quản trị toàn hệ thống" : `${NHAN_VAI_TRO[nd.vaiTro]}${nd.chucDanh ? ` · ${nd.chucDanh}` : ""}`}
              </p>
              <h1 className="chu-tieu-de mt-2 text-[28px] leading-[1.15] text-muc lg:text-[34px]">Xin chào, {nd.hoTen}</h1>
              <p className="mt-1.5 text-[14px] text-muc-3">Hôm nay {ngayVN(homNay)}</p>
              {VIEC_CHINH[nd.vaiTro] && <p className="mt-3 max-w-xl rounded-nho border-l-[3px] border-nhan bg-giay-sang/70 px-3 py-2 text-[14px] text-muc-2"><span className="font-semibold text-nhan-dam">Việc chính của tôi:</span> {VIEC_CHINH[nd.vaiTro]}</p>}
            </div>
          </div>
          <DongHo />
        </div>
      </section>
      <Suspense fallback={dieuHanh
        ? <div className="space-y-6"><Xuong cao="h-14" nhan="Đang tải cảnh báo" /><Xuong cao="h-64" nhan="Đang tải bảng điều hành" /></div>
        : <div className="space-y-6"><Xuong cao="h-24" nhan="Đang tải ô số" /><Xuong cao="h-64" nhan="Đang tải việc đang chờ" /></div>}>
        {dieuHanh ? <ThanDieuHanh nd={nd} sp={sp} batDau={batDau} /> : <ThanNhanVien nd={nd} sp={sp} />}
      </Suspense>
    </div>
  );
}

/** Thân trang chủ của lãnh đạo (Chủ / Kỹ thuật / Quản lý): bảng điều hành. Khối "Số liệu kinh doanh" (biểu đồ, top) nạp riêng bên dưới, không chặn phần trên. */
async function ThanDieuHanh({ nd, sp, batDau }: { nd: Nd; sp: Sp; batDau: number }) {
  const db = sb(), homNay = homNayHCM(), dauThang = `${homNay.slice(0, 8)}01`;
  const dieuHanh = true;
  // Số tổng của cả cơ sở (doanh thu ngày, báo cáo sáng): cần cả "Xem báo cáo" lẫn "baocao.tong" (12/12/2026).
  const xemTong = coQuyen(nd, "baocao.xem") && coQuyen(nd, "baocao.tong");
  // Lãnh đạo không gắn chi nhánh được chọn xem từng chi nhánh (?cn=…) hoặc tất cả. Danh sách chi nhánh nhớ đệm; hỏi cùng lúc với bảng tin.
  const [dsCnTatCa, { data: dsTin }] = await Promise.all([
    dieuHanh && !nd.chiNhanhId ? chiNhanhHoatDong().catch(() => []) : Promise.resolve([]),
    db.from("bang_tin").select("id, tieu_de, noi_dung, hien_den").eq("hoat_dong", true).lte("hien_tu", homNay).order("ghim", { ascending: false }).order("hien_tu", { ascending: false }).limit(10),
  ]);
  const dsCn = dsCnTatCa.map((c) => ({ id: c.id, ten: c.ten }));
  const cn = nd.chiNhanhId ?? (dsCn.some((c) => c.id === sp.cn) ? sp.cn! : null);
  const tin = (dsTin ?? []).filter((t) => !t.hien_den || t.hien_den >= homNay).slice(0, 3);
  const tu = new Date(`${homNay}T00:00:00+07:00`).toISOString(), den = new Date(`${congNgay(homNay, 1)}T00:00:00+07:00`).toISOString();

  const congThang = (ngay: string, n: number) => { const d = new Date(`${ngay}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  // Các truy vấn của khối số liệu kinh doanh chạy NGAY (song song với phần trên) nhưng chỉ khối đó chờ chúng.
  const khoiDong = <T,>(q: PromiseLike<T>) => Promise.resolve(q); // PostgREST chỉ gửi yêu cầu khi được `then` → ép chạy ngay
  let lq = db.from("lich_hen").select("id, khach_id, bat_dau, trang_thai, so_khach").gte("bat_dau", tu).lt("bat_dau", den).order("bat_dau").limit(500);
  let kq = db.from("khach_hang").select("nguon", { count: "exact" }).eq("an_sh_xoa", false).gte("tao_luc", new Date(`${dauThang}T00:00:00+07:00`).toISOString()).limit(2000);
  let tk = db.from("khach_hang").select("id", { count: "exact", head: true }).eq("an_sh_xoa", false);  // 0330: không đếm hồ sơ khách đã xoá bên SalonHero
  let no = db.from("hoa_don").select("con_no").eq("trang_thai", "hoan_thanh").gt("con_no", 0).limit(3000);
  const tc = db.from("cham_cong").select("id", { count: "exact", head: true }).eq("ngay", homNay).not("vao", "is", null);
  let nvq = db.from("nhan_vien").select("id", { count: "exact", head: true }).eq("hoat_dong", true).eq("trang_thai_lam", "dang_lam");
  if (cn) { lq = lq.eq("chi_nhanh_id", cn); kq = kq.eq("chi_nhanh_id", cn); tk = tk.eq("chi_nhanh_id", cn); no = no.eq("chi_nhanh_id", cn); nvq = nvq.eq("chi_nhanh_id", cn); }
  const pKhMoi = khoiDong(kq), pTk = khoiDong(tk), pTc = khoiDong(tc), pNv = khoiDong(nvq);
  // Top bán chạy / top khách: giữ 45 giây dùng chung (như các số liệu nặng khác); lỗi thì coi như rỗng, không làm hỏng trang.
  // Top dịch vụ / sản phẩm: CÙNG nguồn số với bảng xếp hạng ở /tong-quan (layXepHang → bc_san_pham_dich_vu, cùng chi nhánh như cnXepHang, cùng kỳ
  // đầu tháng → hôm nay). Bỏ top_ban_thang cũ vì nó gộp mọi dòng không phải sản phẩm (cả dòng BÁN THẺ) thành "dịch vụ" → lệch /tong-quan (chị Lâm 10/11/2026).
  const pTopBan = cnXepHang(cn ?? null).then((c) => layXepHang(dauThang, homNay, c.id)).then((x) => ({ data: [
    ...x.dichVu.map((m) => ({ nhom: "dich_vu", ten: m.ten, so: m.so, tien: m.tien })),
    ...x.sanPham.map((m) => ({ nhom: "san_pham", ten: m.ten, so: m.so, tien: m.tien })),
  ] }), () => ({ data: null }));
  const pTopKh = topKhachNho(10, cn ?? null).then((data) => ({ data }), () => ({ data: null }));
  // Ví điện tử / Ship COD tháng này (cơ cấu thu chia theo hình thức như SalonHero, 0199). Không quyền báo cáo thì không chạy.
  const pVi = khoiDong(xemTong ? bcDoanhThuNgayViNho(dauThang, homNay, cn ?? null).then((data): { data: typeof data | null } => ({ data })) : Promise.resolve({ data: null }));
  const [canhBao, { data: ban }, { data: dtNgay }, { data: tatCaLich }, { data: dsNo }] = await Promise.all([
    layCanhBao(nd),
    bcNhanVienNho(dauThang, homNay, cn ?? null).then((data) => ({ data })),
    xemTong ? bcDoanhThuNgayNho(congThang(dauThang, -1), homNay, cn ?? null).then((data) => ({ data })) : Promise.resolve({ data: null }),
    lq.then((r) => ({ data: r.data ?? [] })),
    no.then((r) => ({ data: r.data ?? [] })),
  ]);
  const hn = (dtNgay ?? []).find((n) => n.ngay === homNay);
  const ds = tatCaLich.filter((l) => l.trang_thai !== "huy" && l.trang_thai !== "khong_den");
  const khongDen = tatCaLich.filter((l) => l.trang_thai === "khong_den").length;
  const soLich = ds.length, dangCho = ds.filter((l) => l.trang_thai !== "hoan_thanh").length;
  const demLich = (m: string) => ds.filter((l) => l.trang_thai === m).length;
  const xep = [...(ban ?? [])].filter((r) => Number(r.doanh_so) > 0).sort((a, b) => Number(b.doanh_so) - Number(a.doanh_so)).slice(0, 10);
  let top: { ten: string; phu?: string; doanhSo: number; hoaHong?: number; soDong?: number }[] = [];
  if (xep.length) {
    const [{ data: tenNv }, tatCaCn] = await Promise.all([db.from("nhan_vien").select("id, ho_ten, chuc_danh, chi_nhanh_id").in("id", xep.map((r) => r.nhan_vien_id)), tatCaChiNhanh().catch(() => [])]);
    const tenCnTop = new Map(tatCaCn.map((c) => [c.id, c.ten]));
    const phuNv = new Map((tenNv ?? []).map((n) => [n.id, [n.chi_nhanh_id ? tenCnTop.get(n.chi_nhanh_id) : "Mọi chi nhánh", n.chuc_danh].filter(Boolean).join(" · ")]));
    const ten = new Map((tenNv ?? []).map((n) => [n.id, n.ho_ten.replace(/^MSC[^.]*\.[^.]*\./, "")]));
    top = xep.map((r) => ({ ten: ten.get(r.nhan_vien_id) ?? "Nhân viên", phu: phuNv.get(r.nhan_vien_id), doanhSo: Number(r.doanh_so), hoaHong: Number(r.hoa_hong), soDong: Number(r.so_dong) }));
  }
  return (
    <>
      {sp["khong-du-quyen"] && <p role="alert" className="rounded-nho bg-canh-bao-nen px-3 py-2.5 text-[14px] text-canh-bao">Vai trò của bạn không mở được trang vừa chọn.</p>}

      <BangDieuHanh canhBao={canhBao} tin={tin.map((t) => ({ id: t.id, tieu_de: t.tieu_de, noi_dung: t.noi_dung }))} top={top}
          so={{ lich: soLich, dangCho, khongDen, hoanThanh: Math.max(0, soLich - dangCho), choXacNhan: demLich("chua_xac_nhan"), dangPhucVu: demLich("dang_phuc_vu"), thuChiTiet: hn ? `doanh thu ${tienVN(Number(hn.doanh_thu))}` : "", tongNo: dsNo.reduce((x, r) => x + Number(r.con_no), 0), khoThap: canhBao.filter((c) => c.ma === "kho").length, leadChua: 0, nhanCn: dsCn, cnDangChon: cn, thuHomNay: xemTong && coQuyen(nd, "baocao.tien") ? Number(hn?.thuc_thu ?? 0) : null, noMoi: xemTong && coQuyen(nd, "baocao.tien") ? Number(hn?.no_moi ?? 0) : null }} soLieuNode={<Suspense fallback={<Xuong cao="h-96" nhan="Đang tải số liệu kinh doanh" />}><KhoiSoLieu nd={nd} homNay={homNay} dauThang={dauThang} rows={dtNgay ?? []} ds={ds} canhBao={canhBao} dsNo={dsNo} pKhMoi={pKhMoi} pTk={pTk} pTc={pTc} pNv={pNv} pTopBan={pTopBan} pTopKh={pTopKh} pVi={pVi} />
</Suspense>}
          baoCaoNode={xemTong && <Suspense fallback={<BaoCaoNgayDangTai />}><BaoCaoSang cn={cn} tenCn={dsCn.find((c) => c.id === cn)?.ten ?? null} /></Suspense>} />


      {nd.vaiTro === "ky_thuat" && <BangHieuSuatApp d={await doHieuSuatApp(batDau)} />}
    </>
  );
}

/** Khối "Số liệu kinh doanh" của bảng điều hành (biểu đồ 14/30 ngày, cơ cấu thu, top dịch vụ/sản phẩm/khách…). Nạp riêng nên bảng điều hành hiện trước. */
async function KhoiSoLieu({ nd, homNay, dauThang, rows, ds, canhBao, dsNo, pKhMoi, pTk, pTc, pNv, pTopBan, pTopKh, pVi }: {
  nd: Nd; homNay: string; dauThang: string; rows: BcNgay[]; ds: { khach_id: string; bat_dau: string; trang_thai: string; so_khach?: number | null }[]; canhBao: CanhBao[]; dsNo: { con_no: number }[];
  pKhMoi: PromiseLike<{ data: { nguon: string | null }[] | null; count: number | null }>; pTk: PromiseLike<{ count: number | null }>; pTc: PromiseLike<{ count: number | null }>; pNv: PromiseLike<{ count: number | null }>;
  pTopBan: PromiseLike<{ data: { nhom: string; ten: string; so: number; tien: number }[] | null }>; pTopKh: PromiseLike<{ data: { ho_ten: string; chi: number }[] | null }>;
  pVi: PromiseLike<{ data: { momo: number; vnpay: number; shopee: number; grab: number; vi_khac: number; ship_cod: number }[] | null }>;
}) {
  const db = sb(), congThang = (ngay: string, n: number) => { const d = new Date(`${ngay}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  const NHAN_LICH: Record<string, string> = { chua_xac_nhan: "Chưa xác nhận", da_xac_nhan: "Đã xác nhận", dang_phuc_vu: "Đang phục vụ", hoan_thanh: "Hoàn thành" };
  const idsK = [...new Set(ds.slice(0, 6).map((l) => l.khach_id))];
  const [{ data: ksL }, { data: khMoi, count: nKhMoi }, { count: nKh }, { count: nCc }, { count: nNv }, { data: topBan }, { data: topKh }, { data: vi }] = await Promise.all([
    idsK.length ? db.from("khach_hang").select("id, ho_ten").in("id", idsK) : Promise.resolve({ data: [] as { id: string; ho_ten: string }[] }),
    pKhMoi, pTk, pTc, pNv, pTopBan, pTopKh, pVi,
  ]);
  const tenKL = new Map((ksL ?? []).map((k) => [k.id, k.ho_ten]));
  const lichDs = ds.slice(0, 6).map((l) => ({ gio: gioVN(l.bat_dau), ten: `${tenKL.get(l.khach_id) ?? "Khách"}${(l.so_khach ?? 1) > 1 ? ` · ${l.so_khach} khách` : ""}`, tt: NHAN_LICH[l.trang_thai] ?? l.trang_thai }));
  const dauTruoc = congThang(dauThang, -1);
  const thangNay = rows.filter((r) => r.ngay >= dauThang), thangTruoc = rows.filter((r) => r.ngay >= dauTruoc && r.ngay < dauThang);
  const tong = (a: typeof rows, k: "doanh_thu" | "so_don" | "so_buoi" | "tien_mat" | "chuyen_khoan" | "quet_the") => a.reduce((x, r) => x + Number(r[k] ?? 0), 0);
  const hangBan = (nhom: string) => (topBan ?? []).filter((r) => r.nhom === nhom).map((r) => ({ ten: r.ten, so: Number(r.so), tien: Number(r.tien) }));
  const dem = new Map<string, number>();
  for (const k of khMoi ?? []) dem.set(k.nguon || "Khác", (dem.get(k.nguon || "Khác") ?? 0) + 1);
  const soLieu: SoLieu = {
    homNay, lichDs,
    ngay30: rows.filter((r) => r.ngay > congNgay(homNay, -30)).map((r) => ({ ngay: r.ngay, doanhThu: Number(r.doanh_thu), thucThu: Number(r.thuc_thu), noMoi: Number(r.no_moi) })).sort((a, b) => a.ngay.localeCompare(b.ngay)),
    ngay: rows.filter((r) => r.ngay > congNgay(homNay, -14)).map((r) => ({ ngay: r.ngay, doanhThu: Number(r.doanh_thu), soDon: Number(r.so_don), thucThu: Number(r.thuc_thu) })).sort((a, b) => a.ngay.localeCompare(b.ngay)),
    thang: { doanhThu: tong(thangNay, "doanh_thu"), thangTruoc: tong(thangTruoc, "doanh_thu"), donHang: tong(thangNay, "so_don"), buoi: tong(thangNay, "so_buoi"), khachMoi: nKhMoi ?? (khMoi ?? []).length, tongKhach: nKh ?? 0, congNo: (dsNo ?? []).reduce((x, r) => x + Number(r.con_no), 0), theSapHet: canhBao.filter((c) => c.ma === "the").reduce((x, c) => x + (Number(c.nhan.match(/^\d+/)?.[0]) || 0), 0) },
    coCauThu: { tienMat: tong(thangNay, "tien_mat"), chuyenKhoan: tong(thangNay, "chuyen_khoan"), quetThe: tong(thangNay, "quet_the"),
      viDienTu: (vi ?? []).reduce((x, r) => x + Number(r.momo) + Number(r.vnpay) + Number(r.shopee) + Number(r.grab) + Number(r.vi_khac), 0), shipCod: (vi ?? []).reduce((x, r) => x + Number(r.ship_cod), 0) },
    nguon: [...dem].map(([ten, so]) => ({ ten, so })).sort((a, b) => b.so - a.so).slice(0, 5),
    lich: Object.entries(NHAN_LICH).map(([m, nhan]) => ({ nhan, so: ds.filter((l) => l.trang_thai === m).length })),
    chamCong: { da: nCc ?? 0, tong: nNv ?? 0 },
    topDichVu: hangBan("dich_vu"),
    topSanPham: hangBan("san_pham"),
    topKhach: (topKh ?? []).map((k) => ({ ten: k.ho_ten ?? "Khách", chi: Number(k.chi ?? 0) })),
  };
  return <BangSoLieu d={soLieu} xemTien={coQuyen(nd, "baocao.tien") && coQuyen(nd, "baocao.tong")} />;
}

/** Thân trang chủ của nhân viên thường: việc đang chờ, hiệu suất của tôi, lịch hôm nay, lối tắt. */
async function ThanNhanVien({ nd, sp }: { nd: Nd; sp: Sp }) {
  const db = sb(), homNay = homNayHCM(), dauThang = `${homNay.slice(0, 8)}01`;
  const cn = nd.chiNhanhId;
  const { data: dsTin } = await db.from("bang_tin").select("id, tieu_de, noi_dung, hien_den").eq("hoat_dong", true).lte("hien_tu", homNay).order("ghim", { ascending: false }).order("hien_tu", { ascending: false }).limit(10);
  const tin = (dsTin ?? []).filter((t) => !t.hien_den || t.hien_den >= homNay).slice(0, 3);
  const tu = new Date(`${homNay}T00:00:00+07:00`).toISOString(), den = new Date(`${congNgay(homNay, 1)}T00:00:00+07:00`).toISOString();

  const coHieuSuat = nd.vaiTro !== "nhan_vien" && nd.vaiTro !== "nha_dau_tu";
  // Ô "Doanh số / hoa hồng tạm tính" chỉ hiện cho người được phép (xem phần tileNv bên dưới) → người khác không cần chạy báo cáo bc_nhan_vien (nặng nhất trang).
  const thayDoanhSo = coHieuSuat && (coQuyen(nd, "baocao.tien") || ["thu_ngan", "tu_van", "ktv", "bac_si"].includes(nd.vaiTro));
  const [canhBao, dongKpi, { data: buoi }, { data: lichToi }, { data: ccThang }, { count: phieuCho }, choLam] = await Promise.all([
    layCanhBao(nd),
    // Doanh số tháng của tôi = đúng số KPI ("Số liệu của tôi", dải "Hôm nay bạn đạt"): tiền thu thật theo ngày thu, gồm thu nợ đơn cũ, chia cho người chốt (chị Lâm 5/12).
    thayDoanhSo ? chiNhanhCoChiTieu(nd.nhanVienId, homNay).then((c) => layDongKpi(dauThang, homNay, c ?? cn ?? null)) : Promise.resolve(null),
    // Buổi đã làm của tôi: luồng mới (buoi_thuc_hien) + dòng dùng thẻ SalonHero tôi phục vụ (0329) — cùng định nghĩa "Buổi đã làm" ở Tổng quan.
    db.rpc("buoi_da_lam_nv", { p_nv: nd.nhanVienId, p_tu: dauThang, p_den: homNay }),
    db.from("lich_hen").select("id, khach_id, bat_dau, trang_thai, so_khach").eq("nhan_vien_id", nd.nhanVienId).gte("bat_dau", tu).lt("bat_dau", den).not("trang_thai", "in", "(huy,khong_den)").order("bat_dau").limit(8),
    db.from("cham_cong").select("ngay, vao, ra, cong, tre_phut").eq("nhan_vien_id", nd.nhanVienId).gte("ngay", dauThang).lte("ngay", homNay).limit(40),
    db.from("phieu_hr").select("id", { count: "exact", head: true }).eq("nhan_vien_id", nd.nhanVienId).eq("trang_thai", "cho_duyet"),
    coQuyen(nd, "the.xem") ? docBuoiCho({ chiNhanhId: cn, ngay: homNay, nvId: nd.nhanVienId, chiMo: true, gioiHan: 20 }).catch(() => []) : Promise.resolve([]),
  ]);
  let lich = lichToi ?? [], tieuDeLich = "Lịch của tôi hôm nay";
  // Lịch hôm nay của chi nhánh khi bản thân chưa có lịch, rồi tên khách.
  if (lich.length === 0 && coQuyen(nd, "lich.xem")) {
    let q = db.from("lich_hen").select("id, khach_id, bat_dau, trang_thai, so_khach").gte("bat_dau", tu).lt("bat_dau", den).not("trang_thai", "in", "(huy,khong_den)").order("bat_dau").limit(6);
    if (cn) q = q.eq("chi_nhanh_id", cn);
    lich = (await q).data ?? []; tieuDeLich = "Lịch hôm nay của chi nhánh";
  }
  const ids = [...new Set(lich.map((l) => l.khach_id))];
  const { data: ks } = ids.length ? await db.from("khach_hang").select("id, ho_ten").in("id", ids) : { data: [] };
  const tenK = new Map((ks ?? []).map((k) => [k.id, k.ho_ten]));

  const dsToi = phanDoanhSoCuaToi(dongKpi ?? [], nd.nhanVienId, dauThang);
  const soBuoi = Number(buoi?.[0]?.so_buoi ?? 0), soKhach = Number(buoi?.[0]?.so_khach ?? 0);
  const ccHom = (ccThang ?? []).find((c) => c.ngay === homNay);
  const congThangNay = (ccThang ?? []).reduce((x, c) => x + Number(c.cong ?? 0), 0), lanTre = (ccThang ?? []).filter((c) => Number(c.tre_phut) > 0).length;
  const tileNv = [
    { nhan: "Chấm công hôm nay", so: ccHom?.vao ? `${gioVN(ccHom.vao)}${ccHom.ra ? ` – ${gioVN(ccHom.ra)}` : ""}` : "Chưa chấm", mau: ccHom?.vao ? "luc" : "cam", phu: ccHom?.vao ? (ccHom.ra ? "đã chấm vào và ra" : "nhớ chấm ra khi hết ca") : "bấm Chấm công để ghi giờ vào" },
    { nhan: "Công tháng này", so: `${soVN(congThangNay)} công`, mau: "xanh", phu: `${lanTre} lần đi trễ` },
    { nhan: "Phiếu của tôi chờ duyệt", so: soVN(phieuCho ?? 0), mau: "tim", phu: "nghỉ phép, điều chỉnh công, đề xuất" },
    { nhan: "Việc đang chờ", so: soVN(canhBao.length), mau: "hong", phu: canhBao.length ? "mở danh sách bên dưới" : "đã xong hết" },
    { nhan: tieuDeLich.includes("chi nhánh") ? "Lịch hôm nay của chi nhánh" : "Lịch của tôi hôm nay", so: soVN(lich.length), mau: "xanh", phu: "" },
    ...(coHieuSuat ? [
      { nhan: "Buổi đã thực hiện tháng này", so: soVN(soBuoi), mau: "luc", phu: `${soVN(soKhach)} khách đã phục vụ` },
      ...(coQuyen(nd, "baocao.tien") || ["thu_ngan", "tu_van", "ktv", "bac_si"].includes(nd.vaiTro) ? [{ nhan: "Doanh số tháng này (tính KPI)", so: tienGon(dsToi.tong), mau: "tim", phu: dsToi.thuNo ? `gồm thu nợ đơn cũ ${tienGon(dsToi.thuNo)} · bấm xem từng đơn` : "bấm xem từng đơn", href: "/don-cua-toi" }] : []),
    ] : []),
  ];
  const loiTat = LOI_TAT.filter((l) => coQuyen(nd, l.q));

  return (
    <>
      {tin.length > 0 && (
        <section aria-label="Bảng tin công ty" className="space-y-2.5">
          {tin.map((t) => (
            <article key={t.id} className="the-noi the-noi-thap px-4 py-3.5">
              <h2 className="text-[15px] font-semibold text-muc">{t.tieu_de}</h2>
              <p className="mt-1 whitespace-pre-line text-[14px] text-muc-2">{t.noi_dung}</p>
            </article>
          ))}
        </section>
      )}
      {choLam.length > 0 && (
        <section aria-label="Khách chờ làm" className="the-noi the-noi-thap border-l-[3px] border-nhan px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[16px] font-semibold text-muc">Khách chờ làm <span className="ml-1 text-nhan-dam">{choLam.length}</span></h2>
            <Link href="/the/cho-lam?tab=toi" className="nut-vang inline-flex h-10 items-center rounded-nho px-4 text-[14px] font-medium">Mở danh sách</Link>
          </div>
          <ul className="mt-2 divide-y divide-vien text-[14px]">
            {choLam.slice(0, 5).map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-1.5">
                <span className="min-w-0 truncate"><b className="font-semibold text-muc">{r.khachTen}</b> <span className="text-muc-2">· {r.dichVuTen}</span></span>
                <span className="text-[12.5px] text-muc-3">{r.trangThai === "dang_lam" ? "Đang làm" : `Chuyển ${gioVN(r.chuyenLuc)}`}{r.conBuoi != null ? ` · còn ${r.conBuoi} buổi` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {sp["khong-du-quyen"] && <p role="alert" className="rounded-nho bg-canh-bao-nen px-3 py-2.5 text-[14px] text-canh-bao">Vai trò của bạn không mở được trang vừa chọn.</p>}

      {canhBao.length > 0 && <p role="status" className="rounded-nho border border-loi/30 bg-loi-nen px-4 py-3 text-[14px] font-semibold text-loi">{canhBao.length} việc cần xử lý hôm nay</p>}
      <dl className={`grid grid-cols-2 gap-3 sm:gap-4 ${tileNv.length === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        {tileNv.map((t) => (
          <div key={t.nhan} className="relative min-w-0 rounded-nho px-4 pb-4 pt-4 text-white shadow-sm" style={{ background: `linear-gradient(135deg, var(--sac-${t.mau}-1), var(--sac-${t.mau}-2))` }}>
            <dt className="text-[13px] opacity-90">{"href" in t && t.href ? <Link href={t.href} className="after:absolute after:inset-0 after:rounded-nho hover:underline">{t.nhan}</Link> : t.nhan}</dt>
            <dd className={`mt-2 font-semibold leading-none tabular-nums ${t.so.length > 11 ? "text-[19px]" : "text-[26px]"}`}>{t.so}</dd>
            {t.phu && <dd className="mt-2 text-[12px] opacity-85">{t.phu}</dd>}
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <MucTrang noi tieuDe={`Việc đang chờ${canhBao.length ? ` (${canhBao.length})` : ""}`}>
          {canhBao.length === 0 ? <p className="text-[14px] text-muc-3">Không có việc nào đang chờ.</p> : (
            <ul className="divide-y divide-vien">{canhBao.map((c) => <li key={c.href + c.nhan}><Link href={c.href} className="flex items-center justify-between gap-3 py-3 text-[14px] hover:text-nhan-dam"><span>{c.nhan}</span><span aria-hidden className="text-muc-3">›</span></Link></li>)}</ul>
          )}
        </MucTrang>
        {(coQuyen(nd, "lich.xem") || lich.length > 0) && (
          <MucTrang noi tieuDe={tieuDeLich} phai={<Link href="/lich-hen" className="font-medium text-nhan-dam hover:underline">Mở lịch</Link>}>
            {lich.length === 0 ? <p className="text-[14px] text-muc-3">Chưa có lịch hẹn nào.</p> : (
              <ul className="divide-y divide-vien">{lich.map((l) => <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]"><span><span className="tabular-nums text-muc-3">{gioVN(l.bat_dau)}</span> · {tenK.get(l.khach_id)}{(l.so_khach ?? 1) > 1 && <span className="ml-1.5 rounded-tag bg-nhan-nhat px-1.5 py-0.5 text-[12px] font-medium text-nhan-dam">{l.so_khach} khách</span>}</span>{l.trang_thai === "dang_phuc_vu" ? <NhanTrangThai kieu="tot">Đang phục vụ</NhanTrangThai> : l.trang_thai === "hoan_thanh" ? <NhanTrangThai kieu="tram">Xong</NhanTrangThai> : null}</li>)}</ul>
            )}
          </MucTrang>
        )}
      </div>

      {loiTat.length > 0 && (
        <section aria-label="Lối tắt nhanh">
          <h2 className="mb-3 text-[15px] font-semibold text-muc">Làm nhanh</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {loiTat.map((l) => <li key={l.href}><Link href={l.href} className="the-noi the-noi-nang block px-4 pb-4 pt-5 text-[14px] font-medium text-muc">{l.nhan}</Link></li>)}
          </ul>
        </section>
      )}
    </>
  );
}

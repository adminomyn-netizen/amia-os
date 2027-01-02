import Link from "next/link";
import { yeuCauQuyen } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { homNayHCM, ngayVN, tienVN } from "@/lib/dinh-dang";
import { TieuDeNoi } from "@/components/ui/TieuDeNoi";
import { Bang } from "@/components/ui/Table";
import { Tab } from "@/components/ui/Tab";
import { NhanTrangThai } from "@/components/ui/NhanTrangThai";
import { NutHop } from "@/components/ui/BieuMau";
import { KY_KE_HOACH, LOAI_VIEC, TT_KE_HOACH, cong, khoangKy, laKyKeHoach, soSanhKeHoach } from "@/lib/mkt-quan-tri";
import { nhanSuMkt, tenNguoi, thieuBang } from "@/lib/mkt-quan-tri-db";
import { luuKeHoach } from "./actions";
import { truongKeHoach } from "./truong";
import { ChuaBat, Khoi } from "../ui";

export const metadata = { title: "Kế hoạch · Marketing" };
type SP = { tab?: string; ngay?: string; xem?: string; ky?: string };
const TAB = { danh_sach: "Danh sách", lich: "Lịch", bang: "Bảng theo kênh / dịch vụ / nhân sự" } as const;
type Dong = { id: string; ke_hoach_id: string; ma: string; tieu_de: string; loai: string; kenh: string | null; dich_vu: string | null; nguoi_lam_id: string | null; ngay: string | null; so_luong: number | null };


/** Kế hoạch (đặc tả 5): danh sách theo kỳ, lịch tuần / tháng của các dòng kế hoạch, bảng tổng hợp theo kênh, dịch vụ, nhân sự (kế hoạch vs nghiệm thu). */
export default async function TrangKeHoach({ searchParams }: { searchParams: Promise<SP> }) {
  const nd = await yeuCauQuyen("mkt.xem");
  const sp = await searchParams, hom = homNayHCM(), db = sb();
  const tab = sp.tab && sp.tab in TAB ? (sp.tab as keyof typeof TAB) : "danh_sach";
  const kyLich = sp.ky === "tuan" ? "tuan" : "thang";
  const ngay = sp.ngay && /^\d{4}-\d{2}-\d{2}$/.test(sp.ngay) ? sp.ngay : hom;
  const khoang = khoangKy(laKyKeHoach(kyLich) ? kyLich : "thang", ngay);
  const [{ data: kh, error }, nhanSu, { data: cn }] = await Promise.all([
    db.from("mkt_ke_hoach").select("id, ma, ten, ky_loai, tu, den, owner_id, kenh, dich_vu, san_luong_muc_tieu, ngan_sach_du_kien, trang_thai, phien_ban").order("tu", { ascending: false }).limit(300),
    nhanSuMkt(), db.from("chi_nhanh").select("id, ten").eq("hoat_dong", true).order("thu_tu"),
  ]);
  const coBang = !thieuBang(error);
  const { data: dongDs } = coBang ? await db.from("mkt_ke_hoach_dong").select("id, ke_hoach_id, ma, tieu_de, loai, kenh, dich_vu, nguoi_lam_id, ngay, so_luong").gte("ngay", khoang.tu).lte("ngay", khoang.den).limit(3000) : { data: [] };
  const dong = (dongDs ?? []) as Dong[];
  const { data: viec } = dong.length ? await db.from("mkt_viec").select("ke_hoach_dong_id, trang_thai, so_luong").in("ke_hoach_dong_id", dong.map((d) => d.id)) : { data: [] };
  const ss = soSanhKeHoach(dong, (viec ?? []).map((v) => ({ ...v, so_luong: v.so_luong == null ? null : Number(v.so_luong), da_dang: null })));
  const ten = await tenNguoi([...(kh ?? []).map((k) => k.owner_id), ...dong.map((d) => d.nguoi_lam_id)]);
  const maKh = new Map((kh ?? []).map((k) => [k.id, k]));
  const them = `&ngay=${ngay}&ky=${kyLich}`;
  return (
    <div>
      <TieuDeNoi quayLai={{ href: "/marketing/quan-tri", nhan: "Tổng quan" }} tieuDe="Kế hoạch Marketing" phu="Nháp → Gửi duyệt → Đã duyệt → Đang chạy → Đã đóng. Đã duyệt mà điều chỉnh thì lưu phiên bản cũ + lý do. Tạo việc từ dòng kế hoạch bấm lại không tạo trùng.">
        {coBang && coQuyen(nd, "mkt.sua") && <NutHop nhan="Tạo kế hoạch" tieuDe="Tạo kế hoạch" truong={truongKeHoach(nhanSu, cn ?? [])} action={luuKeHoach} giaTri={{ ky_loai: "thang", ngay_trong_ky: hom, owner_id: nd.nhanVienId, chi_nhanh_id: "" }} rong />}
      </TieuDeNoi>
      {!coBang && <ChuaBat chu="Chưa có dữ liệu, chờ bật phân hệ: bảng kế hoạch chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0486)." />}
      <Tab goc="/marketing/quan-tri/ke-hoach" dang={tab} them={them} muc={(Object.keys(TAB) as (keyof typeof TAB)[]).map((m) => ({ ma: m, ten: TAB[m] }))} />

      {tab === "danh_sach" && (
        <Bang noi duLieu={kh ?? []} khoa={(k) => k.id} hrefDong={(k) => `/marketing/quan-tri/ke-hoach/${k.id}`} trong={coBang ? "Chưa có kế hoạch." : "Chưa có dữ liệu, chờ bật phân hệ."}
          cot={[
            { nhan: "Kế hoạch", chinh: true, hienThi: (k) => <div className="font-medium">{k.ten}<div className="text-[12.5px] font-normal text-muc-3">{k.ma} · {KY_KE_HOACH[k.ky_loai as keyof typeof KY_KE_HOACH]}{k.kenh && ` · ${k.kenh}`}{k.dich_vu && ` · ${k.dich_vu}`}{k.phien_ban > 1 && ` · phiên bản ${k.phien_ban}`}</div></div> },
            { nhan: "Kỳ", hienThi: (k) => `${ngayVN(k.tu)} – ${ngayVN(k.den)}` }, { nhan: "Chủ sở hữu", hienThi: (k) => (k.owner_id ? ten.get(k.owner_id) ?? "" : "") },
            { nhan: "Mục tiêu", phai: true, hienThi: (k) => <span>{k.san_luong_muc_tieu == null ? "—" : Number(k.san_luong_muc_tieu).toLocaleString("vi-VN")}{k.ngan_sach_du_kien != null && <span className="block text-[12px] text-muc-3">{tienVN(k.ngan_sach_du_kien)}</span>}</span> },
            { nhan: "Trạng thái", hienThi: (k) => <NhanTrangThai kieu={TT_KE_HOACH[k.trang_thai]?.kieu}>{TT_KE_HOACH[k.trang_thai]?.ten ?? k.trang_thai}</NhanTrangThai> },
          ]} />
      )}

      {tab !== "danh_sach" && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-[13.5px]">
          <Link className="rounded-nho border border-vien-dam px-2.5 py-1" href={`/marketing/quan-tri/ke-hoach?tab=${tab}&ky=${kyLich}&ngay=${cong(khoang.tu, -1)}`}>‹ Trước</Link>
          <b>{kyLich === "tuan" ? "Tuần" : "Tháng"} {ngayVN(khoang.tu)} – {ngayVN(khoang.den)}</b>
          <Link className="rounded-nho border border-vien-dam px-2.5 py-1" href={`/marketing/quan-tri/ke-hoach?tab=${tab}&ky=${kyLich}&ngay=${cong(khoang.den, 1)}`}>Sau ›</Link>
          <Link className={`rounded-nho border px-2.5 py-1 ${kyLich === "tuan" ? "border-nhan text-nhan-dam" : "border-vien-dam"}`} href={`/marketing/quan-tri/ke-hoach?tab=${tab}&ky=tuan&ngay=${ngay}`}>Tuần</Link>
          <Link className={`rounded-nho border px-2.5 py-1 ${kyLich === "thang" ? "border-nhan text-nhan-dam" : "border-vien-dam"}`} href={`/marketing/quan-tri/ke-hoach?tab=${tab}&ky=thang&ngay=${ngay}`}>Tháng</Link>
        </div>
      )}
      {tab === "lich" && <Lich tu={khoang.tu} den={khoang.den} dong={dong} hom={hom} ten={ten} tenKh={(id) => maKh.get(id)?.ma ?? ""} />}
      {tab === "bang" && (
        <div className="grid gap-5 lg:grid-cols-3">
          {([["Theo kênh", (d: Dong) => d.kenh ?? "Chưa ghi kênh"], ["Theo dịch vụ", (d: Dong) => d.dich_vu ?? "Chưa ghi dịch vụ"], ["Theo nhân sự", (d: Dong) => (d.nguoi_lam_id ? ten.get(d.nguoi_lam_id) ?? "—" : "Chưa giao")]] as const).map(([tieuDe, khoaFn]) => {
            const m = new Map<string, { kh: number; nt: number; dong: number }>();
            for (const d of dong) { const k = khoaFn(d), s = ss.find((x) => x.dongId === d.id)!; const c = m.get(k) ?? { kh: 0, nt: 0, dong: 0 }; c.kh += s.mucTieu; c.nt += s.nghiemThu; c.dong++; m.set(k, c); }
            return (
              <Khoi key={tieuDe} tieuDe={tieuDe} phu="Kế hoạch (số lượng dòng) / đã nghiệm thu">
                {!m.size ? <p className="text-[13.5px] text-muc-3">Không có dòng kế hoạch trong kỳ.</p> : (
                  <table className="w-full text-[13px]"><tbody>{[...m.entries()].sort((a, b) => b[1].kh - a[1].kh).map(([k, c]) => <tr key={k} className="border-b border-vien last:border-0"><td className="py-1.5">{k}</td><td className="text-right tabular-nums">{c.kh} / {c.nt}</td><td className="pl-2 text-right text-muc-3">{c.dong} dòng</td></tr>)}</tbody></table>
                )}
              </Khoi>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Lich({ tu, den, dong, hom, ten, tenKh }: { tu: string; den: string; dong: Dong[]; hom: string; ten: Map<string, string>; tenKh: (id: string) => string }) {
  // Lưới bắt đầu từ thứ Hai của tuần chứa ngày đầu kỳ.
  const dau = khoangKy("tuan", tu).tu, ngay: string[] = [];
  for (let d = dau; d <= den || ngay.length % 7; d = cong(d, 1)) ngay.push(d);
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[760px] grid-cols-7 gap-px rounded-hop border border-vien bg-vien">
        {["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"].map((t) => <div key={t} className="bg-giay-tram px-2 py-1 text-[12px] text-muc-3">{t}</div>)}
        {ngay.map((d) => {
          const cua = dong.filter((x) => x.ngay === d), ngoai = d < tu || d > den;
          return (
            <div key={d} className={`min-h-[92px] bg-giay-sang p-1.5 ${ngoai ? "opacity-40" : ""}`}>
              <div className={`text-[12px] tabular-nums ${d === hom ? "font-semibold text-nhan-dam" : "text-muc-3"}`}>{d.slice(8, 10)}/{d.slice(5, 7)}</div>
              <ul className="mt-1 grid gap-1">{cua.slice(0, 5).map((x) => <li key={x.id}><Link href={`/marketing/quan-tri/ke-hoach/${x.ke_hoach_id}`} className="block truncate rounded bg-nhan-nhat px-1.5 py-0.5 text-[11.5px] text-nhan-dam" title={`${tenKh(x.ke_hoach_id)} · ${x.tieu_de}`}>{LOAI_VIEC[x.loai as keyof typeof LOAI_VIEC] ?? x.loai} · {x.tieu_de}{x.nguoi_lam_id ? ` · ${ten.get(x.nguoi_lam_id) ?? ""}` : ""}</Link></li>)}</ul>
              {cua.length > 5 && <div className="text-[11px] text-muc-3">+{cua.length - 5}</div>}
            </div>
          );
        })}
      </div>
      {!dong.length && <p className="mt-2 text-[13px] text-muc-3">Không có dòng kế hoạch nào có ngày trong kỳ này.</p>}
    </div>
  );
}

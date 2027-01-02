import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { Truong } from "@/components/ui/BieuMau";
import { LOAI_VIEC, TEN_CAP_NGHIEM_THU, UU_TIEN } from "@/lib/mkt-quan-tri";

// Mảnh giao diện dùng chung của phân hệ Quản trị Marketing (chỉ hiển thị; quyền kiểm ở máy chủ).

export function ChuaBat({ chu }: { chu?: string }) {
  return (
    <div role="status" className="mb-4 flex items-start gap-2 rounded-nho bg-canh-bao-nen px-3 py-2.5 text-[14px] text-canh-bao">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{chu ?? "Chưa có dữ liệu, chờ bật phân hệ: bảng Quản trị Marketing chưa có trên cơ sở dữ liệu (chờ Sếp duyệt chạy migration 0486). Phần dưới chỉ hiện số có sẵn từ chiến dịch, quảng cáo, lead, hội thoại."}</span>
    </div>
  );
}

/** Thẻ số bấm được: mở đúng danh sách tạo ra số (drill-down). `so` null = N/A. */
export function TheSo({ muc }: { muc: { nhan: string; so: string | number | null; href?: string; ghiChu?: string; nguy?: boolean; dang?: boolean }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
      {muc.map((m) => {
        const noi = (
          <>
            <dt className="text-[12.5px] text-muc-3">{m.nhan}</dt>
            <dd className={`mt-1.5 text-[24px] font-medium leading-none tabular-nums ${m.nguy && Number(m.so) > 0 ? "text-loi" : "text-muc"}`}>{m.so == null ? "N/A" : typeof m.so === "number" ? m.so.toLocaleString("vi-VN") : m.so}</dd>
            {m.ghiChu && <dd className="mt-1.5 text-[11.5px] text-muc-3">{m.ghiChu}</dd>}
          </>
        );
        const cls = `block rounded-hop border px-3.5 pb-3 pt-3.5 ${m.dang ? "border-nhan bg-nhan-nhat" : "border-vien bg-giay-sang"}`;
        return m.href ? <Link key={m.nhan} href={m.href} className={`${cls} hover:border-nhan`} aria-label={`${m.nhan}: mở danh sách`}>{noi}</Link> : <div key={m.nhan} className={cls}>{noi}</div>;
      })}
    </dl>
  );
}

/** Biểu đồ cột đơn giản (HTML/CSS, không thư viện). Rỗng ⇒ dòng "chưa có dữ liệu". */
export function BieuDoCot({ dong, donVi, trong = "Chưa có dữ liệu." }: { dong: { nhan: string; so: number; phu?: string }[]; donVi: string; trong?: string }) {
  if (!dong.length) return <p className="py-6 text-center text-[13.5px] text-muc-3">{trong}</p>;
  const lon = Math.max(1, ...dong.map((d) => d.so));
  return (
    <div className="flex h-44 items-end gap-1 overflow-x-auto pb-6" role="img" aria-label={`Biểu đồ ${donVi}`}>
      {dong.map((d) => (
        <div key={d.nhan} className="relative flex h-full min-w-[18px] flex-1 flex-col justify-end" title={`${d.nhan}: ${d.so.toLocaleString("vi-VN")} ${donVi}${d.phu ? ` · ${d.phu}` : ""}`}>
          <div className="rounded-t-sm" style={{ height: `${Math.max(2, Math.round((d.so / lon) * 100))}%`, background: "var(--gradient-vang)" }} />
          <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10.5px] text-muc-3">{d.nhan}</span>
        </div>
      ))}
    </div>
  );
}

/** Thanh tiến độ %: null ⇒ "N/A". */
export function ThanhTienDo({ pt, nhan }: { pt: number | null; nhan?: string }) {
  return (
    <div className="min-w-[120px]">
      <div className="flex justify-between text-[12.5px]"><span className="text-muc-3">{nhan}</span><span className="tabular-nums text-muc">{pt == null ? "N/A" : `${pt.toLocaleString("vi-VN")}%`}</span></div>
      <div className="mt-1 h-1.5 rounded bg-giay-tram"><div className="h-1.5 rounded" style={{ width: `${Math.min(100, Math.max(0, pt ?? 0))}%`, background: "var(--gradient-vang)" }} /></div>
    </div>
  );
}

export function Khoi({ tieuDe, phu, children, cls = "" }: { tieuDe: string; phu?: React.ReactNode; children: React.ReactNode; cls?: string }) {
  return (
    <section className={`mb-5 rounded-hop border border-vien bg-giay-sang p-4 ${cls}`}>
      <h2 className="text-[15px] font-medium text-muc">{tieuDe}</h2>
      {phu && <p className="mt-0.5 text-[12.5px] text-muc-3">{phu}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

const oCls = "rounded-nho border border-vien-dam bg-transparent px-2.5 py-1.5 text-[13.5px]";
/** Bộ lọc GET (không cần JavaScript): giữ nguyên tham số khác bằng ô ẩn. */
export function BoLoc({ action, giu = {}, o, nutXoa }: {
  action: string; giu?: Record<string, string | undefined>;
  o: ({ ten: string; nhan: string; loai: "ngay"; gt?: string } | { ten: string; nhan: string; loai: "chon"; gt?: string; lc: { gia_tri: string; nhan: string }[] })[];
  nutXoa?: string;
}) {
  return (
    <form action={action} className="mb-4 flex flex-wrap items-end gap-2.5">
      {Object.entries(giu).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {o.map((x) => (
        <label key={x.ten} className="flex flex-col gap-1 text-[12px] text-muc-3">
          {x.nhan}
          {x.loai === "ngay"
            ? <input type="date" name={x.ten} defaultValue={x.gt} className={oCls} />
            : <select name={x.ten} defaultValue={x.gt ?? ""} className={oCls}>{x.lc.map((l) => <option key={l.gia_tri} value={l.gia_tri}>{l.nhan}</option>)}</select>}
        </label>
      ))}
      <button className="h-[34px] rounded-nho bg-nhan px-4 text-[13.5px] font-medium text-white">Lọc</button>
      {nutXoa && <Link href={nutXoa} className="h-[34px] rounded-nho border border-vien-dam px-3 text-[13.5px] leading-[32px] text-muc-2">Bỏ lọc</Link>}
    </form>
  );
}

/** Các ô của biểu mẫu tạo / sửa việc. */
export function truongViec(o: {
  nhanSu: { id: string; ho_ten: string }[]; chienDich: { id: string; ten: string }[]; hangMuc?: { id: string; ten: string }[]; doiTac?: { id: string; ten: string }[];
  viecCha?: { id: string; ma: string; tieu_de: string }[]; quanTri: boolean;
}): Truong[] {
  const lc = (ds: { id: string; ten: string }[], rong = "—") => [{ gia_tri: "", nhan: rong }, ...ds.map((x) => ({ gia_tri: x.id, nhan: x.ten }))];
  return [
    { ten: "tieu_de", nhan: "Tiêu đề", loai: "chu", batBuoc: true, rong: true },
    { ten: "loai", nhan: "Loại việc", loai: "chon", batBuoc: true, luaChon: Object.entries(LOAI_VIEC).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "uu_tien", nhan: "Ưu tiên", loai: "chon", luaChon: Object.entries(UU_TIEN).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
    { ten: "nguoi_lam_id", nhan: "Người phụ trách", loai: "chon", luaChon: lc(o.nhanSu.map((n) => ({ id: n.id, ten: n.ho_ten })), "Chưa giao") },
    { ten: "nguoi_duyet_id", nhan: "Người duyệt", loai: "chon", luaChon: lc(o.nhanSu.map((n) => ({ id: n.id, ten: n.ho_ten })), "Theo quyền duyệt MKT") },
    { ten: "bat_dau", nhan: "Bắt đầu", loai: "ngay" }, { ten: "han", nhan: "Hạn", loai: "ngay", ghiChu: "Đổi hạn sau khi giao: dùng nút Đổi hạn (ghi lý do)." },
    { ten: "chien_dich_id", nhan: "Chiến dịch", loai: "chon", luaChon: lc(o.chienDich) },
    ...(o.hangMuc ? [{ ten: "hang_muc_id", nhan: "Hạng mục chiến dịch", loai: "chon" as const, luaChon: lc(o.hangMuc) }] : []),
    ...(o.viecCha ? [{ ten: "viec_cha_id", nhan: "Việc cha", loai: "chon" as const, luaChon: lc(o.viecCha.map((v) => ({ id: v.id, ten: `${v.ma} · ${v.tieu_de}` }))) }] : []),
    ...(o.doiTac?.length ? [{ ten: "doi_tac_id", nhan: "Đối tác outsource", loai: "chon" as const, luaChon: lc(o.doiTac, "Nội bộ") }] : []),
    { ten: "kenh", nhan: "Kênh", loai: "chu", goiY: "Facebook, TikTok…" }, { ten: "dich_vu", nhan: "Dịch vụ", loai: "chu" },
    { ten: "do_phuc_tap", nhan: "Độ phức tạp", loai: "chon", luaChon: [{ gia_tri: "", nhan: "Chưa chọn" }, ...["S", "M", "L", "XL"].map((x) => ({ gia_tri: x, nhan: x }))] },
    { ten: "so_luong", nhan: "Số lượng", loai: "chu", goiY: "Trống = 1" }, { ten: "don_vi", nhan: "Đơn vị", loai: "chu", goiY: "bài, ảnh, video" },
    { ten: "gio_du_kien", nhan: "Giờ dự kiến", loai: "chu" },
    { ten: "bat_buoc", nhan: "Tính vào tiến độ hạng mục", loai: "chon", luaChon: [{ gia_tri: "1", nhan: "Có (việc bắt buộc)" }, { gia_tri: "0", nhan: "Không" }] },
    ...(o.quanTri ? [{ ten: "cap_nghiem_thu", nhan: "Cấp nghiệm thu", loai: "chon" as const, luaChon: Object.entries(TEN_CAP_NGHIEM_THU).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) }] : []),
    { ten: "brief", nhan: "Brief / yêu cầu (bắt buộc khi giao)", loai: "nhieu_dong", rong: true },
  ];
}

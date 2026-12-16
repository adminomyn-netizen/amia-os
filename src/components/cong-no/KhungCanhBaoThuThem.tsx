import type { CanhBaoThuThem } from "@/lib/cong-no-canh-bao";

/** Khung vàng gọn cho thu ngân: "Khách còn nợ ở N thẻ" + từng dòng "mã thẻ · tên gói · câu cảnh báo". Chỉ cảnh báo, không chặn.
 *  Nơi dùng phải tự kiểm công tắc + quyền (canhBaoChoNguoiDung); thành phần này không tự gọi gì. */
export function KhungCanhBaoThuThem({ cb, ten }: { cb: CanhBaoThuThem | null | undefined; /** Tên khách, khi khung đứng trong danh sách nhiều khách. */ ten?: string }) {
  if (!cb) return null;
  const n = cb.dong.length;
  return (
    <div role="status" className="mt-2 rounded-nho border border-canh-bao bg-canh-bao-nen px-3 py-2 text-[13px] text-canh-bao">
      {n > 0 && <p className="font-semibold">{ten ? `${ten}: ` : ""}Khách còn nợ ở {n} thẻ</p>}
      {n > 0 && (
        <ul className="mt-1 space-y-0.5">
          {cb.dong.map((d) => <li key={d.ma + d.ten}><span className="font-medium">{d.ma}</span>{d.ten && ` · ${d.ten}`} · {d.chu}</li>)}
        </ul>
      )}
      {cb.khongTach && <p className={n > 0 ? "mt-1" : "font-semibold"}>{n === 0 && ten ? `${ten}: ` : ""}{cb.khongTach}</p>}
    </div>
  );
}

import Link from "next/link";

export type Cot<T> = {
  nhan: string;
  hienThi: (dong: T) => React.ReactNode;
  /** căn phải cho cột số */
  phai?: boolean;
  /** cột tên/tiêu đề: trên điện thoại hiện to ở đầu thẻ (mặc định cột đầu tiên) */
  chinh?: boolean;
};

/** Bảng dữ liệu kiểu biên tập: tiêu đề chữ hoa nhỏ, kẻ ngang mảnh, hàng 52 px, rê chuột nền be.
 *  Trên điện thoại (<768px) mỗi hàng tự thành một thẻ "nhãn: giá trị" (CSS .bang-the dùng data-label) — một bản DOM duy nhất nên các nút/hộp thoại bên trong không bị nhân đôi. */
export function Bang<T>({
  cot,
  duLieu,
  khoa,
  trong = "Chưa có dữ liệu.",
  noi = false,
  hrefDong,
  dangChon,
}: {
  cot: Cot<T>[];
  duLieu: T[];
  khoa: (dong: T) => string;
  trong?: string;
  /** Đặt bảng trong thẻ nổi có chiều sâu (máy tính / iPad); điện thoại vẫn là các thẻ từng hàng như cũ. */
  noi?: boolean;
  /** Bấm cả hàng để mở chi tiết (đường dẫn của hàng). Không truyền thì bảng như cũ. Ô đầu là liên kết bấm được bằng bàn phím, các ô khác cùng liên kết nhưng ẩn với trình đọc màn hình. */
  hrefDong?: (dong: T) => string | undefined;
  /** Hàng đang mở chi tiết (tô nền). */
  dangChon?: (dong: T) => boolean;
}) {
  return (
    <div className={noi ? "khung-bang overflow-x-auto" : "overflow-x-auto"}>
      <table className="bang-the w-full min-w-[560px] text-left text-[14px]">
        <thead>
          <tr className="nhan-muc border-b border-vien">
            {cot.map((c, i) => (
              <th key={`${c.nhan}-${i}`} className={`py-3 pr-4 font-medium ${c.phai ? "text-right" : ""}`}>
                {c.nhan}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {duLieu.map((dong) => {
            const href = hrefDong?.(dong), chon = !!dangChon?.(dong);
            return (
              <tr key={khoa(dong)} aria-current={chon ? "true" : undefined} className={`h-[52px] border-b border-vien transition-colors ${href ? "cursor-pointer hover:bg-nhan-nhat/60" : "hover:bg-giay-tram/60"} ${chon ? "bg-nhan-nhat" : ""}`}>
                {cot.map((c, i) => (
                  <td key={`${c.nhan}-${i}`} data-label={c.nhan} data-chinh={c.chinh ? "" : undefined} className={`py-2 pr-4 text-muc-2 ${c.phai ? "text-right tabular-nums" : ""}`}>
                    {href ? (
                      <Link href={href} tabIndex={i ? -1 : undefined} aria-hidden={i ? true : undefined} aria-expanded={i ? undefined : chon} className={`block flex-1 ${i ? "" : "font-medium text-nhan-dam underline-offset-4 hover:underline"}`}>{c.hienThi(dong)}</Link>
                    ) : c.hienThi(dong)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      {duLieu.length === 0 && <p className="chu-tieu-de py-12 text-center text-[24px] text-muc-3">{trong}</p>}
    </div>
  );
}

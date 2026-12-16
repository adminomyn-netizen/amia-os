import Link from "next/link";

/** Một báo cáo công nợ duy nhất (chị Dung 16/12): 2 tab cùng một mục menu. */
const TAB = [
  { ma: "hoa-don", ten: "Hoá đơn còn nợ · đánh giá · ghi chú kế toán", href: "/tai-chinh/cong-no-khach" },
  { ma: "khach", ten: "Công nợ từng khách hàng · phân bổ doanh thu", href: "/tai-chinh/cong-no-khach/phan-bo" },
] as const;

export const TIEU_DE_CONG_NO = "Công nợ khách hàng & phân bổ doanh thu";

export function TabCongNo({ dang }: { dang: (typeof TAB)[number]["ma"] }) {
  return (
    <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-vien">
      {TAB.map((m) => (
        <Link key={m.ma} href={m.href} role="tab" aria-selected={dang === m.ma}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-[14px] ${dang === m.ma ? "border-nhan font-medium text-nhan-dam" : "border-transparent text-muc-3 hover:text-muc"}`}>
          {m.ten}
        </Link>
      ))}
    </div>
  );
}

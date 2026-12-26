import Link from "next/link";

const MUC = [
  { ma: "hop-thu", ten: "Hộp thư", href: "/marketing/hop-thu" },
  { ma: "can-xu-ly", ten: "Khách cần xử lý", href: "/marketing/hop-thu/can-xu-ly" },
  { ma: "hieu-qua", ten: "Hiệu quả theo nguồn", href: "/marketing/hop-thu/hieu-qua" },
] as const;

/** Dải chuyển giữa 3 màn Social Hub đợt 1 (cùng một chỗ trong Marketing, không thêm mục menu mới). */
export function ThanhSocial({ dang }: { dang: (typeof MUC)[number]["ma"] }) {
  return (
    <nav aria-label="Social Hub" className="mb-5 flex gap-1 overflow-x-auto border-b border-vien">
      {MUC.map((m) => (
        <Link key={m.ma} href={m.href} aria-current={dang === m.ma ? "page" : undefined}
          className={`relative -mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-[14px] ${dang === m.ma ? "border-nhan font-medium text-nhan-dam" : "border-transparent text-muc-3 hover:text-muc"}`}>
          {m.ten}
        </Link>
      ))}
    </nav>
  );
}

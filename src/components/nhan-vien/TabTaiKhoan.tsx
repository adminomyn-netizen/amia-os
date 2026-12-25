import Link from "next/link";
import { TAB_TAI_KHOAN, type DuongDanTaiKhoan } from "@/lib/tab-tai-khoan";

export function TabTaiKhoan({ dang }: { dang: DuongDanTaiKhoan }) {
  return (
    <nav aria-label="Tài khoản" className="mb-5 flex gap-1 overflow-x-auto border-b border-vien">
      {TAB_TAI_KHOAN.map((t) => (
        <Link key={t.duongDan} href={t.duongDan} aria-current={t.duongDan === dang ? "page" : undefined}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-[14px] ${t.duongDan === dang ? "border-nhan font-medium text-nhan-dam" : "border-transparent text-muc-3 hover:text-muc"}`}>
          {t.ten}
        </Link>
      ))}
    </nav>
  );
}

import { NextResponse } from "next/server";
import { layNguoiDungHienTai } from "@/lib/auth";
import { layDaiKpi, type DaiKpi } from "@/lib/kpi-dai";

/** Dải KPI ở đầu mọi trang cho MỌI người đăng nhập (trừ Nhà đầu tư): phần của riêng mình nếu có chỉ tiêu cá nhân, phần chi nhánh cho mọi người (che số tiền nếu không có quyền baocao.xem). Chỉ ĐỌC, không gửi tin ra ngoài. Lỗi bất kỳ thì trả bat = false để dải không hiện, không ảnh hưởng trang đang dùng. */
export async function GET() {
  const nd = await layNguoiDungHienTai();
  if (!nd) return NextResponse.json({ loi: "Chưa đăng nhập" }, { status: 401 });
  let kq: DaiKpi;
  try { kq = await layDaiKpi(nd); } catch { kq = { bat: false }; }
  return NextResponse.json(kq, { headers: { "Cache-Control": "no-store" } });
}

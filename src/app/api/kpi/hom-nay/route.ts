import { NextResponse } from "next/server";
import { layNguoiDungHienTai } from "@/lib/auth";
import { sb } from "@/lib/db";
import { homNayHCM } from "@/lib/dinh-dang";
import { chiNhanhCoChiTieu, layChiTieu } from "@/lib/kpi-chi-tieu";
import { BAT_XAC_NHAN_NGAY, cauHomNay, mucXauNhat, type Moc, type Muc } from "@/lib/kpi-chi-tieu-tinh";

const gon = (m: Moc) => ({ chiTieu: m.chiTieu, thuc: m.thuc, conThieu: m.conThieu, pct: m.pct, mau: m.mau });
export type DaiKpi = { bat: false } | { bat: true; daXem: boolean; mau: Muc; cau: string; ngay: ReturnType<typeof gon>; thang: ReturnType<typeof gon>; quy: ReturnType<typeof gon>; nam: ReturnType<typeof gon> };

/** Dải "Số liệu hôm nay" ở đầu mọi trang: chỉ người có chỉ tiêu tháng > 0 mới có (bat = true). Chỉ ĐỌC, không gửi tin ra ngoài. Lỗi bất kỳ thì trả bat = false để dải không hiện, không ảnh hưởng trang đang dùng. */
export async function GET() {
  const nd = await layNguoiDungHienTai();
  if (!nd) return NextResponse.json({ loi: "Chưa đăng nhập" }, { status: 401 });
  const tat = NextResponse.json({ bat: false } satisfies DaiKpi, { headers: { "Cache-Control": "no-store" } });
  if (!BAT_XAC_NHAN_NGAY || nd.phaiDoiMatKhau) return tat;
  try {
    const hom = homNayHCM();
    const cn = await chiNhanhCoChiTieu(nd.nhanVienId, hom);
    if (!cn) return tat;
    const [dl, xn] = await Promise.all([layChiTieu(cn), sb().from("kpi_xac_nhan_ngay").select("ngay").eq("nhan_vien_id", nd.nhanVienId).eq("ngay", hom).maybeSingle()]);
    const toi = dl.kq.nguoi.find((x) => x.id === nd.nhanVienId);
    if (!toi) return tat;
    const kq: DaiKpi = { bat: true, daXem: !!xn.data, mau: mucXauNhat(toi.ngay.mau, toi.thang.mau), cau: cauHomNay(toi.ngay), ngay: gon(toi.ngay), thang: gon(toi.thang), quy: gon(toi.quy), nam: gon(toi.nam) };
    return NextResponse.json(kq, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return tat;
  }
}

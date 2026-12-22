import { NextResponse } from "next/server";
import { layNguoiDungHienTai } from "@/lib/auth";
import { homNayHCM } from "@/lib/dinh-dang";
import { kiemHomNay, layIdHomNay } from "@/lib/khen-thuong";

/** Người đạt 100% mục tiêu HÔM NAY, cho mọi nhân viên nội bộ (trừ Nhà đầu tư). Lỗi (vd chưa áp migration 0416) thì trả danh sách rỗng. Chỉ trả mã; thẻ đầy đủ lấy ở /api/khen-thuong/the/[id]. */
export async function GET() {
  const nd = await layNguoiDungHienTai();
  if (!nd || nd.vaiTro === "nha_dau_tu") return NextResponse.json({ loi: "Không có quyền" }, { status: 401 });
  const hom = homNayHCM();
  const ds = await (async () => {
    await kiemHomNay().catch((e) => console.error("[khen-thuong]", e));
    return layIdHomNay(hom);
  })().catch((e) => { console.error("[khen-thuong]", e); return []; });
  return NextResponse.json({ ngay: hom, ds }, { headers: { "Cache-Control": "no-store" } });
}

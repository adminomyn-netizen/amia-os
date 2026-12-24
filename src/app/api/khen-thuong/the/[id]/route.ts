import { NextResponse } from "next/server";
import { layNguoiDungHienTai } from "@/lib/auth";
import { homNayHCM } from "@/lib/dinh-dang";
import { layThanhTich } from "@/lib/khen-thuong";
import { cheTienThe, duocXemTienThe } from "@/lib/khen-thuong-tinh";

/** Thẻ đầy đủ (kèm ảnh đại diện, người chúc mừng) của một thành tích HÔM NAY, cho nhân viên nội bộ. Tiền của đồng nghiệp đã che ở đây (cheTienThe). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const [nd, { id }] = await Promise.all([layNguoiDungHienTai(), params]);
  if (!nd || nd.vaiTro === "nha_dau_tu") return NextResponse.json({ loi: "Không có quyền" }, { status: 401 });
  const hom = homNayHCM();
  const the = /^[0-9a-f-]{36}$/i.test(id) ? (await layThanhTich(hom, hom, nd.nhanVienId, id).catch(() => []))[0] : undefined;
  // Doanh số / mục tiêu VNĐ chỉ cho chính chủ và người có số tổng; người khác nhận % (rà soát 24/12/2026).
  return NextResponse.json({ the: the ? cheTienThe(the, duocXemTienThe(nd, the.nhanVienId)) : null }, { headers: { "Cache-Control": "no-store" } });
}

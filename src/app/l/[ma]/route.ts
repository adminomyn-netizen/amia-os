import { NextResponse } from "next/server";
import { sb } from "@/lib/db";

/** Link theo dõi công khai: ghi một lượt bấm rồi chuyển tới địa chỉ đích. Link tắt hoặc không có thì về trang chủ. */
export async function GET(req: Request, { params }: { params: Promise<{ ma: string }> }) {
  const { ma } = await params;
  const goc = new URL(req.url);
  if (!/^[a-z0-9-]{3,40}$/.test(ma)) return NextResponse.redirect(new URL("/", goc));
  const { data } = await sb().rpc("ghi_click_link", { p_ma: ma });
  const den = typeof data === "string" ? data : null;
  if (!den || !/^(https?:\/\/|\/(?!\/))/.test(den)) return NextResponse.redirect(new URL("/", goc));
  const dich = /^https?:/.test(den) ? new URL(den) : new URL(den, goc);
  // Link trỏ về trang đặt lịch: mang mã link theo để lịch + lead gắn đúng chiến dịch/nguồn của link (chị Lâm 08/12/2026).
  if (dich.host === goc.host && dich.pathname.startsWith("/dat-lich") && !dich.searchParams.has("l")) dich.searchParams.set("l", ma);
  return NextResponse.redirect(dich, 302);
}

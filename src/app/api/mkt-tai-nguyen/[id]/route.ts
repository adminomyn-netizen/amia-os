import { NextResponse } from "next/server";
import { layNguoiDungHienTai } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb } from "@/lib/db";
import { createAdminClient } from "@/lib/supabase/admin";
import { homNayHCM } from "@/lib/dinh-dang";
import { KHO_MKT_TAI_NGUYEN, duocTaiTaiNguyen } from "@/lib/mkt-quan-tri";
import { nguoiThaoTac } from "@/lib/mkt-quan-tri-db";

export const dynamic = "force-dynamic";

/** Mở / tải tệp Kho tài nguyên MKT (0488): kiểm quyền trên từng tài nguyên ở máy chủ; link ký sống 60 giây. ?tai=1 để tải về (ghi nhật ký tải). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const nd = await layNguoiDungHienTai();
  if (!nd || !coQuyen(nd, "mkt.xem") || !/^[0-9a-f-]{36}$/i.test(id)) return new NextResponse("Không có quyền", { status: 403 });
  const { data: t } = await sb().from("mkt_tai_nguyen").select("id, quyen, tu_lieu_khach, chu_so_huu_id, tao_boi, han_quyen_su_dung, duong_dan, ten_tep").eq("id", id).maybeSingle();
  if (!t?.duong_dan) return new NextResponse("Không tìm thấy tệp", { status: 404 });
  if (!duocTaiTaiNguyen(t, await nguoiThaoTac(nd), homNayHCM())) return new NextResponse("Không có quyền", { status: 403 });
  const tai = new URL(req.url).searchParams.get("tai") === "1";
  const { data, error } = await createAdminClient().storage.from(KHO_MKT_TAI_NGUYEN).createSignedUrl(t.duong_dan, 60, tai ? { download: t.ten_tep ?? true } : undefined);
  if (error || !data) return new NextResponse("Chưa mở được tệp", { status: 502 });
  if (tai) await sb().from("mkt_tai_nguyen_tai").insert({ tai_nguyen_id: t.id, nguoi_id: nd.nhanVienId });
  const res = NextResponse.redirect(data.signedUrl, 302);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

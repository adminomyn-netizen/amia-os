import "server-only";
import { sb } from "@/lib/db";
import { gioBaThu, type GioNgay, type KhoaThu } from "@/lib/gio-lam-viec";

/** Giờ mở cửa 7 thứ của từng chi nhánh (giờ riêng, thiếu thì giờ chung) để tính SLA lead "Mới" theo giờ mở cửa (sla-gio-mo-cua.ts). */
export async function docGioMoCua(): Promise<{ theoCn: (cnId: string | null | undefined) => Record<KhoaThu, GioNgay> }> {
  const db = sb();
  const [{ data: cn }, { data: ch }] = await Promise.all([db.from("chi_nhanh").select("id, gio_lam_viec"), db.from("cua_hang").select("gio_lam_viec").eq("id", 1).maybeSingle()]);
  const m = new Map((cn ?? []).map((c) => [c.id, gioBaThu(c.gio_lam_viec, ch?.gio_lam_viec)]));
  const chung = gioBaThu(null, ch?.gio_lam_viec);
  return { theoCn: (id) => (id ? m.get(id) : undefined) ?? chung };
}

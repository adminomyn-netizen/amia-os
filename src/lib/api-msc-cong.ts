import "server-only";
import { NextResponse } from "next/server";
import { sb } from "@/lib/db";
import { khoaTuTieuDe, timKhoaKhop } from "@/lib/api-msc-tinh";

/**
 * Khung chung của các cổng API CHỈ ĐỌC cho MSC OS thêm từ 24/12/2026 (doanh-thu-buoi, gia-von, hieu-suat).
 * Y HỆT cách /api/msc/tong-hop và /api/msc/thu-chi-khach đang làm: Authorization: Bearer <khoá MSC>, bảng khoa_api_ngoai (0389, chỉ lưu sha256),
 * khoá phải bật và có ĐÚNG phạm vi của cổng; mỗi lần gọi hợp lệ ghi nhat_ky_truy_cap (hanh_dong api_msc_doc) + cập nhật dung_lan_cuoi. Không dùng CRON_SECRET.
 * Không có phiên người dùng AMIA nào đọc được các cổng này (chỉ khoá máy-máy).
 */
export const khongLuu = { "Cache-Control": "no-store" } as const;
const KHONG_DUOC_PHEP = () => NextResponse.json({ loi: "Không được phép" }, { status: 401, headers: { ...khongLuu, "WWW-Authenticate": "Bearer" } });

export async function chayCongMsc(req: Request, o: {
  phamVi: string; cong: string;
  /** Đọc tham số; lỗi ⇒ 400. `nhatKy` là các trường ghi vào nhật ký. */
  docThamSo: (q: URLSearchParams) => { ok: true; nhatKy: Record<string, unknown> } | { ok: false; loi: string; nhatKy: Record<string, unknown> };
  tinh: () => Promise<unknown>;
}) {
  const khoa = khoaTuTieuDe(req.headers.get("authorization"));
  if (!khoa) return KHONG_DUOC_PHEP();
  const db = sb();
  const { data: dsKhoa, error } = await db.from("khoa_api_ngoai").select("id, ten, hash, pham_vi").eq("bat", true).limit(50);
  if (error) return NextResponse.json({ loi: "Tạm thời không kiểm được khoá" }, { status: 503, headers: khongLuu });
  const k = timKhoaKhop(khoa, dsKhoa ?? [], o.phamVi);
  if (!k) return KHONG_DUOC_PHEP();

  const ts = o.docThamSo(new URL(req.url).searchParams);
  const ghiNhatKy = (ketQua: string) => Promise.allSettled([
    db.from("nhat_ky_truy_cap").insert({ nguoi_id: null, hanh_dong: "api_msc_doc", doi_tuong: "api", doi_tuong_id: k.id, chi_tiet: { khoa: k.ten, cong: o.cong, ...ts.nhatKy, ket_qua: ketQua } }),
    db.from("khoa_api_ngoai").update({ dung_lan_cuoi: new Date().toISOString() }).eq("id", k.id),
  ]);
  if (!ts.ok) { await ghiNhatKy("sai_tham_so"); return NextResponse.json({ loi: ts.loi }, { status: 400, headers: khongLuu }); }

  try {
    const duLieu = await o.tinh();
    await ghiNhatKy("ok");
    return NextResponse.json(duLieu, { headers: khongLuu });
  } catch (e) {
    console.error(`[api/msc/${o.cong}]`, e instanceof Error ? e.message : e);
    await ghiNhatKy("loi");
    return NextResponse.json({ loi: "Không tính được số liệu, thử lại sau" }, { status: 500, headers: khongLuu });
  }
}

/** Đọc tên/mã dịch vụ cho các id (gói 200 id một lần). */
export async function docDichVu(ids: (string | null)[]) {
  const ds = [...new Set(ids.filter((x): x is string => !!x))];
  const ra: { id: string; ma: string | null; ten: string }[] = [];
  for (let i = 0; i < ds.length; i += 200) {
    const { data, error } = await sb().from("dich_vu").select("id, ma, ten").in("id", ds.slice(i, i + 200));
    if (error) throw new Error(`dich_vu: ${error.message}`);
    ra.push(...(data ?? []));
  }
  return ra;
}

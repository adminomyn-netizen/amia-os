"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { coQuyen } from "@/lib/quyen";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { dauVet } from "@/lib/nhat-ky-sua-may-chu";
import { kiemYeuCauXinThe, moTaViecXin } from "@/lib/xin-dieu-chinh-the";
import { guiChoNhanVien, nguoiCoQuyen } from "@/lib/push";

// Xin điều chỉnh thẻ (0443, kế toán 26/12/2026). Người xin: có quyền xem thẻ nhưng KHÔNG có the.dieuchinh (thu ngân, lễ tân…).
// Người duyệt: ai có the.dieuchinh (kế toán hoặc quản lý). Duyệt = hàm duyet_yeu_cau_dieu_chinh_the chạy đúng hàm điều chỉnh thẻ có sẵn trong một giao dịch.

type KQ = { ok?: true; loi?: string };
const lamMoi = (theId?: string | null) => {
  revalidatePath("/noi-lam-viec/phe-duyet"); revalidatePath("/the"); revalidatePath("/khach-hang/dung-the");
  if (theId) revalidatePath(`/the/${theId}`);
};
/** Thông báo đẩy (kế toán 28/12/2026: người duyệt phải thấy ngay). Lỗi gửi không làm hỏng thao tác; chuông trong phần mềm vẫn hiện qua mục "the". */
async function bao(ids: string[], tin: Parameters<typeof guiChoNhanVien>[1]) {
  try { if (ids.length) await guiChoNhanVien(ids, tin); } catch (e) { console.error("[xin-the] gửi thông báo lỗi", (e as Error).message); }
}

/** Thu ngân gửi yêu cầu gia hạn / khoá / mở lại khoá / thu hồi một thẻ. Lý do bắt buộc; mỗi thẻ chỉ 1 yêu cầu đang chờ. */
export async function xinDieuChinhThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  if (coQuyen(nd, "the.dieuchinh")) return { loi: "Bạn có quyền điều chỉnh thẻ: dùng trực tiếp các nút Gia hạn / Khoá / Thu hồi trên thẻ." };
  const theId = chuoi(fd, "the_id"), loai = chuoi(fd, "loai"), hanMoi = chuoi(fd, "han_moi"), lyDo = chuoi(fd, "ly_do").trim();
  const db = sb();
  const { data: t } = await db.from("the_khach").select("id, chi_nhanh_id, trang_thai, ngay_cap, han_dung").eq("id", theId).maybeSingle();
  if (!t || (nd.chiNhanhId && t.chi_nhanh_id !== nd.chiNhanhId)) return { loi: "Không tìm thấy thẻ." };
  const loi = kiemYeuCauXinThe({ loai, hanMoi, lyDo, trangThaiThe: t.trang_thai, ngayCap: t.ngay_cap, hanCu: t.han_dung });
  if (loi) return { loi };
  if (loai === "mo_khoa") {
    const { data: bl } = await db.from("the_bao_luu").select("id").eq("the_id", t.id).is("ket_thuc_luc", null).maybeSingle();
    if (bl) return { loi: "Thẻ đang bảo lưu: xin quản lý bấm \"Kết thúc bảo lưu\" trên thẻ thay vì mở khoá." };
  }
  const { data: moi, error } = await db.from("the_yeu_cau_dieu_chinh").insert({
    the_id: t.id, chi_nhanh_id: t.chi_nhanh_id, loai, han_cu: t.han_dung, han_moi: loai === "gia_han" ? hanMoi : null, ly_do: lyDo, nguoi_xin_id: nd.nhanVienId,
  }).select("id, ma").single();
  lamMoi(theId);
  if (error?.code === "23505") return { loi: "Thẻ này đang có một yêu cầu chờ duyệt. Chờ duyệt xong hoặc huỷ yêu cầu đó rồi gửi lại." };
  if (error) return { loi: thongBaoLoi(error) };
  const duyet = (await nguoiCoQuyen("the.dieuchinh", t.chi_nhanh_id).catch(() => [] as string[])).filter((x) => x !== nd.nhanVienId);
  await bao(duyet, { tieuDe: "Yêu cầu điều chỉnh thẻ chờ duyệt", noiDung: `${moi.ma}: ${moTaViecXin(loai, hanMoi)} · ${nd.hoTen}`, url: `/the/${t.id}`, tag: `yct-${moi.id}` });
  return { ok: true };
}

/** Người xin tự huỷ yêu cầu của mình khi còn chờ duyệt. */
export async function huyYeuCauThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const { data, error } = await sb().from("the_yeu_cau_dieu_chinh").update({ trang_thai: "huy", nguoi_duyet_id: nd.nhanVienId, duyet_luc: new Date().toISOString() })
    .eq("id", chuoi(fd, "id")).eq("nguoi_xin_id", nd.nhanVienId).eq("trang_thai", "cho_duyet").select("the_id");
  if (error) return { loi: thongBaoLoi(error) };
  if (!data?.length) return { loi: "Yêu cầu không còn chờ duyệt (đã được xử lý)." };
  lamMoi(data[0].the_id);
  return { ok: true };
}

/** Đọc yêu cầu đang chờ trong phạm vi chi nhánh của người duyệt. */
async function yeuCauChoDuyet(id: string, cn: string | null) {
  const { data: y } = await sb().from("the_yeu_cau_dieu_chinh").select("id, ma, the_id, chi_nhanh_id, trang_thai, nguoi_xin_id, ly_do, loai, han_moi").eq("id", id).maybeSingle();
  if (!y || (cn && y.chi_nhanh_id !== cn)) return { loi: "Không tìm thấy yêu cầu." } as const;
  if (y.trang_thai !== "cho_duyet") return { loi: "Yêu cầu này đã được xử lý rồi." } as const;
  return { y } as const;
}

/** Kế toán / quản lý duyệt: hệ thống làm đúng việc đã xin (sua_the, thu_hoi_the, khoá / mở khoá + sổ cái) rồi chốt yêu cầu, cùng một giao dịch. */
export async function duyetYeuCauThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const r = await yeuCauChoDuyet(chuoi(fd, "id"), nd.chiNhanhId);
  if ("loi" in r) return { loi: r.loi };
  if (r.y.nguoi_xin_id === nd.nhanVienId && nd.vaiTro !== "ky_thuat") return { loi: "Không tự duyệt yêu cầu của chính mình." };
  const { error } = await sb().rpc("duyet_yeu_cau_dieu_chinh_the", { p_yc: r.y.id, p_nguoi: nd.nhanVienId }).setHeader(...(await dauVet(nd.nhanVienId, r.y.ly_do)));
  lamMoi(r.y.the_id);
  if (error) return { loi: thongBaoLoi(error) };
  if (r.y.nguoi_xin_id !== nd.nhanVienId) await bao([r.y.nguoi_xin_id], { tieuDe: "Yêu cầu điều chỉnh thẻ đã được duyệt", noiDung: `${r.y.ma}: ${moTaViecXin(r.y.loai, r.y.han_moi)}`, url: `/the/${r.y.the_id}`, tag: `yct-${r.y.id}` });
  return { ok: true };
}

/** Từ chối: bắt buộc lý do; người xin thấy trạng thái + lý do ở hồ sơ thẻ và Trung tâm phê duyệt. Thẻ không đổi gì. */
export async function tuChoiYeuCauThe(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("the.dieuchinh");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const lyDo = chuoi(fd, "ly_do").trim();
  if (lyDo.length < 3) return { loi: "Nhập lý do từ chối (ít nhất 3 ký tự)." };
  if (lyDo.length > 500) return { loi: "Lý do dài quá (tối đa 500 ký tự)." };
  const r = await yeuCauChoDuyet(chuoi(fd, "id"), nd.chiNhanhId);
  if ("loi" in r) return { loi: r.loi };
  const { data, error } = await sb().from("the_yeu_cau_dieu_chinh").update({ trang_thai: "tu_choi", nguoi_duyet_id: nd.nhanVienId, duyet_luc: new Date().toISOString(), ly_do_tu_choi: lyDo })
    .eq("id", r.y.id).eq("trang_thai", "cho_duyet").select("id");
  lamMoi(r.y.the_id);
  if (error) return { loi: thongBaoLoi(error) };
  if (!data?.length) return { loi: "Yêu cầu này đã được xử lý rồi." };
  if (r.y.nguoi_xin_id !== nd.nhanVienId) await bao([r.y.nguoi_xin_id], { tieuDe: "Yêu cầu điều chỉnh thẻ bị từ chối", noiDung: `${r.y.ma}: ${moTaViecXin(r.y.loai, r.y.han_moi)} · ${lyDo}`, url: `/the/${r.y.the_id}`, tag: `yct-${r.y.id}` });
  return { ok: true };
}

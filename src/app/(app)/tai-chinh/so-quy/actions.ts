"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { bat, chuoi, chuoiHoacNull, so } from "@/lib/form";
import { homNayHCM } from "@/lib/dinh-dang";
import { TEN_HANG_MUC } from "@/lib/danh-muc-chi";
import { dauVet } from "@/lib/nhat-ky-sua-may-chu";
import { loiLyDo } from "@/lib/nhat-ky-sua";

type KQ = { ok?: true; loi?: string };
const TOI_DA = 100_000_000_000;
const xong = (): KQ => { revalidatePath("/tai-chinh/so-quy"); return { ok: true }; };
const ma = async (tien: string) => `${tien}${String(Number((await sb().rpc("so_tiep_theo", { p_khoa: `so_quy_${tien}` })).data ?? 0)).padStart(6, "0")}`;
const ngayHopLe = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && s <= homNayHCM();

/** Quỹ phải đang dùng và nằm trong chi nhánh của người ghi (người gắn chi nhánh chỉ ghi quỹ của chi nhánh mình). */
async function layQuy(id: string, chiNhanhId: string | null) {
  const { data } = await sb().from("quy").select("id, chi_nhanh_id, ten, loai").eq("id", id).eq("hoat_dong", true).maybeSingle();
  if (!data || (chiNhanhId && data.chi_nhanh_id !== chiNhanhId)) return null;
  return data;
}

type Quy = NonNullable<Awaited<ReturnType<typeof layQuy>>>;
/** Tài khoản ngân hàng của dòng sổ quỹ (0394). Quỹ ngân hàng BẮT BUỘC chọn tài khoản còn dùng, cùng chi nhánh (tài khoản không gắn chi nhánh = dùng chung); quỹ tiền mặt không có. */
async function layTaiKhoan(quy: Quy, id: string): Promise<{ id: string | null } | { loi: string }> {
  if (quy.loai !== "ngan_hang") return { id: null };
  if (!id) return { loi: `Chọn tài khoản ngân hàng cho ${quy.ten}.` };
  const { data } = await sb().from("tai_khoan_ngan_hang").select("id, chi_nhanh_id, hoat_dong").eq("id", id).maybeSingle();
  if (!data || !data.hoat_dong || (data.chi_nhanh_id && data.chi_nhanh_id !== quy.chi_nhanh_id)) return { loi: "Tài khoản ngân hàng không hợp lệ cho quỹ này." };
  return { id: data.id };
}

export async function ghiThuChi(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("quy.ghi");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const huong = chuoi(fd, "huong") === "thu" ? "thu" : "chi";
  const tien = so(fd, "so_tien"), ngay = chuoi(fd, "ngay") || homNayHCM(), noiDung = chuoi(fd, "noi_dung");
  if (!Number.isInteger(tien) || tien <= 0 || tien > TOI_DA) return { loi: "Số tiền phải là số đồng lớn hơn 0 và không quá 100 tỷ." };
  if (!ngayHopLe(ngay)) return { loi: "Ngày ghi không được ở tương lai." };
  if (!noiDung) return { loi: "Nhập nội dung khoản " + (huong === "thu" ? "thu." : "chi.") };
  const quy = await layQuy(chuoi(fd, "quy_id"), nd.chiNhanhId);
  if (!quy) return { loi: "Chọn quỹ hợp lệ." };
  const tk = await layTaiKhoan(quy, chuoi(fd, "tai_khoan_id"));
  if ("loi" in tk) return tk;
  const { data: lt } = await sb().from("loai_thu_chi").select("id, huong, he_thong").eq("id", chuoi(fd, "loai_thu_chi_id")).eq("hoat_dong", true).maybeSingle();
  if (!lt || lt.huong !== huong || lt.he_thong) return { loi: "Chọn phân loại đúng với khoản " + (huong === "thu" ? "thu." : "chi.") };
  const { error } = await sb().from("so_quy").insert({ ma: await ma(huong === "thu" ? "PT" : "PC"), ngay, quy_id: quy.id, loai: huong, so_tien: tien, loai_thu_chi_id: lt.id, noi_dung: noiDung, doi_tuong: chuoiHoacNull(fd, "doi_tuong"), nguoi_nhan: chuoiHoacNull(fd, "nguoi_nhan"), nguoi_id: nd.nhanVienId, tai_khoan_id: tk.id });
  return error ? { loi: thongBaoLoi(error) } : xong();
}

/** Nạp tiền / Rút tiền (SalonHero: Nạp tiền, Rút tiền ở sổ tiền mặt và sổ ngân hàng): tiền vào/ra một quỹ, không phải thu/chi kinh doanh, không phải chuyển giữa 2 quỹ. */
export async function ghiNapRut(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("quy.ghi");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const huong = chuoi(fd, "huong") === "nap" ? "nap" : "rut";
  const tien = so(fd, "so_tien"), ngay = chuoi(fd, "ngay") || homNayHCM(), noiDung = chuoi(fd, "noi_dung");
  if (!Number.isInteger(tien) || tien <= 0 || tien > TOI_DA) return { loi: "Số tiền phải là số đồng lớn hơn 0 và không quá 100 tỷ." };
  if (!ngayHopLe(ngay)) return { loi: "Ngày ghi không được ở tương lai." };
  if (!noiDung) return { loi: huong === "nap" ? "Nhập nội dung khoản nạp tiền." : "Nhập nội dung khoản rút tiền." };
  const quy = await layQuy(chuoi(fd, "quy_id"), nd.chiNhanhId);
  if (!quy) return { loi: "Chọn quỹ hợp lệ." };
  const tk = await layTaiKhoan(quy, chuoi(fd, "tai_khoan_id"));
  if ("loi" in tk) return tk;
  const { error } = await sb().from("so_quy").insert({ ma: await ma(huong === "nap" ? "NT" : "RT"), ngay, quy_id: quy.id, loai: huong, so_tien: tien, noi_dung: noiDung, doi_tuong: chuoiHoacNull(fd, "doi_tuong"), nguoi_nhan: chuoiHoacNull(fd, "nguoi_nhan"), nguoi_id: nd.nhanVienId, tai_khoan_id: tk.id });
  return error ? { loi: thongBaoLoi(error) } : xong();
}

export async function chuyenQuy(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("quy.ghi");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const tien = so(fd, "so_tien"), ngay = chuoi(fd, "ngay") || homNayHCM(), noiDung = chuoi(fd, "noi_dung") || "Chuyển quỹ";
  if (!Number.isInteger(tien) || tien <= 0 || tien > TOI_DA) return { loi: "Số tiền phải là số đồng lớn hơn 0 và không quá 100 tỷ." };
  if (!ngayHopLe(ngay)) return { loi: "Ngày chuyển không được ở tương lai." };
  const tu = chuoi(fd, "quy_tu"), den = chuoi(fd, "quy_den");
  const [qTu, qDen] = await Promise.all([layQuy(tu, nd.chiNhanhId), layQuy(den, nd.chiNhanhId)]);
  if (!tu || !den || !qTu || !qDen) return { loi: "Chọn quỹ hợp lệ." };
  // Cùng một quỹ ngân hàng thì phải khác tài khoản (chuyển giữa hai tài khoản ngân hàng); còn lại phải là hai quỹ khác nhau.
  const tkTu = await layTaiKhoan(qTu, chuoi(fd, "tai_khoan_tu")), tkDen = await layTaiKhoan(qDen, chuoi(fd, "tai_khoan_den"));
  if ("loi" in tkTu) return tkTu;
  if ("loi" in tkDen) return tkDen;
  if (tu === den && (qTu.loai !== "ngan_hang" || tkTu.id === tkDen.id)) return { loi: "Chọn hai quỹ khác nhau, hoặc cùng quỹ ngân hàng nhưng hai tài khoản khác nhau." };
  const nhom = crypto.randomUUID(), m = await ma("CQ");
  const chung = { ngay, so_tien: tien, noi_dung: noiDung, nguon: "chuyen_quy" as const, nhom_chuyen: nhom, nguoi_id: nd.nhanVienId };
  const { error } = await sb().from("so_quy").insert([{ ...chung, ma: `${m}-R`, quy_id: tu, loai: "rut", tai_khoan_id: tkTu.id }, { ...chung, ma: `${m}-N`, quy_id: den, loai: "nap", tai_khoan_id: tkDen.id }]);
  return error ? { loi: thongBaoLoi(error) } : xong();
}

/** Đảo phiếu: không sửa/xoá dòng cũ (sổ cái), ghi thêm dòng ngược chiều trỏ về phiếu gốc; chuyển quỹ đảo cả hai dòng. */
export async function daoPhieu(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("quy.dao"); // như SalonHero cost.delete: chỉ Kế toán và Chủ
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const { data: goc } = await db.from("so_quy").select("*").eq("id", chuoi(fd, "id")).maybeSingle();
  if (!goc || goc.nguon === "dao_phieu") return { loi: "Không tìm thấy phiếu để đảo." };
  if (goc.sh_id != null) return { loi: "Phiếu này lấy từ SalonHero: sửa hoặc xoá ở SalonHero, đồng bộ đêm sẽ tự đảo theo." };
  const nhomDong = goc.nhom_chuyen ? (await db.from("so_quy").select("*").eq("nhom_chuyen", goc.nhom_chuyen)).data ?? [goc] : [goc];
  const { data: quy } = await db.from("quy").select("id, chi_nhanh_id").in("id", nhomDong.map((d) => d.quy_id));
  if (nd.chiNhanhId && (quy ?? []).some((q) => q.chi_nhanh_id !== nd.chiNhanhId)) return { loi: KHONG_DU_QUYEN };
  const nguoc = { thu: "chi", chi: "thu", nap: "rut", rut: "nap" } as const;
  const ly = chuoi(fd, "ly_do").trim(), thieu = loiLyDo(ly, "đảo phiếu");
  if (thieu) return { loi: thieu };
  const ngay = homNayHCM();
  const dong = [];
  for (const d of nhomDong) dong.push({ ma: `DP${d.ma}`, ngay, quy_id: d.quy_id, loai: nguoc[d.loai as keyof typeof nguoc], so_tien: d.so_tien, loai_thu_chi_id: d.loai_thu_chi_id, noi_dung: `Đảo phiếu ${d.ma}: ${ly}`, doi_tuong: d.doi_tuong, nguon: "dao_phieu" as const, phieu_goc_id: d.id, nguoi_id: nd.nhanVienId, tai_khoan_id: d.tai_khoan_id });
  const { error } = await db.from("so_quy").insert(dong).setHeader(...(await dauVet(nd.nhanVienId, ly)));
  return error ? { loi: error.code === "23505" ? "Phiếu này đã được đảo rồi." : thongBaoLoi(error) } : xong();
}

export async function luuLoaiThuChi(fd: FormData): Promise<KQ> {
  if (!(await kiemQuyen("quy.ghi"))) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "id"), ten = chuoi(fd, "ten");
  if (!ten) return { loi: "Nhập tên phân loại." };
  const hm = chuoi(fd, "hang_muc");
  if (hm && !TEN_HANG_MUC[hm]) return { loi: "Hạng mục chi không hợp lệ." };
  const db = sb();
  if (id) {
    const { data: cu } = await db.from("loai_thu_chi").select("he_thong, huong").eq("id", id).maybeSingle();
    if (!cu || cu.he_thong) return { loi: "Phân loại của hệ thống không sửa được." };
    if (hm && cu.huong !== "chi") return { loi: "Chỉ khoản chi mới thuộc hạng mục chi." };
    const { error } = await db.from("loai_thu_chi").update({ ten, hoat_dong: bat(fd, "hoat_dong"), nhom: chuoi(fd, "nhom") || null, hang_muc: hm || null }).eq("id", id);
    return error ? { loi: error.code === "23505" ? "Đã có phân loại trùng tên." : thongBaoLoi(error) } : xong();
  }
  const huong = chuoi(fd, "huong") === "thu" ? "thu" : "chi";
  if (hm && huong !== "chi") return { loi: "Chỉ khoản chi mới thuộc hạng mục chi." };
  const { error } = await db.from("loai_thu_chi").insert({ ten, huong, thu_tu: 150, hang_muc: hm || null, nhom: chuoi(fd, "nhom") || (huong === "thu" ? "Thu nội bộ" : "Chi nội bộ") });
  return error ? { loi: error.code === "23505" ? "Đã có phân loại trùng tên." : thongBaoLoi(error) } : xong();
}

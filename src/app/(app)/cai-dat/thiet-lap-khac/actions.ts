"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { bat, chuoi, so } from "@/lib/form";
import { docQuyDinh } from "@/lib/quy-dinh";
import { KHOA_NGUONG_QUA_GIO, loiNguongQuaGio } from "@/lib/buoi-qua-gio-tinh";
import { layNguongQuaGio } from "@/lib/buoi-qua-gio";
import { dongThietLapKhac, layThietLapKhac, loiThietLapKhac, type CheDoThue } from "@/lib/thiet-lap-khac";

import { laySoCanhBao } from "@/lib/canh-bao-kho";
import { dongSoCanhBao, loiSoCanhBao } from "@/lib/canh-bao-kho-tinh";

type KQ = { ok?: true; loi?: string };

/** Lưu thuế VAT, phụ phí, tự khoá hoá đơn, tip. Chỉ Chủ / Kỹ thuật (hethong.phanquyen); nhật ký ghi giá trị trước và sau. */
export async function luuThietLapKhac(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("hethong.phanquyen");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const moi = {
    vatCheDo: chuoi(fd, "vat_che_do") as CheDoThue, vatPct: so(fd, "vat_pct"), khoaHdBat: bat(fd, "khoa_hd_bat"), khoaHdGio: Math.round(so(fd, "khoa_hd_gio")),
    phuPhiCheDo: chuoi(fd, "phu_phi_che_do") as CheDoThue, phuPhiPct: so(fd, "phu_phi_pct"), tipBat: bat(fd, "tip_bat"),
  };
  const loi = loiThietLapKhac(moi);
  if (loi) return { loi };
  const db = sb();
  const cu = await layThietLapKhac(db);
  const { error } = await db.from("cau_hinh").upsert(dongThietLapKhac(moi), { onConflict: "khoa" });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_thiet_lap_khac", doi_tuong: "cau_hinh", chi_tiet: { truoc: cu, sau: moi } });
  revalidatePath("/cai-dat/thiet-lap-khac");
  return { ok: true };
}

/** Bật / tắt cảnh báo công nợ cho thu ngân (cau_hinh cong_no.canh_bao_thu_ngan, 0400). Chỉ Chủ / Kỹ thuật; nhật ký ghi giá trị trước và sau. Chỉ cảnh báo, không chặn. */
export async function luuCanhBaoThuNgan(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("hethong.phanquyen");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const moi = bat(fd, "bat");
  const db = sb();
  const cu = (await docQuyDinh()).canhBaoThuNgan;
  const { error } = await db.from("cau_hinh").upsert({ khoa: "cong_no.canh_bao_thu_ngan", gia_tri: moi ? "1" : "0", ghi_chu: "1 = thu ngân thấy khung cảnh báo thẻ làm quá tiền đã trả (chỉ cảnh báo, không chặn). 0 = tắt." }, { onConflict: "khoa" });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_canh_bao_thu_ngan", doi_tuong: "cau_hinh", chi_tiet: { truoc: cu, sau: moi } });
  revalidatePath("/cai-dat/thiet-lap-khac");
  return { ok: true };
}

/** Ngưỡng dải đỏ "buổi đang làm quá giờ" ở Khách chờ làm (cau_hinh cho_lam.qua_gio_canh_bao, mặc định 3). Chỉ Chủ / Kỹ thuật; nhật ký ghi trước và sau. */
export async function luuNguongQuaGio(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("hethong.phanquyen");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const moi = so(fd, "gio");
  const loi = loiNguongQuaGio(moi);
  if (loi) return { loi };
  const db = sb();
  const cu = await layNguongQuaGio();
  const { error } = await db.from("cau_hinh").upsert({ khoa: KHOA_NGUONG_QUA_GIO, gia_tri: String(moi), ghi_chu: "Số giờ (1–24) từ lúc Bắt đầu làm mà chưa bấm Đã làm xong thì báo đỏ cho quản lý / thu ngân ở Khách chờ làm. Mặc định 3." }, { onConflict: "khoa" });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_nguong_qua_gio", doi_tuong: "cau_hinh", chi_tiet: { truoc: cu, sau: moi } });
  revalidatePath("/cai-dat/thiet-lap-khac");
  return { ok: true };
}

/** Số tạm cảnh báo kho & kế toán + Kế toán trưởng + cờ chặn lô quá hạn (0431, 0433). Chỉ Chủ / Kỹ thuật; nhật ký ghi trước và sau. */
export async function luuSoCanhBao(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("hethong.phanquyen");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const moi = {
    hanMucChi: so(fd, "han_muc"), kiemKePct: Number(chuoi(fd, "pct").replace(",", ".")), kiemKeTien: so(fd, "kk_tien"),
    tranTienMat: so(fd, "tran"), keToanTruong: chuoi(fd, "ktt"), chanLoQuaHan: bat(fd, "chan_lo"),
  };
  const loi = loiSoCanhBao(moi);
  if (loi) return { loi };
  const db = sb();
  const cu = await laySoCanhBao();
  const { error } = await db.from("cau_hinh").upsert(dongSoCanhBao(moi), { onConflict: "khoa" });
  if (error) return { loi: thongBaoLoi(error) };
  await db.from("nhat_ky_truy_cap").insert({ nguoi_id: nd.nhanVienId, hanh_dong: "sua_so_canh_bao", doi_tuong: "cau_hinh", chi_tiet: { truoc: cu, sau: moi } });
  revalidatePath("/cai-dat/thiet-lap-khac");
  return { ok: true };
}

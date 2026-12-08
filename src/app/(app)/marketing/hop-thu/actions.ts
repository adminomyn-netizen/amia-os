"use server";

import { revalidatePath } from "next/cache";
import { kiemQuyen, KHONG_DU_QUYEN } from "@/lib/auth";
import { sb, thongBaoLoi } from "@/lib/db";
import { chuoi } from "@/lib/form";
import { chuanSdt, coSdtHopLe } from "@/lib/dinh-dang";
import { luuTinTraLoi } from "@/lib/hop-thu";

type KQ = { ok?: true; loi?: string; ghiChu?: string };
const lamMoi = () => revalidatePath("/marketing/hop-thu");

async function hoiThoaiDuocPhep(nd: { chiNhanhId: string | null }, id: string) {
  const { data: ht } = await sb().from("hop_thu_hoi_thoai").select("id, chi_nhanh_id").eq("id", id).maybeSingle();
  if (!ht) return false;
  return !(nd.chiNhanhId && ht.chi_nhanh_id && ht.chi_nhanh_id !== nd.chiNhanhId);
}

/** Trả lời khách: lưu tin ở trạng thái chờ gửi. Chưa có bộ gửi tới Zalo OA / Messenger, nên tin chưa tới khách. */
export async function traLoiKhach(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.sua");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "hoi_thoai_id");
  if (!(await hoiThoaiDuocPhep(nd, id))) return { loi: KHONG_DU_QUYEN };
  const { data: ht } = await sb().from("hop_thu_hoi_thoai").select("nguon").eq("id", id).maybeSingle();
  if (ht?.nguon === "pancake") return { loi: "Hội thoại này lấy từ fanpage qua Pancake: bấm \"Trả lời trên Pancake\" để trả lời khách." };
  const kq = await luuTinTraLoi({ hoiThoaiId: id, noiDung: chuoi(fd, "noi_dung"), nguoiId: nd.nhanVienId ?? null });
  if (!kq.ok) return { loi: kq.loi };
  lamMoi();
  return { ok: true, ghiChu: kq.kenhDaNoi ? "Đã lưu, đang chờ gửi (chưa có bộ gửi tự động)." : "Đã lưu, chưa gửi tới khách vì kênh chưa nối." };
}

/** Mở hội thoại thì số chưa đọc về 0. */
export async function danhDauDaDoc(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("mkt.xem");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "hoi_thoai_id");
  if (!(await hoiThoaiDuocPhep(nd, id))) return { loi: KHONG_DU_QUYEN };
  await sb().from("hop_thu_hoi_thoai").update({ chua_doc: 0 }).eq("id", id);
  lamMoi();
  return { ok: true };
}

const dem = async (k: string, tien: string, n = 6) => `${tien}${String(Number((await sb().rpc("so_tiep_theo", { p_khoa: k })).data ?? 0)).padStart(n, "0")}`;
/** Nguồn lead theo kênh hội thoại: fanpage (Messenger / qua Pancake), Zalo, còn lại Khác. */
const maNguonTheoKenh = (kenh: string, nguon: string | null) => (nguon === "pancake" || kenh === "messenger" || kenh === "facebook" ? "fanpage" : kenh.startsWith("zalo") ? "zalo" : "khac");

/** Hội thoại có SĐT nhưng chưa thành lead → tạo lead (cùng kiểm tra như taoLead ở Marketing). Trigger 0381 tự gắn hội thoại vào lead mới. */
export async function taoLeadTuHoiThoai(fd: FormData): Promise<KQ> {
  const nd = await kiemQuyen("lead.xu_ly");
  if (!nd) return { loi: KHONG_DU_QUYEN };
  const id = chuoi(fd, "hoi_thoai_id");
  if (!(await hoiThoaiDuocPhep(nd, id))) return { loi: KHONG_DU_QUYEN };
  const db = sb();
  const { data: ht } = await db.from("hop_thu_hoi_thoai").select("id, kenh, nguon, sdt, ten_khach, ma_ngoai, tin_cuoi, chi_nhanh_id, lead_id").eq("id", id).maybeSingle();
  if (!ht) return { loi: "Không tìm thấy hội thoại." };
  if (ht.lead_id) return { loi: "Hội thoại này đã có lead." };
  const sdt = chuanSdt(ht.sdt ?? "");
  if (!coSdtHopLe(sdt)) return { loi: "Hội thoại chưa có số điện thoại hợp lệ (bắt đầu bằng 0, 10–11 số)." };
  const cn = ht.chi_nhanh_id ?? nd.chiNhanhId;
  if (!cn) return { loi: "Hội thoại chưa gắn chi nhánh: tạo lead ở Hộp Lead để chọn chi nhánh." };
  const [{ data: khach }, { data: dup }, { data: ng }] = await Promise.all([
    db.from("khach_hang").select("ma, ho_ten").eq("dien_thoai", sdt).maybeSingle(),
    db.from("lead").select("ma").eq("sdt", sdt).neq("ket_qua", "lost").not("trang_thai_phan_bo", "in", "(lead_trung,khong_hop_le)").limit(1).maybeSingle(),
    db.from("nguon_lead").select("id").eq("ma", maNguonTheoKenh(ht.kenh, ht.nguon)).eq("hoat_dong", true).maybeSingle(),
  ]);
  if (khach) return { loi: `Số này đã là khách ${khach.ho_ten} (${khach.ma}). Không tạo lead mới cho khách cũ.` };
  if (dup) return { loi: `Số này đang có lead ${dup.ma}. Mở lead đó để cập nhật.` };
  if (!ng) return { loi: "Chưa có nguồn lead phù hợp với kênh này (hoặc nguồn đã ngừng)." };
  const { error } = await db.from("lead").insert({
    ma: await dem("lead", "LD"), ho_ten: ht.ten_khach?.trim() || sdt, sdt, nguon_id: ng.id, chi_nhanh_id: cn, ma_ngoai: ht.ma_ngoai,
    nhu_cau: ht.tin_cuoi?.slice(0, 1000) ?? null, tao_boi: nd.nhanVienId, sua_boi: nd.nhanVienId,
  });
  if (error) return { loi: error.code === "23505" ? "Số này đang có lead khác." : thongBaoLoi(error) };
  lamMoi();
  revalidatePath("/marketing/lead", "layout");
  return { ok: true };
}

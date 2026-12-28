import "server-only";
import { sb } from "@/lib/db";
import { guiChoNhanVien, nguoiCoQuyen } from "@/lib/push";
import { buocHienTai, nguoiCanBaoDuyet } from "@/lib/quy-trinh-duyet";
import { coNguoiGiuChucDanhFn, taiBuocDeXuat } from "@/lib/quy-trinh-duyet-server";
import type { Quyen } from "@/lib/quyen";

/*
 * Thông báo đẩy cho "việc được giao cho tôi" và "việc chờ tôi duyệt".
 * Mọi hàm ở đây chạy NỀN (gọi qua chayNen trong push.ts) sau khi thao tác đã lưu xong: chỉ đọc DB để tìm người nhận, không ghi nghiệp vụ.
 * Mỗi hàm chỉ được gọi đúng một lần cho một lần chuyển trạng thái thành công (câu lệnh cập nhật có điều kiện trạng thái), nên không gửi trùng;
 * tag cố định theo từng phiếu/bước để thiết bị thay thông báo cũ thay vì xếp chồng.
 */

const ten = async (id: string | null | undefined) => (id ? (await sb().from("nhan_vien").select("ho_ten").eq("id", id).maybeSingle()).data?.ho_ten ?? "" : "");
const tenNgan = (hoTen: string) => hoTen.trim().split(/\s+/).slice(-2).join(" ");
const boBot = (ds: string[], ...bo: (string | null | undefined)[]) => ds.filter((x) => !bo.includes(x));
/** Người có quyền duyệt (theo quyền thật + chi nhánh), bỏ Kỹ thuật: Kỹ thuật duyệt thay được mọi thứ nhưng không phải việc hằng ngày của họ, báo hết sẽ thành rác. */
async function nguoiDuyet(quyen: Quyen, chiNhanhId: string | null): Promise<string[]> {
  const ids = await nguoiCoQuyen(quyen, chiNhanhId);
  if (!ids.length) return ids;
  const { data } = await sb().from("nhan_vien").select("id").in("id", ids).eq("vai_tro", "ky_thuat");
  const kt = new Set((data ?? []).map((n) => n.id));
  return ids.filter((x) => !kt.has(x));
}

// ─── Việc cần hoàn thành (Nơi làm việc → Việc) ───────────────────────────────
/** Việc mới giao cho người nhận (không báo khi tự giao cho mình). */
export async function baoViecDuocGiao(viecId: string): Promise<void> {
  const { data: v } = await sb().from("cong_viec").select("id, tieu_de, nguoi_giao_id, nguoi_nhan_id, han, uu_tien").eq("id", viecId).maybeSingle();
  if (!v || v.nguoi_nhan_id === v.nguoi_giao_id) return;
  const nguoiGiao = tenNgan(await ten(v.nguoi_giao_id));
  const han = v.han ? ` · hạn ${v.han.split("-").reverse().join("/")}` : "";
  await guiChoNhanVien([v.nguoi_nhan_id], { tieuDe: v.uu_tien === "cao" ? "Việc mới (gấp) giao cho bạn" : "Việc mới giao cho bạn", noiDung: `${v.tieu_de}${han}${nguoiGiao ? ` · từ ${nguoiGiao}` : ""}`, url: "/noi-lam-viec/viec?tab=cho-toi", tag: `viec-${v.id}` });
}

/** Người nhận nộp kết quả: người giao có việc chờ chấm. */
export async function baoViecChoCham(viecId: string): Promise<void> {
  const { data: v } = await sb().from("cong_viec").select("id, tieu_de, nguoi_giao_id, nguoi_nhan_id").eq("id", viecId).maybeSingle();
  if (!v || v.nguoi_nhan_id === v.nguoi_giao_id) return;
  const nguoiLam = tenNgan(await ten(v.nguoi_nhan_id));
  await guiChoNhanVien([v.nguoi_giao_id], { tieuDe: "Việc đã nộp, chờ bạn chấm", noiDung: `${v.tieu_de}${nguoiLam ? ` · ${nguoiLam} đã nộp` : ""}`, url: "/noi-lam-viec/viec?tab=toi-giao", tag: `viec-${v.id}-nop` });
}

/** Kết quả chấm (Đạt / Chưa đạt) về người làm. */
export async function baoKetQuaChamViec(viecId: string, nguoiChamId: string): Promise<void> {
  const { data: v } = await sb().from("cong_viec").select("id, tieu_de, nguoi_nhan_id, danh_gia, danh_gia_ghi_chu").eq("id", viecId).maybeSingle();
  if (!v || v.nguoi_nhan_id === nguoiChamId) return;
  const dat = v.danh_gia === "dat";
  await guiChoNhanVien([v.nguoi_nhan_id], { tieuDe: dat ? "Việc được chấm Đạt" : "Việc chưa đạt, cần làm lại", noiDung: `${v.tieu_de}${!dat && v.danh_gia_ghi_chu ? ` · ${v.danh_gia_ghi_chu}` : ""}`, url: "/noi-lam-viec/viec?tab=cho-toi", tag: `viec-${v.id}-cham` });
}

// ─── Đề xuất (thanh toán / tạm ứng / mua sắm…) ────────────────────────────────
const URL_DUYET = "/noi-lam-viec/phe-duyet?tab=cho-duyet";
const URL_TOI_GUI = "/noi-lam-viec/phe-duyet?tab=toi-gui";

/**
 * Gọi sau mỗi lần đề xuất đổi trạng thái (gửi, gửi lại, duyệt một bước, từ chối, trả về bổ sung):
 * - còn chờ duyệt → báo những người đứng bước đang tới lượt (đề xuất kiểu cũ không có bước: người có quyền duyệt đề xuất ở chi nhánh đó);
 * - đã duyệt xong / bị từ chối / cần bổ sung → báo người gửi.
 * Không báo chính người vừa thao tác.
 */
export async function baoTienDoDeXuat(deXuatId: string, nguoiThaoTacId: string): Promise<void> {
  const db = sb();
  const { data: d } = await db.from("de_xuat").select("id, ma, tieu_de, trang_thai, nguoi_gui_id, chi_nhanh_id, ly_do").eq("id", deXuatId).maybeSingle();
  if (!d) return;
  if (d.trang_thai === "cho_duyet") {
    const buocs = (await taiBuocDeXuat([d.id])).get(d.id) ?? [];
    const coQuyenDuyet = await nguoiCoQuyen("dexuat.duyet", d.chi_nhanh_id);
    const khongKyThuat = buocs.length ? coQuyenDuyet : await nguoiDuyet("dexuat.duyet", d.chi_nhanh_id);
    let nhan: string[], tag: string, tenBuoc = "";
    if (buocs.length) {
      const hien = buocHienTai(buocs);
      if (!hien) return;
      const { data: nvs } = coQuyenDuyet.length ? await db.from("nhan_vien").select("id, vai_tro, chuc_danh_tai_chinh").in("id", coQuyenDuyet) : { data: [] };
      nhan = nguoiCanBaoDuyet((nvs ?? []).map((n) => ({ nhanVienId: n.id, vaiTro: n.vai_tro, chucDanhTaiChinh: n.chuc_danh_tai_chinh })), hien, d.nguoi_gui_id, await coNguoiGiuChucDanhFn());
      tag = `dx-${d.id}-${hien.id}`; tenBuoc = hien.ten;
    } else {
      nhan = boBot(khongKyThuat, d.nguoi_gui_id);
      tag = `dx-${d.id}`;
    }
    nhan = boBot(nhan, nguoiThaoTacId);
    if (!nhan.length) return;
    const nguoiGui = tenNgan(await ten(d.nguoi_gui_id));
    await guiChoNhanVien(nhan, { tieuDe: `Đề xuất chờ bạn duyệt${tenBuoc ? ` · ${tenBuoc}` : ""}`, noiDung: `${d.ma} · ${d.tieu_de}${nguoiGui ? ` · ${nguoiGui} gửi` : ""}`, url: URL_DUYET, tag });
    return;
  }
  const KQ: Record<string, string> = { da_duyet: "Đề xuất đã được duyệt", tu_choi: "Đề xuất bị từ chối", can_bo_sung: "Đề xuất cần bổ sung chứng từ" };
  if (!KQ[d.trang_thai] || d.nguoi_gui_id === nguoiThaoTacId) return;
  await guiChoNhanVien([d.nguoi_gui_id], { tieuDe: KQ[d.trang_thai], noiDung: `${d.ma} · ${d.tieu_de}${d.trang_thai !== "da_duyet" && d.ly_do ? ` · ${d.ly_do}` : ""}`, url: URL_TOI_GUI, tag: `dx-${d.id}-kq` });
}

// ─── Phiếu nhân sự (nghỉ phép, OT, điều chỉnh công…) ───────────────────────────
const LOAI_HR: Record<string, string> = { nghi: "Đơn nghỉ", ot: "Đơn làm thêm giờ", dieu_chinh_cc: "Phiếu điều chỉnh công" };

/** Phiếu HR vừa gửi: báo người có quyền duyệt ở chi nhánh của người được nghỉ (nghỉ từ 4 ngày: Ban Giám đốc), trừ chính người gửi/được nghỉ. */
export async function baoPhieuHrChoDuyet(phieuId: string): Promise<void> {
  const db = sb();
  const { data: p } = await db.from("phieu_hr").select("id, ma, loai, so_ngay, nhan_vien_id, nguoi_gui_id, trang_thai").eq("id", phieuId).maybeSingle();
  if (!p || p.trang_thai !== "cho_duyet") return;
  const { data: nv } = await db.from("nhan_vien").select("ho_ten, chi_nhanh_id").eq("id", p.nhan_vien_id).maybeSingle();
  const quyen: Quyen = p.loai === "nghi" && Number(p.so_ngay) >= 4 ? "nghi.duyet_bgd" : "nghi.duyet";
  const nhan = boBot(await nguoiDuyet(quyen, nv?.chi_nhanh_id ?? null), p.nhan_vien_id, p.nguoi_gui_id);
  if (!nhan.length) return;
  await guiChoNhanVien(nhan, { tieuDe: `${LOAI_HR[p.loai] ?? "Phiếu nhân sự"} chờ bạn duyệt`, noiDung: `${p.ma}${nv?.ho_ten ? ` · ${tenNgan(nv.ho_ten)}` : ""}${p.loai === "nghi" && p.so_ngay ? ` · ${Number(p.so_ngay)} ngày` : ""}`, url: "/noi-lam-viec/phe-duyet?tab=hr", tag: `hr-${p.id}` });
}

/** Phiếu HR đã duyệt / từ chối: báo người được nghỉ (và người gửi hộ nếu khác). */
export async function baoKetQuaPhieuHr(phieuId: string, nguoiDuyetId: string): Promise<void> {
  const { data: p } = await sb().from("phieu_hr").select("id, ma, loai, nhan_vien_id, nguoi_gui_id, trang_thai, ly_do_duyet").eq("id", phieuId).maybeSingle();
  if (!p || (p.trang_thai !== "da_duyet" && p.trang_thai !== "tu_choi")) return;
  const nhan = boBot([...new Set([p.nhan_vien_id, p.nguoi_gui_id].filter((x): x is string => !!x))], nguoiDuyetId);
  if (!nhan.length) return;
  const loai = LOAI_HR[p.loai] ?? "Phiếu nhân sự";
  await guiChoNhanVien(nhan, { tieuDe: p.trang_thai === "da_duyet" ? `${loai} đã được duyệt` : `${loai} bị từ chối`, noiDung: `${p.ma}${p.trang_thai === "tu_choi" && p.ly_do_duyet ? ` · ${p.ly_do_duyet}` : ""}`, url: "/noi-lam-viec/phe-duyet?tab=hr", tag: `hr-${p.id}-kq` });
}

// ─── Kho: đơn mua hàng, phiếu kiểm kê ─────────────────────────────────────────
export async function baoDonMuaChoDuyet(donId: string): Promise<void> {
  const { data: d } = await sb().from("don_mua").select("id, ma, chi_nhanh_id, nguoi_tao_id, trang_thai").eq("id", donId).maybeSingle();
  if (!d || d.trang_thai !== "cho_duyet") return;
  const nhan = boBot(await nguoiDuyet("mua.duyet", d.chi_nhanh_id), d.nguoi_tao_id);
  if (!nhan.length) return;
  await guiChoNhanVien(nhan, { tieuDe: "Đơn mua hàng chờ bạn duyệt", noiDung: `${d.ma}${d.nguoi_tao_id ? ` · ${tenNgan(await ten(d.nguoi_tao_id))} lập` : ""}`, url: "/kho-mua-sam/mua-hang", tag: `dm-${d.id}` });
}

export async function baoKiemKeChoDuyet(phieuId: string, nguoiGuiId: string): Promise<void> {
  const { data: p } = await sb().from("phieu_kiem_ke").select("id, ma, chi_nhanh_id, trang_thai").eq("id", phieuId).maybeSingle();
  if (!p || p.trang_thai !== "cho_duyet") return;
  const nhan = boBot(await nguoiDuyet("kho.duyet", p.chi_nhanh_id), nguoiGuiId);
  if (!nhan.length) return;
  await guiChoNhanVien(nhan, { tieuDe: "Phiếu kiểm kê chờ bạn duyệt", noiDung: `${p.ma ?? "Phiếu kiểm kê"} đã đếm xong, cần duyệt chênh lệch.`, url: "/kho/kiem-ke", tag: `kk-${p.id}` });
}

// ─── Kỳ lương ─────────────────────────────────────────────────────────────────
export async function baoKyLuongChoDuyet(kyId: string, nguoiGuiId: string): Promise<void> {
  const { data: k } = await sb().from("ky_luong").select("id, thang, nam, trang_thai").eq("id", kyId).maybeSingle();
  if (!k || k.trang_thai !== "cho_duyet") return;
  const nhan = boBot(await nguoiDuyet("luong.duyet", null), nguoiGuiId);
  if (!nhan.length) return;
  await guiChoNhanVien(nhan, { tieuDe: "Bảng lương chờ bạn duyệt", noiDung: `Kỳ lương tháng ${String(k.thang).padStart(2, "0")}/${k.nam} đã lập xong.`, url: "/nhan-su/luong", tag: `kl-${k.id}` });
}

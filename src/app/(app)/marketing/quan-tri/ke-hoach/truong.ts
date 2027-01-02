import type { Truong } from "@/components/ui/BieuMau";
import { KY_KE_HOACH } from "@/lib/mkt-quan-tri";

/** Ô biểu mẫu tạo / sửa kế hoạch. */
export const truongKeHoach = (nhanSu: { id: string; ho_ten: string }[], chiNhanh: { id: string; ten: string }[]): Truong[] => [
  { ten: "ten", nhan: "Tên kế hoạch", loai: "chu", batBuoc: true, rong: true },
  { ten: "ky_loai", nhan: "Kỳ", loai: "chon", batBuoc: true, luaChon: Object.entries(KY_KE_HOACH).map(([gia_tri, nhan]) => ({ gia_tri, nhan })) },
  { ten: "ngay_trong_ky", nhan: "Một ngày trong kỳ", loai: "ngay", ghiChu: "Tự lấy trọn tuần / tháng / quý / năm chứa ngày này." },
  { ten: "owner_id", nhan: "Chủ sở hữu", loai: "chon", luaChon: nhanSu.map((n) => ({ gia_tri: n.id, nhan: n.ho_ten })) },
  { ten: "kenh", nhan: "Kênh", loai: "chu" }, { ten: "dich_vu", nhan: "Dịch vụ", loai: "chu" },
  { ten: "chi_nhanh_id", nhan: "Cơ sở", loai: "chon", luaChon: [{ gia_tri: "", nhan: "Tất cả" }, ...chiNhanh.map((c) => ({ gia_tri: c.id, nhan: c.ten }))] },
  { ten: "san_luong_muc_tieu", nhan: "Sản lượng mục tiêu", loai: "chu" }, { ten: "ngan_sach_du_kien", nhan: "Ngân sách dự kiến", loai: "tien" },
  { ten: "muc_tieu", nhan: "Mục tiêu", loai: "nhieu_dong", rong: true },
];

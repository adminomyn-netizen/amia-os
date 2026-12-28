import type { Truong } from "@/components/ui/BieuMau";

/** Ô gạt "thu ghi nhầm" trong hộp Huỷ hoá đơn (0472): bật thì đảo từng phiếu thu cùng ngày thu, không ghi khoản hoàn hôm nay. Mặc định tắt. */
export const O_GHI_NHAM: Truong = {
  ten: "ghi_nham", nhan: "Tiền đã thu ghi nhầm, khách không nhận lại tiền (đảo phiếu thu, không ra phiếu chi)", loai: "gat", rong: true,
  ghiChu: "Chỉ bật khi khoản thu là ghi trùng/ghi sai: từng phiếu thu được đảo vào đúng ngày thu (ngày đó ròng bằng 0), không ghi khoản hoàn tiền hôm nay.",
};

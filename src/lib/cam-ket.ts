// Phiếu cam kết thủ thuật (0425): mẫu nội dung chung khi dịch vụ chưa có mẫu riêng, và kiểm từ cấm trong nội dung.
// Xưng khách là "chị". Không dùng "nhất / duy nhất / 100% / hết nám" (luật quảng cáo y tế; "nhất" bắt cả "thống nhất", "nhất định").

export const TU_CAM_CAM_KET = ["duy nhất", "nhất", "100%", "hết nám"] as const;

/** Từ cấm đầu tiên có trong nội dung (không phân biệt hoa thường), không có thì null. */
export function tuCamCamKet(noiDung: string): string | null {
  const t = noiDung.normalize("NFC").toLowerCase();
  return TU_CAM_CAM_KET.find((x) => t.includes(x)) ?? null;
}

/** Mẫu chung (phiên bản 0) cho dịch vụ xâm lấn chưa có mẫu riêng ở Danh mục. */
export function noiDungCamKetMacDinh(tenDichVu: string): string {
  return [
    `PHIẾU CAM KẾT THỰC HIỆN THỦ THUẬT: ${tenDichVu}`,
    "",
    `Trước khi làm ${tenDichVu}, chị xác nhận:`,
    "1. Chị đã được bác sĩ / chuyên viên giải thích rõ về thủ thuật, quy trình, số buổi dự kiến và chi phí.",
    "2. Chị đã được nghe về các phản ứng có thể gặp sau làm (đỏ da, sưng nhẹ, châm chích, bong vảy, tăng sắc tố tạm thời…) và cách chăm sóc tại nhà.",
    "3. Chị đã khai thật về sức khoẻ: mang thai, cho con bú, dị ứng (thuốc tê, mỹ phẩm, kim loại…), bệnh nền, thuốc đang dùng, thủ thuật đã làm gần đây.",
    "4. Chị hiểu kết quả khác nhau ở mỗi người, tuỳ cơ địa và việc chăm sóc sau làm; phòng khám không hứa trước một kết quả cụ thể.",
    "5. Chị cam kết làm theo hướng dẫn chăm sóc sau thủ thuật và quay lại tái khám theo lịch; có dấu hiệu bất thường thì báo ngay cho phòng khám.",
    "6. Chị đồng ý để phòng khám thực hiện thủ thuật trên và đã có thời gian hỏi mọi điều còn băn khoăn.",
    "",
    "AMIA · Phòng khám da liễu · Giấy phép 1233/NA-GPHĐ · 39A Lê Hồng Phong, TP. Vinh.",
  ].join("\n");
}

/** Nội dung khách sẽ ký: mẫu riêng của dịch vụ (phiên bản theo DB) hoặc mẫu chung (phiên bản 0). */
export function noiDungCamKet(dv: { ten: string; cam_ket_noi_dung: string | null; cam_ket_phien_ban: number }): { noiDung: string; phienBan: number } {
  const rieng = (dv.cam_ket_noi_dung ?? "").trim();
  return rieng ? { noiDung: rieng, phienBan: dv.cam_ket_phien_ban } : { noiDung: noiDungCamKetMacDinh(dv.ten), phienBan: 0 };
}

/** Ảnh chữ ký gửi lên dạng data URL PNG; trả bytes hoặc câu báo lỗi. Giới hạn 400 KB. */
export function docAnhChuKy(dataUrl: string): Buffer | string {
  const m = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return "Chưa có chữ ký của khách.";
  const buf = Buffer.from(m[1], "base64");
  if (buf.length < 200) return "Chữ ký quá ngắn, nhờ khách ký lại.";
  if (buf.length > 400 * 1024) return "Ảnh chữ ký quá lớn, xoá và ký lại.";
  if (buf.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a") return "Ảnh chữ ký không hợp lệ.";
  return buf;
}

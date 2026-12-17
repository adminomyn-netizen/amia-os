import { redirect } from "next/navigation";

/** Chị Dung 17/12/2026 14:46: ẩn "Công nợ khách hàng & phân bổ doanh thu"; tuổi nợ, đánh giá, ghi chú kế toán, xử lý đã đưa vào Công nợ tổng hợp. Bản cũ xem lịch sử git. */
export default function TrangCu() {
  redirect("/tai-chinh/cong-no-khach/tong-hop?xem=cong-no");
}

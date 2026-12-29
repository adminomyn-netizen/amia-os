/**
 * Màn Tài chính › Đặt cọc theo kỳ (chị Dung Kế toán, 29/12/2026).
 * Số liệu lấy ĐÚNG hàm của màn Đặt cọc tổng hợp (docTongHopCongNo → RPC cong_no_tong_hop, các cột coc_*) nên khớp hệt màn cũ:
 * Cọc còn lại (cuối kỳ) = Cọc đầu kỳ + Đặt cọc − Trừ cọc + Điều chỉnh, do RPC tính sẵn.
 * Nhớ đệm 5 phút theo (chi nhánh, tu, den, hôm nay), dùng chung cho màn và nút Xuất Excel (đỡ gọi hàm nặng 2 lần liền nhau). Chỉ đọc.
 */
import { unstable_cache } from "next/cache";
import { sb } from "@/lib/db";
import { boDau } from "@/lib/dinh-dang";
import { docTongHopCongNo, type DongTongHop } from "@/lib/cong-no-the";

/** Lỗi đọc ⇒ docTongHopCongNo ném ra nên không nhớ đệm kết quả hỏng. */
export const docTongHopCocDem = unstable_cache(
  async (cn: string, tu: string, den: string, hom: string) => { void hom; return docTongHopCongNo(sb(), { cn: cn || null, tu, den }); },
  ["dat-coc-ky-tong-hop-v1"], { revalidate: 300 });

/** Khách có cọc: giống hệt bộ lọc màn Đặt cọc tổng hợp (ẩn khách mọi số cọc = 0), xếp cọc cuối kỳ giảm dần, rồi lọc tên / mã. */
export function locDongCoc(dong: DongTongHop[], q: string) {
  const co = dong.filter((r) => r.coc_dau || r.coc_dat || r.coc_tru || r.coc_dc || r.coc_con).sort((a, b) => b.coc_con - a.coc_con);
  const tim = boDau(q.trim());
  return tim ? co.filter((r) => boDau(r.ho_ten).includes(tim) || boDau(r.ma ?? "").includes(tim)) : co;
}

export function congDongCoc(dong: DongTongHop[]) {
  return dong.reduce((s, r) => ({ coc_dau: s.coc_dau + r.coc_dau, coc_dat: s.coc_dat + r.coc_dat, coc_tru: s.coc_tru + r.coc_tru, coc_dc: s.coc_dc + r.coc_dc, coc_con: s.coc_con + r.coc_con }),
    { coc_dau: 0, coc_dat: 0, coc_tru: 0, coc_dc: 0, coc_con: 0 });
}

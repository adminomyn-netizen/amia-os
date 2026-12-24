// Che số điện thoại khách theo quyền "khach.sdt" (rà soát 24/12/2026, việc 9). Một nơi cho mọi màn, bản in, Excel và trang ngoài:
// người không có quyền thấy dạng "09xx…123" (2 số đầu + 3 số cuối). Che Ở MÁY CHỦ, trước khi gửi xuống trình duyệt / ghi vào tệp.
import { coQuyen, type CoQuyen } from "@/lib/quyen";

/** "0912345678" → "09xx…678". Chuỗi quá ngắn (≤ 5 chữ số) thì che hết. Rỗng / null → "". */
export function cheSdt(s: string | null | undefined): string {
  const d = String(s ?? "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length <= 5) return "•••";
  return `${d.slice(0, 2)}xx…${d.slice(-3)}`;
}

/** SĐT theo quyền người xem: có "khach.sdt" thì giữ nguyên, không thì che. */
export const sdtTheoQuyen = (nd: CoQuyen | null | undefined, s: string | null | undefined): string => (coQuyen(nd, "khach.sdt") ? String(s ?? "") : cheSdt(s));

/** Email theo quyền "khach.email": không có quyền thì chỉ giữ 1 ký tự đầu và tên miền ("a…@gmail.com"). */
export function emailTheoQuyen(nd: CoQuyen | null | undefined, s: string | null | undefined): string {
  const e = String(s ?? "");
  if (!e || coQuyen(nd, "khach.email")) return e;
  const i = e.indexOf("@");
  return i > 0 ? `${e[0]}…${e.slice(i)}` : "•••";
}

/** Tên người thật cho trang CÔNG KHAI (không đăng nhập): "Nguyễn Thị Hoa" → "H***", chỉ giữ chữ đầu của tên gọi.
 *  Dùng ở /dat-lich?ref= để người ngoài thử SĐT không dò ra tên thật của CTV / khách giới thiệu. */
export function cheTenCongKhai(ten: string | null | undefined): string {
  const t = String(ten ?? "").trim().split(/\s+/).filter(Boolean);
  if (!t.length) return "";
  const goi = t[t.length - 1];
  return `${goi[0].toUpperCase()}***`;
}

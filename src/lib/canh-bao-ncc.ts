import { chuanMst, mstHopLe } from "./hoa-don-dau-vao";

/** Câu nhắc khi MST / SĐT nhà cung cấp sai dạng (đã lưu rồi, không chặn). Null = ổn hoặc để trống. */
export function canhBaoNcc(mst: string | null, sdt: string | null): string | null {
  const loi: string[] = [];
  if (mst && !mstHopLe(chuanMst(mst))) loi.push("Mã số thuế không đúng dạng (10 số, 10 số - 3 số chi nhánh, hoặc 12 số).");
  if (sdt && !/^0\d{9}$/.test(sdt.replace(/[\s.()-]/g, "").replace(/^\+?84/, "0"))) loi.push("Số điện thoại không đủ 10 số.");
  return loi.length ? `Đã lưu, nhưng nên kiểm lại:\n${loi.join("\n")}` : null;
}

/** Tháng ghi đang xem (?thang=YYYY-MM): sai dạng hoặc bỏ trống thì lấy tháng hiện tại. `den` là ngày cuối tháng. */
export function thangVatBoSung(thang: string | null | undefined, homNay: string) {
  const t = /^\d{4}-(0[1-9]|1[0-2])$/.test(thang ?? "") ? (thang as string) : homNay.slice(0, 7);
  const cuoi = new Date(Date.UTC(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0)).getUTCDate();
  return { thang: t, tu: `${t}-01`, den: `${t}-${String(cuoi).padStart(2, "0")}` };
}

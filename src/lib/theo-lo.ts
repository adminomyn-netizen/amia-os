/** Truy vấn `.in()` theo lô (mặc định 100 mã) để địa chỉ yêu cầu PostgREST không quá dài; gộp kết quả, lô lỗi thì ghi log (cùng cách theoLo ở /lich-hen). */
export async function theoLo<T>(ids: readonly string[], f: (lo: string[]) => PromiseLike<{ data: T[] | null; error?: { message: string } | null }>, co = 100): Promise<T[]> {
  if (!ids.length) return [];
  const lo: string[][] = [];
  for (let i = 0; i < ids.length; i += co) lo.push(ids.slice(i, i + co));
  const kq = await Promise.all(lo.map(f));
  for (const r of kq) if (r.error) console.error("theoLo:", r.error.message);
  return kq.flatMap((r) => r.data ?? []);
}
